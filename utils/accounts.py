"""Account and session storage for the local dashboard."""
import hashlib
import os
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api")
DB = Path(os.getenv("EV_ACCOUNT_DB", Path(__file__).resolve().parents[1] / "accounts.sqlite3"))
POSTGRES_URL = os.getenv("EV_DATABASE_URL", "")
COOKIE = "ev_session"
TTL = 12 * 3600


class Postgres:
    """Translate the parameter markers in our static SQLite queries for psycopg."""
    def __init__(self, db):
        self.db = db

    def execute(self, sql, params=()):
        return self.db.execute(sql.replace("?", "%s"), params)

    def executescript(self, sql):
        self.db.execute(sql.replace("id INTEGER PRIMARY KEY", "id SERIAL PRIMARY KEY")
                        .replace(" BLOB", " BYTEA").replace(" REAL", " DOUBLE PRECISION"))


@contextmanager
def connection():
    if POSTGRES_URL:
        import psycopg
        from psycopg.rows import dict_row
        with psycopg.connect(POSTGRES_URL, row_factory=dict_row, connect_timeout=10) as db:
            yield Postgres(db)
        return
    if os.getenv("RENDER") or os.getenv("VERCEL"):
        raise RuntimeError("Hosted deployments require EV_DATABASE_URL.")
    db = sqlite3.connect(DB, timeout=10)
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize():
    with connection() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS users(
                id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, salt BLOB, digest BLOB);
            CREATE TABLE IF NOT EXISTS sessions(
                token TEXT PRIMARY KEY, user_id INTEGER, expires REAL);
            CREATE TABLE IF NOT EXISTS history(
                id INTEGER PRIMARY KEY, user_id INTEGER, query TEXT, result TEXT);
            CREATE INDEX IF NOT EXISTS by_user ON history(user_id, id);
            CREATE TABLE IF NOT EXISTS attempts(client TEXT, at REAL);
        """)


def password_digest(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=3, maxmem=64*1024**2)


def token_hash(value):
    return hashlib.sha256(value.encode()).hexdigest()


def current_user(request: Request):
    with connection() as db:
        user = db.execute("""SELECT id,email FROM users JOIN sessions ON users.id=sessions.user_id
                             WHERE token=? AND expires>?""",
                          (token_hash(request.cookies.get(COOKIE, "")), time.time())).fetchone()
    if not user:
        raise HTTPException(401, "Sign in to continue.")
    return dict(user)


def issue_session(db, user, response):
    token = secrets.token_urlsafe(32)
    db.execute("DELETE FROM sessions WHERE expires<=?", (time.time(),))
    db.execute("INSERT INTO sessions VALUES (?,?,?)", (token_hash(token), user["id"], time.time()+TTL))
    response.set_cookie(COOKIE, token, max_age=TTL, httponly=True, samesite="strict",
                        secure=os.getenv("COOKIE_SECURE") == "1")
    return {"id": user["id"], "email": user["email"]}


def throttle(request: Request):
    with connection() as db:
        now = time.time()
        client = request.client.host if request.client else "local"
        db.execute("DELETE FROM attempts WHERE at<?", (now-60,))
        if db.execute("SELECT count(*) AS total FROM attempts WHERE client=?", (client,)).fetchone()["total"] >= 15:
            raise HTTPException(429, "Too many attempts. Try again in one minute.")
        db.execute("INSERT INTO attempts VALUES (?,?)", (client, now))


class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=12, max_length=256)


@router.post("/auth/register", dependencies=[Depends(throttle)], status_code=201)
def register(data: Credentials, response: Response):
    email = data.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(422, "Enter a valid email address.")
    salt = secrets.token_bytes(16)
    digest = password_digest(data.password, salt)
    with connection() as db:
        row = db.execute("INSERT INTO users(email,salt,digest) VALUES(?,?,?) "
                         "ON CONFLICT(email) DO NOTHING RETURNING id",
                         (email, salt, digest)).fetchone()
        if row is None:
            raise HTTPException(409, "Email already registered. Sign in instead.")
        uid = row["id"]
        return issue_session(db, {"id": uid, "email": email}, response)


@router.post("/auth/login", dependencies=[Depends(throttle)])
def login(data: Credentials, response: Response):
    with connection() as db:
        user = db.execute("SELECT * FROM users WHERE email=?", (data.email.strip().lower(),)).fetchone()
        candidate = password_digest(data.password, user["salt"] if user else bytes(16))
        if not user or not secrets.compare_digest(candidate, user["digest"]):
            raise HTTPException(401, "Incorrect email or password.")
        return issue_session(db, user, response)


@router.post("/auth/logout")
def logout(request: Request, response: Response):
    with connection() as db:
        db.execute("DELETE FROM sessions WHERE token=?", (token_hash(request.cookies.get(COOKIE, "")),))
    response.delete_cookie(COOKIE, httponly=True, samesite="strict")
    return {"ok": True}


class PasswordChange(BaseModel):
    current: str = Field(max_length=256)
    password: str = Field(min_length=12, max_length=256)


@router.post("/auth/password", dependencies=[Depends(throttle)])
def change_password(data: PasswordChange, response: Response, user=Depends(current_user)):
    with connection() as db:
        row = db.execute("SELECT * FROM users WHERE id=?", (user["id"],)).fetchone()
        if not secrets.compare_digest(password_digest(data.current, row["salt"]), row["digest"]):
            raise HTTPException(400, "Incorrect current password.")
        salt = secrets.token_bytes(16)
        changed = db.execute("UPDATE users SET salt=?,digest=? WHERE id=? AND digest=?",
                             (salt, password_digest(data.password, salt), user["id"], row["digest"]))
        if not changed.rowcount:
            raise HTTPException(409, "Sign in again.")
        db.execute("DELETE FROM sessions WHERE user_id=?", (user["id"],))
        return issue_session(db, user, response)


@router.get("/auth/me")
def me(user=Depends(current_user)):
    return user


def remember(uid, query, result):
    with connection() as db:
        db.execute("INSERT INTO history(user_id,query,result) VALUES (?,?,?)", (uid, query, result))
        db.execute("""DELETE FROM history WHERE user_id=? AND id NOT IN
                      (SELECT id FROM history WHERE user_id=? ORDER BY id DESC LIMIT 50)""", (uid, uid))


@router.get("/history")
def history(user=Depends(current_user)):
    import json
    with connection() as db:
        return [{"id": row["id"], "query": row["query"], **json.loads(row["result"])}
                for row in db.execute("SELECT * FROM history WHERE user_id=? ORDER BY id", (user["id"],))]


@router.delete("/history")
def clear_history(user=Depends(current_user)):
    with connection() as db:
        db.execute("DELETE FROM history WHERE user_id=?", (user["id"],))
    return {"ok": True}
