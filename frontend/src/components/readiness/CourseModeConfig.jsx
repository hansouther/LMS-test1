import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Library } from "lucide-react";
import useFetch from "@/hooks/useFetch";
import api, { apiError } from "@/lib/api";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function CourseModeConfig({ courses, refetch, base }) {
  const { data: pkgs } = useFetch("/readiness/packages");
  const save = async (c, patch) => {
    try {
      await api.put(`/readiness/coach/courses/${c.id}/config`, { enabled: c.enabled, package_id: c.package_id || "pkg_default", ...patch });
      toast.success("Pengaturan mode disimpan"); refetch();
    } catch (e) { toast.error(apiError(e)); }
  };
  return (
    <div className="rounded-2xl bg-white border border-[#E2E8F0]" data-testid="course-mode-config">
      <div className="p-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h3 className="font-head font-semibold text-[#0F172A]">Mode Kesiapan OSN per Kursus</h3>
          <p className="text-sm text-[#64748B]">Aktifkan mode ini di kursus yang Anda ajar dan pilih paket template soalnya.</p></div>
        <Button asChild variant="outline" className="rounded-full hover:bg-[#EEF2FF] hover:text-[#4F46E5]"><Link to={`${base}/templates`} data-testid="go-templates"><Library className="h-4 w-4" /> Bank Template Soal</Link></Button>
      </div>
      <div className="divide-y divide-[#F1F5F9]">
        {courses.map((c) => (
          <div key={c.id} className="p-5 flex flex-col md:flex-row md:items-center gap-4" data-testid={`config-row-${c.id}`}>
            <div className="flex-1 min-w-0"><p className="font-medium text-[#0F172A]">{c.title}</p>
              <p className="text-xs text-[#94A3B8]">{c.subject} · {c.enrolled} siswa · {c.completed} selesai asesmen</p></div>
            <Select value={c.package_id || "pkg_default"} onValueChange={(v) => save(c, { package_id: v })}>
              <SelectTrigger className="md:w-96" data-testid={`config-package-${c.id}`}><SelectValue /></SelectTrigger>
              <SelectContent>{(pkgs || []).map((p) => <SelectItem key={p.id} value={p.id} disabled={!p.ready}>{p.title}{!p.ready ? " (belum lengkap)" : ""}</SelectItem>)}</SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm text-[#475569]"><Switch checked={c.enabled} onCheckedChange={(v) => save(c, { enabled: v })} data-testid={`config-toggle-${c.id}`} />{c.enabled ? "Aktif" : "Nonaktif"}</label>
          </div>
        ))}
        {!courses.length && <p className="p-8 text-center text-sm text-[#94A3B8]">Anda belum memiliki kursus yang diajar. Kursus muncul setelah bidding Anda dikonfirmasi admin.</p>}
      </div>
    </div>
  );
}
