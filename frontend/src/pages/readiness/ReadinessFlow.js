import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import FullScreenLoader from "@/components/FullScreenLoader";
import FlowHeader from "@/components/readiness/FlowHeader";
import StageReality from "@/components/readiness/StageReality";
import StageBarometer from "@/components/readiness/StageBarometer";
import StageCognitive from "@/components/readiness/StageCognitive";
import StageWall from "@/components/readiness/StageWall";
import StageSJT from "@/components/readiness/StageSJT";
import useReadinessTelemetry from "@/hooks/useReadinessTelemetry";
import useElapsed from "@/hooks/useElapsed";
import { STAGES } from "@/lib/readiness";

const TOTAL = 45 * 60;
const EMPTY = { commitments: [false, false, false], schedule: [], likert: {}, rules: [], wall: {} };

export default function ReadinessFlow() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [stage, setStage] = useState(1);
  const [data, setData] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const tel = useReadinessTelemetry(stage >= 3 && !submitting);
  const total = useElapsed(!!session);
  const key = session ? `osn_readiness_${session.attempt_id}` : null;

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api.post(`/readiness/student/courses/${courseId}/start`)
      .then(({ data: s }) => {
        setSession(s);
        const saved = JSON.parse(localStorage.getItem(`osn_readiness_${s.attempt_id}`) || "null") || s.progress;
        if (saved) { setStage(Math.min(saved.stage, 4)); setData({ ...EMPTY, ...saved.data }); Object.assign(tel.data.current, saved.tel || {}); }
      })
      .catch((e) => { toast.error(apiError(e)); navigate("/student/readiness", { replace: true }); });
  }, [courseId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (key) localStorage.setItem(key, JSON.stringify({ stage, data, tel: tel.data.current }));
  }, [key, stage, data, tel.data]);

  useEffect(() => {
    if (session) api.put(`/readiness/student/attempts/${session.attempt_id}/progress`, { stage, data, tel: tel.data.current }).catch(() => {});
  }, [session, stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => { setStage((s) => s + 1); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const finish = async (sjt) => {
    setSubmitting(true);
    const telemetry = tel.snapshot([...data.rules.map((r) => r?.scratchpad), data.wall.scratchpad]);
    try {
      await api.post(`/readiness/student/attempts/${session.attempt_id}/submit`, {
        commitments: data.commitments, schedule: data.schedule, likert: data.likert,
        rule_responses: data.rules.filter(Boolean), wall: data.wall, sjt, telemetry,
      });
      localStorage.removeItem(key);
      navigate(`/student/readiness/result/${session.attempt_id}`, { replace: true });
    } catch (e) { toast.error(apiError(e)); setSubmitting(false); }
  };

  if (!session) return <FullScreenLoader label="Menyiapkan ruang asesmen yang tenang..." />;
  const { items } = session;
  const stageMin = STAGES[stage - 1]?.min;

  return (
    <div className="min-h-screen bg-[#F6F5F2]" data-testid="readiness-flow">
      <FlowHeader stage={stage} totalLeft={TOTAL - total} stageLabel={`± ${stageMin} menit`} courseTitle={session.course_title} />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {stage === 1 && <StageReality data={data} setData={setData} onNext={next} />}
        {stage === 2 && <StageBarometer items={items.likert} data={data} setData={setData} onNext={next} />}
        {stage === 3 && <StageCognitive items={items.rule_problems} data={data} setData={setData} tel={tel} onNext={next} />}
        {stage === 4 && <StageWall item={items.wall_problems[0]} data={data} setData={setData} tel={tel} onNext={next} />}
        {stage === 5 && <StageSJT items={items.sjt} onDone={finish} submitting={submitting} />}
      </main>
    </div>
  );
}
