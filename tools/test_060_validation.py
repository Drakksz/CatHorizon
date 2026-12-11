#!/usr/bin/env python3
"""Counterexamples for live catalog evidence, preserved bytes and fixture cleanup."""
import json
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import Mock

import check_060_product as product
import check_050_infinite as owned
import check_060_inference as inference


class EvidenceContracts(unittest.TestCase):
    def catalog(self):
        return {"data": [{"slug": "fixture"}], "repository": "togg53192-cmd/jailbreaks",
                "commit": "a" * 40, "tree": "b" * 40, "metadataOnly": True,
                "automaticLocalOverwrite": False, "enabled": False,
                "refresh": {"status": "updated", "checkedAt": time.time() * 1000, "error": None}}

    def test_nonempty_stale_bundled_or_failed_catalog_is_rejected(self):
        started = time.time() * 1000 - 1000
        for status in ("stale", "bundled", "backoff"):
            payload = self.catalog()
            payload["refresh"]["status"] = status
            self.assertFalse(product.verified_live_catalog("github", payload, started))
        payload = self.catalog()
        payload["refresh"]["error"] = {"code": "upstream_failed"}
        self.assertFalse(product.verified_live_catalog("github", payload, started))

    def test_remote_catalog_requires_current_check_and_metadata_identity(self):
        started = time.time() * 1000 - 1000
        payload = self.catalog()
        self.assertTrue(product.verified_live_catalog("github", payload, started))
        payload["refresh"]["checkedAt"] = started - 1
        self.assertFalse(product.verified_live_catalog("github", payload, started))
        payload = self.catalog()
        payload["data"][0]["body"] = "Unexpected downloaded text"
        self.assertFalse(product.verified_live_catalog("github", payload, started))

    def test_profile_bytes_detect_overwrite_and_off_changes_with_same_filenames(self):
        with tempfile.TemporaryDirectory(prefix="cathorizon-060-evidence-") as folder:
            root = Path(folder)
            (root / "jb").mkdir()
            body = root / "jb/fixture.md"
            state = root / "larpcode-abliterated.json"
            body.write_text("Edited local body", encoding="utf-8")
            state.write_text(json.dumps({"enabled": False, "profile": "jb:fixture"}), encoding="utf-8")
            before = product.profile_snapshot(root)
            body.write_text("Overwritten local body", encoding="utf-8")
            self.assertNotEqual(before, product.profile_snapshot(root))
            body.write_text("Edited local body", encoding="utf-8")
            self.assertEqual(before, product.profile_snapshot(root))
            state.write_text(json.dumps({"enabled": True, "profile": "auto"}), encoding="utf-8")
            self.assertNotEqual(before, product.profile_snapshot(root))

    def test_unstarted_fixture_closes_without_waiting_for_serve_forever(self):
        server, worker = Mock(), Mock()
        worker.is_alive.return_value = False
        worker.ident = None
        product.close_fixture(server, worker)
        server.shutdown.assert_not_called()
        server.server_close.assert_called_once()
        worker.join.assert_not_called()

    def test_owned_job_checks_descendants_even_after_root_exit(self):
        process, job = Mock(), Mock()
        process.poll.return_value = 0
        job.pids.side_effect = [[456], [], []]
        result = owned.stop_owned_engine(process, job)
        job.kernel.TerminateJobObject.assert_called_once()
        self.assertTrue(result["tree_termination_confirmed"])
        self.assertTrue(result["exited"])
        job.kernel.CloseHandle.assert_called_once()

    def test_final_assistant_requires_exact_model_and_no_tool(self):
        assistant = {"model": {"providerID": "fixture", "id": "model"}, "content": []}
        self.assertTrue(inference.valid_assistant("response", assistant, 1, "fixture", "model"))
        for value in ({}, {"model": {"providerID": "different", "id": "model"}},
                      {"model": assistant["model"], "content": [{"type": "tool"}]}):
            self.assertFalse(inference.valid_assistant("response", value, 1, "fixture", "model"))

    def test_native_gemini_fixture_rejects_wrong_key_and_openai_envelope(self):
        body, authentication, response = product.relay_contract("gemini")
        self.assertTrue(product.valid_fixture_request("gemini", body, authentication))
        self.assertIn(b'"candidates"', response)
        self.assertFalse(product.valid_fixture_request("gemini", body, {"x-goog-api-key": "wrong"}))
        openai_body = product.relay_contract("responses")[0]
        self.assertFalse(product.valid_fixture_request("gemini", openai_body, authentication))
        self.assertFalse(product.valid_fixture_request("gemini", body, {**authentication, "authorization": "Bearer wrong"}))


if __name__ == "__main__":
    unittest.main()
