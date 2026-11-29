#!/usr/bin/env python3
"""Runs when a turn ends on a rate limit. Saves the last typed request and the reset time,
then starts `kizzy-relay --resume` in the background. Also spawns a waiter that asks TJ
to confirm the reset time and notifies when Claude is ready again."""
import hashlib
import json
import os
import subprocess
import sys
from datetime import datetime

OUT = os.path.expanduser("~/.local/state/kizzy-relay")
HOME = os.path.expanduser("~/KIZZY-BUILDER-LOCKED")


def last_request(transcript):
    found = ""
    with open(transcript) as fh:
        for line in fh:
            try:
                row = json.loads(line)
            except ValueError:
                continue
            if row.get("type") != "user" or row.get("isMeta") or row.get("isSidechain"):
                continue
            content = (row.get("message") or {}).get("content")
            if isinstance(content, list):
                content = "\n".join(p.get("text", "") for p in content if p.get("type") == "text")
            if content and not content.lstrip().startswith("<"):
                found = content
    return found


def extract_reset_time(transcript):
    """Extract the rate limit reset time from the transcript. Returns Unix timestamp or None."""
    with open(transcript) as fh:
        for line in fh:
            try:
                row = json.loads(line)
            except ValueError:
                continue
            api_error = row.get("apiErrorParams")
            if api_error:
                rate_info = api_error.get("rate_limit_info")
                if rate_info and "resetsAt" in rate_info:
                    return int(rate_info["resetsAt"])
                quota = api_error.get("quotaLimits")
                if quota and "resetsAt" in quota:
                    return int(quota["resetsAt"])
    return None


def format_reset_time(resets_at):
    dt = datetime.fromtimestamp(resets_at)
    return dt.strftime("%I:%M %p").lstrip("0")


def spawn_waiter():
    """Start the background waiter that asks TJ for the reset time and notifies when ready."""
    script = os.path.join(HOME, "tools", "wait-reset.mjs")
    if not os.path.exists(script):
        return
    env = dict(os.environ, PATH=os.path.expanduser("~/.local/bin") + os.pathsep + os.environ.get("PATH", ""))
    log = open(os.open(os.path.join(OUT, "wait-reset.log"), os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600), "a")
    subprocess.Popen(["node", script], env=env, stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True)



def main():
    data = json.load(sys.stdin)
    task = last_request(data["transcript_path"])
    if not task:
        return
    resets_at = extract_reset_time(data["transcript_path"])
    os.makedirs(OUT, mode=0o700, exist_ok=True)
    path = os.path.join(OUT, "handoff.json")
    handoff = {
        "cwd": data.get("cwd"),
        "task": task[:6000],
        "rate_limit_reset": resets_at,
        "rate_limit_reset_human": format_reset_time(resets_at) if resets_at else None,
    }
    with open(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as fh:
        json.dump(handoff, fh)
    if resets_at:
        spawn_waiter()
        note = f"Rate limit resets at {format_reset_time(resets_at)}. Kizzy took over."
    else:
        note = "Rate limit hit (no reset time found). Kizzy took over."
    note += " " + start(data.get("cwd") or "", task)
    subprocess.run(["notify-send", "Claude hit its limit", note], timeout=5)


def start(cwd, task):
    """One automatic run per request, only inside a Git project."""
    if os.path.exists(os.path.expanduser("~/.config/kizzy/relay-auto-off")):
        return "Keep going: kizzy-relay --resume"
    if os.path.realpath(cwd) == os.path.expanduser("~") or subprocess.run(
            ["git", "-C", cwd, "rev-parse"], capture_output=True, timeout=5).returncode != 0:
        return "Not a Git project, so nothing started. Run: kizzy-relay --resume"
    mark = os.path.join(OUT, "started")
    key = hashlib.sha256((cwd + task).encode("utf-8", "replace")).hexdigest()
    if os.path.exists(mark) and open(mark).read() == key:
        return "Already handed over once. See " + os.path.join(OUT, "resume.log")
    with open(mark, "w") as fh:
        fh.write(key)
    log = open(os.open(os.path.join(OUT, "resume.log"), os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600), "a")
    env = dict(os.environ, PATH=os.path.expanduser("~/.local/bin") + os.pathsep + os.environ.get("PATH", ""))
    subprocess.Popen([os.path.expanduser("~/.local/bin/kizzy-relay"), "--resume"], cwd=cwd, env=env,
                     stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True)
    return "Kizzy took over. Log: " + os.path.join(OUT, "resume.log")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
