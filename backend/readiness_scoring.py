import re
from readiness_bank import DIMENSIONS

CATEGORIES = {
    "siap_tempur": {
        "label": "Siap Tempur (Mandiri & Tahan Tekanan)",
        "action": "Siap untuk latihan intensitas tinggi dan paket soal tingkat nasional sejak minggu pertama.",
    },
    "penguatan_mental": {
        "label": "Butuh Penguatan Mental (Cepat Panik saat Buntu)",
        "action": "Berikan scaffolding tingkat kesulitan bertahap dan normalisasi kegagalan selama 3 minggu pertama.",
    },
    "penguatan_fondasi": {
        "label": "Butuh Penguatan Fondasi (Mental Baja, Konsep Dasar Lemah)",
        "action": "Tempatkan di klinik logika/aljabar dasar selama 2 minggu sebelum bergabung dengan latihan lanjutan.",
    },
    "penyelarasan_komitmen": {
        "label": "Butuh Penyelarasan Komitmen & Fokus",
        "action": "Jadwalkan sesi penyelarasan ekspektasi 1-on-1 bersama pembina dan orang tua sebelum pelatihan dimulai.",
    },
}

DIM_SHORT = {
    "imposter": "perbandingan sosial",
    "criticism": "kritik keras",
    "panic": "kepanikan saat menghadapi soal asing",
    "process": "orientasi pada hasil akhir",
}


def _norm(s):
    return re.sub(r"\s+", "", str(s or "").lower())


def match_answer(text, accepted, mode="any"):
    t_raw, t = str(text or "").lower(), _norm(text)
    if not t:
        return False

    nums = re.findall(r"-?\d+", t_raw)

    def hit(a):
        a = str(a).strip().lower()
        if re.fullmatch(r"-?\d+", a):
            return bool(nums) and nums[-1] == a
        return _norm(a) in t

    res = [hit(a) for a in accepted or []]
    return bool(res) and (all(res) if mode == "all" else any(res))


def _clamp(v):
    return max(0, min(100, round(v)))


def _barometer(drawn_likert, answers):
    dims = {}
    for it in drawn_likert:
        v = answers.get(it["id"])
        if isinstance(v, int) and 1 <= v <= 5:
            dims.setdefault(it["dimension"], []).append(v)
    out = {}
    for k in DIMENSIONS:
        vals = dims.get(k) or [3]
        mean = sum(vals) / len(vals)
        out[k] = {"label": DIMENSIONS[k], "mean": round(mean, 2), "stress": _clamp((mean - 1) / 4 * 100), "alert": mean >= 4}
    return out


