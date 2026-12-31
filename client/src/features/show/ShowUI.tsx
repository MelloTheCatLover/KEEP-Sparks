import { useEffect, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";
import type { Show, Stroke, Entry } from "./show-api";
import "@fontsource/oswald/700.css";
import "@fontsource/pt-mono/400.css";
import "@fontsource/pt-serif/400-italic.css";
import "./show.css";

const palette = [
  "#fd697e",
  "#ffd25a",
  "#60df9f",
  "#69c8ff",
  "#ad8bff",
  "#ff9ee0",
  "#ff9f55",
  "#f5f7ff",
];

export function Shell({
  children,
  view = "team",
  ticket = false,
}: {
  children: ReactNode;
  view?: "host" | "screen" | "team";
  ticket?: boolean;
}) {
  return (
    <main className={`keepShow keep-${view}${ticket ? " keepTicket" : ""}`}>
      <div className="keepSheet">
        <header className="keepHeader">
          <span className="keepLogo">KEEP</span>
          <span className="keepRule" />
          <span>Новогоднее шоу</span>
        </header>
        {ticket && <div className="keepWinter" />}
        <div className="keepBody">{children}</div>
      </div>
    </main>
  );
}

export function Status({ s }: { s: Show }) {
  return (
    <p className="keepStatus">
      Команд в игре{" "}
      <b>
        {s.teams.filter((t) => t.connected).length} из {s.teams.length}
      </b>
    </p>
  );
}

export function TeamRoll({ s, host = false }: { s: Show; host?: boolean }) {
  const lobby = s.phase === "lobby";
  const vote = s.phase === "vote";
  const field = lobby ? "connected" : vote ? "voted" : "submitted";
  const done = lobby ? "В игре" : vote ? "Голос есть" : "Сдано";
  return (
    <>
      {lobby ? (
        <Status s={s} />
      ) : (
        <p className="keepStatus">
          {vote ? "Голосов" : "Работ сдано"}
          <b>
            {s.teams.filter((t) => t[field]).length} из {s.teams.length}
          </b>
        </p>
      )}
      <ul className="keepRoll">
        {s.teams.map((t) => (
          <li key={t.id}>
            <strong>{t.name}</strong>
            {host && <span>{t.members} чел.</span>}
            <span className={t[field] ? "keepReady" : ""}>
              {t[field] ? done : s.phase === "play" ? "В работе" : "Ждём"}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Turn({ turn, members }: { turn: number; members: number }) {
  return (
    <div className="keepTurn">
      <strong>
        Ход {turn + 1} из {members}
      </strong>
      <div aria-hidden="true">
        {palette.slice(0, members).map((color, i) => (
          <span
            key={color}
            style={{ backgroundColor: color }}
            className={i === turn ? "current" : ""}
          />
        ))}
      </div>
    </div>
  );
}

export function Drawing({
  strokes,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  strokes: Stroke[];
  onPointerDown?: (e: PointerEvent<HTMLCanvasElement>) => void;
  onPointerMove?: (e: PointerEvent<HTMLCanvasElement>) => void;
  onPointerUp?: (e: PointerEvent<HTMLCanvasElement>) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cx = canvas.current?.getContext("2d");
    if (!cx) return;
    cx.clearRect(0, 0, 600, 420);
    cx.lineCap = "round";
    cx.lineJoin = "round";
    cx.lineWidth = 5;
    for (const stroke of strokes) {
      const [first, ...rest] = stroke.points;
      if (!first) continue;
      cx.strokeStyle = palette[stroke.color];
      cx.fillStyle = palette[stroke.color];
      cx.beginPath();
      cx.moveTo(first[0] * 600, first[1] * 420);
      for (const p of rest) cx.lineTo(p[0] * 600, p[1] * 420);
      if (rest.length) cx.stroke();
      else {
        cx.arc(first[0] * 600, first[1] * 420, 2.5, 0, 2 * Math.PI);
        cx.fill();
      }
    }
  }, [strokes]);
  return (
    <canvas
      ref={canvas}
      width={600}
      height={420}
      aria-label="Рисунок команды"
      className={onPointerDown ? "keepCanvas keepEditable" : "keepCanvas"}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    />
  );
}

export function EntryView({ entry }: { entry: Entry }) {
  return typeof entry === "string" ? (
    <p className="keepAnswer">{entry}</p>
  ) : (
    <Drawing strokes={entry} />
  );
}

export function Results({ s }: { s: Show }) {
  const ordered = [...s.teams].sort(
    (a, b) => b.points - a.points || a.id - b.id,
  );
  return (
    <table className="keepResults">
      <caption>Общий зачёт</caption>
      <thead>
        <tr>
          <th>Место</th>
          <th>Команда</th>
          <th>{s.game === "snow" ? "Снежинки" : "Голоса"}</th>
          <th>Баллы</th>
        </tr>
      </thead>
      <tbody>
        {ordered.map((t) => {
          const place =
            ordered.findIndex((team) => team.points === t.points) + 1;
          return (
            <tr
              key={t.id}
              className={place === 1 && t.points > 0 ? "keepLeader" : ""}
            >
              <td>{place}</td>
              <th scope="row">{t.name}</th>
              <td>{s.result?.find((r) => r.id === t.id)?.score ?? 0}</td>
              <td>
                <strong>{t.points}</strong>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function SnowBoard({ s }: { s: Show }) {
  const remain = Math.max(0, Math.ceil(((s.endsAt ?? 0) - s.now) / 1000));
  const max = Math.max(1, ...s.teams.map((t) => t.snow));
  return (
    <div className="keepSnowBoard">
      <div className="keepTimer">
        {remain}
        <small> сек</small>
      </div>
      <ol>
        {s.teams.map((t) => (
          <li key={t.id}>
            <span>{t.name}</span>
            <div className="keepTrack">
              <div style={{ width: (100 * t.snow) / max + "%" }} />
            </div>
            <strong>{t.snow}</strong>
          </li>
        ))}
      </ol>
    </div>
  );
}
