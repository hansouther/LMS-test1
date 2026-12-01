import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const SCALE = [
  { v: 1, l: "Sangat Tidak Setuju" }, { v: 2, l: "Tidak Setuju" }, { v: 3, l: "Netral" },
  { v: 4, l: "Setuju" }, { v: 5, l: "Sangat Setuju" },
];

export default function StageBarometer({ items, data, setData, onNext }) {
  const answered = items.filter((it) => data.likert[it.id]).length;
  const set = (id, v) => setData((d) => ({ ...d, likert: { ...d.likert, [id]: v } }));
  return (
    <div data-testid="stage-2">
      <h2 className="font-head text-2xl sm:text-3xl font-semibold text-[#0F172A]">Barometer Stres & Regulasi Emosi</h2>
      <p className="mt-2 text-[#475569] max-w-2xl">Tidak ada jawaban benar atau salah. Jawab sejujurnya sesuai yang biasanya kamu rasakan, bukan yang menurutmu ideal.</p>
      <div className="mt-8 space-y-4">
        {items.map((it, i) => (
          <div key={it.id} className="rounded-2xl bg-white border border-[#E2E8F0] p-5" data-testid={`likert-item-${i}`}>
            <p className="text-[15px] text-[#0F172A] leading-relaxed"><span className="font-mono2 text-xs text-[#94A3B8] mr-2">{String(i + 1).padStart(2, "0")}</span>{it.text}</p>
            <div className="mt-4 grid grid-cols-5 gap-2">
              {SCALE.map((s) => {
                const on = data.likert[it.id] === s.v;
                return (
                  <button key={s.v} type="button" onClick={() => set(it.id, s.v)} data-testid={`likert-${i}-${s.v}`}
                    className={`rounded-xl border px-1 py-2.5 text-center transition-colors duration-200 ${on ? "bg-[#4F46E5] border-[#4F46E5] text-white" : "bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:border-[#4F46E5]"}`}>
                    <span className="block font-head font-semibold">{s.v}</span>
                    <span className="hidden sm:block text-[10px] leading-tight mt-0.5">{s.l}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-8 flex items-center justify-between">
        <span className="text-sm text-[#64748B]" data-testid="likert-progress">{answered}/{items.length} terjawab</span>
        <Button disabled={answered < items.length} onClick={onNext} className="rounded-full h-11 px-6 bg-[#4F46E5] hover:bg-[#4338CA]" data-testid="stage-2-next">Lanjut ke Simulasi Kognitif <ArrowRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
