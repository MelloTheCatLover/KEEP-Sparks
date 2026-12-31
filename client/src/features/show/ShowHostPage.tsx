import { useState } from "react";
import { Button } from "../../shared/ui/Button";
import { showApi } from "./show-api";
import type { Show, Game } from "./show-api";
import { gameNames, message, usePoll } from "./useShow";
import { Shell, TeamRoll, Results, EntryView, SnowBoard } from "./ShowUI";

const prompts = {
  answers: "Что Дед Мороз сказал бы, если бы пришёл на KEEP?",
  drawing: "Нарисуйте новогоднего снеговика",
  snow: "",
};

const phases = {
  lobby: "Сбор команд",
  play: "Идёт раунд",
  review: "Проверка работ",
  vote: "Голосование",
  results: "Итоги",
};

export function ShowHostPage() {
  const { state: s, setState, error } = usePoll(showApi.host);
  const [game, setGame] = useState<Game>("answers");
  const [tasks, setTasks] = useState(prompts);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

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

  const prompt = tasks[game];
  const hasEntries = s?.entries.some((e) => !e.hidden);
  const action = (name: string, extra: object = {}) =>
    s && void act(() => showApi.action(s.round, name, extra));

  return (
    <Shell view="host">
      <div className="keepHostHeading">
        <h1>Пульт ведущего</h1>
        {s && (
          <div className="keepLinks">
            <a href={"/show/screen/" + s.code} target="_blank" rel="noreferrer">
              Экран зала ↗
            </a>
            <a href="/show" target="_blank" rel="noreferrer">
              Вход команд ↗
            </a>
          </div>
        )}
      </div>
      {(notice || error) && (
        <p role="alert" className="keepError">
          {notice || error}
        </p>
      )}
      {!s ? (
        <section className="keepIntro">
          <div>
            <h2>Шесть команд, три игры</h2>
            <p>
              Раздайте по одному коду на команду. Задания и счёт появятся на
              отдельном экране для зала.
            </p>
            <Button
              disabled={busy || !!error}
              onClick={() => void act(() => showApi.create(null))}
            >
              Создать шоу на 6 команд
            </Button>
          </div>
          <div className="keepWinter" />
        </section>
      ) : (
        <>
          <div className="keepHostDesk">
            <section className="keepRound">
              {s.phase === "lobby" || s.phase === "results" ? (
                <>
                  <h2>
                    {s.phase === "lobby" ? "Первый раунд" : "Следующий раунд"}
                  </h2>
                  <fieldset>
                    <legend className="sr-only">Выберите игру</legend>
                    {(Object.keys(gameNames) as Game[]).map((id, i) => (
                      <label key={id} className="keepChoice">
                        <input
                          type="radio"
                          name="game"
                          checked={game === id}
                          onChange={() => setGame(id)}
                        />
                        <span>0{i + 1}</span>
                        {gameNames[id]}
                      </label>
                    ))}
                  </fieldset>
                  {game !== "snow" ? (
                    <label className="keepTask">
                      {game === "drawing" ? "Что рисуем" : "Вопрос командам"}
                      <textarea
                        rows={3}
                        value={prompt}
                        maxLength={180}
                        onChange={(e) =>
                          setTasks({ ...tasks, [game]: e.target.value })
                        }
                      />
                    </label>
                  ) : (
                    <p>
                      У команд 30 секунд. Снежинки можно собирать встряхиванием
                      или нажатием на экран.
                    </p>
                  )}
                  <Button
                    disabled={busy || (!prompt.trim() && game !== "snow")}
                    onClick={() => action("start", { game, prompt })}
                  >
                    Запустить раунд
                  </Button>
                </>
              ) : (
                <>
                  <p className="keepKicker">{phases[s.phase]}</p>
                  <h2>{s.game && gameNames[s.game]}</h2>
                  {s.game !== "snow" && (
                    <p className="keepPrompt">{s.prompt}</p>
                  )}
                  {s.phase === "play" && s.game !== "snow" && (
                    <Button disabled={busy} onClick={() => action("review")}>
                      Закрыть приём и проверить работы
                    </Button>
                  )}
                  {s.phase === "vote" && (
                    <Button disabled={busy} onClick={() => action("finish")}>
                      Показать результаты
                    </Button>
                  )}
                  {s.phase === "play" && s.game === "snow" && (
                    <Button
                      disabled={busy || s.now < (s.endsAt ?? 0)}
                      onClick={() => action("finish")}
                    >
                      Завершить раунд
                    </Button>
                  )}
                </>
              )}
            </section>
            <section className="keepRegister">
              {s.phase === "results" ? (
                <Results s={s} />
              ) : s.game === "snow" ? (
                <SnowBoard s={s} />
              ) : (
                <TeamRoll s={s} host />
              )}
            </section>
          </div>
          {s.phase === "review" && (
            <>
              <div className="keepGallery">
                {s.entries.map((e) => (
                  <article key={e.id} className={e.hidden ? "keepHidden" : ""}>
                    <h3>
                      Команда {e.id}
                      {e.hidden && " · Скрыто"}
                    </h3>
                    <EntryView entry={e.entry} />
                    <button
                      className="keepQuiet"
                      disabled={busy}
                      onClick={() => action("hide", { teamId: e.id })}
                    >
                      {e.hidden ? "Вернуть в показ" : "Скрыть из показа"}
                    </button>
                  </article>
                ))}
              </div>
              {!hasEntries && (
                <p>Нет работ для показа. Баллы за этот раунд не начислятся.</p>
              )}
              <Button
                disabled={busy}
                onClick={() => action(hasEntries ? "vote" : "finish")}
              >
                {hasEntries
                  ? "Показать работы и открыть голосование"
                  : "Завершить без голосования"}
              </Button>
            </>
          )}
          <details className="keepCodes" open={s.phase === "lobby"}>
            <summary>
              Коды команд <span>Только для ведущего</span>
            </summary>
            <ul>
              {s.teams.map((t) => (
                <li key={t.id}>
                  <span>{t.name}</span>
                  <code>{t.joinCode}</code>
                  <button
                    className="keepQuiet"
                    disabled={busy}
                    aria-label={`Новый код для команды ${t.id}`}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Выдать новый код для команды ${t.id}? Старый телефон потеряет доступ.`,
                        )
                      )
                        action("reconnect", { teamId: t.id });
                    }}
                  >
                    Новый код
                  </button>
                </li>
              ))}
            </ul>
          </details>
          <button
            className="keepQuiet keepReset"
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