def score_attempt(drawn, sub):
    tel = sub.get("telemetry") or {}
    tabs = int(tel.get("tab_switches", 0))
    chars = int(tel.get("total_scratchpad_chars", 0))
    revisions = int(tel.get("scratchpad_revisions", 0))
    hints = int(tel.get("hints_used_count", 0))
    wall = sub.get("wall") or {}
    persist = int(wall.get("persistence_sec", tel.get("wall_persistence_sec", 0)))

    rules = []
    rmap = {r.get("item_id"): r for r in sub.get("rule_responses") or []}
    early_hints = 0
    for it in drawn["rule_problems"]:
        r = rmap.get(it["id"], {})
        ok = match_answer(r.get("conclusion"), it.get("accepted"), it.get("match", "any"))
        for h in r.get("hint_requests") or []:
            if h.get("delay_sec", 999) < 30:
                early_hints += 1
        rules.append({"item_id": it["id"], "title": it["title"], "correct": ok, "conclusion": r.get("conclusion", ""),
                      "scratchpad": r.get("scratchpad", ""), "hints_used": len(r.get("hint_requests") or []),
                      "time_sec": r.get("time_sec", 0), "expected": ", ".join(it.get("accepted", [])[:3])})

    wi = drawn["wall_problems"][0] if drawn["wall_problems"] else None
    wall_correct, reasoning_hits = False, 0
    if wi:
        wall_correct = match_answer(wall.get("conclusion"), wi.get("accepted"), wi.get("match", "any"))
        text = _norm(f"{wall.get('scratchpad', '')} {wall.get('conclusion', '')}")
        reasoning_hits = sum(1 for k in wi.get("reasoning_keywords", []) if _norm(k) in text)
    wall_score = (0.65 if wall_correct else 0) + 0.35 * min(reasoning_hits / 2, 1)

    rule_frac = sum(r["correct"] for r in rules) / len(rules) if rules else 0
    analytical = _clamp((rule_frac * 0.6 + wall_score * 0.4) * 100)

    persist_pts = 40 if wall_correct else min(persist / 480, 1) * 40
    stamina = _clamp(min(chars / 700, 1) * 40 + min(revisions / 25, 1) * 20 + persist_pts)

    baro = _barometer(drawn["likert"], sub.get("likert") or {})
    likert_res = 100 - sum(d["stress"] for d in baro.values()) / len(baro)
    smap = {s.get("item_id"): s for s in sub.get("sjt") or []}
    sjt_rows, sjt_pts = [], 0
    for it in drawn["sjt"]:
        s = smap.get(it["id"], {})
        idx = s.get("option_index")
        opt = it["options"][idx] if isinstance(idx, int) and 0 <= idx < len(it["options"]) else None
        pts = opt["score"] if opt else 0
        sjt_pts += pts
        sjt_rows.append({"item_id": it["id"], "scenario": it["scenario"], "choice": opt["text"] if opt else None,
                         "score": pts, "timed_out": opt is None, "time_ms": s.get("time_ms", 60000)})
    sjt_pct = sjt_pts / (3 * len(drawn["sjt"])) * 100 if drawn["sjt"] else 50
    resilience = _clamp(0.6 * likert_res + 0.4 * sjt_pct)

    self_rel = _clamp(100 - min(tabs * 8, 56) - hints * 10 - early_hints * 5)

    sched = sub.get("schedule") or []
    weekly_hours = len(sched) * 2
    study_days = len({c.split("-")[0] for c in sched})

    scores = {"cognitive_stamina": stamina, "emotional_resilience": resilience,
              "analytical_foundation": analytical, "self_reliance_focus": self_rel}
    overall = _clamp(stamina * 0.3 + resilience * 0.3 + analytical * 0.25 + self_rel * 0.15)

    if tabs >= 5 or chars < 120 or weekly_hours < 8 or study_days < 3:
        cat = "penyelarasan_komitmen"
    elif stamina >= 65 and resilience >= 65 and analytical >= 55:
        cat = "siap_tempur"
    elif analytical >= 55:
        steady = resilience >= 65 and hints < 2 and (stamina >= 55 or wall_correct)
        cat = "siap_tempur" if steady else "penguatan_mental"
    elif stamina >= 55 and resilience >= 60:
        cat = "penguatan_fondasi"
    else:
        cat = "penguatan_mental" if resilience < 60 else "penguatan_fondasi"

    telemetry = {"tab_switches": tabs, "total_scratchpad_chars": chars, "scratchpad_revisions": revisions,
                 "hints_used_count": hints, "wall_persistence_sec": persist, "early_hints": early_hints}
    result = {
        "scores": scores, "overall": overall, "category": cat, "category_label": CATEGORIES[cat]["label"],
        "category_action": CATEGORIES[cat]["action"], "barometer": baro, "telemetry": telemetry,
        "rule_results": rules, "sjt_results": sjt_rows, "sjt_pct": round(sjt_pct),
        "wall_result": {"correct": wall_correct, "reasoning_hits": reasoning_hits, "persistence_sec": persist,
                        "skipped": bool(wall.get("skipped")), "scratchpad": wall.get("scratchpad", ""),
                        "conclusion": wall.get("conclusion", ""), "explanation": wi.get("explanation") if wi else ""},
        "schedule": sched, "weekly_hours": weekly_hours, "study_days": study_days,
    }
    result["insight"] = build_insight(result)
    result["contract_points"] = build_contract(result)
    result["coach_tips"] = build_coach_tips(result)
    return result


def _weakest_dim(baro):
    return max(baro.items(), key=lambda kv: kv[1]["stress"])[0]


