import { Clock, Leaf } from "lucide-react";
import { STAGES, fmtTime } from "@/lib/readiness";

export default function FlowHeader({ stage, totalLeft, stageLabel, courseTitle }) {
  const pct = ((stage - 1) / STAGES.length) * 100;
  return (
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-[#E2E8F0]" data-testid="flow-header">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#64748B] truncate">Pemetaan Kesiapan OSN · {courseTitle}</p>
            <p className="font-head font-semibold text-[#0F172A] truncate" data-testid="flow-stage-title">
              Tahap {stage} dari 5 — {STAGES[stage - 1]?.title}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {stageLabel && (
              <span className="hidden sm:flex items-center gap-1.5 rounded-full bg-[#EEF2FF] text-[#4338CA] px-3 py-1.5 text-xs font-medium" data-testid="flow-stage-timer">
                <Clock className="h-3.5 w-3.5" /> {stageLabel}
              </span>
            )}
            <span className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-mono2 ${totalLeft > 0 ? "bg-[#F1F5F9] text-[#334155]" : "bg-[#FEF3C7] text-[#92400E]"}`} data-testid="flow-total-timer">
              <Leaf className="h-3.5 w-3.5" /> {totalLeft > 0 ? fmtTime(totalLeft) : "Tetap tenang, selesaikan"}
            </span>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-5 gap-1.5" data-testid="flow-progress">
          {STAGES.map((s) => (
            <div key={s.no} className="h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#4F46E5] to-[#059669] transition-[width] duration-500"
                style={{ width: s.no < stage ? "100%" : s.no === stage ? "50%" : "0%" }} />
            </div>
          ))}
        </div>
        <span className="sr-only">{Math.round(pct)}%</span>
      </div>
    </header>
  );
}
