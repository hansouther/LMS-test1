import { useNavigate } from "react-router-dom";
import { Brain, ArrowRight } from "lucide-react";
import useFetch from "@/hooks/useFetch";
import { Button } from "@/components/ui/button";
import CategoryBadge from "@/components/readiness/CategoryBadge";

export default function CourseReadinessBanner({ courseId }) {
  const navigate = useNavigate();
  const { data } = useFetch(`/readiness/student/courses/${courseId}`);
  if (!data?.enabled) return null;
  const a = data.attempt;
  const done = a?.status === "submitted";
  const go = () => navigate(done ? `/student/readiness/result/${a.id}` : `/student/readiness/${courseId}/assess`);
  return (
    <div className="mb-6 rounded-2xl border border-[#C7D2FE] bg-[#EEF2FF] p-5 flex flex-col sm:flex-row sm:items-center gap-4" data-testid="course-readiness-banner">
      <div className="h-11 w-11 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0"><Brain className="h-5 w-5" /></div>
      <div className="flex-1">
        <p className="font-semibold text-[#1E1B4B]">Mode Pemetaan Kesiapan OSN</p>
        <p className="text-sm text-[#4338CA]">{done ? "Profil kesiapanmu sudah tersedia dan terkirim ke pengajar." : "Sebelum pelatihan intensif, kenali profil mental & kognitifmu (±45 menit, bukan ujian seleksi)."}</p>
        {done && <div className="mt-2"><CategoryBadge category={a.result?.category} short /></div>}
      </div>
      <Button onClick={go} className="rounded-full bg-[#4F46E5] hover:bg-[#4338CA]" data-testid="course-readiness-cta">
        {done ? (a.signed ? "Lihat Profil" : "Lihat Profil & Kontrak") : a ? "Lanjutkan" : "Mulai Asesmen"} <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
