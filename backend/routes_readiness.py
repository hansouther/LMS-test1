import random
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError
import json

from database import db
from utils import new_id, now_iso
from security import require_roles
import notifications
import readiness_bank
from readiness_scoring import score_attempt, CATEGORIES

router = APIRouter(prefix="/api/readiness", tags=["readiness"])
student_only = require_roles("student")
coach_only = require_roles("tutor", "admin")

PKG_FIELDS = ("likert", "rule_problems", "wall_problems", "sjt")


class DrawBody(BaseModel):
    likert_per_dim: int = Field(2, ge=1, le=10)
    rule_count: int = Field(2, ge=1, le=10)
    sjt_count: int = Field(5, ge=1, le=15)


class PackageBody(BaseModel):
    title: str = Field(min_length=3)
    description: Optional[str] = ""
    likert: List[dict] = []
    rule_problems: List[dict] = []
    wall_problems: List[dict] = []
    sjt: List[dict] = []
    draw: DrawBody = DrawBody()


class ConfigBody(BaseModel):
    enabled: bool
    package_id: Optional[str] = None


class TelemetryBody(BaseModel):
    tab_switches: int = Field(0, ge=0)
    total_scratchpad_chars: int = Field(0, ge=0)
    scratchpad_revisions: int = Field(0, ge=0)
    hints_used_count: int = Field(0, ge=0)
    wall_persistence_sec: int = Field(0, ge=0)


class SubmitBody(BaseModel):
    commitments: List[bool] = []
    schedule: List[str] = []
    likert: dict = {}
    rule_responses: List[dict] = []
    wall: dict = {}
    sjt: List[dict] = []
    telemetry: TelemetryBody = TelemetryBody()


class SignBody(BaseModel):
    full_name: str = Field(min_length=3)


class GenerateBody(BaseModel):
    kind: str


# ---------- helpers ----------
def _clean_package(body: PackageBody):
    data = body.model_dump()
    for f in PKG_FIELDS:
        for it in data[f]:
            it.setdefault("id", new_id())
            if not it.get("id"):
                it["id"] = new_id()
    for it in data["likert"]:
        if it.get("dimension") not in readiness_bank.DIMENSIONS or not str(it.get("text", "")).strip():
            raise HTTPException(400, "Setiap pernyataan barometer wajib memiliki dimensi dan teks")
    for it in data["rule_problems"] + data["wall_problems"]:
        if not it.get("accepted"):
            raise HTTPException(400, f"Soal '{it.get('title') or 'tanpa judul'}' wajib memiliki kunci jawaban")
    for it in data["sjt"]:
        if len(it.get("options") or []) < 2:
            raise HTTPException(400, "Setiap dilema SJT wajib memiliki minimal 2 pilihan")
    return data


def _package_ready(p):
    have = {dim for it in p.get("likert", []) for dim in [it.get("dimension")]}
    return bool(p.get("rule_problems")) and bool(p.get("wall_problems")) and bool(p.get("sjt")) and len(have) == 4


def _draw(p):
    d = p.get("draw") or {}
    lk = []
    for dim in readiness_bank.DIMENSIONS:
        pool = [it for it in p["likert"] if it["dimension"] == dim]
        lk += random.sample(pool, min(d.get("likert_per_dim", 2), len(pool)))
    random.shuffle(lk)
    sjt = random.sample(p["sjt"], min(d.get("sjt_count", 5), len(p["sjt"])))
    sjt = [{**s, "options": random.sample(s["options"], len(s["options"]))} for s in sjt]
    return {
        "likert": lk,
        "rule_problems": random.sample(p["rule_problems"], min(d.get("rule_count", 2), len(p["rule_problems"]))),
        "wall_problems": [random.choice(p["wall_problems"])],
        "sjt": sjt,
    }


def _strip(drawn):
    return {
        "likert": [{"id": i["id"], "text": i["text"]} for i in drawn["likert"]],
        "rule_problems": [{k: i.get(k) for k in ("id", "title", "rules", "question", "hint1", "hint2")} for i in drawn["rule_problems"]],
        "wall_problems": [{k: i.get(k) for k in ("id", "title", "text")} for i in drawn["wall_problems"]],
        "sjt": [{"id": s["id"], "scenario": s["scenario"], "options": [o["text"] for o in s["options"]]} for s in drawn["sjt"]],
    }


