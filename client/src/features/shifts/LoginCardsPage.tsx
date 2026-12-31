import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import QRCode from "qrcode";
import { ApiError } from "../../shared/api/client";
import { Button } from "../../shared/ui/Button";
import { shiftsApi } from "./shifts-api";
import type { LoginCard, ShiftRankEntry } from "./types";
import "./login-cards.css";

function Card({ card, shiftId }: { card: LoginCard; shiftId: number }) {
  const url = new URL("/login/qr", window.location.origin);
  url.hash = card.code;
  const { modules } = QRCode.create(url.href, { errorCorrectionLevel: "M" });
  // Оставляем по четыре пустых модуля с каждой стороны QR-кода.
  const side = modules.size + 8;
  let path = "";
  modules.data.forEach((value, i) => {
    if (value) {
      const x = i % modules.size;
      const y = Math.floor(i / modules.size);
      path += `M${4 + x} ${4 + y}h1v1h-1z`;
    }
  });
  const until = new Date(card.expires_at).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
  return (
    <article className="login-card">
      <div>
        <b>ИСКРЫ · Смена № {shiftId}</b>
        <h2>
          {card.number != null && `№ ${card.number} · `}
          {card.name}
        </h2>
        <p>Наведи камеру на код и нажми «Войти».</p>
        <p>Один вход до {until}.</p>
        <strong>Не показывай код другим.</strong>
      </div>
      <svg
        viewBox={`0 0 ${side} ${side}`}
        shapeRendering="crispEdges"
        aria-label="QR-код для входа"
      >
        <rect width={side} height={side} fill="white" />
        <path d={path} fill="black" />
      </svg>
    </article>
  );
}

export function LoginCardsPage() {
  const { id } = useParams();
  return <LoginCards key={id} shiftId={Number(id)} />;
}

function LoginCards({ shiftId }: { shiftId: number }) {
  const [members, setMembers] = useState<ShiftRankEntry[]>([]);
  const [target, setTarget] = useState("all");
  const [cards, setCards] = useState<LoginCard[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const local = window.location.hostname === "localhost";
  const secure = window.location.protocol === "https:" || local;

  useEffect(() => {
    let active = true;
    shiftsApi
      .detail(shiftId)
      .then(({ ranking }) => {
        if (!active) return;
        setMembers(ranking.sort((a, b) => a.l_name.localeCompare(b.l_name, "ru")));
        if (!ranking.length) setError("В составе смены нет участников.");
      })
      .catch(() => {
        if (active) setError("Не удалось загрузить состав смены.");
      });
    return () => {
      active = false;
    };
  }, [shiftId]);

  async function issue() {
    const message = target === "all"
      ? `Выпустить QR для всей смены № ${shiftId}? Все прежние коды этой смены перестанут работать.`
      : "Выпустить новый QR для участника? Его прежний код этой смены перестанет работать.";
    if (!confirm(message)) return;
    setBusy(true);
    setError("");
    try {
      setCards(await shiftsApi.loginCards(shiftId, target));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось получить карточки.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-cards mx-auto max-w-4xl p-4">
      <div className="mb-5 flex flex-col gap-3 print:hidden">
        <Link to={`/admin/shifts/${shiftId}`} className="text-sm text-[var(--color-brand)]">
          ← К смене № {shiftId}
        </Link>
        <h1 className="text-xl font-semibold">Карточки для входа · Смена № {shiftId}</h1>
        <p>
          Каждый код даёт один вход в течение 24 часов. Раздай карточки лично.
          Не отправляй общий PDF в чат. После закрытия карточек их нельзя открыть повторно.
        </p>
        <p className="text-sm text-[var(--color-text-muted)]">
          Адрес для входа — {window.location.host}.{" "}
          {local
            ? "Только для проверки на этом компьютере. С телефона такой код не откроется."
            : "Проверь, что он доступен с телефонов участников."}
        </p>
        {!secure && <p role="alert">Для выпуска карточек открой сайт по HTTPS.</p>}
        {cards.length === 0 ? (
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Для кого выпустить карточки"
              className="max-w-full border border-[var(--color-border)] bg-[var(--color-surface)] p-2"
              value={target}
              disabled={busy}
              onChange={(e) => setTarget(e.target.value)}
            >
              <option value="all">Вся смена ({members.length})</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.number != null && `№ ${m.number} · `}{m.l_name} {m.f_name} {m.m_name}
                </option>
              ))}
            </select>
            <Button onClick={issue} disabled={!secure || !members.length || busy}>
              {busy ? "Готовим…" : "Выпустить QR"}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => window.print()}>
              Печать / Сохранить PDF ({cards.length})
            </Button>
            <button onClick={() => setCards([])}>Закрыть карточки</button>
          </div>
        )}
        {error && <p role="alert" className="text-[var(--color-danger)]">{error}</p>}
      </div>
      <section className="login-card-sheet">
        {cards.map((card) => <Card key={card.code} card={card} shiftId={shiftId} />)}
      </section>
    </main>
  );
}
