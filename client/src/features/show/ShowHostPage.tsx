import { useState } from "react";
import { showApi } from "./show-api";
import type { Show, Game } from "./show-api";
import { gameNames, message, usePoll } from "./useShow";
import { Shell, Status, Results, EntryView, SnowBoard } from "./ShowUI";

export function ShowHostPage() {
  const { state: s, setState, error } = usePoll(showApi.host);
  const [game, setGame] = useState<Game>("answers"),
    [prompt, setPrompt] = useState(
      "Что Дед Мороз сказал бы, если бы пришёл на KEEP?",
    ),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  async function act(fn: () => Promise<Show>) {
    setBusy(true);
    setNotice("");
    try {
      setState(await fn());
    } catch (e) {
      setNotice(message(e));
    } finally {
      setBusy(false);
    }
  }
  const hasEntries = s?.entries.some((e) => !e.hidden);
  const action = (name: string, extra: object = {}) =>
    s && void act(() => showApi.action(s.round, name, extra));
  return (
    <Shell>
      <h1>Пульт ведущего</h1>
      {(notice || error) && (
        <p role="alert" className="keepError">
          {notice || error}
        </p>
      )}
      {!s ? (
        <button
          disabled={busy || !!error}
          onClick={() => void act(() => showApi.create(null))}
        >
          Создать шоу на 6 команд
        </button>
      ) : (
        <>
          <div className="keepRow">
            <Status s={s} />
            <a href={"/show/screen/" + s.code} target="_blank" rel="noreferrer">
              Открыть экран зала ↗
            </a>
            <a href="/show" target="_blank" rel="noreferrer">
              Страница команд ↗
            </a>
          </div>
          <details open={s.phase === "lobby"}>
            <summary>Коды команд (только ведущему)</summary>
            <div className="keepGrid">
              {s.teams.map((t) => (
                <div key={t.id} className="keepCard">
                  <h3>
                    {t.name} · {t.members} чел.
                  </h3>
                  <code className="keepCode">{t.joinCode}</code>
                  <p>{t.connected ? "● Подключена" : "○ Ожидание"}</p>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Выдать новый код? Старый телефон потеряет доступ.",
                        )
                      )
                        action("reconnect", { teamId: t.id });
                    }}
                  >
                    Новый код
                  </button>
                </div>
              ))}
            </div>
          </details>
          {(s.phase === "lobby" || s.phase === "results") && (
            <section className="keepCard">
              <h2>Следующий раунд</h2>
              <label>
                Интерактив
                <select
                  value={game}
                  onChange={(e) => {
                    const g = e.target.value as Game;
                    setGame(g);
                    setPrompt(
                      g === "drawing"
                        ? "Нарисуйте новогоднего снеговика"
                        : g === "answers"
                          ? "Что Дед Мороз сказал бы, если бы пришёл на KEEP?"
                          : "",
                    );
                  }}
                >
                  {Object.entries(gameNames).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              {game !== "snow" && (
                <label>
                  Задание
                  <input
                    value={prompt}
                    maxLength={180}
                    onChange={(e) => setPrompt(e.target.value)}
                  />
                </label>
              )}
              <button
                disabled={busy || (!prompt.trim() && game !== "snow")}
                onClick={() => action("start", { game, prompt })}
              >
                Запустить раунд
              </button>
            </section>
          )}
          {s.game && (
            <h2>
              {gameNames[s.game]} ·{" "}
              {s.phase === "play"
                ? "Игра идёт"
                : s.phase === "review"
                  ? "Проверка работ"
                  : s.phase === "vote"
                    ? "Голосование"
                    : s.phase === "results"
                      ? "Итоги"
                      : ""}
            </h2>
          )}
          {s.phase === "play" && s.game !== "snow" && (
            <>
              <h3>{s.prompt}</h3>
              <div className="keepGrid">
                {s.teams.map((t) => (
                  <div className="keepCard" key={t.id}>
                    {t.name}
                    <p>{t.submitted ? "✓ Готово" : "Ожидание"}</p>
                  </div>
                ))}
              </div>
              <button disabled={busy} onClick={() => action("review")}>
                Закрыть приём и проверить работы
              </button>
            </>
          )}
          {s.phase === "review" && (
            <>
              {!hasEntries && (
                <p>
                  Нет работ для показа. Можно завершить раунд без начисления
                  баллов.
                </p>
              )}
              <div className="keepGrid">
                {s.entries.map((e) => (
                  <article className="keepCard" key={e.id}>
                    <h3>Команда {e.id}</h3>
                    <EntryView entry={e.entry} />
                    <button
                      disabled={busy}
                      onClick={() => action("hide", { teamId: e.id })}
                    >
                      {e.hidden ? "Вернуть в показ" : "Скрыть из показа"}
                    </button>
                  </article>
                ))}
              </div>
              <button
                disabled={busy}
                onClick={() => action(hasEntries ? "vote" : "finish")}
              >
                {hasEntries
                  ? "Показать работы и открыть голосование"
                  : "Завершить без голосования"}
              </button>
            </>
          )}
          {s.phase === "vote" && (
            <>
              <p>Проголосовали {s.teams.filter((t) => t.voted).length} из 6</p>
              <button disabled={busy} onClick={() => action("finish")}>
                Показать результаты
              </button>
            </>
          )}
          {s.phase === "play" && s.game === "snow" && (
            <>
              <SnowBoard s={s} />
              <button
                disabled={busy || s.now < (s.endsAt ?? 0)}
                onClick={() => action("finish")}
              >
                Завершить раунд
              </button>
            </>
          )}
          {s.phase === "results" && <Results s={s} />}
          <button
            className="keepSecondary"
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  "Начать новое шоу? Коды и текущие результаты будут заменены.",
                )
              )
                void act(() => showApi.create(s.round));
            }}
          >
            Начать новое шоу
          </button>
        </>
      )}
    </Shell>
  );
}
