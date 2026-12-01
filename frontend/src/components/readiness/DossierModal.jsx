import { CheckCircle2, XCircle, Lightbulb, Timer, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import useFetch from "@/hooks/useFetch";
import api, { apiError } from "@/lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loading } from "@/components/common/States";
import ConfirmButton from "@/components/common/ConfirmButton";
import { Button } from "@/components/ui/button";
import MathText from "@/components/common/MathText";
import ReadinessRadar from "@/components/readiness/ReadinessRadar";
import CategoryBadge, { ScoreBar } from "@/components/readiness/CategoryBadge";
import { CATS, DIMS, SCORES, DAYS, SLOTS, fmtTime } from "@/lib/readiness";

function Pad({ title, ok, text, conclusion, meta }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#F8FAFC] text-sm">
        <span className="font-semibold text-[#0F172A]">{title}</span>
        <span className={`flex items-center gap-1 text-xs ${ok ? "text-[#059669]" : "text-[#EA580C]"}`}>{ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}{ok ? "Tepat" : "Belum tepat"}</span>
      </div>
      <pre className="font-mono2 text-xs whitespace-pre-wrap p-4 bg-[#FBFAF7] text-[#334155] max-h-56 overflow-y-auto">{text || "(kosong)"}</pre>
      <div className="px-4 py-3 text-xs text-[#475569] border-t border-[#E2E8F0] space-y-1">
        <p><b>Kesimpulan:</b> {conclusion || "—"}</p>
        {meta}
      </div>
    </div>
  );
}

function Schedule({ cells }) {
  return (
    <table className="w-full border-separate border-spacing-1" data-testid="dossier-schedule">
      <thead><tr><th />{DAYS.map((d) => <th key={d.k} className="text-[11px] text-[#64748B]">{d.l}</th>)}</tr></thead>
      <tbody>{SLOTS.map((s) => (
        <tr key={s.k}><td className="text-[11px] text-[#475569] pr-2">{s.l}</td>
          {DAYS.map((d) => <td key={d.k}><div className={`h-7 rounded ${cells.includes(`${d.k}-${s.k}`) ? "bg-[#4F46E5]" : "bg-[#F1F5F9]"}`} /></td>)}</tr>
      ))}</tbody>
    </table>
  );
}

