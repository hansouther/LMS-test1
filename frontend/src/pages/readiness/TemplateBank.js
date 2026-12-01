import { useNavigate } from "react-router-dom";
import { Plus, Copy, Pencil, Trash2, Eye, Library, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import useFetch from "@/hooks/useFetch";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import PageHeader from "@/components/common/PageHeader";
import { Loading, Empty } from "@/components/common/States";
import ConfirmButton from "@/components/common/ConfirmButton";
import { Button } from "@/components/ui/button";
import { coachBase } from "@/lib/readiness";

const LABELS = { likert: "Barometer", rule_problems: "Soal Aturan", wall_problems: "Soal Dinding", sjt: "Dilema SJT" };

export default function TemplateBank() {
  const { user } = useAuth();
  const base = `${coachBase(user.role)}/templates`;
  const navigate = useNavigate();
  const { data, loading, refetch } = useFetch("/readiness/packages");

  const duplicate = async (id) => {
    try { const { data: d } = await api.post(`/readiness/packages/${id}/duplicate`); toast.success("Paket digandakan, silakan sesuaikan"); navigate(`${base}/${d.id}`); }
    catch (e) { toast.error(apiError(e)); }
  };
  const del = async (id) => { try { await api.delete(`/readiness/packages/${id}`); toast.success("Paket dihapus"); refetch(); } catch (e) { toast.error(apiError(e)); } };

  return (
    <div data-testid="template-bank">
      <PageHeader title="Bank Template Soal Kesiapan OSN" subtitle="Susun paket soal yang bervariasi. Setiap siswa mendapat kombinasi soal acak dari pool paket yang dipilih kursus."
        actions={<Button onClick={() => navigate(`${base}/new`)} className="rounded-full bg-[#4F46E5] hover:bg-[#4338CA]" data-testid="new-package-btn"><Plus className="h-4 w-4" /> Paket Baru</Button>} />
      {loading ? <Loading /> : !data?.length ? <Empty icon={Library} title="Belum ada paket" /> : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {data.map((p) => (
            <div key={p.id} className="rounded-2xl bg-white border border-[#E2E8F0] p-5 flex flex-col" data-testid={`package-${p.id}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${p.is_default ? "bg-[#0F172A] text-white" : "bg-[#EEF2FF] text-[#4338CA]"}`}>{p.is_default ? "Template Bawaan" : `Oleh ${p.created_by_name || "-"}`}</span>
                {p.ready ? <span className="flex items-center gap-1 text-[11px] text-[#059669]"><CheckCircle2 className="h-3.5 w-3.5" /> Siap dipakai</span> : <span className="flex items-center gap-1 text-[11px] text-[#EA580C]"><AlertCircle className="h-3.5 w-3.5" /> Belum lengkap</span>}
              </div>
              <h3 className="mt-3 font-head font-semibold text-[#0F172A]">{p.title}</h3>
              <p className="mt-1 text-sm text-[#64748B] line-clamp-2 flex-1">{p.description}</p>
              <div className="mt-4 grid grid-cols-4 gap-2">
                {Object.entries(LABELS).map(([k, l]) => (
                  <div key={k} className="rounded-lg bg-[#F8FAFC] p-2 text-center"><p className="font-mono2 font-semibold text-[#0F172A]">{p.counts[k]}</p><p className="text-[10px] text-[#64748B] leading-tight">{l}</p></div>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => navigate(`${base}/${p.id}`)} className="flex-1 rounded-full" data-testid={`package-open-${p.id}`}>{p.can_edit ? <><Pencil className="h-3.5 w-3.5" /> Edit</> : <><Eye className="h-3.5 w-3.5" /> Lihat</>}</Button>
                <Button size="sm" variant="outline" onClick={() => duplicate(p.id)} className="flex-1 rounded-full" data-testid={`package-duplicate-${p.id}`}><Copy className="h-3.5 w-3.5" /> Gandakan</Button>
                {p.can_edit && !p.is_default && <ConfirmButton onConfirm={() => del(p.id)} trigger={<Button size="icon" variant="ghost" className="hover:bg-red-50 hover:text-red-600" data-testid={`package-delete-${p.id}`}><Trash2 className="h-4 w-4" /></Button>} />}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
