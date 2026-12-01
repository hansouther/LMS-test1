# OSN Readiness Mapper API tests: RBAC, packages (template bank), config, student attempt flow, scoring
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
CREATED_USERS = []  # ids printed for manual cleanup


def login(email, pw):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.text
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {r.json()['access_token']}"})
    return s


@pytest.fixture(scope="module")
def tutor():
    return login("tutor@lms.id", "Tutor@12345")


@pytest.fixture(scope="module")
def admin():
    return login("admin@binara.com", "Admin123!")


@pytest.fixture(scope="module")
def student():
    return login("siswa@lms.id", "Siswa@12345")


@pytest.fixture(scope="module")
def other_tutor():
    email = f"test_tutor_{uuid.uuid4().hex[:6]}@example.com"
    r = requests.post(f"{API}/auth/register/tutor", json={"name": "TEST_Tutor", "email": email, "password": "Test@12345"})
    assert r.status_code == 200, r.text
    CREATED_USERS.append(r.json()["id"])
    print("CREATED_TUTOR", r.json()["id"])
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {r.json()['access_token']}"})
    yield s
    _mdb().users.delete_one({"id": r.json()["id"]})


def _mdb():
    from pymongo import MongoClient
    from dotenv import dotenv_values
    env = dotenv_values("/app/backend/.env")
    return MongoClient(env["MONGO_URL"])[env["DB_NAME"]]


# ---- RBAC ----
class TestRBAC:
    def test_student_cannot_access_coach(self, student):
        assert student.get(f"{API}/readiness/coach/courses").status_code == 403
        assert student.get(f"{API}/readiness/coach/courses/course_osn/report").status_code == 403
        assert student.get(f"{API}/readiness/packages").status_code == 403

    def test_unauth(self):
        assert requests.get(f"{API}/readiness/coach/courses").status_code in (401, 403)

    def test_non_teaching_tutor_403(self, other_tutor):
        r = other_tutor.get(f"{API}/readiness/coach/courses/course_osn/report")
        print("other tutor report:", r.status_code, r.text[:200])
        assert r.status_code == 403
        r2 = other_tutor.get(f"{API}/readiness/coach/attempts/ra_osn_rafi")
        assert r2.status_code == 403
        r3 = other_tutor.delete(f"{API}/readiness/coach/attempts/ra_osn_rafi")
        assert r3.status_code == 403
        r4 = other_tutor.put(f"{API}/readiness/coach/courses/course_osn/config", json={"enabled": False})
        assert r4.status_code == 403


# ---- Coach report ----
class TestCoach:
    def test_courses(self, tutor):
        r = tutor.get(f"{API}/readiness/coach/courses")
        assert r.status_code == 200
        osn = [c for c in r.json() if c["id"] == "course_osn"]
        assert osn and osn[0]["enabled"] is True
        assert "Pembinaan Intensif OSN Matematika 2026" in osn[0]["title"]

    def test_report_counts(self, tutor):
        r = tutor.get(f"{API}/readiness/coach/courses/course_osn/report")
        assert r.status_code == 200
        d = r.json()
        print("counts", d["counts"], "total", d["total"], "completed", d["completed"])
        assert d["counts"]["siap_tempur"] >= 2
        assert d["counts"]["penguatan_mental"] >= 1
        assert d["counts"]["penguatan_fondasi"] >= 1
        assert d["counts"]["penyelarasan_komitmen"] >= 1
        assert "_id" not in d and all("_id" not in s for s in d["students"])

    def test_dossier(self, tutor):
        r = tutor.get(f"{API}/readiness/coach/attempts/ra_osn_rafi")
        assert r.status_code == 200
        d = r.json()
        assert d["result"]["category"] == "penguatan_mental"
        assert d["result"]["coach_tips"]
        assert d["student"]["name"]
        assert "drawn" not in d

    def test_admin_sees_all_courses(self, admin):
        r = admin.get(f"{API}/readiness/coach/courses")
        assert r.status_code == 200
        assert len(r.json()) >= 2


