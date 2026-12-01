import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import useElapsed from "@/hooks/useElapsed";

const PER_Q = 60;

export default function StageSJT({ items, onDone, submitting }) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const answers = useRef([]);
  const elapsed = useElapsed(!submitting && picked === null, idx);
  const it = items[idx];

  const record = (optionIndex) => {
    answers.current[idx] = { item_id: it.id, option_index: optionIndex, time_ms: Math.round(Math.min(elapsed, PER_Q) * 1000) };
    if (idx + 1 < items.length) { setIdx(idx + 1); setPicked(null); } else onDone(answers.current);
  };

  const choose = (i) => {
    if (picked !== null) return;
    setPicked(i);
    setTimeout(() => record(i), 450);
  };

  useEffect(() => { if (elapsed >= PER_Q && picked === null) record(null); }, [elapsed >= PER_Q]); // eslint-disable-line react-hooks/exhaustive-deps

  if (submitting) return <div className="py-32 flex flex-col items-center gap-3 text-[#475569]" data-testid="flow-submitting"><Loader2 className="h-6 w-6 animate-spin text-[#4F46E5]" /> Menyusun profil kesiapanmu…</div>;

  const left = Math.max(0, PER_Q - elapsed);
  return (
    <div className="max-w-3xl mx-auto" data-testid="stage-5">
      <div className="flex items-center justify-between text-sm text-[#64748B]">
        <span data-testid="sjt-index">Dilema {idx + 1} dari {items.length}</span>
        <span className="font-mono2" data-testid="sjt-timer">{Math.ceil(left)} detik</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
        <div className="h-full bg-[#4F46E5] transition-[width] duration-500" style={{ width: `${(left / PER_Q) * 100}%` }} />
      </div>
      <p className="mt-2 text-xs text-[#94A3B8]">Pilih reaksi yang paling jujur menggambarkan dirimu. Jangan terlalu lama berpikir.</p>
      <div key={it.id} className="mt-6 rounded-2xl bg-white border border-[#E2E8F0] p-6 sm:p-8 animate-in fade-in slide-in-from-right-4">
        <p className="font-head text-lg sm:text-xl text-[#0F172A] leading-relaxed" data-testid="sjt-scenario">{it.scenario}</p>
        <div className="mt-6 space-y-3">
          {it.options.map((o, i) => (
            <button key={i} type="button" onClick={() => choose(i)} data-testid={`sjt-option-${i}`}
              className={`w-full text-left rounded-xl border p-4 text-sm leading-relaxed transition-colors duration-200 ${picked === i ? "bg-[#4F46E5] border-[#4F46E5] text-white" : "bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:border-[#4F46E5] hover:bg-[#EEF2FF]"}`}>
              <span className="font-mono2 text-xs mr-2 opacity-60">{String.fromCharCode(65 + i)}</span>{o}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
