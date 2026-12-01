import random
from utils import new_id

DIMENSIONS = {
    "imposter": "Imposter Syndrome / Perbandingan Sosial",
    "criticism": "Ketahanan Terhadap Kritik Keras",
    "panic": "Regulasi Stres & Kepanikan",
    "process": "Orientasi Proses vs Hasil",
}

NEGATIVE_ANSWERS = ["tidak ada pasangan", "tidak ada solusi", "tidak ada bilangan", "tidak ada yang memenuhi",
                    "tidak ada (x", "tidak terdapat pasangan", "tidak terdapat solusi", "tidak mempunyai solusi",
                    "tidak memiliki solusi", "tidak ada penyelesaian", "himpunan kosong", "∅", "no solution"]

VOWEL_NEXT = {"A": "E", "E": "I", "I": "O", "O": "U", "U": "A"}
WORDS = ["BUMI", "LANGIT", "SAMUDRA", "PELANGI", "GUNUNG", "MERAPI", "CAHAYA", "BINTANG", "SEMESTA", "ATOM", "ORBIT", "KRISTAL"]

WORD_RULES = (
    "Sebuah mesin memproses kata kapital dengan aturan berurutan:\n"
    "1. Jika banyak huruf kata GENAP, urutan huruf dibalik.\n"
    "2. Jika banyak huruf kata GANJIL, huruf pertama dipindah ke posisi paling akhir.\n"
    "3. Setelah itu, setiap huruf vokal diganti vokal berikutnya: A→E, E→I, I→O, O→U, U→A.\n\n"
    "Contoh: KOTA (4 huruf, genap) → dibalik menjadi ATOK → vokal diganti → ETUK."
)

ECO_RULES = (
    "Di Planet X hidup tiga spesies: Zorb, Flim, dan Krat. Setiap hari terjadi peristiwa berikut secara berurutan:\n"
    "1. Jumlah Flim bertambah sebanyak jumlah Zorb saat itu.\n"
    "2. Setiap Krat memakan tepat 1 Flim (Flim tidak bisa kurang dari 0).\n"
    "3. Jika sisa Flim GENAP, Zorb bertambah 2. Jika GANJIL, Zorb berkurang 1 (minimal 0).\n"
    "4. Jika sisa Flim lebih dari 10, lahir 1 Krat baru."
)


def _word_step1(w):
    return w[::-1] if len(w) % 2 == 0 else w[1:] + w[0]


def transform_word(w):
    return "".join(VOWEL_NEXT.get(c, c) for c in _word_step1(w))


def word_problem(word):
    step = _word_step1(word)
    kind = "genap" if len(word) % 2 == 0 else "ganjil"
    return {
        "id": new_id(), "title": "Mesin Transformasi Kata", "rules": WORD_RULES,
        "question": f"Apa keluaran mesin jika masukannya adalah kata {word}?",
        "accepted": [transform_word(word)],
        "hint1": "Hitung dulu banyak huruf kata masukan, lalu tentukan apakah aturan 1 atau aturan 2 yang berlaku.",
        "hint2": f"{word} memiliki {len(word)} huruf ({kind}) sehingga langkah pertama menghasilkan {step}. Sekarang ganti vokalnya satu per satu.",
        "explanation": f"{word} → {step} → {transform_word(word)}",
    }


def simulate_eco(z, f, k, days):
    log = []
    for _ in range(days):
        f += z
        f = max(f - k, 0)
        z = z + 2 if f % 2 == 0 else max(z - 1, 0)
        if f > 10:
            k += 1
        log.append((z, f, k))
    return log


def eco_problem(z, f, k, days):
    log = simulate_eco(z, f, k, days)
    d1 = log[0]
    return {
        "id": new_id(), "title": "Hukum Ekologi Planet X", "rules": ECO_RULES,
        "question": f"Pada awal hari ke-1 terdapat {z} Zorb, {f} Flim, dan {k} Krat. Berapa jumlah Flim pada akhir hari ke-{days}?",
        "accepted": [str(log[-1][1])],
        "hint1": "Kerjakan hari per hari dan catat ketiga populasi dalam tabel kecil di scratchpad.",
        "hint2": f"Akhir hari ke-1: Zorb = {d1[0]}, Flim = {d1[1]}, Krat = {d1[2]}.",
        "explanation": " · ".join(f"Hari {i + 1}: Z={a}, F={b}, K={c}" for i, (a, b, c) in enumerate(log)),
    }