async def _config(course_id):
    return await db.readiness_configs.find_one({"course_id": course_id}, {"_id": 0})


async def _teaches(user, course_id):
    if user["role"] == "admin":
        return True
    return bool(await db.teaching_slots.find_one({"tutor_id": user["id"], "course_id": course_id, "status": "confirmed"}))


async def _coach_course_ids(user):
    if user["role"] == "admin":
        return [c["id"] for c in await db.courses.find({}, {"_id": 0, "id": 1}).to_list(500)]
    slots = await db.teaching_slots.find({"tutor_id": user["id"], "status": "confirmed", "course_id": {"$ne": None}}, {"_id": 0, "course_id": 1}).to_list(500)
    return list({s["course_id"] for s in slots})


def _student_view(a):
    r = a.get("result") or {}
    keep = ("scores", "overall", "category", "category_label", "insight", "contract_points", "barometer",
            "weekly_hours", "study_days")
    return {"id": a["id"], "course_id": a["course_id"], "status": a["status"], "started_at": a.get("started_at"),
            "submitted_at": a.get("submitted_at"), "signed": bool(a.get("signature")), "signature": a.get("signature"),
            "result": {k: r.get(k) for k in keep} if r else None}


# ---------- packages (template bank) ----------
@router.get("/packages")
async def list_packages(user: dict = Depends(coach_only)):
    rows = await db.readiness_packages.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    for p in rows:
        p["counts"] = {f: len(p.get(f, [])) for f in PKG_FIELDS}
        p["ready"] = _package_ready(p)
        p["can_edit"] = user["role"] == "admin" or (p.get("created_by") == user["id"] and not p.get("is_default"))
        for f in PKG_FIELDS:
            p.pop(f, None)
    return rows


@router.get("/packages/{pid}")
async def get_package(pid: str, user: dict = Depends(coach_only)):
    p = await db.readiness_packages.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Paket tidak ditemukan")
    p["can_edit"] = user["role"] == "admin" or (p.get("created_by") == user["id"] and not p.get("is_default"))
    return p


@router.post("/packages")
async def create_package(body: PackageBody, user: dict = Depends(coach_only)):
    doc = {"id": new_id(), **_clean_package(body), "is_default": False, "created_by": user["id"],
           "created_by_name": user.get("name"), "created_at": now_iso(), "updated_at": now_iso()}
    await db.readiness_packages.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.put("/packages/{pid}")
async def update_package(pid: str, body: PackageBody, user: dict = Depends(coach_only)):
    p = await db.readiness_packages.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Paket tidak ditemukan")
    if user["role"] != "admin" and (p.get("created_by") != user["id"] or p.get("is_default")):
        raise HTTPException(403, "Anda hanya dapat mengubah paket buatan sendiri. Gandakan paket ini terlebih dahulu.")
    await db.readiness_packages.update_one({"id": pid}, {"$set": {**_clean_package(body), "updated_at": now_iso()}})
    return {"ok": True}


@router.post("/packages/{pid}/duplicate")
async def duplicate_package(pid: str, user: dict = Depends(coach_only)):
    p = await db.readiness_packages.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Paket tidak ditemukan")
    doc = {**p, "id": new_id(), "title": f"{p['title']} (Salinan)", "is_default": False, "created_by": user["id"],
           "created_by_name": user.get("name"), "created_at": now_iso(), "updated_at": now_iso()}
    for f in PKG_FIELDS:
        doc[f] = [{**it, "id": new_id()} for it in p.get(f, [])]
    await db.readiness_packages.insert_one(doc)
    return {"id": doc["id"]}


@router.delete("/packages/{pid}")
async def delete_package(pid: str, user: dict = Depends(coach_only)):
    p = await db.readiness_packages.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Paket tidak ditemukan")
    if p.get("is_default"):
        raise HTTPException(400, "Paket bawaan tidak dapat dihapus")
    if user["role"] != "admin" and p.get("created_by") != user["id"]:
        raise HTTPException(403, "Akses ditolak")
    if await db.readiness_configs.find_one({"package_id": pid, "enabled": True}):
        raise HTTPException(400, "Paket masih dipakai oleh kursus aktif")
    await db.readiness_configs.update_many({"package_id": pid}, {"$set": {"package_id": "pkg_default"}})
    await db.readiness_packages.delete_one({"id": pid})
    return {"ok": True}