# ---- Packages ----
class TestPackages:
    def test_list_default(self, tutor):
        r = tutor.get(f"{API}/readiness/packages")
        assert r.status_code == 200
        d = [p for p in r.json() if p.get("is_default")]
        assert d and d[0]["can_edit"] is False and d[0]["ready"] is True

    def test_default_cannot_edit_or_delete(self, tutor):
        p = tutor.get(f"{API}/readiness/packages/pkg_default").json()
        body = {k: p[k] for k in ("title", "description", "likert", "rule_problems", "wall_problems", "sjt", "draw")}
        assert tutor.put(f"{API}/readiness/packages/pkg_default", json=body).status_code == 403
        assert tutor.delete(f"{API}/readiness/packages/pkg_default").status_code == 400

    def test_validation_missing_keys(self, tutor):
        body = {"title": "TEST_bad", "rule_problems": [{"title": "x", "rules": "r", "question": "q"}]}
        r = tutor.post(f"{API}/readiness/packages", json=body)
        assert r.status_code == 400
        r = tutor.post(f"{API}/readiness/packages", json={"title": "TEST_bad", "likert": [{"dimension": "zzz", "text": "a"}]})
        assert r.status_code == 400
        r = tutor.post(f"{API}/readiness/packages", json={"title": "TEST_bad", "sjt": [{"scenario": "s", "options": [{"text": "a", "score": 1}]}]})
        assert r.status_code == 400
        r = tutor.post(f"{API}/readiness/packages", json={"title": "ab"})
        assert r.status_code == 422

    def test_bad_draw_value(self, tutor):
        r = tutor.post(f"{API}/readiness/packages", json={"title": "TEST_draw", "draw": {"rule_count": "abc"}})
        print("bad draw ->", r.status_code)
        if r.status_code == 200:
            tutor.delete(f"{API}/readiness/packages/{r.json()['id']}")
        assert r.status_code in (400, 422)

    def test_generators(self, tutor):
        w = tutor.post(f"{API}/readiness/generate", json={"kind": "rule_word"}).json()
        assert w["accepted"] and w["question"]
        e = tutor.post(f"{API}/readiness/generate", json={"kind": "rule_eco"}).json()
        assert e["accepted"][0].isdigit()
        s = tutor.post(f"{API}/readiness/generate", json={"kind": "wall_squares"}).json()
        assert s["accepted"] and "$x^2" in s["text"]
        assert tutor.post(f"{API}/readiness/generate", json={"kind": "nope"}).status_code == 400

    def test_duplicate_edit_delete(self, tutor, other_tutor):
        r = tutor.post(f"{API}/readiness/packages/pkg_default/duplicate")
        assert r.status_code == 200
        pid = r.json()["id"]
        try:
            p = tutor.get(f"{API}/readiness/packages/{pid}").json()
            assert p["can_edit"] is True and p["title"].endswith("(Salinan)")
            body = {k: p[k] for k in ("description", "likert", "rule_problems", "wall_problems", "sjt", "draw")}
            body["title"] = "TEST_Paket Edit"
            body["rule_problems"].append(tutor.post(f"{API}/readiness/generate", json={"kind": "rule_eco"}).json())
            assert tutor.put(f"{API}/readiness/packages/{pid}", json=body).status_code == 200
            g = tutor.get(f"{API}/readiness/packages/{pid}").json()
            assert g["title"] == "TEST_Paket Edit" and len(g["rule_problems"]) == 3
            # other tutor cannot edit / delete
            assert other_tutor.put(f"{API}/readiness/packages/{pid}", json=body).status_code == 403
            assert other_tutor.delete(f"{API}/readiness/packages/{pid}").status_code == 403
        finally:
            assert tutor.delete(f"{API}/readiness/packages/{pid}").status_code == 200
        assert tutor.get(f"{API}/readiness/packages/{pid}").status_code == 404


