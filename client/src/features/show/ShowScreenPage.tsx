import { useCallback } from "react";
import { useParams } from "react-router-dom";
import { showApi } from "./show-api";
import { gameNames, usePoll } from "./useShow";
import { Shell, Status, Results, EntryView, SnowBoard } from "./ShowUI";

export function ShowScreenPage() {
  const { code = "" } = useParams();
  const load = useCallback(() => showApi.screen(code), [code]);
  const { state: s, error } = usePoll(load);
  if (!s || error)
    return (
      <Shell screen>
        <h1>{error || "Подключение к залу…"}</h1>
      </Shell>
    );
  return (
    <Shell screen>
      <h1>{s.game ? gameNames[s.game] : "KEEP · Итоги года"}</h1>
      {s.phase === "lobby" && (
        <>
          <h2>Подключайтесь к игре</h2>
          <p>{location.origin}/show</p>
          <Status s={s} />
          <div className="keepGrid">
            {s.teams.map((t) => (
              <article key={t.id} className="keepCard">
                <h2>{t.name}</h2>
                <p>{t.connected ? "✓ ГОТОВА" : "Ожидание"}</p>
              </article>
            ))}
          </div>
        </>
      )}
      {s.phase === "play" && s.game !== "snow" && (
        <>
          <h2>{s.prompt}</h2>
          <div className="keepGrid">
            {s.teams.map((t) => (
              <article key={t.id} className="keepCard">
                <h3>{t.name}</h3>
                <p>{t.submitted ? "✓ Готово" : "В игре…"}</p>
              </article>
            ))}
          </div>
        </>
      )}
      {s.phase === "play" && s.game === "snow" && <SnowBoard s={s} />}
      {s.phase === "review" && <h2>Ведущий проверяет работы…</h2>}
      {s.phase === "vote" && (
        <>
          <h2>Голосуем!</h2>
          <div className="keepGrid">
            {s.entries.map((e) => (
              <article key={e.id} className="keepCard">
                <h3>Команда {e.id}</h3>
                <EntryView entry={e.entry} />
              </article>
            ))}
          </div>
          <p>{s.teams.filter((t) => t.voted).length} / 6 голосов</p>
        </>
      )}
      {s.phase === "results" && <Results s={s} />}
    </Shell>
  );
}
