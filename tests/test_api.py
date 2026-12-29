import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

import api
from utils.search import CATALOG, ManualIndex


class SimulatorTests(unittest.TestCase):
    def setUp(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        database = patch.multiple(api.accounts, DB=Path(directory.name) / "test.db", POSTGRES_URL="")
        database.start()
        self.addCleanup(database.stop)
        api.accounts.initialize()
        self.client = TestClient(api.app, headers={"X-EV-Request": "1"})
        self.credentials = {"email": "test@example.test", "password": "test only passphrase"}
        response = self.client.post("/api/auth/register", json=self.credentials)
        self.assertEqual(response.status_code, 201)
        self.assertIn("httponly", response.headers["set-cookie"].lower())
        overrides = patch.multiple(api, KEY="", OLLAMA="", MANUAL_INDEX=None)
        overrides.start()
        self.addCleanup(overrides.stop)

    def ask(self, query, **options):
        response = self.client.post("/api/diagnose", json={"query": query, **options})
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_catalog(self):
        self.assertEqual(len(CATALOG), 12)
        for row in CATALOG:
            result = self.ask(row["id"].lower().replace("_", "-"))
            self.assertIn(row["title"], result["answer"])
            self.assertEqual(result["sources"], ["Simulator · " + row["id"]])
            self.assertFalse(result["db_used"])

    def test_unknown(self):
        for query in ("can you help", "BMS_900", "P1999", "unknown"):
            self.assertFalse(self.ask(query)["sources"])

    def test_keywords(self):
        self.assertIn("MOT_002", self.ask("motor overheating")["answer"])

    def test_validation(self):
        for payload in ({"query": "  "}, {"query": "a", "mode": "bad"}, {"query": "a", "k": 21}):
            self.assertIn(self.client.post("/api/diagnose", json=payload).status_code, (400, 422))

    def test_manual(self):
        self.assertEqual(self.client.get("/api/documents/manuals.pdf").status_code, 404)
        index = ManualIndex([(1, "battery"), (2, "P0123 sample motor"), (3, "motor sample")])
        with patch.object(api, "MANUAL_INDEX", index):
            self.assertEqual(self.ask("P0123")["sources"], ["manuals.pdf (Page 2)"])
            self.assertTrue(self.ask("motor", k=1)["db_used"])
            self.assertEqual(len(self.ask("motor", k=1)["sources"]), 1)
            self.assertFalse(self.ask("P0999 motor")["db_used"])

    @patch.object(api, "KEY", "test")
    @patch.object(api.httpx, "post")
    def test_modes(self, post):
        self.assertEqual(self.ask("CAN_001", mode="offline")["mode"], "offline")
        post.assert_not_called()
        post.return_value.json.return_value = {"candidates": [{"content": {"parts": [{"text": "OK"}]}}]}
        self.assertEqual(self.ask("CAN_001")["mode"], "online")
        post.side_effect = TimeoutError()
        result = self.ask("CHG_002")
        self.assertEqual(result["mode"], "offline")
        self.assertIn("Pilot Signal", result["answer"])

    @patch.object(api, "OLLAMA", "demo")
    @patch.object(api.httpx, "post")
    def test_ollama(self, post):
        post.return_value.json.return_value = {"response": "Test answer"}
        self.assertEqual(self.ask("BMS_001")["model"], "demo")
        self.assertIn("127.0.0.1", post.call_args.args[0])

    def test_telemetry(self):
        data = self.client.get("/api/telemetry").json()
        self.assertEqual(len(data["history"]["soc"]), 20)
        active = [item for item in data["alerts"] if item["severity"] != "info"]
        self.assertEqual(len(active), data["dtc_count"])
        for item in active:
            self.assertIn(item["id"], {row["id"] for row in CATALOG})

    def test_pdf_ingestion(self):
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from pypdf import PdfWriter
        from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
        from utils.search import load_manual

        with TemporaryDirectory() as directory:
            path = Path(directory) / "sample.pdf"
            writer = PdfWriter()
            writer.add_blank_page(300, 300)
            page = writer.add_blank_page(300, 300)
            font = DictionaryObject({
                NameObject("/Type"): NameObject("/Font"),
                NameObject("/Subtype"): NameObject("/Type1"),
                NameObject("/BaseFont"): NameObject("/Helvetica"),
            })
            page["/Resources"][NameObject("/Font")] = DictionaryObject({NameObject("/F1"): font})
            stream = DecodedStreamObject()
            stream.set_data(b"BT /F1 12 Tf 10 200 Td (P0123 simulator test) Tj ET")
            page[NameObject("/Contents")] = writer._add_object(stream)
            writer.write(path)
            index = load_manual(path)
            with patch.multiple(api, MANUAL_INDEX=index, MANUAL=path):
                self.assertEqual(self.ask("P0123")["sources"], ["manuals.pdf (Page 2)"])
                self.assertEqual(self.client.get("/api/documents/manuals.pdf").content, path.read_bytes())

    def test_expanded_codes(self):
        self.assertEqual(len(api.OBD), 9533)
        for code in ("ENC_001", "enc-001", "ENC 001", "enc001"):
            answer = self.ask(code)["answer"]
            self.assertIn("motor encoder", answer)
            self.assertIn("unverified", answer)
        for code in ("P0A80", "P0123", "C0035", "U0100", "P0300"):
            self.assertIn("OBDex", self.ask(code)["model"])
        self.assertIn("manufacturer", self.ask("XYZ_98")["answer"])
        result = self.ask("P0A80, ENC_001, CHG_002 and U0100:87")
        for term in ("P0A80", "motor encoder", "Pilot Signal", "U0100:87"):
            self.assertIn(term, result["answer"])

    def test_account_isolation(self):
        self.ask("ENC_001")
        other = TestClient(api.app, headers={"X-EV-Request": "1"})
        for path in ("/api/telemetry", "/api/history", "/api/codes?q=p0", "/api/documents/manuals.pdf"):
            self.assertEqual(other.get(path).status_code, 401)
        self.assertEqual(other.post("/api/diagnose", json={"query":"P0300"}).status_code, 401)
        self.assertEqual(other.post("/api/auth/register", json=self.credentials).status_code, 409)
        other.post("/api/auth/register", json={**self.credentials, "email":"other@example.test"})
        self.assertEqual(other.get("/api/history").json(), [])
        self.assertEqual(self.client.get("/api/history").json()[0]["query"], "ENC_001")
        self.client.delete("/api/history")
        self.assertEqual(self.client.get("/api/history").json(), [])

    def test_password_and_logout(self):
        self.assertEqual(self.client.post("/api/auth/logout").status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        wrong = {**self.credentials, "password":"different test password"}
        self.assertEqual(self.client.post("/api/auth/login", json=wrong).status_code, 401)
        self.assertEqual(self.client.post("/api/auth/login", json=self.credentials).status_code, 200)
        self.assertEqual(self.client.post("/api/auth/password", json={
            "current": self.credentials["password"], "password": wrong["password"]}).status_code, 200)
        self.client.post("/api/auth/logout")
        self.assertEqual(self.client.post("/api/auth/login", json=self.credentials).status_code, 401)
        self.assertEqual(self.client.post("/api/auth/login", json=wrong).status_code, 200)

    def test_request_protection(self):
        client = TestClient(api.app)
        self.assertEqual(client.post("/api/auth/logout").status_code, 403)
        self.assertEqual(self.client.post("/api/auth/register", json={
            "email":"short@example.test","password":"short"}).status_code, 422)
