import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { ApiError } from "../../shared/api/client";
import { showApi, teamToken, setTeamToken, clearTeamToken } from "./show-api";
import type { Show, Stroke } from "./show-api";
import { gameNames, message, usePoll } from "./useShow";
import { Shell, Status, Results, EntryView, Drawing } from "./ShowUI";

function DrawGame({
  members,
  submit,
  busy,
}: {
  members: number;
  submit: (entry: Stroke[]) => void;
  busy: boolean;
}) {
  const [strokes, setStrokes] = useState<Stroke[]>([]),
    [turn, setTurn] = useState(0),
    [start, setStart] = useState(0);
  const drawing = useRef(false);
  // Оставляем каждому участнику место в общем лимите рисунка.
  const lines = strokes.slice(start);
  const pointLimit = Math.floor(2400 / members);
  const full =
    lines.length >= Math.floor(90 / members) ||
    lines.reduce((n, x) => n + x.points.length, 0) >= pointLimit;
  function point(e: PointerEvent<HTMLCanvasElement>): [number, number] {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      Math.round(
        10000 * Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      ) / 10000,
      Math.round(
        10000 * Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
      ) / 10000,
    ];
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (busy || full || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const p = point(e);
    setStrokes((a) => [...a, { color: turn, points: [p] }]);
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || !e.isPrimary) return;
    const p = point(e);
    setStrokes((a) => {
      const last = a.at(-1);
      if (
        !last ||
        a.slice(start).reduce((n, x) => n + x.points.length, 0) >= pointLimit
      )
        return a;
      return [...a.slice(0, -1), { ...last, points: [...last.points, p] }];
    });
  }
  return (
    <>
      <h2>
        Участник {turn + 1} из {members}
      </h2>
      <p>Нарисуй свой элемент. Рисунки предыдущих участников скрыты.</p>
      {full && (
        <p>
          Лимит рисунка на этом ходу исчерпан. Можно отменить линию или
          закончить ход.
        </p>
      )}
      <Drawing
        strokes={lines}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={() => {
          drawing.current = false;
        }}
      />
      <div className="keepRow">
        <button
          className="keepSecondary"
          disabled={busy || strokes.length === start}
          onClick={() => setStrokes((a) => a.slice(0, -1))}
        >
          Отменить линию
        </button>
        <button
          disabled={busy || strokes.length === start}
          onClick={() => {
            if (turn === members - 1) submit(strokes);
            else {
              drawing.current = false;
              setStart(strokes.length);
              setTurn((t) => t + 1);
            }
          }}
        >
          {turn === members - 1 ? "Отправить рисунок" : "Передать телефон"}
        </button>
      </div>
    </>
  );
}

function SnowGame({ s, send }: { s: Show; send: (n: number) => void }) {
  const pending = useRef(0),
    last = useRef(0),
    [motion, setMotion] = useState(false),
    [err, setErr] = useState("");
  const active = (s.endsAt ?? 0) > s.now;
  const add = () => {
    if (active) pending.current = Math.min(8, pending.current + 1);
  };
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      const n = pending.current;
      pending.current = 0;
      if (n) send(n);
    }, 650);
    return () => window.clearInterval(timer);
  }, [active, send]);
  useEffect(() => {
    if (!motion || !active) return;
    const handle = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      const mag = Math.hypot(a.x, a.y, a.z);
      const now = Date.now();
      if (Math.abs(mag - 9.81) > 8 && now - last.current > 160) {
        last.current = now;
        pending.current = Math.min(8, pending.current + 1);
      }
    };
    window.addEventListener("devicemotion", handle);
    return () => window.removeEventListener("devicemotion", handle);
  }, [motion, active]);
  async function enable() {
    try {
      const ctor = DeviceMotionEvent as typeof DeviceMotionEvent & {
        requestPermission?: () => Promise<string>;
      };
      if (
        ctor.requestPermission &&
        (await ctor.requestPermission()) !== "granted"
      )
        throw new Error();
      setMotion(true);
      setErr("");
    } catch {
      setErr("Датчик недоступен. Используйте кнопку.");
    }
  }
  return (
    <>
      <h2>{active ? "Встряхивайте телефон!" : "Время вышло. Ждём итогов."}</h2>
      <div className="keepTimer">
        {Math.max(0, Math.ceil(((s.endsAt ?? 0) - s.now) / 1000))}
        <small>с</small>
      </div>
      <strong className="keepNumber">
        {s.teams.find((t) => t.id === s.me?.id)?.snow ?? 0}
      </strong>
      <p>Собрано снежинок</p>
      <button disabled={!active || motion} onClick={() => void enable()}>
        {motion ? "Датчик включён" : "Включить датчик движения"}
      </button>
      {err && <p>{err}</p>}
      <button className="keepSnowButton" disabled={!active} onClick={add}>
        ❄<small>Нажимай быстро, если датчик недоступен</small>
      </button>
    </>
  );
}