# ---- Config on course_utbk (reverted after) ----
class TestConfig:
    def test_enable_disable_utbk(self, tutor, student):
        from datetime import datetime, timezone
        t0 = datetime.now(timezone.utc).isoformat()
        before = [c for c in tutor.get(f"{API}/readiness/coach/courses").json() if c["id"] == "course_utbk"][0]
        try:
            r = tutor.put(f"{API}/readiness/coach/courses/course_utbk/config", json={"enabled": True, "package_id": "pkg_default"})
            assert r.status_code == 200
            ids = [c["id"] for c in student.get(f"{API}/readiness/student/courses").json()]
            assert "course_utbk" in ids
            st = student.get(f"{API}/readiness/student/courses/course_utbk").json()
            assert st["enabled"] is True
        finally:
            tutor.put(f"{API}/readiness/coach/courses/course_utbk/config",
                      json={"enabled": before["enabled"], "package_id": before.get("package_id")})
            _mdb().notifications.delete_many({"title": "Pemetaan Kesiapan OSN tersedia", "created_at": {"$gte": t0}})
        ids = [c["id"] for c in student.get(f"{API}/readiness/student/courses").json()]
        assert ("course_utbk" in ids) == before["enabled"]

    def test_enable_incomplete_package_400(self, tutor):
        r = tutor.post(f"{API}/readiness/packages", json={"title": "TEST_empty"})
        assert r.status_code == 200
        pid = r.json()["id"]
        try:
            r = tutor.put(f"{API}/readiness/coach/courses/course_utbk/config", json={"enabled": True, "package_id": pid})
            assert r.status_code == 400
        finally:
            tutor.delete(f"{API}/readiness/packages/{pid}")


# ---- Scoring unit sanity ----
class TestScoring:
    def test_match_answer(self):
        import sys
        sys.path.insert(0, "/app/backend")
        from readiness_scoring import match_answer
        from readiness_bank import transform_word, simulate_eco, square_pairs
        assert transform_word("BUMI") == "OMAB"
        assert simulate_eco(3, 4, 2, 3)[-1][1] == 4
        assert square_pairs(2026) == []
        assert match_answer("Flim 4", ["4"]) is True
        assert match_answer("14", ["4"]) is False
        assert match_answer("omab", ["OMAB"]) is True
        assert match_answer("Tidak ada solusi", ["tidak ada solusi"]) is True


