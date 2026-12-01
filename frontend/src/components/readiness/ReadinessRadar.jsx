import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer } from "recharts";
import { SCORES } from "@/lib/readiness";

export default function ReadinessRadar({ scores, height = 300, color = "#4F46E5" }) {
  const data = SCORES.map((s) => ({ axis: s.label, value: scores?.[s.key] ?? 0 }));
  return (
    <div style={{ height }} data-testid="readiness-radar">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="#E2E8F0" />
          <PolarAngleAxis dataKey="axis" tick={{ fill: "#334155", fontSize: 12 }} />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Radar dataKey="value" stroke={color} fill={color} fillOpacity={0.22} strokeWidth={2} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