function Body({ d, onReset }) {
  const r = d.result;
  const cat = CATS[r.category];
  const t = r.telemetry;
  return (
    <Tabs defaultValue="ringkasan">
      <TabsList className="flex-wrap h-auto">
        <TabsTrigger value="ringkasan" data-testid="dossier-tab-summary">Ringkasan</TabsTrigger>
        <TabsTrigger value="scratch" data-testid="dossier-tab-scratch">Log Scratchpad</TabsTrigger>
        <TabsTrigger value="baro" data-testid="dossier-tab-baro">Barometer & SJT</TabsTrigger>
        <TabsTrigger value="jadwal" data-testid="dossier-tab-schedule">Jadwal</TabsTrigger>
      </TabsList>
      <TabsContent value="ringkasan" className="space-y-5">
        <div className="grid md:grid-cols-2 gap-5">
          <div><ReadinessRadar scores={r.scores} height={260} color={cat.color} /></div>
          <div className="space-y-3 pt-2">
            {SCORES.map((s) => <ScoreBar key={s.key} label={s.label} value={r.scores[s.key]} color={cat.color} />)}
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
              {[["Pindah tab", t.tab_switches], ["Karakter scratchpad", t.total_scratchpad_chars], ["Revisi", t.scratchpad_revisions], ["Petunjuk dipakai", t.hints_used_count], ["Bertahan di Tahap 4", fmtTime(t.wall_persistence_sec)], ["Indeks keseluruhan", r.overall]].map(([l, v]) => (
                <div key={l} className="rounded-lg bg-[#F8FAFC] px-3 py-2"><p className="text-[#94A3B8]">{l}</p><p className="font-mono2 text-[#0F172A] text-sm" data-testid={`telemetry-${l}`}>{v}</p></div>
              ))}
            </div>
          </div>
        </div>
        <div className="rounded-2xl p-5 border" style={{ background: cat.bg, borderColor: cat.ring }} data-testid="coach-recommendation">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: cat.color }}>Rekomendasi Pendekatan Pembina</p>
          <ul className="mt-3 space-y-2 text-sm text-[#1E293B] list-disc pl-5">{r.coach_tips.map((tip, i) => <li key={i}>{tip}</li>)}</ul>
        </div>
        <div className="rounded-2xl bg-[#F8FAFC] p-5 text-sm text-[#334155]">
          <p className="font-semibold text-[#0F172A] mb-1">Insight untuk siswa</p>{r.insight}
          <p className="font-semibold text-[#0F172A] mt-4 mb-1">Kontrak komitmen {d.signature ? `(ditandatangani ${d.signature.full_name})` : "(belum ditandatangani)"}</p>
          <ol className="list-decimal pl-5 space-y-1">{r.contract_points.map((p, i) => <li key={i}>{p}</li>)}</ol>
        </div>
        <div className="flex justify-end">
          <ConfirmButton onConfirm={onReset} trigger={<Button variant="outline" size="sm" className="rounded-full text-[#EA580C] border-[#FED7AA] hover:bg-[#FFF7ED]" data-testid="dossier-reset"><RotateCcw className="h-4 w-4" /> Izinkan Ulang Asesmen</Button>} />
        </div>
      </TabsContent>
      <TabsContent value="scratch" className="space-y-4">
        {r.rule_results.map((x, i) => (
          <Pad key={i} title={`Tahap 3 · ${x.title}`} ok={x.correct} text={x.scratchpad} conclusion={x.conclusion}
            meta={<p className="flex gap-4"><span className="flex items-center gap-1"><Lightbulb className="h-3.5 w-3.5" />{x.hints_used} petunjuk</span><span className="flex items-center gap-1"><Timer className="h-3.5 w-3.5" />{fmtTime(x.time_sec)}</span><span>Kunci: {x.expected}</span></p>} />
        ))}
        <Pad title="Tahap 4 · Dinding Kebuntuan" ok={r.wall_result.correct} text={r.wall_result.scratchpad} conclusion={r.wall_result.conclusion}
          meta={<><p>Bertahan {fmtTime(r.wall_result.persistence_sec)} · {r.wall_result.skipped ? "memilih lanjut (skip)" : "mengirim jawaban"} · kata kunci penalaran: {r.wall_result.reasoning_hits}</p><MathText as="p" text={`Pembahasan: ${r.wall_result.explanation}`} /></>} />
      </TabsContent>
      <TabsContent value="baro" className="space-y-5">
        <div className="space-y-3">{Object.entries(r.barometer).map(([k, v]) => (
          <div key={k}><ScoreBar label={`${DIMS[k]} · rata-rata ${v.mean}/5${v.alert ? " · ALERT" : ""}`} value={v.stress} color={v.alert ? "#EA580C" : "#64748B"} testid={`dossier-baro-${k}`} /></div>
        ))}</div>
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#0F172A]">Respons SJT ({r.sjt_pct}% adaptif)</p>
          {r.sjt_results.map((s, i) => (
            <div key={i} className="rounded-xl border border-[#E2E8F0] p-3 text-xs">
              <p className="text-[#475569]">{s.scenario}</p>
              <p className="mt-1.5 text-[#0F172A]"><b>{s.timed_out ? "Waktu habis (tidak memilih)" : s.choice}</b> <span className="text-[#94A3B8]">· skor {s.score}/3 · {Math.round(s.time_ms / 1000)} dtk</span></p>
            </div>
          ))}
        </div>
      </TabsContent>
      <TabsContent value="jadwal">
        <p className="text-sm text-[#475569] mb-3">Ketersediaan belajar mandiri: <b>{r.weekly_hours} jam/minggu</b> di <b>{r.study_days} hari</b>.</p>
        <Schedule cells={r.schedule} />
      </TabsContent>
    </Tabs>
  );
}

function Loaded({ id, onClose, onChanged }) {
  const { data, loading } = useFetch(`/readiness/coach/attempts/${id}`);
  const reset = async () => {
    try { await api.delete(`/readiness/coach/attempts/${id}`); toast.success("Siswa dapat mengulang asesmen"); onClose(); onChanged(); }
    catch (e) { toast.error(apiError(e)); }
  };
  if (loading || !data) return <Loading />;
  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-head text-xl" data-testid="dossier-student-name">{data.student?.name}</DialogTitle>
        <DialogDescription asChild><div className="flex flex-wrap items-center gap-2 pt-1"><CategoryBadge category={data.result.category} testid="dossier-category" /><span className="text-xs text-[#94A3B8]">{data.student?.email}</span></div></DialogDescription>
      </DialogHeader>
      <Body d={data} onReset={reset} />
    </>
  );
}

export default function DossierModal({ id, onClose, onChanged }) {
  return (
    <Dialog open={!!id} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl h-[88vh] overflow-y-auto content-start" data-testid="dossier-modal">
        {id && <Loaded id={id} onClose={onClose} onChanged={onChanged} />}
      </DialogContent>
    </Dialog>
  );
}
