from database import db
from security import hash_password
from utils import now_iso
from readiness_bank import default_package
from readiness_scoring import score_attempt
from routes_readiness import _draw

COURSE_ID = "course_osn"
SCHOOL = "school_nusantara"
DAYS = ["sen", "sel", "rab", "kam", "jum", "sab", "min"]

PROFILES = [
    # id, name, email, likert(per dim), sjt score target, rule ok, wall ok, chars, revisions, persist, tabs, hints, schedule cells, signed, scratch text
    ("osn_nadia", "Nadia Putri Kirana", "nadia.osn@lms.id", {"imposter": 2, "criticism": 2, "panic": 2, "process": 1}, 3, True, True, 940, 31, 520, 0, 0, 7, True,
     "Coba faktorkan: x^2-y^2 = (x+y)(x-y). 2026 = 2 x 1013, 1013 prima.\nx+y dan x-y paritasnya sama -> hasil kali ganjil atau kelipatan 4.\n2026 mod 4 = 2, jadi tidak mungkin. Kesimpulan: tidak ada pasangan."),
    ("osn_rafi", "Rafi Aditya Nugraha", "rafi.osn@lms.id", {"imposter": 4, "criticism": 5, "panic": 4, "process": 4}, 1, True, False, 420, 9, 170, 1, 2, 6, True,
     "x^2 - y^2 = 2026\ncoba x=46, y=... 46^2 = 2116, 2116-2026 = 90 bukan kuadrat.\ncoba x = 50 ... masih belum ketemu. Saya lanjut saja."),
    ("osn_gita", "Gita Maharani", "gita.osn@lms.id", {"imposter": 2, "criticism": 1, "panic": 2, "process": 2}, 3, False, False, 860, 29, 600, 0, 1, 8, False,
     "Coba semua x dari 46 sampai 60:\n46^2=2116 -> 90\n47^2=2209 -> 183\n48^2=2304 -> 278\n...\nBelum ada y kuadrat. Mungkin harus coba x yang lebih besar lagi, saya coba sampai 100 masih belum. Saya ragu dengan caranya."),
    ("osn_dimas", "Dimas Prasetyo", "dimas.osn@lms.id", {"imposter": 3, "criticism": 3, "panic": 3, "process": 4}, 2, True, False, 70, 2, 250, 7, 2, 2, False,
     "x = 45? y = 1?"),
    ("osn_salsa", "Salsabila Rahma", "salsa.osn@lms.id", {"imposter": 5, "criticism": 2, "panic": 2, "process": 2}, 3, True, True, 780, 22, 450, 1, 0, 6, True,
     "(x+y)(x-y) = 2026 = 2 * 1013.\nKalau x+y=1013, x-y=2 -> paritas beda, tidak bulat.\nKalau x+y=2026, x-y=1 -> juga beda paritas.\nJadi tidak ada solusi."),
]


def _schedule(n):
    slots = ["pagi", "sore", "malam"]
    if n <= 3:
        return [f"sen-{slots[i]}" for i in range(n)]
    return [f"{DAYS[i % 7]}-{slots[(i // 7) % 3]}" for i in range(n)]


def _sub(drawn, prof):
    _, _, _, lk, sjt_t, rule_ok, wall_ok, chars, revs, persist, tabs, hints, cells, _, scratch = prof
    sjt = []
    for s in drawn["sjt"]:
        idx = next(i for i, o in enumerate(s["options"]) if o["score"] == sjt_t)
        sjt.append({"item_id": s["id"], "option_index": idx, "time_ms": 18000 + 4000 * (3 - sjt_t)})
    rules = []
    for i, r in enumerate(drawn["rule_problems"]):
        concl = r["accepted"][0] if rule_ok else "Saya kurang yakin, mungkin " + ("ABCD" if i == 0 else "7")
        reqs = [{"level": n + 1, "delay_sec": 15} for n in range(min(hints, 2))] if i == 0 else []
        pad = {
            "Mesin Transformasi Kata": "BUMI -> 4 huruf, genap -> dibalik jadi IMUB\nganti vokal: I->O, U->A\n=> OMAB" if rule_ok else "BUMI ganjil? pindah B ke akhir -> UMIB\nlalu vokal... bingung urutannya",
            "Hukum Ekologi Planet X": "H1: F=4+3=7, -2 = 5 ganjil -> Z=2\nH2: F=5+2=7, -2 = 5 -> Z=1\nH3: F=5+1=6, -2 = 4 genap -> Z=3\nFlim = 4" if rule_ok else "H1: F = 7, Z = 5?\nH2: F = 12 -> Krat 3\nH3: F = 9...",
        }.get(r["title"], "Percobaan aturan...")
        rules.append({"item_id": r["id"], "scratchpad": pad, "conclusion": concl,
                      "hint_requests": reqs, "time_sec": 300})
    w = drawn["wall_problems"][0]
    return {
        "commitments": [True, True, True], "schedule": _schedule(cells),
        "likert": {it["id"]: lk[it["dimension"]] for it in drawn["likert"]},
        "rule_responses": rules,
        "wall": {"item_id": w["id"], "scratchpad": scratch, "persistence_sec": persist, "skipped": not wall_ok,
                 "conclusion": "Tidak ada pasangan bilangan bulat positif yang memenuhi." if wall_ok else "Belum menemukan, mungkin (45, 1)."},
        "sjt": sjt,
        "telemetry": {"tab_switches": tabs, "total_scratchpad_chars": chars, "scratchpad_revisions": revs,
                      "hints_used_count": hints, "wall_persistence_sec": persist},
    }


