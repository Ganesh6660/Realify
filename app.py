import csv
import getpass
import hashlib
import io
import os
import random
import re
import secrets
import sqlite3
import threading
import time
import unicodedata
import warnings
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from flask import Flask, Response, abort, g, jsonify, render_template, request
from PIL import Image, ImageOps
from werkzeug.security import check_password_hash, generate_password_hash

ROOT = Path(__file__).resolve().parent
LOCAL_ZONE = ZoneInfo("Asia/Kolkata")
LABELS = {"ai", "real"}
RNG = random.SystemRandom()
Image.MAX_IMAGE_PIXELS = 25_000_000


def create_app(database=None):
    app = Flask(__name__)
    path = Path(database or os.environ.get("NATTON_DB") or
                Path(os.environ.get("LOCALAPPDATA", Path.home())) / "Natton" / "natton.sqlite3")
    minimum = int(os.environ.get("NATTON_MIN_IMAGES_PER_LABEL", "5"))
    if not 1 <= minimum <= 250:
        raise ValueError("NATTON_MIN_IMAGES_PER_LABEL must be between 1 and 250")
    path.parent.mkdir(parents=True, exist_ok=True)
    app.config.update(DATABASE=path, MAX_CONTENT_LENGTH=212 * 1024 * 1024,
                      MAX_FORM_PARTS=100)

    @contextmanager
    def connect(write=False):
        db = sqlite3.connect(path, timeout=5)
        db.row_factory = sqlite3.Row
        try:
            db.execute("PRAGMA foreign_keys=ON")
            if write:
                db.execute("BEGIN IMMEDIATE")
            with db:
                yield db
        finally:
            db.close()

    with connect() as db:
        db.execute("PRAGMA journal_mode=WAL")
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if version == 0:
            db.executescript("BEGIN IMMEDIATE;\n" + (ROOT / "schema.sql").read_text() + "\nCOMMIT;")
        elif version != 1:
            raise RuntimeError("Unsupported Natton database version")

    def finish(db, run, ended, reason):
        db.execute("UPDATE runs SET ended=?,reason=? WHERE id=? AND ended IS NULL", (ended, reason, run))
        db.execute("UPDATE rounds SET asset=NULL WHERE run=?", (run,))
        reclaim(db)

    def reclaim(db):
        db.execute("""DELETE FROM image_assets WHERE id NOT IN (SELECT asset FROM images)
                      AND id NOT IN (SELECT asset FROM rounds WHERE asset IS NOT NULL)""")

    def expire(db, now):
        expired = db.execute("""SELECT rounds.token, rounds.run, rounds.deadline FROM rounds
                              JOIN runs ON runs.id=rounds.run WHERE runs.ended IS NULL
                              AND rounds.outcome IS NULL AND rounds.deadline<=?""", (now,)).fetchall()
        for row in expired:
            db.execute("UPDATE rounds SET outcome='timeout' WHERE token=?", (row["token"],))
            finish(db, row["run"], row["deadline"], "timeout")

    def recover():
        with connect(write=True) as db:
            expire(db, time.time())

    def run_state(db):
        run = db.execute("SELECT * FROM runs WHERE browser=? ORDER BY id DESC LIMIT 1", (g.browser,)).fetchone()
        if run is None:
            return {"state": "idle"}
        result = summary(run)
        if run["ended"] is not None:
            return {"state": "finished", "result": result, "reason": run["reason"]}
        round_ = db.execute("""SELECT token,deadline FROM rounds WHERE run=? AND outcome IS NULL
                             ORDER BY position LIMIT 1""", (run["id"],)).fetchone()
        return {"state": "playing", "score": result["score"], "token": round_["token"],
                "deadline": round_["deadline"], "now": time.time(), "duration": run["seconds"]}

    def summary(row):
        return {"id": row["id"], "nickname": row["nickname"], "score": row["correct"] * 10,
                "correct": row["correct"], "completed": datetime.fromtimestamp(row["ended"], timezone.utc)
                .astimezone(LOCAL_ZONE).strftime("%d %b %Y, %I:%M %p") if row["ended"] is not None else None}

    @app.before_request
    def guard():
        if not re.fullmatch(r"127\.0\.0\.1(?::\d{1,5})?", request.host):
            abort(403)
        g.received = time.time()
        browser = request.cookies.get("natton_browser", "")
        g.new_browser = not re.fullmatch(r"[A-Za-z0-9_-]{43}", browser)
        g.browser = secrets.token_urlsafe(32) if g.new_browser else browser
        if request.method in {"POST", "PATCH", "DELETE"}:
            if request.headers.get("Origin") != request.host_url.rstrip("/") or request.headers.get("X-Natton-Request") != "1":
                abort(403)

    @app.after_request
    def headers(response):
        if g.get("new_browser"):
            response.set_cookie("natton_browser", g.browser, max_age=604800, httponly=True, samesite="Strict")
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Content-Security-Policy"] = "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    @app.errorhandler(413)
    def too_large(error):
        return jsonify(error="The upload exceeds the size limit."), 413

    @app.get("/")
    def index():
        return render_template("index.html", admin=False, logo=os.environ.get("NATTON_LOGO"))

    @app.get("/admin")
    def admin():
        return render_template("index.html", admin=True, logo=os.environ.get("NATTON_LOGO"))

    @app.get("/api/run")
    def current():
        with connect(write=True) as db:
            expire(db, time.time())
            return jsonify(run_state(db))

    @app.post("/api/runs")
    def start():
        nickname = json_body().get("nickname")
        if not isinstance(nickname, str):
            return jsonify(error="Enter a nickname."), 400
        nickname = nickname.strip()
        if not 1 <= len(nickname) <= 24 or any(unicodedata.category(c).startswith("C") for c in nickname):
            return jsonify(error="Enter a nickname of 1 to 24 characters."), 400
        key = unicodedata.normalize("NFKC", nickname).casefold().strip()
        with connect(write=True) as db:
            now = time.time()
            expire(db, now)
            state = run_state(db)
            if state["state"] == "playing":
                return jsonify(state)
            if db.execute("SELECT 1 FROM runs WHERE normalized=?", (key,)).fetchone():
                return jsonify(error="That name is taken. Choose another one."), 409
            previous = db.execute("SELECT MAX(started) FROM runs WHERE browser=?", (g.browser,)).fetchone()[0]
            if previous is not None and now - previous < 0.75:
                return jsonify(error="Wait a moment and try again."), 429
            pools = {label: db.execute("SELECT * FROM images WHERE active=1 AND label=?", (label,)).fetchall()
                     for label in sorted(LABELS)}
            if min(map(len, pools.values())) < minimum:
                return jsonify(error="The game is unavailable. Please ask a staff member."), 409
            seconds = db.execute("SELECT seconds FROM settings").fetchone()[0]
            run = db.execute("INSERT INTO runs(browser,nickname,normalized,seconds,started) VALUES(?,?,?,?,?)",
                             (g.browser, nickname, key, seconds, now)).lastrowid
            for position, image in enumerate(shuffle(pools)):
                db.execute("INSERT INTO rounds(token,run,position,image,asset,label) VALUES(?,?,?,?,?,?)",
                           (secrets.token_urlsafe(24), run, position, image["id"], image["asset"], image["label"]))
            return jsonify(run_state(db)), 201

    def active_round(db, token):
        return db.execute("""SELECT rounds.*,runs.seconds FROM rounds JOIN runs ON runs.id=rounds.run
                            WHERE rounds.token=? AND runs.browser=? AND runs.ended IS NULL
                            AND rounds.outcome IS NULL AND rounds.position=(SELECT MIN(position)
                            FROM rounds AS rest WHERE rest.run=rounds.run AND rest.outcome IS NULL)""",
                          (token, g.browser)).fetchone()

    @app.get("/api/rounds/<token>/image")
    def round_image(token):
        with connect(write=True) as db:
            expire(db, time.time())
            row = active_round(db, token)
            if row is None:
                abort(404)
            asset = db.execute("SELECT content FROM image_assets WHERE id=?", (row["asset"],)).fetchone()
            if asset is None:
                finish(db, row["run"], time.time(), "image_error")
                return jsonify(error="The image could not load. Please ask a staff member."), 503
            if row["deadline"] is None:
                db.execute("UPDATE rounds SET deadline=? WHERE token=?", (time.time() + row["seconds"], token))
            return Response(asset["content"], mimetype="image/webp")

    @app.post("/api/rounds/<token>/answer")
    def answer(token):
        choice = json_body().get("choice")
        if choice not in ("ai", "real"):
            return jsonify(error="Choose AI-generated or real."), 400
        with connect(write=True) as db:
            expire(db, g.received)
            row = active_round(db, token)
            if row is None or row["deadline"] is None:
                return jsonify(run_state(db)), 409
            correct = choice == row["label"]
            db.execute("UPDATE rounds SET choice=?,outcome=? WHERE token=?",
                       (choice, "correct" if correct else "incorrect", token))
            if correct:
                db.execute("UPDATE runs SET correct=correct+1 WHERE id=?", (row["run"],))
                if not db.execute("SELECT 1 FROM rounds WHERE run=? AND outcome IS NULL", (row["run"],)).fetchone():
                    finish(db, row["run"], g.received, "complete")
            else:
                finish(db, row["run"], g.received, "incorrect")
            return jsonify(run_state(db))

    def ranked(db):
        return db.execute("""SELECT *, RANK() OVER (ORDER BY correct DESC) AS rank FROM runs
                            WHERE ended IS NOT NULL AND hidden=0 ORDER BY correct DESC,ended,id""").fetchall()

    @app.get("/api/leaderboard")
    def leaderboard():
        with connect() as db:
            return jsonify([dict(summary(row), rank=row["rank"]) for row in ranked(db) if row["rank"] <= 10])

    attempts = {}
    sign_in_lock = threading.Lock()

    @app.post("/api/admin/login")
    def login():
        password = json_body().get("password", "")
        if not isinstance(password, str) or len(password) > 256:
            abort(400)
        with sign_in_lock, connect() as db:
            now = time.time()
            recent = [attempt for attempt in attempts.get("station", []) if now - attempt < 60]
            if len(recent) >= 8:
                return jsonify(error="Too many attempts. Try again in a minute."), 429
            account = db.execute("SELECT password_hash FROM admin_account").fetchone()
            if not account or not check_password_hash(account["password_hash"], password):
                attempts["station"] = recent + [now]
                return jsonify(error="Incorrect password or admin setup is incomplete."), 401
            attempts.clear()
        token = secrets.token_urlsafe(32)
        with connect(write=True) as db:
            db.execute("DELETE FROM admin_sessions WHERE expires<=?", (now,))
            db.execute("INSERT INTO admin_sessions VALUES(?,?)", (token_digest(token), now + 3600))
        response = jsonify(ok=True)
        response.set_cookie("natton_admin", token, httponly=True, samesite="Strict", max_age=3600)
        return response

    @app.before_request
    def admin_auth():
        if not request.path.startswith("/api/admin/") or request.endpoint == "login":
            return
        g.admin_token = token_digest(request.cookies.get("natton_admin", ""))
        with connect() as db:
            if not db.execute("SELECT 1 FROM admin_sessions WHERE token=? AND expires>?",
                              (g.admin_token, time.time())).fetchone():
                abort(401)

    @app.post("/api/admin/logout")
    def logout():
        with connect(write=True) as db:
            db.execute("DELETE FROM admin_sessions WHERE token=?", (g.admin_token,))
        response = jsonify(ok=True)
        response.delete_cookie("natton_admin")
        return response

    @app.get("/api/admin/library")
    def library():
        search = request.args.get("q", "").casefold()
        label = request.args.get("label", "")
        category = request.args.get("category", "")
        status = request.args.get("status", "")
        with connect() as db:
            images = db.execute("""SELECT images.*,categories.name AS category_name FROM images
                                 LEFT JOIN categories ON categories.id=images.category ORDER BY images.id DESC""").fetchall()
            categories = db.execute("SELECT * FROM categories ORDER BY name").fetchall()
            counts = {kind: {"active": sum(row["active"] == 1 and row["label"] == kind for row in images),
                             "total": sum(row["label"] == kind for row in images)} for kind in LABELS}
            filtered = [dict(row) for row in images
                        if (not label or row["label"] == label)
                        and (not category or str(row["category"]) == category)
                        and (not status or str(row["active"]) == status)
                        and (search in row["filename"].casefold() or search in (row["category_name"] or "").casefold())]
            return jsonify(images=filtered, categories=[dict(row) for row in categories], counts=counts, minimum=minimum)

    @app.post("/api/admin/categories")
    def create_category():
        name = json_body().get("name", "")
        if not isinstance(name, str) or not 1 <= len(name.strip()) <= 40:
            return jsonify(error="Enter a category name of 1 to 40 characters."), 400
        try:
            with connect(write=True) as db:
                db.execute("INSERT INTO categories(name) VALUES(?)", (name.strip(),))
        except sqlite3.IntegrityError:
            return jsonify(error="That category already exists."), 409
        return jsonify(ok=True), 201

    @app.post("/api/admin/images")
    def upload():
        files = request.files.getlist("image")
        labels = request.form.getlist("label")
        categories = request.form.getlist("category")
        if not 1 <= len(files) <= 20 or len(files) != len(labels) or len(files) != len(categories):
            return jsonify(error="Select 1 to 20 images and label each one."), 400
        results = []
        for file, label, category in zip(files, labels, categories):
            filename = re.split(r"[/\\]", file.filename or "Image")[-1][:250]
            try:
                if label not in LABELS:
                    raise ValueError("Choose a label.")
                content, width, height = sanitize(file.stream.read(10_000_001))
                digest = hashlib.sha256(content).hexdigest()
                with connect(write=True) as db:
                    category_id = checked_category(db, category)
                    existing = db.execute("SELECT id FROM image_assets WHERE digest=?", (digest,)).fetchone()
                    if existing and db.execute("SELECT 1 FROM images WHERE asset=?", (existing["id"],)).fetchone():
                        raise ValueError("This image is already in the library.")
                    asset = existing["id"] if existing else db.execute(
                        "INSERT INTO image_assets(content,width,height,digest) VALUES(?,?,?,?)",
                        (content, width, height, digest)).lastrowid
                    active = int(db.execute("SELECT COUNT(*) FROM images WHERE active=1").fetchone()[0] < 500)
                    db.execute("INSERT INTO images(asset,filename,label,category,active) VALUES(?,?,?,?,?)",
                               (asset, filename, label, category_id, active))
                results.append({"filename": filename, "active": bool(active)})
            except ValueError as error:
                results.append({"filename": filename, "error": str(error)})
        return jsonify(results=results)

    @app.get("/api/admin/images/<int:image_id>/preview")
    def preview(image_id):
        with connect() as db:
            asset = db.execute("""SELECT content FROM image_assets JOIN images ON images.asset=image_assets.id
                                WHERE images.id=?""", (image_id,)).fetchone()
            if asset is None:
                abort(404)
            return Response(asset["content"], mimetype="image/webp")

    @app.route("/api/admin/images/<int:image_id>", methods=["PATCH", "DELETE"])
    def edit_image(image_id):
        with connect(write=True) as db:
            row = db.execute("SELECT * FROM images WHERE id=?", (image_id,)).fetchone()
            if row is None:
                abort(404)
            if request.method == "DELETE":
                db.execute("DELETE FROM images WHERE id=?", (image_id,))
                reclaim(db)
            else:
                data = json_body()
                label, active = data.get("label"), data.get("active")
                if label not in ("ai", "real") or type(active) is not bool:
                    return jsonify(error="Select a label and activation status."), 400
                try:
                    category = checked_category(db, data.get("category"))
                except ValueError as error:
                    return jsonify(error=str(error)), 400
                if active and not row["active"] and db.execute(
                        "SELECT COUNT(*) FROM images WHERE active=1").fetchone()[0] >= 500:
                    return jsonify(error="The library already has 500 active images."), 409
                db.execute("UPDATE images SET label=?,category=?,active=? WHERE id=?", (label, category, active, image_id))
        return jsonify(ok=True)

    @app.route("/api/admin/settings", methods=["GET", "POST"])
    def settings():
        with connect(write=request.method == "POST") as db:
            if request.method == "POST":
                seconds = json_body().get("seconds")
                if type(seconds) is not int or not 5 <= seconds <= 60:
                    return jsonify(error="Enter a whole number from 5 to 60."), 400
                db.execute("UPDATE settings SET seconds=?", (seconds,))
            return jsonify(seconds=db.execute("SELECT seconds FROM settings").fetchone()[0])

    @app.get("/api/admin/results")
    def results():
        with connect() as db:
            rows = db.execute("SELECT * FROM runs WHERE ended IS NOT NULL ORDER BY ended DESC,id DESC").fetchall()
            return jsonify([dict(summary(row), hidden=bool(row["hidden"]), reason=row["reason"]) for row in rows])

    @app.patch("/api/admin/results/<int:run_id>")
    def moderate(run_id):
        hidden = json_body().get("hidden")
        if type(hidden) is not bool:
            abort(400)
        with connect(write=True) as db:
            if not db.execute("UPDATE runs SET hidden=? WHERE id=? AND ended IS NOT NULL", (hidden, run_id)).rowcount:
                abort(404)
        return jsonify(ok=True)

    @app.get("/api/admin/results.csv")
    def export():
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["Nickname", "Score", "Correct", "Completed (Asia/Kolkata)", "End reason", "Hidden"])
        with connect() as db:
            for row in db.execute("SELECT * FROM runs WHERE ended IS NOT NULL ORDER BY ended,id"):
                result = summary(row)
                name = result["nickname"]
                if unicodedata.normalize("NFKC", name).startswith(("=", "+", "-", "@")):
                    name = "'" + name
                writer.writerow([name, result["score"], result["correct"], result["completed"], row["reason"], bool(row["hidden"])])
        return Response("\ufeff" + output.getvalue(), mimetype="text/csv",
                        headers={"Content-Disposition": "attachment; filename=natton-results.csv"})

    @app.cli.command("set-password")
    def set_password():
        password = getpass.getpass("New Natton admin password (12 characters minimum): ")
        if not 12 <= len(password) <= 256 or password != getpass.getpass("Confirm password: "):
            raise SystemExit("Password requirements or confirmation failed.")
        with connect(write=True) as db:
            db.execute("""INSERT INTO admin_account VALUES(1,?) ON CONFLICT(id)
                       DO UPDATE SET password_hash=excluded.password_hash""", (generate_password_hash(password),))
            db.execute("DELETE FROM admin_sessions")
        print("Admin password saved.")

    @app.cli.command("backup")
    def backup():
        directory = path.parent / "backups"
        directory.mkdir(exist_ok=True)
        target = directory / datetime.now().strftime("natton-%Y%m%d-%H%M%S-%f.sqlite3")
        with connect() as db, closing(sqlite3.connect(target)) as copy:
            db.backup(copy)

        print(target)

    def sweep():
        while True:
            time.sleep(0.5)
            try:
                recover()
            except sqlite3.Error:
                app.logger.exception("Could not check expired games")

    app.recover_runs = recover
    app.start_sweeper = lambda: threading.Thread(target=sweep, daemon=True).start()
    return app


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400)
    return data


