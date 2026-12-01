import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Sparkles, FileSignature, BadgeCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import useFetch from "@/hooks/useFetch";
import api, { apiError } from "@/lib/api";
import { Loading } from "@/components/common/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ReadinessRadar from "@/components/readiness/ReadinessRadar";
import CategoryBadge, { ScoreBar } from "@/components/readiness/CategoryBadge";
import { CATS, DIMS, SCORES } from "@/lib/readiness";

function Contract({ attempt, onSigned }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const r = attempt.result;
  const sign = async () => {
    setBusy(true);
    try { const { data } = await api.post(`/readiness/student/attempts/${attempt.id}/sign`, { full_name: name }); onSigned(data.signature); toast.success("Kontrak komitmen berhasil ditandatangani"); }
    catch (e) { toast.error(apiError(e)); } finally { setBusy(false); }
  };
  return (
    <section className="rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-8" data-testid="commitment-contract">
      <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#4F46E5]"><FileSignature className="h-4 w-4" /> Kontrak Komitmen Pelatihan Personal</p>
      <h3 className="mt-2 font-head text-xl font-semibold text-[#0F172A]">Kesepakatan belajarku untuk pelatihan ini</h3>
      <ol className="mt-5 space-y-3">
        {r.contract_points.map((p, i) => (
          <li key={i} className="flex gap-3 rounded-xl bg-[#F8FAFC] p-4 text-sm text-[#334155] leading-relaxed" data-testid={`contract-point-${i}`}>
            <span className="font-mono2 text-[#4F46E5] font-semibold">{i + 1}.</span>{p}
          </li>
        ))}
      </ol>
      {attempt.signature ? (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4" data-testid="contract-signed">
          <BadgeCheck className="h-6 w-6 text-[#059669]" />
          <div><p className="font-semibold text-[#065F46]">Ditandatangani oleh {attempt.signature.full_name}</p>
            <p className="text-xs text-[#047857]">{new Date(attempt.signature.signed_at).toLocaleString("id-ID")} · Onboarding selesai. Sampai jumpa di pelatihan!</p></div>
        </div>
      ) : (
        <div className="mt-6 grid sm:grid-cols-[1fr_auto] gap-3">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ketik nama lengkapmu sebagai tanda tangan" className="h-12 bg-white font-head text-base" data-testid="contract-name-input" />
          <Button disabled={name.trim().length < 3 || busy} onClick={sign} className="h-12 rounded-full px-6 bg-[#059669] hover:bg-[#047857]" data-testid="contract-sign-btn">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Saya Setuju & Siap Mengikuti Pelatihan"}
          </Button>
        </div>
      )}
    </section>
  );
}

export default function ReadinessResult() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { data, loading, setData } = useFetch(`/readiness/student/attempts/${attemptId}`);
  if (loading || !data) return <Loading />;
  if (data.status !== "submitted" || !data.result) return <Navigate to={`/student/readiness/${data.course_id}/assess`} replace />;
  const r = data.result;
  const cat = CATS[r.category];
  return (
    <div className="max-w-5xl" data-testid="readiness-result">
      <Button variant="ghost" onClick={() => navigate("/student/readiness")} className="mb-3 text-[#475569] hover:bg-[#EEF2FF] hover:text-[#4F46E5]"><ArrowLeft className="h-4 w-4" /> Kesiapan OSN</Button>
      <div className="rounded-3xl bg-[#0F172A] text-white p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full blur-3xl opacity-40" style={{ background: cat.color }} />
        <p className="relative text-[11px] uppercase tracking-[0.2em] text-[#A5B4FC]">Profil Psikologis & Kognitif · {data.course_title}</p>
        <h1 className="relative mt-2 font-head text-2xl sm:text-3xl font-semibold">Kategori Pendampingan Pelatihanmu</h1>
        <div className="relative mt-4"><CategoryBadge category={r.category} testid="result-category" /></div>
        <p className="relative mt-4 text-sm text-[#CBD5E1] max-w-2xl">Ini bukan nilai lulus/gagal. Kategori ini membantu pembina memilih cara mendampingimu yang paling tepat.</p>
      </div>
      <div className="mt-6 grid lg:grid-cols-5 gap-6">
        <section className="lg:col-span-3 rounded-3xl bg-white border border-[#E2E8F0] p-6">
          <h3 className="font-head font-semibold text-[#0F172A]">Peta Kesiapan 4 Dimensi</h3>
          <ReadinessRadar scores={r.scores} color={cat.color} />
          <div className="grid sm:grid-cols-2 gap-4 mt-2">
            {SCORES.map((s) => <ScoreBar key={s.key} label={`${s.label} (${s.weight})`} value={r.scores[s.key]} color={cat.color} testid={`result-score-${s.key}`} />)}
          </div>
        </section>
        <div className="lg:col-span-2 space-y-6">
          <section className="rounded-3xl p-6 border" style={{ background: cat.bg, borderColor: cat.ring }} data-testid="diagnostic-insight">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: cat.color }}><Sparkles className="h-4 w-4" /> Diagnostic Insight</p>
            <p className="mt-3 text-[15px] text-[#1E293B] leading-relaxed">{r.insight}</p>
          </section>
          <section className="rounded-3xl bg-white border border-[#E2E8F0] p-6">
            <h3 className="font-head font-semibold text-[#0F172A]">Barometer Stres</h3>
            <p className="text-xs text-[#94A3B8] mb-4">Semakin tinggi, semakin besar tekanan yang kamu rasakan.</p>
            <div className="space-y-3">
              {Object.entries(r.barometer).map(([k, v]) => <ScoreBar key={k} label={DIMS[k]} value={v.stress} color={v.alert ? "#EA580C" : "#64748B"} testid={`result-baro-${k}`} />)}
            </div>
          </section>
        </div>
      </div>
      <div className="mt-6"><Contract attempt={data} onSigned={(signature) => setData({ ...data, signature, signed: true })} /></div>
    </div>
  );
}