async def seed_readiness():
    if not await db.readiness_packages.find_one({"id": "pkg_default"}):
        await db.readiness_packages.insert_one({"id": "pkg_default", **default_package(), "is_default": True,
                                                "created_by": "admin_root", "created_by_name": "Sistem",
                                                "created_at": now_iso(), "updated_at": now_iso()})
    if not await db.meta.find_one({"key": "readiness_pkg_v2"}):
        fresh = default_package()
        await db.readiness_packages.update_one({"id": "pkg_default"}, {"$set": {**fresh, "updated_at": now_iso()}})
        await db.meta.insert_one({"key": "readiness_pkg_v2", "at": now_iso()})
    if await db.meta.find_one({"key": "readiness_seed_v1"}):
        return
    if not await db.courses.find_one({"id": COURSE_ID}):
        await db.courses.insert_one({
            "id": COURSE_ID, "title": "Pembinaan Intensif OSN Matematika 2026", "subject": "Olimpiade Matematika",
            "level": "Kelas 10-12", "price": 0, "active": True, "thumbnail": None, "created_at": now_iso(),
            "description": "Program pembinaan OSN dengan pemetaan kesiapan psikologis & kognitif sebelum pelatihan intensif dimulai.",
        })
    await db.readiness_configs.update_one({"course_id": COURSE_ID}, {"$set": {
        "course_id": COURSE_ID, "enabled": True, "package_id": "pkg_default", "updated_at": now_iso()}}, upsert=True)
    if not await db.teaching_slots.find_one({"id": "slot_osn"}):
        await db.teaching_slots.insert_one({
            "id": "slot_osn", "title": "Kelas Pembinaan OSN Matematika", "subject": "Matematika", "date": None,
            "start_time": "15:00", "end_time": "17:00", "required_qualifications": ["Matematika"], "course_id": COURSE_ID,
            "open_to_all": False, "notes": "Pembinaan OSN", "status": "confirmed", "tutor_id": "tutor_demo",
            "created_by": "admin_root", "created_at": now_iso(),
            "sessions": [{"id": "slot_osn__s1", "no": 1, "date": None, "start_time": "15:00", "end_time": "17:00", "topic": "Orientasi OSN"}],
        })
    pkg = await db.readiness_packages.find_one({"id": "pkg_default"}, {"_id": 0})
    for prof in PROFILES:
        sid, name, email, signed = prof[0], prof[1], prof[2], prof[13]
        if not await db.users.find_one({"email": email}):
            await db.users.insert_one({"id": sid, "email": email, "password_hash": hash_password("Siswa@12345"), "name": name,
                                       "role": "student", "status": "approved", "phone": None, "school_id": SCHOOL, "grade": "11",
                                       "picture": None, "auth_provider": "password", "created_at": now_iso()})
        await db.enrollments.update_one({"course_id": COURSE_ID, "student_id": sid}, {"$setOnInsert": {
            "id": f"enr_osn_{sid}", "course_id": COURSE_ID, "student_id": sid, "status": "active", "enrolled_at": now_iso()}}, upsert=True)
        drawn = _draw(pkg)
        sub = _sub(drawn, prof)
        await db.readiness_attempts.update_one({"id": f"ra_{sid}"}, {"$set": {
            "id": f"ra_{sid}", "course_id": COURSE_ID, "student_id": sid, "student_name": name, "package_id": "pkg_default",
            "status": "submitted", "drawn": drawn, "submission": sub, "result": score_attempt(drawn, sub),
            "started_at": now_iso(), "submitted_at": now_iso(),
            "signature": {"full_name": name, "signed_at": now_iso()} if signed else None}}, upsert=True)
    await db.enrollments.update_one({"course_id": COURSE_ID, "student_id": "student_demo"}, {"$setOnInsert": {
        "id": "enr_osn_demo", "course_id": COURSE_ID, "student_id": "student_demo", "status": "active", "enrolled_at": now_iso()}}, upsert=True)
    await db.users.update_one({"id": "student_demo", "grade": {"$in": [None, ""]}}, {"$set": {"grade": "11"}})
    await db.meta.insert_one({"key": "readiness_seed_v1", "at": now_iso()})


async def dedupe_attempts():
    info = await db.readiness_attempts.index_information()
    if "course_id_1_student_id_1" in info:
        await db.readiness_attempts.drop_index("course_id_1_student_id_1")
    pipe = [{"$group": {"_id": {"c": "$course_id", "s": "$student_id"}, "ids": {"$push": "$id"},
                        "subs": {"$push": "$status"}, "n": {"$sum": 1}}}, {"$match": {"n": {"$gt": 1}}}]
    async for g in db.readiness_attempts.aggregate(pipe):
        keep = next((i for i, st in zip(g["ids"], g["subs"]) if st == "submitted"), g["ids"][0])
        await db.readiness_attempts.delete_many({"id": {"$in": [i for i in g["ids"] if i != keep]}})
