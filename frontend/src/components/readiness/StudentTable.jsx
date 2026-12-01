import { useMemo, useState } from "react";
import { Search, AlertTriangle, BadgeCheck, Eye } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CategoryBadge from "@/components/readiness/CategoryBadge";
import { CATS, DIM_SHORT, SCORES } from "@/lib/readiness";

const STATUS = { submitted: "Selesai", in_progress: "Mengerjakan", not_started: "Belum mulai" };

function Mini({ v }) {
  const c = v >= 65 ? "#059669" : v >= 45 ? "#CA8A04" : "#EA580C";
  return (
    <div className="w-16">
      <div className="h-1.5 rounded-full bg-[#EEF2F7] overflow-hidden"><div className="h-full" style={{ width: `${v}%`, background: c }} /></div>
      <span className="font-mono2 text-[11px] text-[#334155]">{v}</span>
    </div>
  );
}

export default function StudentTable({ rows, filter, setFilter, onOpen }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => rows.filter((r) => (filter === "all" || (filter === "pending" ? r.status !== "submitted" : r.category === filter))
    && r.name.toLowerCase().includes(q.toLowerCase())), [rows, filter, q]);
  return (
    <div className="rounded-2xl bg-white border border-[#E2E8F0]" data-testid="student-diagnostic-table">
      <div className="p-4 flex flex-col sm:flex-row gap-3 border-b border-[#E2E8F0]">
        <div className="relative flex-1"><Search className="h-4 w-4 absolute left-3 top-3 text-[#94A3B8]" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama siswa" className="pl-9 h-10" data-testid="table-search" /></div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="sm:w-72 h-10" data-testid="table-category-filter"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua kategori</SelectItem>
            {Object.entries(CATS).map(([k, c]) => <SelectItem key={k} value={k}>{c.short}</SelectItem>)}
            <SelectItem value="pending">Belum menyelesaikan</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-[#64748B]">
            <tr>
              <th className="text-left px-4 py-3">Siswa</th><th className="text-left px-3 py-3">Kategori</th>
              {SCORES.map((s) => <th key={s.key} className="text-left px-2 py-3">{s.label}</th>)}
              <th className="text-left px-3 py-3">Alert Barometer</th><th className="text-left px-3 py-3">Kontrak</th><th />
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.student_id} className={`border-t border-[#F1F5F9] ${r.attempt_id && r.status === "submitted" ? "hover:bg-[#F8FAFF] cursor-pointer" : ""}`}
                onClick={() => r.status === "submitted" && onOpen(r.attempt_id)} data-testid={`student-row-${r.student_id}`}>
                <td className="px-4 py-3"><p className="font-medium text-[#0F172A]">{r.name}</p><p className="text-xs text-[#94A3B8]">{STATUS[r.status]}</p></td>
                <td className="px-3 py-3"><CategoryBadge category={r.category} short /></td>
                {SCORES.map((s) => <td key={s.key} className="px-2 py-3">{r.scores ? <Mini v={r.scores[s.key]} /> : <span className="text-[#CBD5E1]">—</span>}</td>)}
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-1">
                    {r.alerts.map((a) => <span key={a} className="inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] text-[#C2410C] px-2 py-0.5 text-[11px]" data-testid={`alert-${r.student_id}-${a}`}><AlertTriangle className="h-3 w-3" />{DIM_SHORT[a]}</span>)}
                    {r.tab_switches >= 5 && <span className="rounded-full bg-[#F1F5F9] text-[#475569] px-2 py-0.5 text-[11px]">{r.tab_switches}× pindah tab</span>}
                  </div>
                </td>
                <td className="px-3 py-3">{r.signed ? <span className="flex items-center gap-1 text-xs text-[#059669]"><BadgeCheck className="h-4 w-4" /> Ditandatangani</span> : <span className="text-xs text-[#94A3B8]">{r.status === "submitted" ? "Belum" : "—"}</span>}</td>
                <td className="px-3 py-3">{r.status === "submitted" && <Eye className="h-4 w-4 text-[#4F46E5]" />}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={9} className="text-center py-10 text-[#94A3B8]">Tidak ada siswa pada filter ini.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
