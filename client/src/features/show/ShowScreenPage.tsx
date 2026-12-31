import { useCallback, useMemo } from "react";
import { useParams } from "react-router-dom";
import QRCode from "qrcode";
import { showApi } from "./show-api";
import type { Show } from "./show-api";
import { gameNames, usePoll } from "./useShow";
import { Shell, TeamRoll, Results, EntryView, SnowBoard } from "./ShowUI";

function Invitation() {
  const url = new URL("/show", window.location.origin);
  const href = url.href;
  const { side, path } = useMemo(() => {
    const { modules } = QRCode.create(href, { errorCorrectionLevel: "M" });
    let path = "";
    modules.data.forEach((value, i) => {
      if (value)
        path += `M${4 + (i % modules.size)} ${4 + Math.floor(i / modules.size)}h1v1h-1z`;
    });
    return { side: modules.size + 8, path };
  }, [href]);
  return (
    <div className="keepInvitation">
      <svg
        viewBox={`0 0 ${side} ${side}`}
        shapeRendering="crispEdges"
        role="img"
        aria-label="QR-код страницы входа в шоу"
      >
        <rect width={side} height={side} fill="white" />
        <path d={path} fill="black" />
      </svg>
      <div>
        <strong>{url.host}/show</strong>
        <p>Один телефон на команду. Код у ведущего.</p>
      </div>
    </div>
  );
}

function Lineup({ s }: { s: Show }) {
  const lobby = s.phase === "lobby";
  return (
    <div className="keepLineup">
      <div
        className={s.prompt.length > 90 ? "keepPoster keepLong" : "keepPoster"}
      >
        <h1>{lobby ? "Собираем команды" : s.game && gameNames[s.game]}</h1>
        {lobby ? <Invitation /> : <h2>{s.prompt}</h2>}
        {s.prompt.length <= 90 && <div className="keepWinter" />}
      </div>
      <section>
        <TeamRoll s={s} />
      </section>
    </div>
  );
}

export function ShowScreenPage() {
  const { code = "" } = useParams();
  const load = useCallback(() => showApi.screen(code), [code]);
  const { state: s, error } = usePoll(load);
  if (!s || error)
    return (
      <Shell view="screen">
        <h1>{error || "Подключение к залу…"}</h1>
      </Shell>
    );
  return (
    <Shell view="screen">
      {(s.phase === "lobby" || (s.phase === "play" && s.game !== "snow")) && (
        <Lineup s={s} />
      )}
      {s.phase === "play" && s.game === "snow" && (
        <>
          <h1>{gameNames.snow}</h1>
          <SnowBoard s={s} />
        </>
      )}
      {s.phase === "review" && (
        <div className="keepIntermission">
          <h1>Работы у ведущего</h1>
          <p>Скоро покажем, что получилось.</p>
          <div className="keepWinter" />
        </div>
      )}
      {s.phase === "vote" && (
        <>
          <div className="keepVoteHeading">
            <h1>Голосуем</h1>
            <p>
              Голосов{" "}
              <strong>
                {s.teams.filter((t) => t.voted).length} из {s.teams.length}
              </strong>
            </p>
          </div>
          <div className="keepGallery">
            {s.entries.map((e) => (
              <article key={e.id}>
                <h3>Команда {e.id}</h3>
                <EntryView entry={e.entry} />
              </article>
            ))}
          </div>
        </>
      )}
      {s.phase === "results" && <Results s={s} />}
    </Shell>
  );
}