def build_insight(r):
    s, cat, t = r["scores"], r["category"], r["telemetry"]
    weak = DIM_SHORT[_weakest_dim(r["barometer"])]
    mins = round(t["wall_persistence_sec"] / 60)
    window = f"{mins} menit pertama" if mins >= 2 and not r["wall_result"]["correct"] else "beberapa menit pertama"
    minutes = max(1, mins)
    if cat == "siap_tempur":
        main = (f"Kamu mampu bertahan di soal yang sangat menantang selama sekitar {minutes} menit dan tetap berpikir jernih. "
                "Kemandirian dan ketahananmu adalah modal besar untuk latihan intensif.")
    elif cat == "penguatan_mental":
        main = ("Kamu memiliki logika yang tajam, namun cenderung cepat merasa tertekan jika dalam "
                f"{window} belum menemukan pola jawaban. Kebuntuan adalah bagian normal dari proses, bukan tanda kamu tidak mampu.")
    elif cat == "penguatan_fondasi":
        main = ("Mentalmu kuat: kamu terus mencoba, merevisi, dan tidak mudah menyerah. "
                "Yang perlu diperkuat adalah fondasi konsep dasar, sehingga energi juangmu berubah menjadi jawaban yang tepat.")
    else:
        main = ("Kamu punya potensi, tetapi fokus dan ritme belajarmu masih mudah terpecah. "
                "Dengan jadwal yang lebih konsisten dan kebiasaan menulis proses berpikir, kemampuanmu akan jauh lebih terlihat.")
    return f"{main} Area yang paling perlu kamu rawat saat ini adalah respons terhadap {weak}."


def build_contract(r):
    cat, weak = r["category"], _weakest_dim(r["barometer"])
    base = {
        "siap_tempur": "Saya akan mengerjakan paket soal tingkat nasional setiap minggu dan membagikan satu pembahasan ke teman kelompok.",
        "penguatan_mental": "Saya akan bertahan minimal 15 menit pada setiap soal sulit sebelum meminta petunjuk, sambil menuliskan semua percobaan di scratchpad.",
        "penguatan_fondasi": "Saya akan mengikuti klinik logika & aljabar dasar selama 2 minggu pertama dan menuntaskan semua latihan fondasinya.",
        "penyelarasan_komitmen": "Saya akan mematuhi jadwal belajar mingguan yang saya pilih dan menjauhkan ponsel/tab lain saat sesi belajar mandiri.",
    }[cat]
    dim_point = {
        "imposter": "Saya akan membandingkan progres saya dengan diri saya minggu lalu, bukan dengan kecepatan teman lain.",
        "criticism": "Saya akan menganggap koreksi pembina sebagai peta perbaikan, dan mencatat satu pelajaran dari setiap koreksi.",
        "panic": "Saat bertemu soal asing, saya akan berhenti sejenak, menuliskan apa yang diketahui, lalu mencoba satu kasus kecil terlebih dahulu.",
        "process": "Saya akan menghargai proses membedah soal walau belum menemukan jawaban akhir, dan menuliskan refleksi setelah setiap sesi.",
    }[weak]
    return [base, dim_point, f"Saya berkomitmen hadir dan belajar mandiri sekitar {max(r['weekly_hours'], 10)} jam per minggu, serta jujur melapor ke pembina jika merasa kewalahan."]


def build_coach_tips(r):
    t, cat, baro = r["telemetry"], r["category"], r["barometer"]
    tips = [CATEGORIES[cat]["action"]]
    if baro["imposter"]["alert"]:
        tips.append("Hindari mengumumkan peringkat secara terbuka; berikan umpan balik progres personal untuk meredam perbandingan sosial.")
    if baro["criticism"]["alert"]:
        tips.append("Sampaikan koreksi secara privat atau tertulis dengan pola 'apa yang sudah benar → apa yang perlu diperbaiki'.")
    if baro["panic"]["alert"]:
        tips.append("Latih teknik 'tulis yang diketahui dulu' dan berikan soal asing dengan istilah yang dijelaskan di awal.")
    if baro["process"]["alert"]:
        tips.append("Apresiasi kualitas proses (ide, percobaan, revisi) secara eksplisit, bukan hanya jawaban akhir.")
    if t["hints_used_count"] >= 2 or t["early_hints"]:
        tips.append("Siswa cepat mencari bantuan: tetapkan aturan 'coba 15 menit dulu' dan berikan petunjuk bertingkat yang kecil.")
    if t["tab_switches"] >= 3:
        tips.append(f"Terdeteksi {t['tab_switches']} kali pindah tab saat tidak nyaman dengan ketidakpastian; dorong sesi belajar bebas gawai.")
    if t["wall_persistence_sec"] < 300 and not r["wall_result"]["correct"]:
        tips.append("Persistensi di soal buntu rendah; mulai dengan soal yang bisa dipecah menjadi langkah-langkah kecil yang bisa dirayakan.")
    if r["weekly_hours"] < 10:
        tips.append(f"Ketersediaan belajar hanya {r['weekly_hours']} jam/minggu; diskusikan penyesuaian jadwal bersama orang tua.")
    return tips
