import { Textarea } from "@/components/ui/textarea";
import { PenLine } from "lucide-react";

export default function Scratchpad({ value, onChange, onKeyDown, min = 50, testid = "scratchpad", placeholder }) {
  const len = (value || "").length;
  const ok = len >= min;
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-[#FBFAF7] overflow-hidden" data-testid={`${testid}-wrap`}>
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E2E8F0] bg-white">
        <span className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase text-[#475569]">
          <PenLine className="h-3.5 w-3.5 text-[#4F46E5]" /> Digital Scratchpad (wajib)
        </span>
        <span className={`font-mono2 text-xs ${ok ? "text-[#059669]" : "text-[#94A3B8]"}`} data-testid={`${testid}-count`}>
          {len} / {min} karakter
        </span>
      </div>
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        spellCheck={false}
        placeholder={placeholder || "Tulis semua proses berpikirmu di sini: percobaan, tabel, pola, bahkan ide yang gagal…"}
        className="font-mono2 text-[13px] leading-relaxed min-h-[220px] border-0 rounded-none bg-transparent focus-visible:ring-0 resize-y"
        data-testid={testid}
      />
    </div>
  );
}
