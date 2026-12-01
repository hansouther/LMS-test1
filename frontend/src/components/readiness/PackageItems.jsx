import { Trash2, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import MathText from "@/components/common/MathText";
import { DIMS } from "@/lib/readiness";

const lines = (arr) => (arr || []).join("\n");
const toArr = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);

function Card({ children, onRemove, readOnly, testid }) {
  return (
    <div className="relative rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3" data-testid={testid}>
      {!readOnly && <Button size="icon" variant="ghost" onClick={onRemove} className="absolute top-3 right-3 hover:bg-red-50 hover:text-red-600" data-testid={`${testid}-remove`}><Trash2 className="h-4 w-4" /></Button>}
      <fieldset disabled={readOnly} className="space-y-3">{children}</fieldset>
    </div>
  );
}

const F = ({ label, children }) => <div><Label className="text-xs text-[#475569]">{label}</Label><div className="mt-1">{children}</div></div>;

export function LikertItem({ it, i, set, remove, readOnly }) {
  return (
    <Card onRemove={remove} readOnly={readOnly} testid={`likert-edit-${i}`}>
      <F label="Dimensi"><Select value={it.dimension} onValueChange={(v) => set({ dimension: v })} disabled={readOnly}>
        <SelectTrigger className="sm:w-96"><SelectValue /></SelectTrigger>
        <SelectContent>{Object.entries(DIMS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
      </Select></F>
      <F label="Pernyataan (setuju = tekanan lebih tinggi)"><Textarea value={it.text} onChange={(e) => set({ text: e.target.value })} rows={2} /></F>
    </Card>
  );
}

export function RuleItem({ it, i, set, remove, readOnly }) {
  return (
    <Card onRemove={remove} readOnly={readOnly} testid={`rule-edit-${i}`}>
      <F label="Judul"><Input value={it.title} onChange={(e) => set({ title: e.target.value })} className="pr-10" /></F>
      <F label="Sistem aturan (mendukung LaTeX $...$)"><Textarea value={it.rules} onChange={(e) => set({ rules: e.target.value })} rows={5} className="font-mono2 text-xs" /></F>
      <F label="Pertanyaan"><Input value={it.question} onChange={(e) => set({ question: e.target.value })} /></F>
      <div className="grid sm:grid-cols-2 gap-3">
        <F label="Kunci jawaban (satu per baris)"><Textarea value={lines(it.accepted)} onChange={(e) => set({ accepted: toArr(e.target.value) })} rows={2} className="font-mono2 text-xs" /></F>
        <F label="Pembahasan"><Textarea value={it.explanation || ""} onChange={(e) => set({ explanation: e.target.value })} rows={2} /></F>
        <F label="Petunjuk 1 (menit ke-3)"><Textarea value={it.hint1 || ""} onChange={(e) => set({ hint1: e.target.value })} rows={2} /></F>
        <F label="Petunjuk 2 (menit ke-6)"><Textarea value={it.hint2 || ""} onChange={(e) => set({ hint2: e.target.value })} rows={2} /></F>
      </div>
    </Card>
  );
}

export function WallItem({ it, i, set, remove, readOnly }) {
  return (
    <Card onRemove={remove} readOnly={readOnly} testid={`wall-edit-${i}`}>
      <F label="Judul"><Input value={it.title} onChange={(e) => set({ title: e.target.value })} /></F>
      <F label="Soal (mendukung LaTeX $...$)"><Textarea value={it.text} onChange={(e) => set({ text: e.target.value })} rows={3} className="font-mono2 text-xs" /></F>
      <div className="rounded-lg bg-[#F8FAFC] p-3 text-sm"><MathText as="div" text={it.text} /></div>
      <div className="grid sm:grid-cols-3 gap-3">
        <F label="Kunci jawaban (satu per baris)"><Textarea value={lines(it.accepted)} onChange={(e) => set({ accepted: toArr(e.target.value) })} rows={3} className="font-mono2 text-xs" /></F>
        <F label="Kata kunci penalaran (satu per baris)"><Textarea value={lines(it.reasoning_keywords)} onChange={(e) => set({ reasoning_keywords: toArr(e.target.value) })} rows={3} className="font-mono2 text-xs" /></F>
        <F label="Aturan pencocokan"><Select value={it.match || "any"} onValueChange={(v) => set({ match: v })} disabled={readOnly}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="any">Cukup salah satu kunci</SelectItem><SelectItem value="all">Semua kunci harus ada</SelectItem></SelectContent>
        </Select></F>
      </div>
      <F label="Pembahasan"><Textarea value={it.explanation || ""} onChange={(e) => set({ explanation: e.target.value })} rows={2} /></F>
    </Card>
  );
}

export function SjtItem({ it, i, set, remove, readOnly }) {
  const setOpt = (j, patch) => set({ options: it.options.map((o, k) => (k === j ? { ...o, ...patch } : o)) });
  return (
    <Card onRemove={remove} readOnly={readOnly} testid={`sjt-edit-${i}`}>
      <F label="Skenario dilema"><Textarea value={it.scenario} onChange={(e) => set({ scenario: e.target.value })} rows={2} className="pr-10" /></F>
      <p className="text-xs text-[#64748B]">Skor 3 = respons paling adaptif, 0 = paling rentan. Urutan pilihan diacak untuk siswa.</p>
      {it.options.map((o, j) => (
        <div key={j} className="flex gap-2 items-center">
          <Input value={o.text} onChange={(e) => setOpt(j, { text: e.target.value })} placeholder={`Pilihan ${j + 1}`} />
          <Select value={String(o.score)} onValueChange={(v) => setOpt(j, { score: Number(v) })} disabled={readOnly}>
            <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
            <SelectContent>{[3, 2, 1, 0].map((s) => <SelectItem key={s} value={String(s)}>Skor {s}</SelectItem>)}</SelectContent>
          </Select>
          {!readOnly && <Button size="icon" variant="ghost" onClick={() => set({ options: it.options.filter((_, k) => k !== j) })}><Trash2 className="h-4 w-4" /></Button>}
        </div>
      ))}
      {!readOnly && it.options.length < 5 && <Button size="sm" variant="outline" className="rounded-full" onClick={() => set({ options: [...it.options, { text: "", score: 0 }] })}><Plus className="h-3.5 w-3.5" /> Pilihan</Button>}
    </Card>
  );
}
