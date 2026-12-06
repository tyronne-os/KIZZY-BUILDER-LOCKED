#!/usr/bin/env python3
"""Llama Cargo (2026-11-30 CST): ship models onto a drive you own, as plain GGUF files.

  llama-cargo.py hold  [--to DIR]            free space and memory on this machine
  llama-cargo.py list                        the staff manifest
  llama-cargo.py weigh NAME [NAME...]        exact size from the registry, nothing downloaded
  llama-cargo.py ship  NAME [NAME...] --to DIR   download, resume, check sha256
  llama-cargo.py verify --to DIR             re-check every file on the drive
  llama-cargo.py load  NAME --to DIR         register a shipped model with Ollama

Source is the Ollama registry only. Standard library only. A shipped model is DIR/<name>/ with model.gguf,
mmproj.gguf when it can see pictures, the licence and cargo.json.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, urllib.request

REGISTRY = os.environ.get("CARGO_REGISTRY", "https://registry.ollama.ai")
KINDS = {"application/vnd.ollama.image.model": "model.gguf", "application/vnd.ollama.image.projector": "mmproj.gguf",
         "application/vnd.ollama.image.license": "LICENSE", "application/vnd.ollama.image.template": "TEMPLATE",
         "application/vnd.ollama.image.params": "PARAMS.json", "application/vnd.ollama.image.system": "SYSTEM"}
# name | job. Sizes come from the registry, never from this list.
STAFF = [
    ("qwen3:4b", "router (kept censored: screens for minors)"), ("library/dolphin-mistral:7b", "fallback chat"),
    ("HammerAI/openhermes-2.5-mistral:7b-q4_K_M", "light persona chat"), ("huihui_ai/qwen3-abliterated:8b", "memory summarizer"),
    ("huihui_ai/qwen3-vl-abliterated:8b", "sees photos"), ("huihui_ai/qwen3.5-abliterated:9b", "sees photos, second chat"),
    ("CognitiveComputations/dolphin-mistral-nemo:12b", "general chat"), ("HammerAI/wayfarer:12b-q4_K_M", "story"),
    ("huihui_ai/qwen3-abliterated:14b", "plot planning"), ("huihui_ai/mistral-small-abliterated:24b", "long creative writing"),
    ("HammerAI/dans-personalityengine-v1.3.0:24b-q6_K-i1", "character consistency"),
    ("qwen2.5-coder:1.5b-base", "code autocomplete"), ("ornith-1.5:35b", "daily coder"), ("laguna-xs-2.1:q8_0", "second coder"),
]


def parse(name):
    repo, _, tag = name.partition(":")
    repo = repo if "/" in repo else f"library/{repo}"
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", repo) or not re.fullmatch(r"[\w.-]+", tag or "latest") or ".." in name:
        sys.exit(f"not a model name: {name}")
    return repo, tag or "latest"


def folder(root, name):
    return os.path.join(root, re.sub(r"[^\w.-]+", "_", name))


def manifest(name):
    repo, tag = parse(name)
    req = urllib.request.Request(f"{REGISTRY}/v2/{repo}/manifests/{tag}", headers={"Accept": "application/vnd.docker.distribution.manifest.v2+json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        layers = json.load(r)["layers"]
    files = []
    for layer in layers:
        kind = KINDS.get(layer["mediaType"])
        if kind and re.fullmatch(r"sha256:[0-9a-f]{64}", layer["digest"]):
            n = sum(1 for f in files if f["file"].startswith(kind))
            files.append({"file": kind if not n else f"{kind}.{n + 1}", "digest": layer["digest"], "size": int(layer["size"])})
    if not any(f["file"] == "model.gguf" for f in files):
        sys.exit(f"{name}: no model file in the registry manifest")
    return repo, files


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return "sha256:" + h.hexdigest()


def fetch(repo, item, dest):
    """Resumes a partial download; the file only gets its real name after the checksum matches."""
    if os.path.exists(dest) and os.path.getsize(dest) == item["size"] and sha256(dest) == item["digest"]:
        return "already aboard"
    part = dest + ".part"
    have = os.path.getsize(part) if os.path.exists(part) else 0
    if have > item["size"]:
        os.remove(part); have = 0
    if have < item["size"]:
        req = urllib.request.Request(f"{REGISTRY}/v2/{repo}/blobs/{item['digest']}", headers={"Range": f"bytes={have}-"} if have else {})
        with urllib.request.urlopen(req, timeout=120) as r:
            resumed = have and r.status == 206
            with open(part, "ab" if resumed else "wb") as out:
                done = have if resumed else 0
                for block in iter(lambda: r.read(1 << 20), b""):
                    out.write(block); done += len(block)
                    if item["size"] > 5e7:
                        print(f"\r  {done / 1e9:6.2f} / {item['size'] / 1e9:.2f} GB", end="", flush=True)
        if item["size"] > 5e7:
            print()
    if sha256(part) != item["digest"]:
        os.remove(part)
        sys.exit(f"  checksum wrong for {os.path.basename(dest)}; the partial file was removed, run ship again")
    os.replace(part, dest)
    return "shipped and checked"


def memory_gb():
    try:
        with open("/proc/meminfo") as f:
            return int(re.search(r"MemTotal:\s+(\d+)", f.read()).group(1)) * 1024 / 1e9
    except Exception:
        return 0


def free_gb(path):
    while path and not os.path.exists(path):
        path = os.path.dirname(path)
    return shutil.disk_usage(path or ".").free / 1e9


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["hold", "list", "weigh", "ship", "verify", "load"])
    ap.add_argument("names", nargs="*")
    ap.add_argument("--to", default=os.path.expanduser("~/llama-cargo"))
    ap.add_argument("--yes", action="store_true", help="do not ask before downloading")
    a = ap.parse_args()
    root = os.path.abspath(a.to)

    if a.cmd == "hold":
        print(f"drive   {root}: {free_gb(root):.0f} GB free\nmemory  {memory_gb():.0f} GB: a model runs here only if it is smaller than about {max(memory_gb() - 3, 1):.0f} GB")
    elif a.cmd == "list":
        for name, job in STAFF:
            aboard = "aboard" if os.path.exists(os.path.join(folder(root, name), "cargo.json")) else ""
            print(f"{name:52} {job:44} {aboard}")
    elif a.cmd == "weigh":
        for name in a.names or [n for n, _ in STAFF]:
            try:
                _, files = manifest(name)
                gb = sum(f["size"] for f in files) / 1e9
                print(f"{name:52} {gb:7.1f} GB  {'runs here' if gb < memory_gb() - 3 else 'store only on this machine'}")
            except Exception as e:
                print(f"{name:52} not found ({e})")
    elif a.cmd == "ship":
        if not a.names:
            sys.exit("name at least one model (see: list)")
        plan = [(n, *manifest(n)) for n in a.names]
        need = sum(f["size"] for n, _, files in plan for f in files if not os.path.exists(os.path.join(folder(root, n), f["file"]))) / 1e9
        print(f"to ship: {need:.1f} GB into {root} ({free_gb(root):.0f} GB free)")
        if need > free_gb(root) - 5:
            sys.exit("not enough room (5 GB is kept spare). Use --to another drive or ship fewer.")
        if need and not a.yes:
            if not sys.stdin.isatty() or input("Type YES to download: ").strip() != "YES":
                sys.exit("nothing downloaded")
        for name, repo, files in plan:
            d = folder(root, name)
            os.makedirs(d, exist_ok=True)
            print(name)
            for item in files:
                print(f"  {item['file']}: {fetch(repo, item, os.path.join(d, item['file']))}")
            with open(os.path.join(d, "cargo.json"), "w") as f:
                json.dump({"name": name, "source": f"{REGISTRY}/{repo}", "files": files}, f, indent=1)
    elif a.cmd == "verify":
        bad = 0
        for entry in sorted(os.listdir(root)) if os.path.isdir(root) else []:
            m = os.path.join(root, entry, "cargo.json")
            if not os.path.exists(m):
                continue
            with open(m) as f:
                for item in json.load(f)["files"]:
                    p = os.path.join(root, entry, item["file"])
                    ok = os.path.exists(p) and sha256(p) == item["digest"]
                    bad += not ok
                    print(f"{'ok ' if ok else 'BAD'} {entry}/{item['file']}")
        sys.exit(1 if bad else 0)
    elif a.cmd == "load":
        if len(a.names) != 1:
            sys.exit("load takes one name")
        name, d = a.names[0], folder(root, a.names[0])
        gguf = os.path.join(d, "model.gguf")
        if not os.path.exists(gguf):
            sys.exit(f"{name} is not on {root}; ship it first")
        lines = [f"FROM {gguf}"]
        if os.path.exists(os.path.join(d, "mmproj.gguf")):
            lines.append(f"FROM {os.path.join(d, 'mmproj.gguf')}")
        t = os.path.join(d, "TEMPLATE")
        if os.path.exists(t):
            with open(t) as f:
                lines.append(f'TEMPLATE """{f.read()}"""')
        mf = os.path.join(d, "Modelfile")
        with open(mf, "w") as f:
            f.write("\n".join(lines) + "\n")
        local = "cargo-" + re.sub(r"[^a-z0-9.-]+", "-", name.split("/")[-1].lower()).strip("-")
        print(f"ollama create {local}")
        sys.exit(subprocess.call(["ollama", "create", local, "-f", mf]))


if __name__ == "__main__":
    main()
