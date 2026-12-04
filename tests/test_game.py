import io
import sqlite3
import tempfile
import time
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from PIL import Image
from werkzeug.security import generate_password_hash

from app import create_app, sanitize


ORIGIN = "http://127.0.0.1"
WRITE = {"Origin": ORIGIN, "X-Natton-Request": "1"}


class NattonTest(unittest.TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(tempfile.TemporaryDirectory())) / "test.sqlite3"
        self.app = create_app(self.path)
        self.browser = self.app.test_client()
        self.staff = self.app.test_client()
        self.send("GET", "/", client=self.browser)
        self.send("GET", "/admin", client=self.staff)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("INSERT INTO admin_account VALUES(1,?)", (generate_password_hash("staff-test-password"),))

    def send(self, method, url, client=None, **kwargs):
        if client is None:
            client = self.browser
        return client.open(url, method=method, base_url=ORIGIN, headers=WRITE, **kwargs)

    def seed(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            for index in range(10):
                image = io.BytesIO()
                Image.new("RGB", (30, 30), (index * 25, 100, 200)).save(image, "PNG")
                content, width, height = sanitize(image.getvalue())
                asset = db.execute("INSERT INTO image_assets(content,width,height,digest) VALUES(?,?,?,?)",
                                   (content, width, height, str(index))).lastrowid
                db.execute("INSERT INTO images(asset,filename,label) VALUES(?,?,?)",
                           (asset, "secret-label.png", "real" if index % 2 else "ai"))

    def start(self, nickname="First"):
        response = self.send("POST", "/api/runs", json={"nickname": nickname})
        self.assertEqual(response.status_code, 201)
        return response.json

    def play(self, state, correct=True):
        token = state["token"]
        response = self.send("GET", f"/api/rounds/{token}/image")
        self.assertEqual(response.mimetype, "image/webp")
        self.assertNotIn(b"secret-label", response.data)
        with closing(sqlite3.connect(self.path)) as db, db:
            label = db.execute("SELECT label FROM rounds WHERE token=?", (token,)).fetchone()[0]
        choice = label if correct else ("real" if label == "ai" else "ai")
        return self.send("POST", f"/api/rounds/{token}/answer", json={"choice": choice})

    def test_perfect_run_unique_images_and_duplicate_answers(self):
        self.seed()
        state = self.start()
        self.assertNotIn("label", state)
        first_token = state["token"]
        for expected in range(1, 11):
            response = self.play(state)
            self.assertEqual(response.status_code, 200)
            state = response.json
            self.assertEqual(state.get("result", state)["score"], 10 * expected)
        self.assertEqual(state["reason"], "complete")
        response = self.send("POST", f"/api/rounds/{first_token}/answer", json={"choice": "ai"})
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json["result"]["score"], 100)
        with closing(sqlite3.connect(self.path)) as db, db:
            self.assertEqual(db.execute("SELECT COUNT(DISTINCT image) FROM rounds").fetchone()[0], 10)

    def test_wrong_answer_and_normalized_nickname(self):
        self.seed()
        state = self.start("Ada")
        finished = self.play(state, correct=False).json
        self.assertEqual(finished["reason"], "incorrect")
        self.assertEqual(finished["result"]["score"], 0)
        duplicate = self.send("POST", "/api/runs", json={"nickname": " aDa "})
        self.assertEqual(duplicate.status_code, 409)
        self.assertEqual(self.send("GET", "/api/leaderboard").json[0]["nickname"], "Ada")

    def test_timeout_recovery_and_private_round(self):
        self.seed()
        state = self.start()
        url = f"/api/rounds/{state['token']}/image"
        other = self.app.test_client()
        self.assertEqual(self.send("GET", url, client=other).status_code, 404)
        self.assertEqual(self.send("GET", url).status_code, 200)
        active = self.send("GET", "/api/run").json
        self.assertEqual(active["duration"], 15)
        self.send("GET", url)
        self.assertEqual(self.send("GET", "/api/run").json["deadline"], active["deadline"])
        with patch("app.time.time", return_value=active["deadline"]):
            self.app.recover_runs()
            recovered = self.send("GET", "/api/run").json
        self.assertEqual(recovered["reason"], "timeout")
        self.assertEqual(len(self.send("GET", "/api/leaderboard").json), 1)

    def test_cutoff_ties_moderation_and_csv(self):
        now = time.time()
        with closing(sqlite3.connect(self.path)) as db, db:
            for count in [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1, 0]:
                index = db.execute("SELECT COUNT(*) FROM runs").fetchone()[0]
                name = f"=Visitor{index}"
                db.execute("""INSERT INTO runs(browser,nickname,normalized,seconds,started,ended,correct,reason)
                              VALUES(?,?,?,?,?,?,?,'complete')""", ("station", name, name, 15, now, now + index, count))
        board = self.send("GET", "/api/leaderboard").json
        self.assertEqual(len(board), 11)
        self.assertEqual([row["rank"] for row in board[-2:]], [10, 10])
        self.assertEqual(self.send("GET", "/api/admin/results").status_code, 401)
        self.assertEqual(self.send("POST", "/api/admin/login", client=self.staff,
                                   json={"password": "staff-test-password"}).status_code, 200)
        self.send("PATCH", f"/api/admin/results/{board[0]['id']}", client=self.staff, json={"hidden": True})
        self.assertNotEqual(self.send("GET", "/api/leaderboard").json[0]["id"], board[0]["id"])
        self.assertIn(b"'=Visitor0", self.send("GET", "/api/admin/results.csv", client=self.staff).data)

    def test_upload_validation_and_metadata_stripping(self):
        self.send("POST", "/api/admin/login", client=self.staff, json={"password": "staff-test-password"})
        data = io.BytesIO()
        source = Image.new("RGB", (60, 45), "blue")
        exif = Image.Exif()
        exif[270] = "AI label"
        source.save(data, "JPEG", exif=exif)
        data.seek(0)
        response = self.send("POST", "/api/admin/images", client=self.staff, data={
            "image": [(data, "AI.jpg"), (io.BytesIO(b"bad"), "bad.jpg")],
            "label": ["ai", "real"], "category": ["", ""],
        })
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json["results"][0]["active"])
        self.assertIn("error", response.json["results"][1])
        library = self.send("GET", "/api/admin/library", client=self.staff).json
        image_id = library["images"][0]["id"]
        preview = self.send("GET", f"/api/admin/images/{image_id}/preview", client=self.staff)
        with Image.open(io.BytesIO(preview.data)) as image:
            self.assertFalse(image.getexif())
        self.assertEqual(self.send("GET", f"/api/admin/images/{image_id}/preview").status_code, 401)
