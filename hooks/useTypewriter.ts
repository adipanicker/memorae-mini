import { useCallback, useEffect, useMemo, useState } from "react";

const TICK_MS = 35;

export function useTypewriter(text: string, enabled: boolean) {
  const tokens = useMemo(() => text.match(/\S+\s*/g) ?? [], [text]);
  const [revealedCount, setRevealedCount] = useState(() =>
    enabled ? 0 : tokens.length,
  );
  const [skipped, setSkipped] = useState(false);

  const isDone = !enabled || skipped || revealedCount >= tokens.length;

  useEffect(() => {
    if (isDone) return;

    const step = Math.max(1, Math.ceil(tokens.length / 70));
    const timer = setInterval(() => {
      setRevealedCount((prev) => {
        const next = Math.min(tokens.length, prev + step);
        if (next >= tokens.length) {
          clearInterval(timer);
        }
        return next;
      });
    }, TICK_MS);

    return () => clearInterval(timer);
  }, [isDone, tokens.length]);

  const skip = useCallback(() => {
    setSkipped(true);
  }, []);

  const displayedText = isDone
    ? text
    : tokens.slice(0, revealedCount).join("");

  return {
    displayedText,
    isRevealing: !isDone,
    skip,
  };
}
