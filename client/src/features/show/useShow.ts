import { useCallback, useEffect, useState } from "react";
import type { Show, Game } from "./show-api";

export const gameNames: Record<Game, string> = {
  answers: "Абсурдные ответы",
  drawing: "Нарисуй вслепую",
  snow: "Встряхни снег",
};

export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Не удалось связаться с сервером.";

export function usePoll(load: () => Promise<Show | null>, enabled = true) {
  const [state, update] = useState<Show | null>(null),
    [error, setError] = useState("");
  const setState = useCallback((next: Show | null) => {
    update((current) =>
      current && (!next || current.now > next.now) ? current : next,
    );
    setError("");
  }, []);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let timer: number;
    const run = async () => {
      try {
        const s = await load();
        if (active) setState(s);
      } catch (e) {
        if (active) setError(message(e));
      } finally {
        if (active) timer = window.setTimeout(run, 800);
      }
    };
    void run();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [load, enabled, setState]);
  return { state, setState, error };
}
