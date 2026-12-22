import { useEffect, useState } from "react";
export function useAnalysisProgress(analyzing: boolean, modelReady: boolean) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!analyzing) {
      setElapsedSeconds(0);
      return;
    }

    const startedAt = Date.now();
    setElapsedSeconds(0);
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [analyzing]);

  return {
    elapsedSeconds,
    phaseMessageId:
      elapsedSeconds >= 45 ? "analyze_phase_long_running" : "analyzing",
    showFirstRunHint: analyzing && !modelReady,
  };
}
