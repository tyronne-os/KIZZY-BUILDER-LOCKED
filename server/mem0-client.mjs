/* Kizzy mem0 Client (2026-12-02 CST): Lane 7 session memory.
   Strictly isolated from ManualProduct, ManualRule, InvariantSpec and CrewAuthority nodes.
   Session memory is for conversational continuity ONLY: tone, prior questions, user preferences.
   It CANNOT override or extend ManualProduct, ManualRule, InvariantSpec or CrewAuthority nodes.

   mem0ai 2.2.1 installed via pip. Runs fully offline on this computer:
   - embedder: nomic-embed-text through the local ollama OpenAI-compatible endpoint (127.0.0.1:11434)
   - llm: dolphin3-qwen2.5-3b through the same local endpoint (only used when infer is on)
   - vector store: qdrant on disk, outside the repository
   No outside hub address is used or stored here. */

import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/* Isolation guard: session memory cannot touch these node types. */
export const ISOLATED_FROM = ['ManualProduct', 'ManualRule', 'InvariantSpec', 'CrewAuthority'];

/* Store lives outside the repository. Override with MEM0_STORE_PATH (tests use /tmp). */
export const STORE_PATH = process.env.MEM0_STORE_PATH || path.join(os.homedir(), '.config', 'kizzy', 'mem0_store');

const OLLAMA_BASE = process.env.MEM0_OLLAMA_BASE || 'http://127.0.0.1:11434/v1';
const EMBED_MODEL = process.env.MEM0_EMBED_MODEL || 'nomic-embed-text:latest';
const LLM_MODEL = process.env.MEM0_LLM_MODEL || 'dolphin3-qwen2.5-3b:latest';

/* Python bridge: mem0 is a Python library. Input arrives on stdin as JSON, never through shell quotes. */
const BRIDGE = `
import sys, json, os
from mem0 import Memory

cfg = json.loads(os.environ["MEM0_BRIDGE_CONFIG"])
m = Memory.from_config(cfg)
cmd = json.loads(sys.stdin.read())
op = cmd.get("op")
sid = cmd.get("session_id")
blocked = cmd.get("isolated_from") or []

def safe(items):
    out = []
    for r in items:
        blob = json.dumps(r)
        if any(t in blob for t in blocked):
            continue
        out.append(r)
    return out

if op == "add":
    res = m.add(cmd["text"], user_id=sid, metadata={"lane": cmd.get("lane", 7)}, infer=False)
    print(json.dumps({"ok": True, "results": safe(res.get("results", []))}))
elif op == "search":
    res = m.search(cmd["query"], filters={"user_id": sid}, limit=cmd.get("limit", 5))
    items = res.get("results", []) if isinstance(res, dict) else res
    print(json.dumps({"ok": True, "results": safe(items)}))
elif op == "get_all":
    res = m.get_all(filters={"user_id": sid})
    items = res.get("results", []) if isinstance(res, dict) else res
    print(json.dumps({"ok": True, "results": safe(items)}))
elif op == "delete_all":
    m.delete_all(user_id=sid)
    print(json.dumps({"ok": True}))
else:
    print(json.dumps({"ok": False, "error": "unknown op: " + str(op)}))
`.trim();

function bridgeConfig() {
  return {
    vector_store: {
      provider: 'qdrant',
      config: { collection_name: 'kizzy_session', path: STORE_PATH, embedding_model_dims: 768 },
    },
    llm: {
      provider: 'openai',
      config: { model: LLM_MODEL, openai_base_url: OLLAMA_BASE, api_key: 'ollama' },
    },
    embedder: {
      provider: 'openai',
      config: { model: EMBED_MODEL, openai_base_url: OLLAMA_BASE, api_key: 'ollama', embedding_dims: 768 },
    },
    history_db_path: path.join(STORE_PATH, 'history.db'),
  };
}

function runBridge(cmd) {
  const input = JSON.stringify({ ...cmd, isolated_from: ISOLATED_FROM });
  const res = spawnSync('python3', ['-c', BRIDGE], {
    input,
    timeout: 30000,
    encoding: 'utf8',
    env: {
      ...process.env,
      MEM0_TELEMETRY: 'False',
      MEM0_BRIDGE_CONFIG: JSON.stringify(bridgeConfig()),
    },
  });
  if (res.error) throw new Error(`mem0 bridge failed: ${String(res.error.message || res.error).slice(0, 300)}`);
  if (res.status !== 0) throw new Error(`mem0 bridge failed: ${String(res.stderr || '').slice(-300)}`);
  const line = String(res.stdout || '').trim().split('\n').filter(Boolean).pop() || '';
  try {
    return JSON.parse(line);
  } catch {
    throw new Error(`mem0 bridge returned no JSON: ${line.slice(0, 200)}`);
  }
}

/* Add a memory to the session. Text must NOT contain the protected node types. */
export function addMemory({ sessionId, text, lane = 7 }) {
  if (!sessionId) throw new Error('sessionId required for mem0');
  const sanitized = String(text || '').trim().slice(0, 2000);
  if (!sanitized) throw new Error('text required for mem0 add');
  return runBridge({ op: 'add', session_id: sessionId, text: sanitized, lane });
}

/* Search session memories. Returns up to `limit` relevant memories, filtered for isolation. */
export function searchMemory({ sessionId, query, limit = 5 }) {
  if (!sessionId) throw new Error('sessionId required for mem0');
  return runBridge({ op: 'search', session_id: sessionId, query: String(query || '').slice(0, 500), limit });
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