# ---- Full student attempt flow via API (TEST_ student, enrollment inserted & cleaned) ----
class TestStudentFlowAPI:
    def test_full_flow(self, tutor):
        from pymongo import MongoClient
        from dotenv import dotenv_values
        env = dotenv_values("/app/backend/.env")
        mdb = MongoClient(env["MONGO_URL"])[env["DB_NAME"]]
        email = f"test_stu_{uuid.uuid4().hex[:6]}@example.com"
        r = requests.post(f"{API}/auth/register", json={"name": "TEST_Siswa Flow", "email": email, "password": "Test@12345"})
        assert r.status_code == 200, r.text
        sid = r.json()["id"]
        s = requests.Session()
        s.headers.update({"Authorization": f"Bearer {r.json()['access_token']}"})
        enr_id = f"TEST_enr_{uuid.uuid4().hex[:6]}"
        try:
            # not enrolled -> 403
            assert s.post(f"{API}/readiness/student/courses/course_osn/start").status_code == 403
            mdb.enrollments.insert_one({"id": enr_id, "course_id": "course_osn", "student_id": sid, "status": "active"})
            st = s.post(f"{API}/readiness/student/courses/course_osn/start")
            assert st.status_code == 200
            d = st.json()
            items = d["items"]
            assert len(items["likert"]) == 8 and len(items["rule_problems"]) == 2 and len(items["sjt"]) == 5
            assert "accepted" not in str(items["rule_problems"]) and "score" not in str(items["sjt"])
            # idempotent start returns same attempt
            assert s.post(f"{API}/readiness/student/courses/course_osn/start").json()["attempt_id"] == d["attempt_id"]
            aid = d["attempt_id"]
            rules = []
            for p in items["rule_problems"]:
                ans = "OMAB" if "kata" in p["question"] else "Flim 4"
                rules.append({"item_id": p["id"], "scratchpad": "x" * 200, "conclusion": ans, "hint_requests": [], "time_sec": 120})
            body = {
                "commitments": [True] * 3,
                "schedule": ["mon-a", "tue-a", "wed-a", "thu-a", "fri-a", "sat-a"],
                "likert": {it["id"]: 2 for it in items["likert"]},
                "rule_responses": rules,
                "wall": {"item_id": items["wall_problems"][0]["id"], "scratchpad": "(x+y)(x-y) faktor paritas genap ganjil mod 4 " * 10,
                         "conclusion": "tidak ada pasangan", "persistence_sec": 400, "skipped": False},
                "sjt": [{"item_id": x["id"], "option_index": 0, "time_ms": 5000} for x in items["sjt"]],
                "telemetry": {"tab_switches": 0, "total_scratchpad_chars": 900, "scratchpad_revisions": 20, "hints_used_count": 0},
            }
            sub = s.post(f"{API}/readiness/student/attempts/{aid}/submit", json=body)
            assert sub.status_code == 200, sub.text
            assert s.post(f"{API}/readiness/student/attempts/{aid}/submit", json=body).status_code == 400
            res = s.get(f"{API}/readiness/student/attempts/{aid}").json()
            print("RESULT", res["result"]["scores"], res["result"]["category"])
            assert res["result"]["category"] in ("siap_tempur", "penguatan_mental", "penguatan_fondasi", "penyelarasan_komitmen")
            assert len(res["result"]["contract_points"]) == 3
            assert res["result"]["scores"]["analytical_foundation"] >= 90  # all correct
            assert "rule_results" not in res["result"]
            # sign
            assert s.post(f"{API}/readiness/student/attempts/{aid}/sign", json={"full_name": "ab"}).status_code == 422
            sg = s.post(f"{API}/readiness/student/attempts/{aid}/sign", json={"full_name": "TEST Siswa Flow"})
            assert sg.status_code == 200
            assert s.post(f"{API}/readiness/student/attempts/{aid}/sign", json={"full_name": "TEST Siswa Flow"}).status_code == 400
            # tutor report reflects
            rep = tutor.get(f"{API}/readiness/coach/courses/course_osn/report").json()
            row = [x for x in rep["students"] if x["student_id"] == sid][0]
            assert row["status"] == "submitted" and row["signed"] is True
            # notification for tutor
            n = tutor.get(f"{API}/notifications").json()
            items_n = n if isinstance(n, list) else n.get("items", n.get("notifications", []))
            assert any("TEST_Siswa Flow" in (x.get("title") or "") for x in items_n)
            # other student cannot read this attempt
            other = login("siswa@lms.id", "Siswa@12345")
            assert other.get(f"{API}/readiness/student/attempts/{aid}").status_code == 404
            # reset
            assert tutor.delete(f"{API}/readiness/coach/attempts/{aid}").status_code == 200
            assert tutor.get(f"{API}/readiness/coach/attempts/{aid}").status_code == 404
        finally:
            mdb.enrollments.delete_one({"id": enr_id})
            mdb.readiness_attempts.delete_many({"student_id": sid})
            mdb.notifications.delete_many({"title": {"$regex": "TEST_Siswa Flow"}})
            mdb.users.delete_one({"id": sid})


# ================= Iteration 2: retest of fixes =================
import sys
sys.path.insert(0, "/app/backend")


def _pkg_body(p, **over):
    b = {k: p[k] for k in ("title", "description", "likert", "rule_problems", "wall_problems", "sjt", "draw")}
    b.update(over)
    return b


# (2) draw validation -> 422 and limits
class TestDrawValidation:
    def test_post_bad_draw_422(self, tutor):
        for draw in ({"rule_count": "abc"}, {"likert_per_dim": 0}, {"likert_per_dim": 11}, {"rule_count": 11}, {"sjt_count": 16}, {"sjt_count": 0}):
            r = tutor.post(f"{API}/readiness/packages", json={"title": "TEST_draw", "draw": draw})
            if r.status_code == 200:
                tutor.delete(f"{API}/readiness/packages/{r.json()['id']}")
            assert r.status_code == 422, (draw, r.status_code, r.text[:200])

    def test_put_bad_draw_and_limits_ok(self, tutor):
        r = tutor.post(f"{API}/readiness/packages", json={"title": "TEST_draw_ok", "draw": {"likert_per_dim": 10, "rule_count": 10, "sjt_count": 15}})
        assert r.status_code == 200, r.text
        pid = r.json()["id"]
        try:
            assert r.json()["draw"] == {"likert_per_dim": 10, "rule_count": 10, "sjt_count": 15}
            p = tutor.get(f"{API}/readiness/packages/{pid}").json()
            assert tutor.put(f"{API}/readiness/packages/{pid}", json=_pkg_body(p, draw={"rule_count": "abc"})).status_code == 422
            assert tutor.put(f"{API}/readiness/packages/{pid}", json=_pkg_body(p, draw={"sjt_count": 16})).status_code == 422
        finally:
            assert tutor.delete(f"{API}/readiness/packages/{pid}").status_code == 200