@router.post("/generate")
async def generate_item(body: GenerateBody, user: dict = Depends(coach_only)):
    try:
        return readiness_bank.generate(body.kind)
    except ValueError as e:
        raise HTTPException(400, str(e))


# ---------- coach: course mode config & reports ----------
@router.get("/coach/courses")
async def coach_courses(user: dict = Depends(coach_only)):
    ids = await _coach_course_ids(user)
    courses = await db.courses.find({"id": {"$in": ids}}, {"_id": 0, "id": 1, "title": 1, "subject": 1, "level": 1}).to_list(500)
    cfgs = {c["course_id"]: c for c in await db.readiness_configs.find({"course_id": {"$in": ids}}, {"_id": 0}).to_list(500)}
    for c in courses:
        cfg = cfgs.get(c["id"]) or {}
        c["enabled"] = bool(cfg.get("enabled"))
        c["package_id"] = cfg.get("package_id")
        c["enrolled"] = await db.enrollments.count_documents({"course_id": c["id"]})
        c["completed"] = await db.readiness_attempts.count_documents({"course_id": c["id"], "status": "submitted"})
    courses.sort(key=lambda c: (not c["enabled"], c["title"]))
    return courses


@router.put("/coach/courses/{course_id}/config")
async def set_config(course_id: str, body: ConfigBody, user: dict = Depends(coach_only)):
    if not await db.courses.find_one({"id": course_id}):
        raise HTTPException(404, "Kursus tidak ditemukan")
    if not await _teaches(user, course_id):
        raise HTTPException(403, "Anda bukan pengajar kursus ini")
    pid = body.package_id or "pkg_default"
    p = await db.readiness_packages.find_one({"id": pid}, {"_id": 0})
    if body.enabled and (not p or not _package_ready(p)):
        raise HTTPException(400, "Paket soal belum lengkap (butuh 4 dimensi barometer, soal aturan, soal dinding, dan SJT)")
    was_enabled = bool((await _config(course_id) or {}).get("enabled"))
    await db.readiness_configs.update_one({"course_id": course_id}, {"$set": {
        "course_id": course_id, "enabled": body.enabled, "package_id": pid,
        "updated_by": user["id"], "updated_at": now_iso()}}, upsert=True)
    if body.enabled and not was_enabled:
        await notifications.push(await notifications.course_student_ids(course_id), "readiness",
                                 "Pemetaan Kesiapan OSN tersedia",
                                 "Kerjakan asesmen kesiapan sebelum pelatihan intensif dimulai.", "/student/readiness")
    return {"ok": True}


@router.get("/coach/courses/{course_id}/report")
async def course_report(course_id: str, user: dict = Depends(coach_only)):
    course = await db.courses.find_one({"id": course_id}, {"_id": 0, "id": 1, "title": 1, "subject": 1})
    if not course:
        raise HTTPException(404, "Kursus tidak ditemukan")
    if not await _teaches(user, course_id):
        raise HTTPException(403, "Anda bukan pengajar kursus ini")
    sids = await notifications.course_student_ids(course_id)
    students = await db.users.find({"id": {"$in": sids}}, {"_id": 0, "id": 1, "name": 1, "email": 1, "grade": 1}).to_list(2000)
    atts = {a["student_id"]: a for a in await db.readiness_attempts.find({"course_id": course_id}, {"_id": 0, "drawn": 0}).to_list(2000)}
    counts = {k: 0 for k in CATEGORIES}
    rows = []
    for s in students:
        a = atts.get(s["id"])
        r = (a or {}).get("result") or {}
        if r.get("category"):
            counts[r["category"]] += 1
        rows.append({
            "student_id": s["id"], "name": s["name"], "email": s.get("email"), "grade": s.get("grade"),
            "attempt_id": a["id"] if a else None, "status": a["status"] if a else "not_started",
            "submitted_at": (a or {}).get("submitted_at"), "signed": bool((a or {}).get("signature")),
            "scores": r.get("scores"), "overall": r.get("overall"), "category": r.get("category"),
            "alerts": [k for k, v in (r.get("barometer") or {}).items() if v.get("alert")],
            "tab_switches": (r.get("telemetry") or {}).get("tab_switches"),
        })
    rows.sort(key=lambda x: (x["status"] != "submitted", x["name"]))
    done = [r for r in rows if r["status"] == "submitted"]
    avg = {k: round(sum(r["scores"][k] for r in done) / len(done)) if done else 0
           for k in ("cognitive_stamina", "emotional_resilience", "analytical_foundation", "self_reliance_focus")}
    return {"course": course, "config": await _config(course_id), "counts": counts, "averages": avg,
            "total": len(rows), "completed": len(done), "signed": sum(r["signed"] for r in rows), "students": rows,
            "categories": {k: v["label"] for k, v in CATEGORIES.items()}}


