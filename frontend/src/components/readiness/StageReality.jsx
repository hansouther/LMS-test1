import { useEffect, useState } from "react";
import { CheckCircle2, Lock, Mountain, Timer, MessageSquareWarning, TrendingUp, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DAYS, SLOTS } from "@/lib/readiness";

const FACTS = [
  { icon: Mountain, big: "70%", text: "soal latihan di minggu-minggu awal kemungkinan besar belum bisa kamu selesaikan. Itu normal dan memang dirancang begitu." },
  { icon: Timer, big: "10–15 jam", text: "belajar mandiri per minggu, di luar sesi bersama pembina dan tugas sekolah." },
  { icon: MessageSquareWarning, big: "Koreksi tajam", text: "pada langkah pengerjaanmu akan sering terjadi. Tujuannya mengasah, bukan menjatuhkan." },
  { icon: TrendingUp, big: "4–6 minggu", text: "pertama progres sering terasa lambat sebelum pola berpikir olimpiade mulai terbentuk." },
];

const COMMITS = [
  "Saya memahami bahwa gagal menyelesaikan banyak soal di awal adalah bagian normal dari pelatihan.",
  "Saya bersedia meluangkan waktu belajar mandiri secara konsisten setiap minggu.",
  "Saya siap menerima koreksi dari pembina sebagai bahan perbaikan, bukan sebagai penilaian diri.",
];

function CommitItem({ i, text, checked, unlocked, onCheck }) {
  return (
    <button type="button" disabled={!unlocked} onClick={onCheck} data-testid={`commit-checkbox-${i}`}
      className={`w-full text-left flex items-start gap-3 rounded-xl border p-4 transition-colors duration-300 ${checked ? "border-[#059669] bg-[#ECFDF5]" : unlocked ? "border-[#CBD5E1] bg-white hover:border-[#4F46E5]" : "border-[#E2E8F0] bg-[#F8FAFC] opacity-60 cursor-not-allowed"}`}>
      <span className="mt-0.5">{checked ? <CheckCircle2 className="h-5 w-5 text-[#059669]" /> : unlocked ? <span className="block h-5 w-5 rounded-md border-2 border-[#94A3B8]" /> : <Lock className="h-5 w-5 text-[#94A3B8]" />}</span>
      <span className="text-sm text-[#334155] leading-relaxed">{text}</span>
    </button>
  );
}

function Scheduler({ value, onToggle }) {
  const days = new Set(value.map((c) => c.split("-")[0])).size;
  return (
    <div data-testid="study-scheduler">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-separate border-spacing-1.5">
          <thead><tr><th />{DAYS.map((d) => <th key={d.k} className="text-xs font-semibold text-[#64748B]">{d.l}</th>)}</tr></thead>
          <tbody>
            {SLOTS.map((s) => (
              <tr key={s.k}>
                <td className="pr-2 text-xs text-[#475569] whitespace-nowrap"><span className="font-semibold">{s.l}</span><br /><span className="text-[10px] text-[#94A3B8]">{s.t}</span></td>
                {DAYS.map((d) => {
                  const key = `${d.k}-${s.k}`;
                  const on = value.includes(key);
                  return (
                    <td key={key}>
                      <button type="button" onClick={() => onToggle(key)} data-testid={`slot-${key}`}
                        className={`h-10 w-full rounded-lg border transition-colors duration-200 ${on ? "bg-[#4F46E5] border-[#4F46E5]" : "bg-white border-[#E2E8F0] hover:bg-[#EEF2FF]"}`} aria-pressed={on} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-[#475569]" data-testid="schedule-summary">
        Total: <b className="text-[#0F172A]">{value.length * 2} jam/minggu</b> di <b className="text-[#0F172A]">{days} hari</b>
        <span className="text-[#94A3B8]"> · disarankan 10–15 jam di minimal 4 hari</span>
      </p>
    </div>
  );
}

export default function StageReality({ data, setData, onNext }) {
  const [unlocked, setUnlocked] = useState(0);
  const checks = data.commitments;
  const nextIdx = checks.findIndex((c) => !c);

  useEffect(() => {
    if (nextIdx === -1) return undefined;
    const t = setTimeout(() => setUnlocked(nextIdx + 1), 2000);
    return () => clearTimeout(t);
  }, [nextIdx]);

  const check = (i) => setData((d) => ({ ...d, commitments: d.commitments.map((c, j) => (j === i ? true : c)) }));
  const toggle = (k) => setData((d) => ({ ...d, schedule: d.schedule.includes(k) ? d.schedule.filter((x) => x !== k) : [...d.schedule, k] }));
  const ready = checks.every(Boolean) && data.schedule.length > 0;

  return (
    <div className="space-y-10" data-testid="stage-1">
      <section>
        <h2 className="font-head text-2xl sm:text-3xl font-semibold text-[#0F172A]">Seperti apa rasanya pelatihan intensif OSN?</h2>
        <p className="mt-2 text-[#475569] max-w-2xl">Ini bukan ujian seleksi. Semua siswa tetap ikut pelatihan. Kami hanya ingin kamu tahu gambaran jujurnya sejak awal.</p>
        <div className="mt-6 grid sm:grid-cols-2 gap-4">
          {FACTS.map((f, i) => (
            <div key={i} className="rounded-2xl bg-white border border-[#E2E8F0] p-5 animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: `${i * 90}ms`, animationFillMode: "both" }}>
              <f.icon className="h-5 w-5 text-[#4F46E5]" />
              <p className="mt-3 font-head text-2xl font-semibold text-[#0F172A]">{f.big}</p>
              <p className="mt-1 text-sm text-[#475569] leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h3 className="font-head text-lg font-semibold text-[#0F172A]">Komitmen awal</h3>
        <p className="text-sm text-[#64748B] mt-1">Baca setiap pernyataan dengan tenang. Pernyataan berikutnya terbuka setelah jeda singkat.</p>
        <div className="mt-4 space-y-3">
          {COMMITS.map((t, i) => <CommitItem key={i} i={i} text={t} checked={checks[i]} unlocked={i < unlocked && (i === 0 || checks[i - 1])} onCheck={() => check(i)} />)}
        </div>
      </section>
      <section>
        <h3 className="font-head text-lg font-semibold text-[#0F172A]">Jadwal belajar mandiri yang realistis</h3>
        <p className="text-sm text-[#64748B] mt-1 mb-4">Pilih slot yang benar-benar bisa kamu jaga setiap minggu (1 kotak = 2 jam).</p>
        <Scheduler value={data.schedule} onToggle={toggle} />
      </section>
      <div className="flex justify-end">
        <Button disabled={!ready} onClick={onNext} className="rounded-full h-11 px-6 bg-[#4F46E5] hover:bg-[#4338CA]" data-testid="stage-1-next">Lanjut ke Barometer <ArrowRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
