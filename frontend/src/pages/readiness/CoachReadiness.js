import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Brain, Users, CheckCheck, FileSignature } from "lucide-react";
import useFetch from "@/hooks/useFetch";
import { useAuth } from "@/context/AuthContext";
import PageHeader from "@/components/common/PageHeader";
import { Loading, Empty } from "@/components/common/States";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import StudentTable from "@/components/readiness/StudentTable";
import DossierModal from "@/components/readiness/DossierModal";
import CourseModeConfig from "@/components/readiness/CourseModeConfig";
import { CATS, coachBase } from "@/lib/readiness";

function Overview({ report, filter, setFilter }) {
  const stats = [[Users, "Siswa terdaftar", report.total], [CheckCheck, "Selesai asesmen", report.completed], [FileSignature, "Kontrak ditandatangani", report.signed]];
  return (
    <>
      <div className="grid grid-cols-3 gap-3 mb-4">
        {stats.map(([I, l, v]) => (
          <div key={l} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex items-center gap-3">
            <I className="h-5 w-5 text-[#4F46E5] hidden sm:block" /><div><p className="font-head text-2xl font-semibold text-[#0F172A]" data-testid={`stat-${l}`}>{v}</p><p className="text-xs text-[#64748B]">{l}</p></div>
          </div>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {Object.entries(CATS).map(([k, c]) => (
          <button key={k} type="button" onClick={() => setFilter(filter === k ? "all" : k)} data-testid={`overview-card-${k}`}
            className="text-left rounded-2xl border p-5 transition-transform duration-200 hover:-translate-y-0.5"
            style={{ background: c.bg, borderColor: filter === k ? c.color : c.ring }}>
            <div className="flex items-center justify-between"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
              <span className="font-head text-3xl font-semibold" style={{ color: c.color }} data-testid={`overview-count-${k}`}>{report.counts[k]}</span></div>
            <p className="mt-3 text-sm font-semibold text-[#0F172A] leading-snug">{c.label}</p>
          </button>
        ))}
      </div>
    </>
  );
}

function Report({ courseId }) {
  const { data, loading, refetch } = useFetch(`/readiness/coach/courses/${courseId}/report`);
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(null);
  if (loading || !data) return <Loading />;
  return (
    <div data-testid="coach-report">
      {!data.config?.enabled && <p className="mb-4 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] px-4 py-3 text-sm text-[#9A3412]">Mode kesiapan belum aktif di kursus ini. Aktifkan di tab "Pengaturan Mode" agar siswa dapat mengerjakan.</p>}
      <Overview report={data} filter={filter} setFilter={setFilter} />
      <StudentTable rows={data.students} filter={filter} setFilter={setFilter} onOpen={setOpen} />
      <DossierModal id={open} onClose={() => setOpen(null)} onChanged={refetch} />
    </div>
  );
}

export default function CoachReadiness() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const { data: courses, loading, refetch } = useFetch("/readiness/coach/courses");
  const [courseId, setCourseId] = useState(params.get("course"));
  const [tab, setTab] = useState("report");

  useEffect(() => {
    if (!courseId && courses?.length) setCourseId((courses.find((c) => c.enabled) || courses[0]).id);
  }, [courses, courseId]);

  const pick = (v) => { setCourseId(v); setParams({ course: v }); };
  if (loading && !courses) return <Loading />;
  return (
    <div data-testid="coach-readiness">
      <PageHeader title="Pemetaan Kesiapan OSN" subtitle="Laporan psikologis & kognitif siswa di kursus yang Anda ajar, lengkap dengan strategi pendampingan per siswa." />
      {!courses?.length ? <Empty icon={Brain} title="Belum ada kursus" desc="Laporan siswa muncul setelah Anda mengajar sebuah kursus." /> : (
        <Tabs value={tab} onValueChange={setTab}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
            <TabsList><TabsTrigger value="report" data-testid="tab-report">Laporan Siswa</TabsTrigger><TabsTrigger value="config" data-testid="tab-config">Pengaturan Mode</TabsTrigger></TabsList>
            <Select value={courseId || ""} onValueChange={pick}>
              <SelectTrigger className="md:w-[28rem] bg-white" data-testid="coach-course-select"><SelectValue placeholder="Pilih kursus" /></SelectTrigger>
              <SelectContent>{courses.map((c) => <SelectItem key={c.id} value={c.id}><span className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${c.enabled ? "bg-[#059669]" : "bg-[#CBD5E1]"}`} />{c.title}</span></SelectItem>)}</SelectContent>
            </Select>
          </div>
          <TabsContent value="report">{courseId && <Report key={courseId} courseId={courseId} />}</TabsContent>
          <TabsContent value="config"><CourseModeConfig courses={courses} refetch={refetch} base={coachBase(user.role)} /></TabsContent>
        </Tabs>
      )}
    </div>
  );
}
