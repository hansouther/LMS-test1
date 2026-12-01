import { useEffect, useRef, useState } from "react";
import { Lightbulb, ArrowRight, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import MathText from "@/components/common/MathText";
import Scratchpad from "@/components/readiness/Scratchpad";
import useElapsed from "@/hooks/useElapsed";

const STAGE_SEC = 15 * 60;

function HintBox({ problem, elapsed, used, onUse }) {
  const avail = [elapsed >= 180, elapsed >= 360];
  return (
    <div className="rounded-2xl border border-dashed border-[#C7D2FE] bg-[#F5F7FF] p-4" data-testid="hint-tracker">
      <p className="flex items-start gap-2 text-xs text-[#4338CA] leading-relaxed"><Info className="h-4 w-4 shrink-0" />
        Petunjuk bukan hukuman. Kami hanya mencatat kapan kamu merasa butuh bantuan saat buntu, agar pembina memahami gaya belajarmu.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {[1, 2].map((n) => avail[n - 1] && !used.includes(n) && (n === 1 || used.includes(1)) && (
          <Button key={n} size="sm" variant="outline" onClick={() => onUse(n)} className="rounded-full border-[#4F46E5] text-[#4F46E5] hover:bg-[#EEF2FF]" data-testid={`hint-${n}-btn`}>
            <Lightbulb className="h-4 w-4" /> Minta Petunjuk {n}
          </Button>
        ))}
        {!avail[0] && <span className="text-xs text-[#64748B]">Petunjuk 1 tersedia setelah menit ke-3.</span>}
      </div>
      {used.map((n) => (
        <p key={n} className="mt-3 text-sm text-[#1E293B] bg-white rounded-xl p-3 border border-[#E0E7FF]" data-testid={`hint-${n}-text`}>
          <b className="text-[#4F46E5]">Petunjuk {n}:</b> {problem[`hint${n}`]}
        </p>
      ))}
    </div>
  );
}

export default function StageCognitive({ items, data, setData, tel, onNext }) {
  const [idx, setIdx] = useState(0);
  const stageSec = useElapsed(true);
  const elapsed = useElapsed(true, idx);
  const startRef = useRef(Date.now());
  const p = items[idx];
  const resp = data.rules[idx] || { item_id: p.id, scratchpad: "", conclusion: "", hint_requests: [] };
  const used = resp.hint_requests.map((h) => h.level);

  const update = (patch) => setData((d) => {
    const rules = [...d.rules];
    rules[idx] = { ...resp, ...patch };
    return { ...d, rules };
  });

  const requestHint = (n) => {
    tel.addHint();
    update({ hint_requests: [...resp.hint_requests, { level: n, at_sec: Math.round(elapsed), delay_sec: Math.round(elapsed - (n === 1 ? 180 : 360)) }] });
  };

  const advance = () => {
    update({ time_sec: Math.round((Date.now() - startRef.current) / 1000) });
    startRef.current = Date.now();
    if (idx + 1 < items.length) setIdx(idx + 1);
    else onNext();
  };

  useEffect(() => { if (stageSec >= STAGE_SEC) onNext(); }, [stageSec >= STAGE_SEC]); // eslint-disable-line react-hooks/exhaustive-deps

  const canSubmit = resp.scratchpad.length >= 50 && resp.conclusion.trim();
  return (
    <div data-testid="stage-3">
      <div className="flex items-center justify-between mb-4 text-sm text-[#64748B]">
        <span data-testid="cognitive-problem-index">Soal {idx + 1} dari {items.length}</span>
        <span className="font-mono2" data-testid="cognitive-stage-left">Sisa tahap: {Math.max(0, Math.ceil((STAGE_SEC - stageSec) / 60))} menit</span>
      </div>
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <aside className="lg:sticky lg:top-28 rounded-2xl bg-[#0F172A] text-white p-6 sm:p-7" data-testid="cognitive-problem">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#A5B4FC]">Sistem Aturan Baru</p>
          <h3 className="mt-2 font-head text-xl font-semibold">{p.title}</h3>
          <MathText as="div" text={p.rules} className="mt-4 text-sm leading-relaxed text-[#CBD5E1]" />
          <div className="mt-5 rounded-xl bg-white/10 p-4"><MathText as="p" text={p.question} className="font-medium text-white" /></div>
          <p className="mt-4 text-xs text-[#94A3B8]">Tidak perlu rumus hafalan. Cukup logika dan ketelitian.</p>
        </aside>
        <div className="space-y-4">
          <Scratchpad value={resp.scratchpad} onChange={(v) => update({ scratchpad: v })} onKeyDown={tel.onScratchKeyDown} testid="cognitive-scratchpad" />
          <div>
            <label className="text-sm font-semibold text-[#0F172A]">Kesimpulan akhir</label>
            <Input value={resp.conclusion} onChange={(e) => update({ conclusion: e.target.value })} placeholder="Tulis jawaban akhirmu" className="mt-1.5 h-11 bg-white" data-testid="cognitive-conclusion" />
          </div>
          <HintBox problem={p} elapsed={elapsed} used={used} onUse={requestHint} />
          <div className="flex justify-end">
            <Button disabled={!canSubmit} onClick={advance} className="rounded-full h-11 px-6 bg-[#4F46E5] hover:bg-[#4338CA]" data-testid="cognitive-submit">
              {idx + 1 < items.length ? "Kirim & Soal Berikutnya" : "Kirim & Lanjut ke Tahap 4"} <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
          {!canSubmit && <p className="text-xs text-right text-[#94A3B8]">Tulis minimal 50 karakter proses berpikir dan isi kesimpulan untuk melanjutkan.</p>}
        </div>
      </div>
    </div>
  );
}