export function ShowTeamPage() {
  const [connected, setConnected] = useState(() => !!teamToken()),
    [code, setCode] = useState(""),
    [draft, setDraft] = useState({ round: "", text: "" }),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      return await showApi.team();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        clearTeamToken();
        setConnected(false);
      }
      throw e;
    }
  }, []);
  const { state: s, setState, error } = usePoll(load, connected);
  const answer = draft.round === s?.round ? draft.text : "";
  async function join() {
    setBusy(true);
    try {
      const r = await showApi.join(code);
      setTeamToken(r.token);
      setState(r.state);
      setConnected(true);
      setNotice("");
    } catch (e) {
      setNotice(message(e));
    } finally {
      setBusy(false);
    }
  }
  const round = s?.round;
  const myTeam = s?.teams.find((t) => t.id === s.me?.id);
  const play = useCallback(
    async (action: string, extra: object = {}) => {
      if (!round) return;
      setBusy(true);
      try {
        setState(await showApi.play(round, action, extra));
        setNotice("");
      } catch (e) {
        setNotice(message(e));
      } finally {
        setBusy(false);
      }
    },
    [round, setState],
  );
  const snowSend = useCallback(
    (n: number) => {
      void play("snow", { count: n });
    },
    [play],
  );
  return (
    <Shell>
      {!connected ? (
        <>
          <h1>Вход команды</h1>
          <p>Введите код, который выдал ведущий.</p>
          <form
            className="keepCard"
            onSubmit={(e) => {
              e.preventDefault();
              void join();
            }}
          >
            <label>
              Код команды
              <input
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={8}
              />
            </label>
            <button disabled={busy || code.trim().length !== 8}>
              Подключиться
            </button>
          </form>
        </>
      ) : !s ? (
        <h1>Подключение…</h1>
      ) : (
        <>
          <h1>{myTeam?.name}</h1>
          {s.game && <h2>{gameNames[s.game]}</h2>}
          {s.phase === "lobby" && (
            <>
              <Status s={s} />
              <p>Ждём начала игры.</p>
            </>
          )}
          {s.phase === "play" &&
            s.game === "answers" &&
            (myTeam?.submitted ? (
              <h3>Ответ принят!</h3>
            ) : (
              <form
                key={s.round}
                className="keepCard"
                onSubmit={(e) => {
                  e.preventDefault();
                  void play("submit", { entry: answer });
                }}
              >
                <h3>{s.prompt}</h3>
                <textarea
                  aria-label="Ответ команды"
                  value={answer}
                  onChange={(e) =>
                    setDraft({ round: s.round, text: e.target.value })
                  }
                  maxLength={160}
                  placeholder="Ваш общий ответ"
                />
                <button disabled={busy || !answer.trim()}>
                  Отправить ответ
                </button>
              </form>
            ))}
          {s.phase === "play" &&
            s.game === "drawing" &&
            (myTeam?.submitted ? (
              <h3>Рисунок принят!</h3>
            ) : (
              <>
                <h3>{s.prompt}</h3>
                <DrawGame
                  key={s.round}
                  members={myTeam?.members ?? 7}
                  submit={(entry) => void play("submit", { entry })}
                  busy={busy}
                />
              </>
            ))}
          {s.phase === "play" && s.game === "snow" && (
            <SnowGame key={s.round} s={s} send={snowSend} />
          )}
          {s.phase === "review" && (
            <h3>Ведущий проверяет работы. Скоро голосование.</h3>
          )}
          {s.phase === "vote" &&
            (s.me?.vote !== undefined ? (
              <h3>Голос принят!</h3>
            ) : (
              <>
                <h3>
                  {s.entries.some((e) => e.id !== s.me?.id)
                    ? "Выберите лучшую работу другой команды"
                    : "Нет доступных работ для голосования. Ждём итогов."}
                </h3>
                {s.entries
                  .filter((e) => e.id !== s.me?.id)
                  .map((e) => (
                    <article className="keepCard" key={e.id}>
                      <h3>Команда {e.id}</h3>
                      <EntryView entry={e.entry} />
                      <button
                        disabled={busy}
                        onClick={() => void play("vote", { teamId: e.id })}
                      >
                        Голосовать
                      </button>
                    </article>
                  ))}
              </>
            ))}
          {s.phase === "results" && <Results s={s} />}
        </>
      )}
      {(notice || error) && (
        <p role="alert" className="keepError">
          {notice || error}
        </p>
      )}
    </Shell>
  );
}
