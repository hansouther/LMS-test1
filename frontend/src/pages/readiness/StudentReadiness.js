import { useNavigate } from "react-router-dom";
import { Brain, PlayCircle, Eye, BadgeCheck, Clock } from "lucide-react";
import useFetch from "@/hooks/useFetch";
import PageHeader from "@/components/common/PageHeader";
import { Loading, Empty } from "@/components/common/States";
import { Button } from "@/components/ui/button";
import CategoryBadge from "@/components/readiness/CategoryBadge";

function CourseCard({ c }) {
  const navigate = useNavigate();
  const a = c.attempt;
  const done = a?.status === "submitted";
  return (
    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 flex flex-col" data-testid={`readiness-course-${c.id}`}>
      <span className="self-start rounded-full bg-[#EEF2FF] text-[#4338CA] px-3 py-1 text-[11px] font-semibold">{c.subject}</span>
      <h3 className="mt-3 font-head text-lg font-semibold text-[#0F172A]">{c.title}</h3>
      <p className="mt-1 text-sm text-[#64748B]">5 tahap · sekitar 45 menit · bukan ujian seleksi</p>
      <div className="mt-4 flex-1">
        {done ? <CategoryBadge category={a.result?.category} short testid={`readiness-course-cat-${c.id}`} />
          : a ? <span className="inline-flex items-center gap-1.5 text-xs text-[#B45309]"><Clock className="h-3.5 w-3.5" /> Sedang dikerjakan</span>
            : <span className="text-xs text-[#94A3B8]">Belum dimulai</span>}
        {done && a.signed && <p className="mt-2 flex items-center gap-1.5 text-xs text-[#059669]"><BadgeCheck className="h-3.5 w-3.5" /> Kontrak ditandatangani</p>}
      </div>
      {done ? (
        <Button onClick={() => navigate(`/student/readiness/result/${a.id}`)} variant="outline" className="mt-5 rounded-full hover:bg-[#EEF2FF] hover:text-[#4F46E5]" data-testid={`readiness-view-${c.id}`}><Eye className="h-4 w-4" /> {a.signed ? "Lihat Profil" : "Lihat Profil & Tanda Tangani"}</Button>
      ) : (
        <Button onClick={() => navigate(`/student/readiness/${c.id}/assess`)} className="mt-5 rounded-full bg-[#4F46E5] hover:bg-[#4338CA]" data-testid={`readiness-start-${c.id}`}><PlayCircle className="h-4 w-4" /> {a ? "Lanjutkan Asesmen" : "Mulai Asesmen"}</Button>
      )}
    </div>
  );
}

export default function StudentReadiness() {
  const { data, loading } = useFetch("/readiness/student/courses");
  return (
    <div data-testid="student-readiness">
      <PageHeader title="Pemetaan Kesiapan OSN" subtitle="Kenali profil mentalmu sebelum pelatihan intensif dimulai. Semua siswa tetap diterima; hasil ini membantu pembina mendampingimu dengan cara yang tepat." />
      {loading ? <Loading /> : !data?.length ? (
        <Empty icon={Brain} title="Belum ada kursus dengan mode kesiapan" desc="Mode ini muncul otomatis ketika kursus yang kamu ikuti mengaktifkan Pemetaan Kesiapan OSN." />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">{data.map((c) => <CourseCard key={c.id} c={c} />)}</div>
      )}
    </div>
  );
}
