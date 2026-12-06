"""THE RING gates. stdlib unittest, no network, no GPU.

Run: python3 ring/tests/test_ring.py
"""
from __future__ import annotations

import json
import os
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
RING = HERE.parent
sys.path.insert(0, str(RING))

import composer as C  # noqa: E402
import identity as ID  # noqa: E402
import metrics as M  # noqa: E402
from budget import CAP_USD_PER_HOUR, CostMeter, RateAboveCap  # noqa: E402
from registry import ChampionRegistry, config_hash, evaluate_promotion, force_verdict  # noqa: E402
from runner import ABHarnessRunner, DryRunBackend  # noqa: E402


def rec(**over):
    base = {
        "realism_score": 80.0, "lip_sync_score": 85.0, "prompt_alignment_score": 82.0,
        "peak_vram_gb": 20.0, "clip_latency_sec": 30.0, "sec_per_step": 0.4,
    }
    base.update(over)
    return {"id": "x", "config": {"pipeline": "t"}, "config_hash": config_hash({"pipeline": "t"}),
            "metrics": base}


class Promotion(unittest.TestCase):
    def test_first_record_takes_the_belt(self):
        self.assertEqual(evaluate_promotion(None, rec())["verdict"], "PROMOTE")

    def test_superior_challenger_promotes(self):
        v = evaluate_promotion(rec(), rec(realism_score=83.0, peak_vram_gb=19.0))
        self.assertEqual(v["verdict"], "PROMOTE")
        self.assertIn("realism", v["reason"])

    def test_latency_win_promotes(self):
        v = evaluate_promotion(rec(), rec(clip_latency_sec=26.0, realism_score=80.2))
        self.assertEqual(v["verdict"], "PROMOTE")

    def test_tie_holds(self):
        v = evaluate_promotion(rec(), rec())
        self.assertEqual(v["verdict"], "HOLD")
        self.assertIn("no threshold", v["reason"])

    def test_quality_regression_rejects(self):
        v = evaluate_promotion(rec(), rec(realism_score=74.0, clip_latency_sec=20.0))
        self.assertEqual(v["verdict"], "REJECT")
        self.assertTrue(any(g["name"] == "realism_score floor" and not g["ok"] for g in v["gates"]))

    def test_vram_breach_rejects_even_with_a_win(self):
        v = evaluate_promotion(rec(), rec(realism_score=90.0, peak_vram_gb=21.0))
        self.assertEqual(v["verdict"], "REJECT")
        self.assertTrue(any(g["name"] == "VRAM ceiling" and not g["ok"] for g in v["gates"]))

    def test_latency_blowout_rejects(self):
        v = evaluate_promotion(rec(), rec(clip_latency_sec=34.0, realism_score=86.0))
        self.assertEqual(v["verdict"], "REJECT")

    def test_incomplete_metrics_reject(self):
        bad = rec()
        del bad["metrics"]["lip_sync_score"]
        v = evaluate_promotion(rec(), bad)
        self.assertEqual(v["verdict"], "REJECT")
        self.assertIn("missing", v["reason"])

    def test_policy_from_config_is_honoured(self):
        # a looser VRAM policy lets a +1 GB challenger through
        v = evaluate_promotion(rec(), rec(realism_score=90.0, peak_vram_gb=21.0),
                               {"vram_ceiling_pct": 10})
        self.assertEqual(v["verdict"], "PROMOTE")

    def test_unknown_policy_key_is_refused(self):
        with self.assertRaises(ValueError):
            M.policy_of({"policy": {"made_up": 1}})


class Identity(unittest.TestCase):
    def test_hash_ignores_documentation_keys(self):
        a = config_hash({"pipeline": "t", "cfg": 1})
        b = config_hash({"pipeline": "t", "cfg": 1, "_doc": "changed a comment"})
        self.assertEqual(a, b)

    def test_hash_sees_behaviour_keys(self):
        self.assertNotEqual(config_hash({"cfg": 1}), config_hash({"cfg": 1.2}))

    def test_force_needs_a_reason(self):
        with self.assertRaises(ValueError):
            force_verdict("  ")


