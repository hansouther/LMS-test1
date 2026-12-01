import { useEffect, useRef, useCallback } from "react";

export default function useReadinessTelemetry(active) {
  const data = useRef({ tab_switches: 0, scratchpad_revisions: 0, hints_used_count: 0, wall_persistence_sec: 0 });
  const lastAway = useRef(0);
  const revising = useRef(false);

  useEffect(() => {
    if (!active) return undefined;
    const away = () => {
      const now = Date.now();
      if (now - lastAway.current > 800) data.current.tab_switches += 1;
      lastAway.current = now;
    };
    const onVis = () => { if (document.hidden) away(); };
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [active]);

  const onScratchKeyDown = useCallback((e) => {
    if (e.key === "Backspace" || e.key === "Delete") {
      if (!revising.current) data.current.scratchpad_revisions += 1;
      revising.current = true;
    } else if (e.key.length === 1 || e.key === "Enter") {
      revising.current = false;
    }
  }, []);

  const addHint = useCallback(() => { data.current.hints_used_count += 1; }, []);
  const setWallPersistence = useCallback((sec) => { data.current.wall_persistence_sec = Math.round(sec); }, []);
  const snapshot = useCallback((pads) => ({
    ...data.current,
    total_scratchpad_chars: pads.reduce((n, p) => n + (p || "").length, 0),
  }), []);

  return { onScratchKeyDown, addHint, setWallPersistence, snapshot, data };
}
