import { useEffect } from "react";
import { ArrowRight, Send, Feather } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import MathText from "@/components/common/MathText";
import Scratchpad from "@/components/readiness/Scratchpad";
import useElapsed from "@/hooks/useElapsed";
import { fmtTime } from "@/lib/readiness";

const LIMIT = 600;
const SKIP_AT = 240;

export default function StageWall({ item, data, setData, tel, onNext }) {
  const elapsed = useElapsed(true);
  const w = data.wall;
  const set = (patch) => setData((d) => ({ ...d, wall: { ...d.wall, item_id: item.id, ...patch } }));

  const finish = (skipped) => {
    const sec = Math.min(Math.round(elapsed), LIMIT);
    tel.setWallPersistence(sec);
    setData((d) => ({ ...d, wall: { ...d.wall, item_id: item.id, persistence_sec: sec, skipped } }));
    onNext();
  };

  useEffect(() => { if (elapsed >= LIMIT) finish(!(w.conclusion || "").trim()); }, [elapsed >= LIMIT]); // eslint-disable-line react-hooks/exhaustive-deps

  const canSubmit = (w.scratchpad || "").length >= 50 && (w.conclusion || "").trim();
  return (
    <div data-testid="stage-4">
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <aside className="lg:sticky lg:top-28 rounded-2xl bg-white border border-[#E2E8F0] p-6 sm:p-7" data-testid="wall-problem">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#4F46E5]">The Frustration Tolerance Wall</p>
          <h3 className="mt-2 font-head text-xl font-semibold text-[#0F172A]">{item.title}</h3>
          <MathText as="div" text={item.text} className="mt-5 text-[17px] leading-relaxed text-[#1E293B]" />
          <div className="mt-6 flex items-center justify-between rounded-xl bg-[#F8FAFC] px-4 py-3">
            <span className="text-xs text-[#64748B]">Waktu tahap ini</span>
            <span className="font-mono2 text-lg text-[#0F172A]" data-testid="wall-timer">{fmtTime(LIMIT - elapsed)}</span>
          </div>
          {elapsed >= SKIP_AT && (
            <div className="mt-5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 animate-in fade-in" data-testid="wall-skip-message">
              <p className="flex gap-2 text-sm text-[#065F46] leading-relaxed"><Feather className="h-4 w-4 shrink-0 mt-0.5" />
                Soal ini memang dirancang sangat menantang. Jika Anda sudah mencoba berbagai cara dan ingin melanjutkan, tombol lanjut kini tersedia.</p>
              <Button variant="outline" onClick={() => finish(true)} className="mt-3 rounded-full border-[#059669] text-[#047857] hover:bg-white" data-testid="wall-skip-btn">
                Lanjut ke Tahap Berikutnya <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </aside>
        <div className="space-y-4">
          <Scratchpad value={w.scratchpad || ""} onChange={(v) => set({ scratchpad: v })} onKeyDown={tel.onScratchKeyDown} testid="wall-scratchpad" />
          <div>
            <label className="text-sm font-semibold text-[#0F172A]">Kesimpulan & alasan singkat</label>
            <Input value={w.conclusion || ""} onChange={(e) => set({ conclusion: e.target.value })} placeholder="Contoh: pasangan (x, y) = … karena …" className="mt-1.5 h-11 bg-white" data-testid="wall-conclusion" />
          </div>
          <div className="flex justify-end">
            <Button disabled={!canSubmit} onClick={() => finish(false)} className="rounded-full h-11 px-6 bg-[#4F46E5] hover:bg-[#4338CA]" data-testid="wall-submit">
              <Send className="h-4 w-4" /> Kirim Jawaban
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