class Identity(unittest.TestCase):
    def test_the_star_is_pinned(self):
        self.assertTrue(ID.identity_hash().startswith("sha256:"))
        self.assertEqual(ID.identity_hash(), ID.hash_of(ID.load()))

    def test_a_config_must_name_the_star(self):
        ok, why = ID.check({}, require=True)
        self.assertFalse(ok)
        self.assertIn("prima_donna", why)

    def test_a_different_star_is_refused(self):
        ok, why = ID.check({"prima_donna": "sha256:" + "0" * 64}, require=True)
        self.assertFalse(ok)
        self.assertIn("immutable", why)

    def test_the_right_star_passes(self):
        ok, _ = ID.check({"prima_donna": ID.identity_hash()}, require=True)
        self.assertTrue(ok)

    def test_a_plain_test_may_skip_the_star(self):
        ok, _ = ID.check({}, require=False)
        self.assertTrue(ok)

    def test_runner_refuses_a_duel_without_the_star(self):
        with tempfile.TemporaryDirectory() as d:
            r = ABHarnessRunner(DryRunBackend(), root=d, cases=[{"id": "a", "seed": 1, "prompt": "p"}])
            with self.assertRaises(ValueError):
                r.run({"pipeline": "no-star"}, "duel")


class Axes(unittest.TestCase):
    def base(self, **over):
        d = {"realism_score": 80.0, "lip_sync_score": 85.0, "prompt_alignment_score": 82.0,
             "peak_vram_gb": 20.0, "clip_latency_sec": 30.0, "sec_per_step": 0.4}
        d.update(over)
        return d

    def test_cli_axis_is_validated_when_present(self):
        m = self.base(cli_latency_sec=1.2, cli_steps=3, cli_error_rate=2.0)
        self.assertEqual(M.validate(m, M.present_axes(m)), [])

    def test_half_a_cli_axis_fails(self):
        m = self.base(cli_latency_sec=1.2, cli_steps=3)
        problems = M.validate(m, M.present_axes(m))
        self.assertTrue(any("cli axis is partial" in p for p in problems))

    def test_old_core_records_still_validate(self):
        self.assertEqual(M.validate(self.base(), ["render"]), [])

    def test_a_cli_win_can_earn_the_belt(self):
        champ = rec()
        chal = rec(cli_latency_sec=0.4, cli_steps=1, cli_error_rate=0.0)
        champ["metrics"].update(cli_latency_sec=1.2, cli_steps=4, cli_error_rate=3.0)
        v = evaluate_promotion(champ, chal)
        self.assertEqual(v["verdict"], "PROMOTE")
        self.assertTrue(any("CLI" in w for w in v["wins"]))

    def test_a_cli_regression_rejects(self):
        champ = rec()
        chal = rec()
        champ["metrics"].update(cli_latency_sec=0.5, cli_steps=2, cli_error_rate=1.0)
        chal["metrics"].update(cli_latency_sec=3.0, cli_steps=9, cli_error_rate=14.0)
        v = evaluate_promotion(champ, chal)
        self.assertEqual(v["verdict"], "REJECT")
        self.assertTrue(any("cli" in g["name"] for g in v["gates"] if not g["ok"]))

    def test_connectivity_is_its_own_axis(self):
        self.assertEqual(M.axis_of("api_latency_ms"), "connectivity")
        self.assertEqual(M.axis_of("cli_steps"), "cli")
        self.assertEqual(M.axis_of("realism_score"), "render")


