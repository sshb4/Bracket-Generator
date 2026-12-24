import tempfile
import unittest
from unittest.mock import patch

import app


class GuestTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        database = patch.multiple(app, DATABASE=folder.name + "/test.db", POSTGRES_URL="", _db_ready=False)
        database.start()
        self.addCleanup(database.stop)
        self.client = app.app.test_client()
        self.assertIn(b"Continue as Guest", self.client.get("/login").data)
        page = self.client.post("/guest", follow_redirects=True)
        self.assertIn(b"Guest Brackets", page.data)
        result = self.client.post("/brackets/create", data={"name": "Cup", "teams": "A\nB"})
        self.assertEqual(result.location, "/brackets/1")

    def test_isolation_and_sharing(self):
        other = app.app.test_client()
        other.post("/guest")
        self.assertNotIn(b"Cup", other.get("/dashboard").data)
        self.assertEqual(other.get("/brackets/1").location, "/dashboard")
        self.assertEqual(other.post("/api/brackets/1/reset").status_code, 403)
        self.assertEqual(self.client.post("/api/brackets/1/invite").status_code, 403)
        link = self.client.post("/api/brackets/1/share", json={}).json["share_url"]
        other.get("/logout")
        other.get(link, follow_redirects=True)
        self.assertIn(b"Copy of Cup", other.post("/guest", follow_redirects=True).data)

    def test_vote_and_register(self):
        vote = {"round_index": 0, "match_index": 0, "team": "A"}
        self.assertEqual(self.client.post("/api/brackets/1/vote", json=vote).json["champion"], "A")
        credentials = dict(username="player", password="test", email="player@example.com")
        self.client.post("/register", data=credentials)
        self.client.get("/logout")
        self.client.post("/login", data=credentials)
        self.assertIn(b"Champion: A", self.client.get("/dashboard").data)
        self.assertIn(b"Invite Voters", self.client.get("/brackets/1").data)


class SoloTests(unittest.TestCase):
    def test_host_without_shared_storage(self):
        with patch.object(app, "ON_VERCEL", True), patch.object(app, "POSTGRES_URL", ""), \
                patch.object(app, "_db_ready", True), patch.object(app, "get_db", side_effect=AssertionError):
            client = app.app.test_client()
            self.assertEqual(client.post("/guest").location, "/play")
            self.assertIn(b"/play/create", client.get("/play").data)
            form = dict(solo_id="a" * 32, name="Cup", seeding_mode="random",
                        teams="A\nB\nC", bye_teams="B")
            page = client.post("/play/create", data=form)
            self.assertIn(b'data-solo="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"', page.data)
            self.assertNotIn(b'id="copy-share"', page.data)
            self.assertEqual(page.data, client.post("/play/create", data=form).data)