@router.get("/coach/attempts/{aid}")
async def dossier(aid: str, user: dict = Depends(coach_only)):
    a = await db.readiness_attempts.find_one({"id": aid}, {"_id": 0})
    if not a:
        raise HTTPException(404, "Data asesmen tidak ditemukan")
    if not await _teaches(user, a["course_id"]):
        raise HTTPException(403, "Anda bukan pengajar kursus ini")
    stu = await db.users.find_one({"id": a["student_id"]}, {"_id": 0, "name": 1, "email": 1, "grade": 1, "phone": 1})
    a.pop("drawn", None)
    return {**a, "student": stu}


@router.delete("/coach/attempts/{aid}")
async def reset_attempt(aid: str, user: dict = Depends(coach_only)):
    a = await db.readiness_attempts.find_one({"id": aid}, {"_id": 0, "course_id": 1})
    if not a:
        raise HTTPException(404, "Data asesmen tidak ditemukan")
    if not await _teaches(user, a["course_id"]):
        raise HTTPException(403, "Anda bukan pengajar kursus ini")
    await db.readiness_attempts.delete_one({"id": aid})
    return {"ok": True}


# ---------- student ----------
@router.get("/student/courses")
async def student_courses(user: dict = Depends(student_only)):
    enr = await db.enrollments.find({"student_id": user["id"]}, {"_id": 0, "course_id": 1}).to_list(500)
    cids = [e["course_id"] for e in enr]
    cfgs = await db.readiness_configs.find({"course_id": {"$in": cids}, "enabled": True}, {"_id": 0}).to_list(500)
    on = [c["course_id"] for c in cfgs]
    courses = await db.courses.find({"id": {"$in": on}}, {"_id": 0, "id": 1, "title": 1, "subject": 1, "level": 1}).to_list(500)
    atts = {a["course_id"]: a for a in await db.readiness_attempts.find({"student_id": user["id"], "course_id": {"$in": on}}, {"_id": 0, "drawn": 0}).to_list(500)}
    for c in courses:
        a = atts.get(c["id"])
        c["attempt"] = _student_view(a) if a else None
    return courses


@router.get("/student/courses/{course_id}")
async def student_course_status(course_id: str, user: dict = Depends(student_only)):
    cfg = await _config(course_id)
    enrolled = bool(await db.enrollments.find_one({"course_id": course_id, "student_id": user["id"]}))
    a = await db.readiness_attempts.find_one({"course_id": course_id, "student_id": user["id"]}, {"_id": 0, "drawn": 0})
    return {"enabled": bool(cfg and cfg.get("enabled")) and enrolled, "attempt": _student_view(a) if a else None}


