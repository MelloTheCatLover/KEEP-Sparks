import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Button } from "../../shared/ui/Button";
import { ApiError } from "../../shared/api/client";
import { showApi, teamToken, setTeamToken, clearTeamToken } from "./show-api";
import type { Show, Stroke } from "./show-api";
import { gameNames, message, usePoll } from "./useShow";
import { Shell, Status, Results, EntryView, Drawing, Turn } from "./ShowUI";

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
      <Turn turn={turn} members={members} />
      <p>Дорисуй свою часть. Остальное увидите в зале.</p>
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
          className="keepQuiet"
          disabled={busy || strokes.length === start}
          onClick={() => setStrokes((a) => a.slice(0, -1))}
        >
          Отменить линию
        </button>
        <Button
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
        </Button>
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
      <div className="keepSnowStats">
        <p>
          Осталось
          <strong>
            {Math.max(0, Math.ceil(((s.endsAt ?? 0) - s.now) / 1000))} сек
          </strong>
        </p>
        <p>
          Снежинок
          <strong>{s.teams.find((t) => t.id === s.me?.id)?.snow ?? 0}</strong>
        </p>
      </div>
      {active ? (
        <>
          <button className="keepSnowButton" onClick={add}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              {[0, 60, 120, 180, 240, 300].map((angle) => (
                <path
                  key={angle}
                  d="M50 50V5m-13 12 13 12 13-12"
                  transform={`rotate(${angle} 50 50)`}
                  stroke="currentColor"
                  strokeWidth="5"
                  fill="none"
                />
              ))}
            </svg>
            Собрать снежинку
          </button>
          <p>
            Нажимайте на снежинку или встряхивайте телефон с включённым
            датчиком.
          </p>
          <button
            className="keepQuiet"
            disabled={motion}
            onClick={() => void enable()}
          >
            {motion ? "Датчик включён" : "Включить датчик движения"}
          </button>
          {err && <p role="alert">{err}</p>}
        </>
      ) : (
        <h2>Время вышло. Ждём итогов.</h2>
      )}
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
    <Shell ticket={!connected || s?.phase === "lobby"}>
      {!connected ? (
        <>
          <h1>Вход команды</h1>
          <form
            className="keepJoin"
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy && code.trim().length === 8) void join();
            }}
          >
            <label>
              Введите код от ведущего
              <input
                autoComplete="off"
                value={code}
                aria-label="Код команды"
                placeholder="········"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={8}
              />
            </label>
            <Button disabled={busy || code.trim().length !== 8}>
              {busy ? "Подключаем…" : "Подключиться"}
            </Button>
          </form>
          <p className="keepStub">Один телефон на всю команду</p>
        </>
      ) : !s ? (
        <h1>Подключение…</h1>
      ) : (
        <>
          {s.game ? (
            <>
              <p className="keepKicker">
                {myTeam?.name} · {myTeam?.points} б.
              </p>
              <h1>{gameNames[s.game]}</h1>
            </>
          ) : (
            <h1>{myTeam?.name}</h1>
          )}
          {s.phase === "lobby" && (
            <>
              <p className="keepPrompt">Вы в игре. Ждём начала.</p>
              <Status s={s} />
              <p className="keepStub">Задание появится здесь</p>
            </>
          )}
          {s.phase === "play" &&
            s.game === "answers" &&
            (myTeam?.submitted ? (
              <p className="keepReceipt">Ответ принят!</p>
            ) : (
              <form
                key={s.round}
                className="keepResponse"
                onSubmit={(e) => {
                  e.preventDefault();
                  void play("submit", { entry: answer });
                }}
              >
                <p className="keepPrompt">{s.prompt}</p>
                <textarea
                  aria-label="Ответ команды"
                  value={answer}
                  onChange={(e) =>
                    setDraft({ round: s.round, text: e.target.value })
                  }
                  maxLength={160}
                  placeholder="Ваш общий ответ"
                />
                <div className="keepRow">
                  <small>{answer.length} / 160</small>
                  <Button disabled={busy || !answer.trim()}>
                    Отправить ответ
                  </Button>
                </div>
              </form>
            ))}
          {s.phase === "play" &&
            s.game === "drawing" &&
            (myTeam?.submitted ? (
              <p className="keepReceipt">Рисунок принят!</p>
            ) : (
              <>
                <p className="keepPrompt">{s.prompt}</p>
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
            <p className="keepPrompt">Ведущий проверяет работы. Ждём показа.</p>
          )}
          {s.phase === "vote" &&
            (s.me?.vote !== undefined ? (
              <p className="keepReceipt">Голос принят!</p>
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
                    <article className="keepEntry" key={e.id}>
                      <h3>Команда {e.id}</h3>
                      <EntryView entry={e.entry} />
                      <Button
                        disabled={busy}
                        onClick={() => void play("vote", { teamId: e.id })}
                      >
                        Голосовать за команду {e.id}
                      </Button>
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
