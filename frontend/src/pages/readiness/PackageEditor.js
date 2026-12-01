import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Save, Wand2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Loading } from "@/components/common/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LikertItem, RuleItem, WallItem, SjtItem } from "@/components/readiness/PackageItems";
import { coachBase } from "@/lib/readiness";

const uid = () => Math.random().toString(36).slice(2, 12);
const BLANK = { title: "", description: "", likert: [], rule_problems: [], wall_problems: [], sjt: [], draw: { likert_per_dim: 2, rule_count: 2, sjt_count: 5 }, can_edit: true };
const NEW = {
  likert: () => ({ id: uid(), dimension: "imposter", text: "" }),
  rule_problems: () => ({ id: uid(), title: "", rules: "", question: "", accepted: [], hint1: "", hint2: "", explanation: "" }),
  wall_problems: () => ({ id: uid(), title: "", text: "", accepted: [], reasoning_keywords: [], match: "any", explanation: "" }),
  sjt: () => ({ id: uid(), scenario: "", options: [3, 2, 1, 0].map((s) => ({ text: "", score: s })) }),
};
const SECTIONS = [
  { k: "likert", label: "Barometer (Tahap 2)", C: LikertItem },
  { k: "rule_problems", label: "Soal Aturan (Tahap 3)", C: RuleItem, gens: [["rule_word", "Variasi Mesin Kata"], ["rule_eco", "Variasi Ekologi Planet X"]] },
  { k: "wall_problems", label: "Soal Dinding (Tahap 4)", C: WallItem, gens: [["wall_squares", "Variasi Selisih Kuadrat"]] },
  { k: "sjt", label: "Dilema SJT (Tahap 5)", C: SjtItem },
];

function Section({ s, pkg, setPkg, readOnly }) {
  const [gen, setGen] = useState(null);
  const items = pkg[s.k];
  const setItem = (i, patch) => setPkg((p) => ({ ...p, [s.k]: p[s.k].map((it, j) => (j === i ? { ...it, ...patch } : it)) }));
  const add = (it) => setPkg((p) => ({ ...p, [s.k]: [it, ...p[s.k]] }));
  const generate = async (kind) => {
    setGen(kind);
    try { const { data } = await api.post("/readiness/generate", { kind }); add(data); toast.success("Variasi soal baru ditambahkan, kunci jawaban dihitung otomatis"); }
    catch (e) { toast.error(apiError(e)); } finally { setGen(null); }
  };
  return (
    <div className="space-y-4">
      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => add(NEW[s.k]())} className="rounded-full" data-testid={`add-${s.k}`}><Plus className="h-4 w-4" /> Tambah Manual</Button>
          {(s.gens || []).map(([kind, l]) => (
            <Button key={kind} onClick={() => generate(kind)} disabled={!!gen} className="rounded-full bg-[#0F172A] hover:bg-[#1E293B]" data-testid={`generate-${kind}`}>
              {gen === kind ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />} {l}
            </Button>
          ))}
        </div>
      )}
      {items.map((it, i) => <s.C key={it.id} it={it} i={i} readOnly={readOnly} set={(patch) => setItem(i, patch)} remove={() => setPkg((p) => ({ ...p, [s.k]: p[s.k].filter((_, j) => j !== i) }))} />)}
      {!items.length && <p className="text-sm text-[#94A3B8] py-8 text-center">Belum ada item.</p>}
    </div>
  );
}