def square_pairs(n):
    out = []
    a = 1
    while a * a < n:
        if n % a == 0:
            b = n // a
            if (a + b) % 2 == 0 and a < b:
                out.append(((a + b) // 2, (b - a) // 2))
        a += 1
    return sorted(out)


def wall_problem(n):
    pairs = square_pairs(n)
    item = {
        "id": new_id(), "title": "Dinding Kebuntuan: Selisih Kuadrat",
        "text": f"Carilah semua pasangan bilangan bulat positif $(x, y)$ yang memenuhi $x^2 - y^2 = {n}$ dan jelaskan alasan matematisnya.",
        "reasoning_keywords": ["(x+y)(x-y)", "faktor", "paritas", "genap", "ganjil", "mod 4", "modulo"],
    }
    if pairs:
        item["accepted"] = [f"({x},{y})" for x, y in pairs]
        item["match"] = "all"
        item["explanation"] = f"Faktorkan {n} = (x+y)(x−y) dengan kedua faktor berparitas sama. Solusi: " + ", ".join(item["accepted"])
    else:
        item["accepted"] = list(NEGATIVE_ANSWERS)
        item["match"] = "any"
        item["explanation"] = (f"{n} ≡ {n % 4} (mod 4). Karena (x+y) dan (x−y) selalu berparitas sama, hasil kalinya ganjil atau "
                               f"kelipatan 4, sehingga tidak ada pasangan yang memenuhi.")
    return item


def generate(kind):
    if kind == "rule_word":
        return word_problem(random.choice(WORDS))
    if kind == "rule_eco":
        return eco_problem(random.randint(1, 5), random.randint(2, 8), random.randint(1, 3), random.randint(2, 4))
    if kind == "wall_squares":
        return wall_problem(random.choice([n for n in range(500, 3001) if n % 4 == 2 or random.random() < 0.15]))
    raise ValueError("Jenis generator tidak dikenal")


def _lk(dim, text):
    return {"id": new_id(), "dimension": dim, "text": text}


def _sjt(scenario, opts):
    return {"id": new_id(), "scenario": scenario, "options": [{"text": t, "score": s} for t, s in opts]}


def default_package():
    likert = [
        _lk("imposter", "Saya merasa minder dan ingin berhenti ketika melihat teman sekelas menyelesaikan soal jauh lebih cepat dari saya."),
        _lk("imposter", "Saya sering merasa terpilih ikut pembinaan hanya karena kebetulan, bukan karena kemampuan saya."),
        _lk("imposter", "Ketika nilai try out saya di bawah rata-rata, saya langsung berpikir bahwa saya memang tidak berbakat di bidang ini."),
        _lk("criticism", "Ketika pembina mengatakan langkah pengerjaan saya salah total di depan kelas, saya cenderung kehilangan semangat belajar hari itu."),
        _lk("criticism", "Saya lebih memilih diam dan tidak menunjukkan jawaban saya daripada berisiko dikoreksi di depan teman-teman."),
        _lk("criticism", "Coretan koreksi yang tajam pada lembar jawaban membuat saya enggan membuka kembali soal tersebut."),
        _lk("panic", "Saat melihat soal dengan istilah atau rumus yang belum pernah diajarkan guru sekolah, pikiran saya langsung buntu."),
        _lk("panic", "Jika waktu tinggal sedikit dan saya belum menemukan jawaban, saya sulit berpikir jernih."),
        _lk("panic", "Ketika soal pertama dalam tes terasa sulit, saya khawatir seluruh tes akan berantakan."),
        _lk("process", "Bagi saya, menghabiskan 1 jam untuk membedah 1 soal tanpa ketemu jawaban akhir terasa seperti membuang waktu."),
        _lk("process", "Saya lebih suka langsung melihat kunci jawaban daripada mencoba lagi soal yang belum berhasil saya selesaikan."),
        _lk("process", "Saya merasa belajar hanya berhasil jika nilai saya tinggi, bukan karena saya memahami cara berpikirnya."),
    ]
    sjt = [
        _sjt("Hasil try out pertamamu adalah yang paling rendah di kelompok pembinaan, dan peringkatnya dibagikan di grup kelas. Apa yang paling mungkin kamu lakukan?", [
            ("Meminta waktu ke pembina untuk membahas soal yang salah dan menyusun rencana perbaikan.", 3),
            ("Menerima hasilnya dan diam-diam mengulang soal-soal yang salah sendiri.", 2),
            ("Merasa malu dan menghindari grup kelas selama beberapa hari.", 1),
            ("Mempertimbangkan untuk mengundurkan diri karena merasa tidak pantas.", 0)]),
        _sjt("Minggu depan ada ujian tengah semester di sekolah, bersamaan dengan tenggat tugas pembinaan OSN yang cukup berat.", [
            ("Membuat jadwal harian yang membagi waktu, lalu mengabari pembina tentang kondisi ini lebih awal.", 3),
            ("Fokus ke ujian sekolah dulu, lalu mengerjakan tugas OSN seadanya di akhir.", 2),
            ("Begadang beberapa malam untuk mengejar keduanya tanpa bilang siapa-siapa.", 1),
            ("Melewatkan tugas OSN tanpa kabar karena terlalu sibuk.", 0)]),
        _sjt("Sudah 40 menit kamu mengerjakan satu soal dan belum menemukan arah. Teman di sebelahmu menawarkan untuk memberi tahu jawabannya.", [
            ("Menolak dengan sopan, menuliskan apa yang sudah dicoba, lalu meminta petunjuk kecil jika masih buntu.", 3),
            ("Meminta teman menjelaskan idenya saja, bukan jawaban akhirnya.", 2),
            ("Menerima jawabannya agar tidak tertinggal.", 1),
            ("Menutup soal dan berpindah ke aktivitas lain karena sudah kesal.", 0)]),
        _sjt("Pembina mengatakan di depan kelas bahwa langkah pembuktianmu 'tidak valid sama sekali'.", [
            ("Mencatat bagian yang dianggap tidak valid dan bertanya setelah kelas agar paham letak kesalahannya.", 3),
            ("Merasa kesal sebentar, lalu membaca ulang pembuktian di rumah.", 2),
            ("Tidak mau menunjukkan pekerjaan lagi di pertemuan berikutnya.", 1),
            ("Merasa pembina tidak menyukaimu dan kehilangan motivasi.", 0)]),
        _sjt("Teman satu sekolahmu sudah menguasai materi yang baru akan kamu pelajari, dan ia sering memamerkannya.", [
            ("Menjadikannya motivasi dan bertanya sumber belajarnya.", 3),
            ("Fokus pada progres diri sendiri dan tidak terlalu memikirkannya.", 2),
            ("Merasa tertinggal dan belajar dengan cemas sampai larut malam.", 1),
            ("Merasa tidak akan pernah bisa menyusul dan mulai malas belajar.", 0)]),
        _sjt("Setelah 3 minggu pembinaan, nilaimu belum naik meskipun kamu merasa sudah belajar keras.", [
            ("Mengevaluasi cara belajar bersama pembina dan mencoba strategi yang berbeda.", 3),
            ("Terus belajar dengan cara yang sama sambil berharap hasilnya berubah.", 2),
            ("Mengurangi jam belajar karena merasa usahanya sia-sia.", 1),
            ("Menyimpulkan bahwa kamu memang tidak berbakat.", 0)]),
        _sjt("Orang tuamu berharap kamu pasti lolos ke tingkat nasional dan sering menanyakan peringkatmu.", [
            ("Mengajak orang tua berdiskusi tentang proses pembinaan dan target yang realistis.", 3),
            ("Menjawab seperlunya dan tetap fokus belajar.", 2),
            ("Menyembunyikan nilai yang kurang baik agar mereka tidak kecewa.", 1),
            ("Merasa sangat tertekan hingga sulit tidur sebelum setiap tes.", 0)]),
    ]
    return {
        "title": "Paket Standar Pemetaan Kesiapan OSN",
        "description": "Template bawaan: 12 pernyataan barometer, 2 soal aturan baru, 1 soal dinding kebuntuan, dan 7 dilema SJT. Soal diambil acak per siswa.",
        "likert": likert,
        "rule_problems": [word_problem("BUMI"), eco_problem(3, 4, 2, 3)],
        "wall_problems": [wall_problem(2026)],
        "sjt": sjt,
        "draw": {"likert_per_dim": 2, "rule_count": 2, "sjt_count": 5},
    }