# (3) notify only on disabled->enabled, (9) delete package referenced by disabled config
class TestConfigNotifyAndDelete:
    def test_notify_transition_only(self, tutor, student):
        from datetime import datetime, timezone
        mdb = _mdb()
        t0 = datetime.now(timezone.utc).isoformat()
        cfg0 = mdb.readiness_configs.find_one({"course_id": "course_utbk"}, {"_id": 0}) or {}
        assert not cfg0.get("enabled"), "precondition: course_utbk disabled"
        dup = tutor.post(f"{API}/readiness/packages/pkg_default/duplicate").json()["id"]
        q = {"title": "Pemetaan Kesiapan OSN tersedia", "created_at": {"$gte": t0}}

        def cnt():
            return mdb.notifications.count_documents({**q, "user_id": student_user_id(student)})
        try:
            put = lambda body: tutor.put(f"{API}/readiness/coach/courses/course_utbk/config", json=body)
            assert put({"enabled": True, "package_id": "pkg_default"}).status_code == 200
            assert cnt() == 1
            assert put({"enabled": True, "package_id": dup}).status_code == 200
            assert put({"enabled": True, "package_id": "pkg_default"}).status_code == 200
            assert cnt() == 1, "package-only change re-notified"
            assert put({"enabled": False, "package_id": dup}).status_code == 200
            assert cnt() == 1
            # delete package referenced by enabled config -> 400 ; by disabled config -> reset to default
            assert put({"enabled": True, "package_id": dup}).status_code == 200
            assert cnt() == 2
            assert tutor.delete(f"{API}/readiness/packages/{dup}").status_code == 400
            assert put({"enabled": False, "package_id": dup}).status_code == 200
            assert tutor.delete(f"{API}/readiness/packages/{dup}").status_code == 200
            cfg = mdb.readiness_configs.find_one({"course_id": "course_utbk"}, {"_id": 0})
            assert cfg["package_id"] == "pkg_default" and cfg["enabled"] is False
            c = [x for x in tutor.get(f"{API}/readiness/coach/courses").json() if x["id"] == "course_utbk"][0]
            assert c["package_id"] == "pkg_default"
        finally:
            mdb.readiness_configs.update_one({"course_id": "course_utbk"}, {"$set": {"enabled": False, "package_id": cfg0.get("package_id", "pkg_default")}})
            mdb.readiness_packages.delete_one({"id": dup})
            mdb.notifications.delete_many(q)


_SID = {}


def student_user_id(s):
    if "id" not in _SID:
        _SID["id"] = s.get(f"{API}/auth/me").json()["id"]
    return _SID["id"]