function DrawConfig({ pkg, setPkg, readOnly }) {
  const MAX = { likert_per_dim: 10, rule_count: 10, sjt_count: 15 };
  const set = (k) => (e) => setPkg((p) => ({ ...p, draw: { ...p.draw, [k]: Math.max(1, Math.min(MAX[k], Number(e.target.value) || 1)) } }));
  const perDim = ["imposter", "criticism", "panic", "process"].map((d) => pkg.likert.filter((x) => x.dimension === d).length);
  const f = [["likert_per_dim", "Pernyataan per dimensi", `minimal ${Math.min(...perDim)} per dimensi (${perDim.join("/")})`], ["rule_count", "Soal aturan per siswa", pkg.rule_problems.length], ["sjt_count", "Dilema SJT per siswa", pkg.sjt.length]];
  return (
    <div className="grid sm:grid-cols-3 gap-4" data-testid="draw-config">
      {f.map(([k, l, pool]) => (
        <div key={k}><Label className="text-xs text-[#475569]">{l}</Label>
          <Input type="number" min={1} max={MAX[k]} value={pkg.draw[k]} onChange={set(k)} disabled={readOnly} className="mt-1" data-testid={`draw-${k}`} />
          <p className="text-[11px] text-[#94A3B8] mt-1">Pool tersedia: {pool}</p></div>
      ))}
    </div>
  );
}

export default function PackageEditor() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const back = `${coachBase(user.role)}/templates`;
  const [pkg, setPkg] = useState(id === "new" ? BLANK : null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (id !== "new") api.get(`/readiness/packages/${id}`).then((r) => setPkg(r.data)).catch((e) => { toast.error(apiError(e)); navigate(back); });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setSaving(true);
    const body = { title: pkg.title, description: pkg.description, likert: pkg.likert, rule_problems: pkg.rule_problems, wall_problems: pkg.wall_problems, sjt: pkg.sjt, draw: pkg.draw };
    try {
      if (id === "new") { const { data } = await api.post("/readiness/packages", body); navigate(`${back}/${data.id}`, { replace: true }); }
      else await api.put(`/readiness/packages/${id}`, body);
      toast.success("Paket template tersimpan");
    } catch (e) { toast.error(apiError(e)); } finally { setSaving(false); }
  };

  if (!pkg) return <Loading />;
  const ro = !pkg.can_edit;
  return (
    <div data-testid="package-editor">
      <Button variant="ghost" onClick={() => navigate(back)} className="mb-3 text-[#475569] hover:bg-[#EEF2FF] hover:text-[#4F46E5]"><ArrowLeft className="h-4 w-4" /> Bank Template</Button>
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4 mb-6">
        {ro && <p className="rounded-lg bg-[#EEF2FF] text-[#4338CA] text-sm px-4 py-2.5">Mode baca saja. Gandakan paket ini dari Bank Template untuk membuat versi Anda sendiri.</p>}
        <div className="grid md:grid-cols-[1fr_auto] gap-4 items-end">
          <div><Label>Nama paket</Label><Input value={pkg.title} onChange={(e) => setPkg({ ...pkg, title: e.target.value })} disabled={ro} className="mt-1.5 h-11 font-head" data-testid="package-title" /></div>
          {!ro && <Button onClick={save} disabled={saving || pkg.title.trim().length < 3} className="h-11 rounded-full px-6 bg-[#4F46E5] hover:bg-[#4338CA]" data-testid="package-save">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan Paket</Button>}
        </div>
        <div><Label>Deskripsi</Label><Textarea value={pkg.description || ""} onChange={(e) => setPkg({ ...pkg, description: e.target.value })} disabled={ro} rows={2} className="mt-1.5" data-testid="package-description" /></div>
        <DrawConfig pkg={pkg} setPkg={setPkg} readOnly={ro} />
      </div>
      <Tabs defaultValue="likert">
        <TabsList className="flex-wrap h-auto mb-4">
          {SECTIONS.map((s) => <TabsTrigger key={s.k} value={s.k} data-testid={`package-tab-${s.k}`}>{s.label} <span className="ml-1.5 font-mono2 text-[11px] opacity-60">{pkg[s.k].length}</span></TabsTrigger>)}
        </TabsList>
        {SECTIONS.map((s) => <TabsContent key={s.k} value={s.k}><Section s={s} pkg={pkg} setPkg={setPkg} readOnly={ro} /></TabsContent>)}
      </Tabs>
    </div>
  );
}
