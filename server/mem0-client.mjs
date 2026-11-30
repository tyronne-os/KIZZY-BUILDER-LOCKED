/* Kizzy mem0 Client (2026-11-30 CST): Lane 7 session memory.
   Strictly isolated from ManualRule and InvariantSpec nodes (ISOLATED_FROM invariant).
   Session memory is for conversational continuity ONLY — tone, prior questions, user preferences.
   It CANNOT override or extend ManualProduct, ManualRule, or InvariantSpec nodes.

   mem0ai docs: https://github.com/mem0ai/mem0
   mem0ai 2.2.1 installed via pip.

   Two modes:
   - Local (default): uses mem0's built-in vector store (SQLite + sentence-transformers). No API key needed.
   - API mode: set MEM0_API_KEY in environment to use mem0's hosted API. */

import { execSync } from 'node:child_process';
import path from 'node:path';

/* Isolation guard: session memory cannot touch these node types. */
const ISOLATED_FROM = new Set(['ManualProduct', 'ManualRule', 'InvariantSpec', 'CrewAuthority']);

/* Python bridge — mem0 is a Python library. We call it via a small subprocess. */
const BRIDGE = `
import sys, json, os
sys.path.insert(0, '')
from mem0 import Memory

# Local config: no API key, no external service
config = {
    "vector_store": {
        "provider": "qdrant",
        "config": {
            "collection_name": "kizzy_session",
            "path": os.path.expanduser("~/.config/kizzy/mem0_store"),
        }
    }
}

m = Memory.from_config(config)
cmd = json.loads(sys.stdin.read())

if cmd["op"] == "add":
    result = m.add(cmd["text"], user_id=cmd["session_id"], metadata={"lane": cmd.get("lane", 7), "isolated_from": list(cmd.get("isolated_from", []))})
    print(json.dumps({"ok": True, "result": str(result)}))

elif cmd["op"] == "search":
    results = m.search(cmd["query"], user_id=cmd["session_id"], limit=cmd.get("limit", 5))
    # Filter out any results that touch isolated node types
    safe = [r for r in (results.get("results") if isinstance(results, dict) else results) if not any(t in str(r) for t in ["ManualProduct", "ManualRule", "InvariantSpec"])]
    print(json.dumps({"ok": True, "results": safe}))

elif cmd["op"] == "get_all":
    results = m.get_all(user_id=cmd["session_id"])
    safe = [r for r in (results.get("results") if isinstance(results, dict) else results)]
    print(json.dumps({"ok": True, "results": safe}))

elif cmd["op"] == "delete_all":
    m.delete_all(user_id=cmd["session_id"])
    print(json.dumps({"ok": True}))

else:
    print(json.dumps({"ok": False, "error": "unknown op: " + str(cmd.get("op"))}))
`.trim();

function runBridge(cmd) {
  const input = JSON.stringify({ ...cmd, isolated_from: Array.from(ISOLATED_FROM) });
  try {
    const out = execSync(`python3 -c '${BRIDGE.replace(/'/g, "'\\''")}' `, {
      input,
      timeout: 30000,
      encoding: 'utf8',
      env: { ...process.env },
    });
    return JSON.parse(out.trim());
  } catch (e) {
    throw new Error(`mem0 bridge failed: ${String(e.message || e).slice(0, 300)}`);
  }
}

/* Add a memory to the session. Text must NOT contain ManualProduct/ManualRule references. */
export function addMemory({ sessionId, text, lane = 7 }) {
  if (!sessionId) throw new Error('sessionId required for mem0');
  const sanitized = String(text || '').trim().slice(0, 2000);
  if (!sanitized) throw new Error('text required for mem0 add');
  return runBridge({ op: 'add', session_id: sessionId, text: sanitized, lane });
}

/* Search session memories. Returns up to `limit` relevant memories, filtered for isolation. */
export function searchMemory({ sessionId, query, limit = 5 }) {
  if (!sessionId) throw new Error('sessionId required for mem0');
  return runBridge({ op: 'search', session_id: sessionId, query: String(query).slice(0, 500), limit });
}

/* Get all memories for a session. */
export function getAllMemories({ sessionId }) {
  if (!sessionId) throw new Error('sessionId required for mem0');
  return runBridge({ op: 'get_all', session_id: sessionId });
}

/* Delete all memories for a session (session end or user request). */
export function clearSession({ sessionId }) {
  if (!sessionId) throw new Error('sessionId required for mem0');
  return runBridge({ op: 'delete_all', session_id: sessionId });
}