class Ledger(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.root = Path(self.dir.name)
        self.reg = ChampionRegistry(self.root)

    def tearDown(self):
        self.dir.cleanup()

    def test_commit_refuses_hold(self):
        with self.assertRaises(ValueError):
            self.reg.commit(rec(), {"verdict": "HOLD"})

    def test_commit_writes_atomically_and_logs(self):
        self.reg.commit(rec(), {"verdict": "PROMOTE"}, reason="first")
        self.assertTrue((self.root / "champion_record.json").exists())
        hist = self.reg.history()
        self.assertEqual(hist[-1]["kind"], "promotion")
        self.assertEqual(hist[-1]["previous"], None)
        self.assertEqual(len(json.loads((self.root / "leaderboard.json").read_text())), 1)

    def test_second_promotion_remembers_the_first(self):
        self.reg.commit(rec(), {"verdict": "PROMOTE"})
        first = self.reg.load()["id"]
        second = rec(realism_score=90.0)
        second["id"] = "y"
        self.reg.commit(second, {"verdict": "PROMOTE"})
        self.assertEqual(self.reg.load()["previous_champion"], first)

    def test_refuses_invalid_metrics(self):
        bad = rec()
        bad["metrics"]["peak_vram_gb"] = -1
        with self.assertRaises(ValueError):
            self.reg.commit(bad, {"verdict": "PROMOTE"})


class Budget(unittest.TestCase):
    def test_cap_is_two_eighty(self):
        self.assertEqual(CAP_USD_PER_HOUR, 2.80)

    def test_above_cap_is_refused(self):
        with self.assertRaises(RateAboveCap):
            CostMeter(3.50)

    def test_above_cap_allowed_with_flag(self):
        self.assertEqual(CostMeter(3.50, allow_over_cap=True).rate, 3.50)

    def test_spend_math(self):
        m = CostMeter(2.80)
        m.started = 1000.0
        m.stopped = 1000.0 + 1800  # half an hour
        self.assertAlmostEqual(m.usd(), 1.40, places=6)


class EndToEnd(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.root = Path(self.dir.name)

    def tearDown(self):
        self.dir.cleanup()

    def runner(self, **kw):
        return ABHarnessRunner(DryRunBackend(), root=self.root, cases=[
            {"id": "one", "seed": 1, "prompt": "a"},
            {"id": "two", "seed": 2, "prompt": "b"},
        ], **kw)

    def test_dry_run_is_deterministic_and_labelled(self):
        a = self.runner().run({"pipeline": "t"}, "test")
        b = self.runner().run({"pipeline": "t"}, "test")
        self.assertEqual(a["metrics"], b["metrics"])
        self.assertTrue(a["synthetic"])
        self.assertEqual(len(a["cases"]), 2)

    def test_stage_then_challenger_writes_a_comparison(self):
        r = self.runner()
        star = {"prima_donna": ID.identity_hash()}
        stage = r.run({"pipeline": "t", **star}, "stage")
        r.registry.commit(stage, {"verdict": "PROMOTE"})
        comp = r.practitioner({"pipeline": "t", "cfg": 2, **star})
        self.assertIn(comp["verdict"]["verdict"], ("PROMOTE", "HOLD", "REJECT"))
        self.assertTrue((self.root / "comparison.json").exists())
        self.assertTrue((self.root / "comparisons" / f"{comp['id']}.json").exists())

    def test_budget_blocks_before_the_first_case(self):
        r = self.runner(rate_per_hour=2.80, max_usd=0.0)
        with self.assertRaises(RuntimeError):
            r.run({"pipeline": "t"}, "test")

    def test_duel_measures_both_corners(self):
        r = self.runner()
        star = {"prima_donna": ID.identity_hash()}
        house = {"pipeline": "house", "team": "house", "cli": {"name": "h"},
                 "connectivity": {"provider": "nvidia"}, **star}
        staff = {"pipeline": "staff", "team": "staff", "cli": {"name": "s"}, **star}
        d = r.duel(house, staff)
        self.assertEqual(d["kind"], "duel")
        self.assertIn("render", d["axes"])
        self.assertIn("cli", d["axes"])
        self.assertEqual(d["prima_donna"], ID.identity_hash())
        self.assertTrue((Path(next(iter([str(self.root)]))) / "duel.json").exists())

    def test_missing_champion_is_a_clear_error(self):
        with self.assertRaises(SystemExit):
            self.runner().stage()


class Lockfile(unittest.TestCase):
    def test_lockfile_fails_closed_until_pinned(self):
        lock = json.loads((RING / "lockfile.json").read_text())
        unpinned = [k for k, v in lock["models"].items() if not v.get("revision")]
        self.assertTrue(unpinned, "test expects the lockfile to start unpinned")
        for v in lock["models"].values():
            self.assertIn(v["license"], ("MIT", "Apache-2.0"))

    def test_no_huggingface_client_imported(self):
        for p in RING.rglob("*.py"):
            if p.name == "test_ring.py":
                continue
            text = p.read_text()
            self.assertNotIn("from transformers", text, p)
            self.assertNotIn("import huggingface_hub", text, p)


class _Mock(BaseHTTPRequestHandler):
    """Answers like a chat endpoint, and echoes the auth header to prove redaction."""

    def do_POST(self):  # noqa: N802
        body = self.rfile.read(int(self.headers.get("content-length") or 0))
        if self.path.startswith("/bad"):
            self.send_response(500)
            self.end_headers()
            self.wfile.write(b'{"error":"upstream said no"}')
            return
        payload = {
            "choices": [{"message": {"content": "ready"}}],
            "echo_auth": self.headers.get("authorization", ""),
            "got": json.loads(body or b"{}").get("model"),
        }
        raw = json.dumps(payload).encode()
        self.send_response(200)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, *a):
        pass


class Connectivity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), _Mock)
        cls.port = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()

    def setUp(self):
        self.env = "RING_TEST_KEY"
        os.environ[self.env] = "sk-test-SECRET-0123456789"

    def tearDown(self):
        os.environ.pop(self.env, None)

    def url(self, path="/v1/chat/completions"):
        return f"http://127.0.0.1:{self.port}{path}"

    def test_a_live_route_measures_both_numbers(self):
        rec = C.probe(self.url(), "test-model", env_name=self.env, attempts=2)
        self.assertTrue(rec["measured"])
        self.assertEqual(rec["metrics"]["api_success_pct"], 100.0)
        self.assertGreater(rec["metrics"]["api_latency_ms"], 0)
        self.assertEqual(len(rec["attempts"]), 2)

    def test_a_dead_route_is_reported_not_hidden(self):
        rec = C.probe(self.url("/bad"), "test-model", env_name=self.env, attempts=2)
        self.assertFalse(rec["measured"])
        self.assertEqual(rec["metrics"]["api_success_pct"], 0.0)

    def test_the_key_never_reaches_the_record(self):
        rec = C.probe(self.url(), "test-model", env_name=self.env, attempts=1)
        blob = json.dumps(rec)
        self.assertNotIn("sk-test-SECRET-0123456789", blob)
        self.assertIn(C.KEY_PLACEHOLDER, blob)  # the mock echoed it; we scrubbed it
        self.assertEqual(rec["key_env"], self.env)

    def test_a_missing_key_names_the_variable(self):
        os.environ.pop(self.env, None)
        with self.assertRaises(RuntimeError) as e:
            C.probe(self.url(), "m", env_name=self.env)
        self.assertIn(self.env, str(e.exception))

    def test_a_probed_route_overrides_a_generated_one(self):
        with tempfile.TemporaryDirectory() as d:
            cases = [{"id": "one", "seed": 1, "prompt": "a"}]
            cfg = {"pipeline": "t", "prima_donna": ID.identity_hash(),
                   "connectivity": {"provider": "nvidia"}}
            plain = ABHarnessRunner(DryRunBackend(), root=d, cases=cases)
            generated = plain.run(cfg, "test")["metrics"]["api_latency_ms"]

            measured = ABHarnessRunner(DryRunBackend(), root=d, cases=cases,
                                       connectivity={"api_latency_ms": 123.4,
                                                     "api_success_pct": 99.0})
            rec = measured.run(cfg, "test")
            self.assertEqual(rec["metrics"]["api_latency_ms"], 123.4)
            self.assertEqual(rec["metrics"]["api_success_pct"], 99.0)
            self.assertNotEqual(generated, 123.4)
            self.assertEqual(rec["connectivity"]["api_success_pct"], 99.0)

    def test_a_probe_does_not_invent_an_axis(self):
        with tempfile.TemporaryDirectory() as d:
            cfg = {"pipeline": "t", "prima_donna": ID.identity_hash()}
            r = ABHarnessRunner(DryRunBackend(), root=d,
                                cases=[{"id": "one", "seed": 1, "prompt": "a"}],
                                connectivity={"api_latency_ms": 10.0, "api_success_pct": 50.0})
            rec = r.run(cfg, "test")
            self.assertNotIn("api_latency_ms", rec["metrics"])
            self.assertIsNone(rec["connectivity"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
