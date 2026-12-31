import { useEffect, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";
import type { Show, Stroke, Entry } from "./show-api";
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
  screen = false,
}: {
  children: ReactNode;
  screen?: boolean;
}) {
  return (
    <main className={"keepShow" + (screen ? " keepScreen" : "")}>
      <header className="keepHeader">
        <span className="keepLogo">
          KEEP<span>.</span>
        </span>
        <span>НОВОГОДНЕЕ ШОУ</span>
      </header>
      {children}
    </main>
  );
}

export function Status({ s }: { s: Show }) {
  return (
    <p className="keepMuted">
      {s.teams.filter((t) => t.connected).length} / 6 команд подключено
    </p>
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
    <section className="keepGrid">
      {ordered.map((t) => (
        <article key={t.id} className="keepCard">
          <h3>{t.name}</h3>
          <strong className="keepNumber">{t.points}</strong>
          <p>Всего баллов</p>
          {s.result && (
            <p>
              {s.result.find((r) => r.id === t.id)?.score ?? 0}{" "}
              {s.game === "snow" ? "движений" : "голосов"} в раунде
            </p>
          )}
        </article>
      ))}
    </section>
  );
}

export function SnowBoard({ s }: { s: Show }) {
  const remain = Math.max(0, Math.ceil(((s.endsAt ?? 0) - s.now) / 1000));
  const max = Math.max(1, ...s.teams.map((t) => t.snow));
  return (
    <>
      <div className="keepTimer">
        {remain}
        <small>с</small>
      </div>
      <div className="keepSnowGrid">
        {s.teams.map((t) => (
          <div className="keepCard" key={t.id}>
            <h3>{t.name}</h3>
            <strong className="keepNumber">{t.snow}</strong>
            <div className="keepTrack">
              <div style={{ width: (100 * t.snow) / max + "%" }} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
