export const CATS = {
  siap_tempur: { label: "Siap Tempur (Mandiri & Tahan Tekanan)", short: "Siap Tempur", color: "#059669", bg: "#ECFDF5", ring: "#A7F3D0" },
  penguatan_mental: { label: "Butuh Penguatan Mental (Cepat Panik saat Buntu)", short: "Penguatan Mental", color: "#B45309", bg: "#FEF9C3", ring: "#FDE68A" },
  penguatan_fondasi: { label: "Butuh Penguatan Fondasi (Mental Baja, Konsep Dasar Lemah)", short: "Penguatan Fondasi", color: "#2563EB", bg: "#EFF6FF", ring: "#BFDBFE" },
  penyelarasan_komitmen: { label: "Butuh Penyelarasan Komitmen & Fokus", short: "Penyelarasan Komitmen", color: "#EA580C", bg: "#FFF7ED", ring: "#FED7AA" },
};

export const DIMS = {
  imposter: "Imposter Syndrome / Perbandingan Sosial",
  criticism: "Ketahanan Terhadap Kritik Keras",
  panic: "Regulasi Stres & Kepanikan",
  process: "Orientasi Proses vs Hasil",
};

export const DIM_SHORT = { imposter: "Imposter", criticism: "Kritik Keras", panic: "Panik", process: "Orientasi Hasil" };

export const SCORES = [
  { key: "emotional_resilience", label: "Ketahanan Stres", weight: "30%" },
  { key: "cognitive_stamina", label: "Daya Tahan Kebuntuan", weight: "30%" },
  { key: "analytical_foundation", label: "Penalaran Analitis", weight: "25%" },
  { key: "self_reliance_focus", label: "Kemandirian Fokus", weight: "15%" },
];

export const DAYS = [
  { k: "sen", l: "Sen" }, { k: "sel", l: "Sel" }, { k: "rab", l: "Rab" }, { k: "kam", l: "Kam" },
  { k: "jum", l: "Jum" }, { k: "sab", l: "Sab" }, { k: "min", l: "Min" },
];

export const SLOTS = [
  { k: "pagi", l: "Pagi", t: "05.00–07.00" },
  { k: "siang", l: "Siang", t: "13.00–15.00" },
  { k: "sore", l: "Sore", t: "16.00–18.00" },
  { k: "malam", l: "Malam", t: "19.00–21.00" },
];

export const STAGES = [
  { no: 1, title: "Kalibrasi Realitas", min: 3 },
  { no: 2, title: "Barometer Stres", min: 5 },
  { no: 3, title: "Daya Tahan Kognitif", min: 15 },
  { no: 4, title: "Dinding Kebuntuan", min: 10 },
  { no: 5, title: "Reaksi Spontan", min: 7 },
];

export const fmtTime = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export const coachBase = (role) => (role === "admin" ? "/admin/readiness" : "/tutor/readiness");