# (4) category logic & (5) match_answer
class TestScoringV2:
    def test_match_answer_v2(self):
        from readiness_scoring import match_answer
        import readiness_bank as b
        assert match_answer("Zorb 4, Flim 2", ["4"]) is False
        assert match_answer("Flim = 4", ["4"]) is True
        assert match_answer("Flim 4", ["4"]) is True
        assert match_answer("tidak ada ide", b.NEGATIVE_ANSWERS) is False
        assert match_answer("Tidak ada pasangan bilangan bulat", b.NEGATIVE_ANSWERS) is True
        assert match_answer("himpunan kosong", b.NEGATIVE_ANSWERS) is True
        assert match_answer("∅", b.NEGATIVE_ANSWERS) is True
        assert match_answer("Tidak ada solusi", b.NEGATIVE_ANSWERS) is True

    def test_pkg_default_refreshed(self, tutor):
        import readiness_bank as b
        p = tutor.get(f"{API}/readiness/packages/pkg_default").json()
        assert p["wall_problems"][0]["accepted"] == list(b.NEGATIVE_ANSWERS)
        assert "tidak ada" not in p["wall_problems"][0]["accepted"]

    def _run(self, chars, revisions, hints, wall_ok=True, persist=400, sjt_idx=0):
        from readiness_scoring import score_attempt
        drawn = {
            "likert": [{"id": f"l{i}{d}", "dimension": d} for d in ("imposter", "criticism", "panic", "process") for i in range(2)],
            "rule_problems": [{"id": "r1", "title": "a", "accepted": ["OMAB"]}, {"id": "r2", "title": "b", "accepted": ["4"]}],
            "wall_problems": [{"id": "w", "accepted": ["tidak ada pasangan"], "reasoning_keywords": ["paritas", "mod 4"]}],
            "sjt": [{"id": f"s{i}", "scenario": "x", "options": [{"text": "best", "score": 3}, {"text": "bad", "score": 0}]} for i in range(5)],
        }
        sub = {"schedule": ["mon-a", "tue-a", "wed-a", "thu-a", "fri-a"],
               "likert": {it["id"]: 2 for it in drawn["likert"]},
               "rule_responses": [{"item_id": "r1", "conclusion": "OMAB"}, {"item_id": "r2", "conclusion": "Flim 4"}],
               "wall": {"conclusion": "tidak ada pasangan" if wall_ok else "45 dan 1", "scratchpad": "paritas mod 4", "persistence_sec": persist},
               "sjt": [{"item_id": f"s{i}", "option_index": sjt_idx} for i in range(5)],
               "telemetry": {"tab_switches": 0, "total_scratchpad_chars": chars, "scratchpad_revisions": revisions, "hints_used_count": hints}}
        return score_attempt(drawn, sub)

    def test_category_steady_siap_tempur(self):
        r = self._run(chars=300, revisions=3, hints=0)
        s = r["scores"]
        print("steady scores", s, r["category"])
        assert s["analytical_foundation"] >= 55 and s["emotional_resilience"] >= 65 and s["cognitive_stamina"] < 65
        assert r["category"] == "siap_tempur"

    def test_category_hints_penguatan_mental(self):
        r = self._run(chars=300, revisions=3, hints=2)
        assert r["category"] == "penguatan_mental"

    def test_category_low_resilience_penguatan_mental(self):
        r = self._run(chars=300, revisions=3, hints=0, sjt_idx=1)
        assert r["scores"]["emotional_resilience"] < 65
        assert r["category"] == "penguatan_mental"


