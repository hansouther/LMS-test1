import { CATS } from "@/lib/readiness";

export default function CategoryBadge({ category, short = false, testid }) {
  const c = CATS[category];
  if (!c) return <span className="text-xs text-[#94A3B8]" data-testid={testid}>—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border"
      style={{ color: c.color, background: c.bg, borderColor: c.ring }} data-testid={testid}>
      <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
      {short ? c.short : c.label}
    </span>
  );
}

export function ScoreBar({ label, value, color = "#4F46E5", testid }) {
  return (
    <div data-testid={testid}>
      <div className="flex justify-between text-xs mb-1"><span className="text-[#475569]">{label}</span><span className="font-mono2 text-[#0F172A]">{value ?? 0}</span></div>
      <div className="h-2 rounded-full bg-[#EEF2F7] overflow-hidden"><div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${value || 0}%`, background: color }} /></div>
    </div>
  );
}