def token_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def checked_category(db, category):
    if category in (None, ""):
        return None
    if not isinstance(category, (str, int)) or not str(category).isascii() or not str(category).isdecimal() or len(str(category)) > 10:
        raise ValueError("Choose an existing category.")
    if not db.execute("SELECT 1 FROM categories WHERE id=?", (int(category),)).fetchone():
        raise ValueError("Choose an existing category.")
    return int(category)


def sanitize(content):
    if len(content) > 10_000_000:
        raise ValueError("Image exceeds 10 MB.")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(content), formats=["JPEG", "PNG", "WEBP"]) as source:
                if getattr(source, "n_frames", 1) != 1:
                    raise ValueError("Upload a still image.")
                image = ImageOps.exif_transpose(source).convert("RGB")
                image.thumbnail((1920, 1200), Image.Resampling.LANCZOS)
                image.info.clear()
                output = io.BytesIO()
                image.save(output, "WEBP", quality=88)
                return output.getvalue(), image.width, image.height
    except (OSError, Image.DecompressionBombWarning, Image.DecompressionBombError):
        raise ValueError("Upload a valid JPEG, PNG, or WebP within the pixel limit.") from None


def shuffle(pools):
    counts = dict.fromkeys(pools, 0)
    for pool in pools.values():
        RNG.shuffle(pool)
    while any(pools.values()):
        if not pools["real"]:
            label = "ai"
        elif not pools["ai"]:
            label = "real"
        else:
            ai_probability = 0.65 if counts["ai"] < counts["real"] else 0.35
            if counts["ai"] == counts["real"]:
                ai_probability = 0.5
            label = "ai" if RNG.random() < ai_probability else "real"
        counts[label] += 1
        yield pools[label].pop()


if __name__ == "__main__":
    from waitress import serve

    app = create_app()
    app.recover_runs()
    app.start_sweeper()
    print("NATTON: http://127.0.0.1:8765", flush=True)
    serve(app, host="127.0.0.1", port=8765, max_request_body_size=app.config["MAX_CONTENT_LENGTH"])