# (6) scratchpad chars recomputed, (8) progress endpoint
class TestStudentV2:
    def test_progress_and_scratchpad(self, tutor):
        mdb = _mdb()
        email = f"test_stu2_{uuid.uuid4().hex[:6]}@example.com"
        r = requests.post(f"{API}/auth/register", json={"name": "TEST_Siswa V2", "email": email, "password": "Test@12345"})
        assert r.status_code == 200, r.text
        sid = r.json()["id"]
        s = requests.Session()
        s.headers.update({"Authorization": f"Bearer {r.json()['access_token']}"})
        enr_id = f"TEST_enr_{uuid.uuid4().hex[:6]}"
        try:
            mdb.enrollments.insert_one({"id": enr_id, "course_id": "course_osn", "student_id": sid, "status": "active"})
            d = s.post(f"{API}/readiness/student/courses/course_osn/start").json()
            assert "progress" in d and d["progress"] is None
            aid = d["attempt_id"]
            prog = {"stage": 3, "data": {"commitments": [True, True, True], "schedule": ["mon-a"], "likert": {"x": 2}, "rules": [], "wall": {}}, "tel": {"tab_switches": 1}}
            assert s.put(f"{API}/readiness/student/attempts/{aid}/progress", json=prog).status_code == 200
            d2 = s.post(f"{API}/readiness/student/courses/course_osn/start").json()
            assert d2["attempt_id"] == aid and d2["progress"]["stage"] == 3 and d2["progress"]["data"]["schedule"] == ["mon-a"]
            other = login("siswa@lms.id", "Siswa@12345")
            assert other.put(f"{API}/readiness/student/attempts/{aid}/progress", json=prog).status_code == 404
            assert tutor.put(f"{API}/readiness/student/attempts/{aid}/progress", json=prog).status_code == 403
            items = d["items"]
            rules = [{"item_id": p["id"], "scratchpad": "a" * 50, "conclusion": "x", "hint_requests": []} for p in items["rule_problems"]]
            body = {"commitments": [True] * 3, "schedule": ["mon-a", "tue-a", "wed-a", "thu-a", "fri-a"],
                    "likert": {it["id"]: 3 for it in items["likert"]}, "rule_responses": rules,
                    "wall": {"item_id": items["wall_problems"][0]["id"], "scratchpad": "b" * 30, "conclusion": "tidak ada ide", "persistence_sec": 100},
                    "sjt": [{"item_id": x["id"], "option_index": 0} for x in items["sjt"]],
                    "telemetry": {"tab_switches": 0, "total_scratchpad_chars": 99999, "scratchpad_revisions": 5, "hints_used_count": 0}}
            assert s.post(f"{API}/readiness/student/attempts/{aid}/submit", json=body).status_code == 200
            dos = tutor.get(f"{API}/readiness/coach/attempts/{aid}").json()
            exp = 50 * len(rules) + 30
            assert dos["result"]["telemetry"]["total_scratchpad_chars"] == exp
            assert dos["result"]["wall_result"]["correct"] is False  # 'tidak ada ide' not accepted
            # progress after submit -> 404
            assert s.put(f"{API}/readiness/student/attempts/{aid}/progress", json=prog).status_code == 404
        finally:
            mdb.enrollments.delete_one({"id": enr_id})
            mdb.readiness_attempts.delete_many({"student_id": sid})
            mdb.notifications.delete_many({"title": {"$regex": "TEST_Siswa V2"}})
            mdb.users.delete_one({"id": sid})

    def test_bad_telemetry_type(self, tutor):
        """Observation: non-int telemetry values should not 500"""
        mdb = _mdb()
        email = f"test_stu3_{uuid.uuid4().hex[:6]}@example.com"
        r = requests.post(f"{API}/auth/register", json={"name": "TEST_Siswa V3", "email": email, "password": "Test@12345"})
        sid = r.json()["id"]
        s = requests.Session()
        s.headers.update({"Authorization": f"Bearer {r.json()['access_token']}"})
        enr_id = f"TEST_enr_{uuid.uuid4().hex[:6]}"
        try:
            mdb.enrollments.insert_one({"id": enr_id, "course_id": "course_osn", "student_id": sid, "status": "active"})
            aid = s.post(f"{API}/readiness/student/courses/course_osn/start").json()["attempt_id"]
            res = s.post(f"{API}/readiness/student/attempts/{aid}/submit", json={"telemetry": {"tab_switches": "abc"}})
            print("bad telemetry ->", res.status_code)
            assert res.status_code != 500
        finally:
            mdb.enrollments.delete_one({"id": enr_id})
            mdb.readiness_attempts.delete_many({"student_id": sid})
            mdb.notifications.delete_many({"title": {"$regex": "TEST_Siswa V3"}})
            mdb.users.delete_one({"id": sid})


# Race: concurrent start requests (React StrictMode double-effect / double click / 2 tabs) must yield ONE attempt
class TestStartRace:
    def test_concurrent_start_single_attempt(self):
        from concurrent.futures import ThreadPoolExecutor
        mdb = _mdb()
        email = f"test_stu4_{uuid.uuid4().hex[:6]}@example.com"
        r = requests.post(f"{API}/auth/register", json={"name": "TEST_Siswa Race", "email": email, "password": "Test@12345"})
        sid, tok = r.json()["id"], r.json()["access_token"]
        enr_id = f"TEST_enr_{uuid.uuid4().hex[:6]}"
        try:
            mdb.enrollments.insert_one({"id": enr_id, "course_id": "course_osn", "student_id": sid, "status": "active"})
            h = {"Authorization": f"Bearer {tok}"}
            with ThreadPoolExecutor(4) as ex:
                res = list(ex.map(lambda _: requests.post(f"{API}/readiness/student/courses/course_osn/start", headers=h), range(4)))
            ids = {x.json()["attempt_id"] for x in res if x.status_code == 200}
            n = mdb.readiness_attempts.count_documents({"student_id": sid, "course_id": "course_osn"})
            print("distinct attempt ids", len(ids), "db attempts", n)
            assert n == 1 and len(ids) == 1
        finally:
            mdb.enrollments.delete_one({"id": enr_id})
            mdb.readiness_attempts.delete_many({"student_id": sid})
            mdb.users.delete_one({"id": sid})