@router.post("/student/courses/{course_id}/start")
async def start(course_id: str, user: dict = Depends(student_only)):
    cfg = await _config(course_id)
    if not cfg or not cfg.get("enabled"):
        raise HTTPException(400, "Mode Kesiapan OSN belum diaktifkan untuk kursus ini")
    if not await db.enrollments.find_one({"course_id": course_id, "student_id": user["id"]}):
        raise HTTPException(403, "Anda belum terdaftar di kursus ini")
    a = await db.readiness_attempts.find_one({"course_id": course_id, "student_id": user["id"]}, {"_id": 0})
    if a and a["status"] == "submitted":
        raise HTTPException(400, "Asesmen sudah diselesaikan")
    if not a:
        p = await db.readiness_packages.find_one({"id": cfg.get("package_id") or "pkg_default"}, {"_id": 0})
        if not p or not _package_ready(p):
            raise HTTPException(400, "Paket soal kursus ini belum lengkap. Hubungi pengajar.")
        fresh = {"id": new_id(), "student_name": user["name"], "package_id": p["id"], "status": "in_progress",
                 "drawn": _draw(p), "started_at": now_iso()}
        try:
            a = await db.readiness_attempts.find_one_and_update(
                {"course_id": course_id, "student_id": user["id"]}, {"$setOnInsert": fresh},
                upsert=True, return_document=ReturnDocument.AFTER, projection={"_id": 0})
        except DuplicateKeyError:
            a = await db.readiness_attempts.find_one({"course_id": course_id, "student_id": user["id"]}, {"_id": 0})
    course = await db.courses.find_one({"id": course_id}, {"_id": 0, "title": 1})
    return {"attempt_id": a["id"], "course_title": (course or {}).get("title"), "items": _strip(a["drawn"]),
            "started_at": a["started_at"], "progress": a.get("progress")}


@router.put("/student/attempts/{aid}/progress")
async def save_progress(aid: str, body: dict, user: dict = Depends(student_only)):
    if len(json.dumps(body)) > 200_000:
        raise HTTPException(413, "Data progres terlalu besar")
    res = await db.readiness_attempts.update_one({"id": aid, "student_id": user["id"], "status": "in_progress"},
                                                 {"$set": {"progress": body, "progress_at": now_iso()}})
    if res.matched_count == 0:
        raise HTTPException(404, "Asesmen tidak ditemukan")
    return {"ok": True}


@router.post("/student/attempts/{aid}/submit")
async def submit(aid: str, body: SubmitBody, user: dict = Depends(student_only)):
    a = await db.readiness_attempts.find_one({"id": aid, "student_id": user["id"]}, {"_id": 0})
    if not a:
        raise HTTPException(404, "Asesmen tidak ditemukan")
    if a["status"] == "submitted":
        raise HTTPException(400, "Asesmen sudah diselesaikan")
    sub = body.model_dump()
    pads = [r.get("scratchpad") or "" for r in sub["rule_responses"]] + [sub["wall"].get("scratchpad") or ""]
    sub["telemetry"]["total_scratchpad_chars"] = sum(len(str(p)) for p in pads)
    result = score_attempt(a["drawn"], sub)
    await db.readiness_attempts.update_one({"id": aid}, {"$set": {
        "status": "submitted", "submission": sub, "result": result, "submitted_at": now_iso()}})
    slots = await db.teaching_slots.find({"course_id": a["course_id"], "status": "confirmed"}, {"_id": 0, "tutor_id": 1}).to_list(100)
    course = await db.courses.find_one({"id": a["course_id"]}, {"_id": 0, "title": 1})
    await notifications.push(list({s["tutor_id"] for s in slots if s.get("tutor_id")}), "readiness",
                             f"Laporan kesiapan baru: {user['name']}",
                             f"{(course or {}).get('title', 'Kursus')} · {result['category_label']}",
                             f"/tutor/readiness?course={a['course_id']}")
    return {"ok": True, "attempt_id": aid}


@router.get("/student/attempts/{aid}")
async def my_result(aid: str, user: dict = Depends(student_only)):
    a = await db.readiness_attempts.find_one({"id": aid, "student_id": user["id"]}, {"_id": 0, "drawn": 0})
    if not a:
        raise HTTPException(404, "Asesmen tidak ditemukan")
    course = await db.courses.find_one({"id": a["course_id"]}, {"_id": 0, "title": 1})
    return {**_student_view(a), "course_title": (course or {}).get("title")}


@router.post("/student/attempts/{aid}/sign")
async def sign(aid: str, body: SignBody, user: dict = Depends(student_only)):
    a = await db.readiness_attempts.find_one({"id": aid, "student_id": user["id"]}, {"_id": 0, "status": 1, "signature": 1})
    if not a or a["status"] != "submitted":
        raise HTTPException(400, "Selesaikan asesmen terlebih dahulu")
    if a.get("signature"):
        raise HTTPException(400, "Kontrak sudah ditandatangani")
    sig = {"full_name": body.full_name.strip(), "signed_at": now_iso()}
    await db.readiness_attempts.update_one({"id": aid}, {"$set": {"signature": sig}})
    return {"ok": True, "signature": sig}
