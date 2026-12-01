import { useEffect, useRef, useState } from "react";

export default function useElapsed(running = true, resetKey) {
  const [sec, setSec] = useState(0);
  const base = useRef(0);
  const startedAt = useRef(null);

  useEffect(() => {
    base.current = 0;
    startedAt.current = running ? Date.now() : null;
    setSec(0);
  }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!running) {
      if (startedAt.current) {
        base.current += (Date.now() - startedAt.current) / 1000;
        startedAt.current = null;
      }
      return undefined;
    }
    if (!startedAt.current) startedAt.current = Date.now();
    const t = setInterval(() => setSec(base.current + (Date.now() - startedAt.current) / 1000), 500);
    return () => clearInterval(t);
  }, [running, resetKey]);

  return sec;
}
