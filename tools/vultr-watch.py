#!/usr/bin/env python3
"""Watches the Vultr account and alerts on the desktop when anything changes. Reads only: it never creates,
changes or deletes anything. Runs every 5 minutes from a systemd user timer (tools/vultr-watch-install.sh).
  python3 tools/vultr-watch.py          check now
  python3 tools/vultr-watch.py status   show what it watches and the last check
Log: ~/vultr-watch.log   State: ~/.local/state/kizzy/vultr-watch.json"""
import datetime
import json
import os
import subprocess
import sys
import urllib.request

HOME = os.path.expanduser("~")
STATE = os.path.join(HOME, ".local/state/kizzy/vultr-watch.json")
LOG = os.path.join(HOME, "vultr-watch.log")
LOW_CREDIT = 50.0        # alert when credit left falls below this
CHARGE_JUMP = 1.0        # alert when pending charges rise this much between checks
LONG_HOURS = 4           # alert when any server has been up longer than this
LISTS = {                # what to watch: API path, field, how to name one item
    "server": ("/instances", "instances", lambda x: f"{x.get('label') or '(no label)'} {x.get('plan')} {x.get('region')} {x.get('main_ip')}"),
    "bare-metal server": ("/bare-metals", "bare_metals", lambda x: f"{x.get('label')} {x.get('plan')} {x.get('region')}"),
    "storage volume": ("/blocks", "blocks", lambda x: f"{x.get('label')} {x.get('size_gb')} GB"),
    "snapshot": ("/snapshots", "snapshots", lambda x: f"{x.get('description')} {x.get('size')}"),
    "SSH key": ("/ssh-keys", "ssh_keys", lambda x: f"{x.get('name')}"),
    "account user": ("/users", "users", lambda x: f"{x.get('name')} {x.get('email', '')}"),
    "firewall": ("/firewalls", "firewall_groups", lambda x: f"{x.get('description')}"),
    "Kubernetes cluster": ("/kubernetes/clusters", "vke_clusters", lambda x: f"{x.get('label')}"),
    "inference subscription": ("/inference", "subscriptions", lambda x: f"{x.get('label')}"),
    "object storage": ("/object-storage", "object_storages", lambda x: f"{x.get('label')}"),
    "billing entry": ("/billing/history?per_page=50", "billing_history", lambda x: f"{x.get('type')} {x.get('description')} ${x.get('amount')}"),
}


def key():
    with open(os.path.join(HOME, ".config/kizzy/providers.json")) as f:
        return json.load(f)["vultr"]["key"]


def get(path, k):
    req = urllib.request.Request("https://api.vultr.com/v2" + path, headers={"Authorization": "Bearer " + k})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def now():
    return datetime.datetime.now().astimezone().strftime("%Y-%m-%d %H:%M:%S %Z")


def alert(title, body, urgent=True):
    with open(LOG, "a") as f:
        f.write(f"{now()}\t{title}\t{body}\n")
    try:
        subprocess.run(["notify-send", "-a", "Vultr watch", "-u", "critical" if urgent else "normal", "-i", "dialog-warning", title, body],
                       timeout=10, check=False)
        if urgent:
            subprocess.run(["canberra-gtk-play", "-i", "dialog-warning"], timeout=5, check=False, capture_output=True)
    except Exception:
        pass


def snapshot(k):
    snap = {"items": {}}
    for kind, (path, field, _) in LISTS.items():
        snap["items"][kind] = {str(x.get("id")): x for x in get(path, k).get(field, [])}
    acct = get("/account", k)["account"]
    snap["credit"] = round(-float(acct.get("balance") or 0) - float(acct.get("pending_charges") or 0), 2)
    snap["pending"] = round(float(acct.get("pending_charges") or 0), 2)
    snap["acls"] = sorted(acct.get("acls") or [])
    return snap


def check():
    os.makedirs(os.path.dirname(STATE), exist_ok=True)
    try:
        cur = snapshot(key())
    except Exception as e:
        alert("Vultr watch could not read the account", str(e)[:200].replace(key() if os.path.exists(STATE) else "", "…"), urgent=False)
        return 1
    try:
        with open(STATE) as f:
            old = json.load(f)
    except Exception:
        old = None
    if old is None:
        counts = ", ".join(f"{len(v)} {k}" for k, v in cur["items"].items() if v)
        alert("Vultr watch is on", f"Starting point: {counts}. Credit ${cur['credit']:.2f}.", urgent=False)
    else:
        for kind, (_, _, name) in LISTS.items():
            was, isnow = old["items"].get(kind, {}), cur["items"][kind]
            for i in isnow.keys() - was.keys():
                x = isnow[i]
                tag = "" if kind != "server" or str(x.get("label", "")).startswith("kizzy-") else "  NOT STARTED BY KIZZY"
                alert(f"Vultr: new {kind}{tag}", name(x), urgent=kind != "billing entry" or x.get("type") != "invoice")
            for i in was.keys() - isnow.keys():
                alert(f"Vultr: {kind} removed", name(was[i]), urgent=kind not in ("server", "bare-metal server", "billing entry"))
        if cur["acls"] != old.get("acls"):
            alert("Vultr: account permissions changed", f"{old.get('acls')} -> {cur['acls']}")
        if cur["pending"] - old.get("pending", 0) >= CHARGE_JUMP:
            alert("Vultr: charges rising", f"Pending charges ${old.get('pending', 0):.2f} -> ${cur['pending']:.2f}")
        if cur["credit"] < LOW_CREDIT <= old.get("credit", 0):
            alert("Vultr: credit low", f"${cur['credit']:.2f} left")
    for x in cur["items"]["server"].values():
        made = datetime.datetime.fromisoformat(x.get("date_created"))
        hours = (datetime.datetime.now(datetime.timezone.utc) - made).total_seconds() / 3600
        warned = (old or {}).get("long", [])
        if hours > LONG_HOURS and x["id"] not in warned:
            alert("Vultr: server still running", f"{x.get('label')} up {hours:.1f} hours (bills until destroyed)")
            cur.setdefault("long", []).append(x["id"])
        elif x["id"] in warned:
            cur.setdefault("long", []).append(x["id"])
    cur["checked"] = now()
    with open(STATE + ".tmp", "w") as f:
        json.dump(cur, f)
    os.replace(STATE + ".tmp", STATE)
    return 0


if __name__ == "__main__":
    if sys.argv[1:] == ["status"]:
        with open(STATE) as f:
            s = json.load(f)
        print(f"Last check {s['checked']}. Credit ${s['credit']:.2f}, pending ${s['pending']:.2f}.")
        for k, v in s["items"].items():
            print(f"  {len(v):3} {k}")
        sys.exit(0)
    sys.exit(check())
