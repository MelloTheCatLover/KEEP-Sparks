import { randomBytes, randomUUID } from "node:crypto";
import { pool } from "../config/db";
import { AppError } from "../middleware/error";

type Game = "answers" | "drawing" | "snow";
type Phase = "lobby" | "play" | "review" | "vote" | "results";
type Point = [number, number];
type Stroke = { color: number; points: Point[] };
type Entry = string | Stroke[];
type Team = {
  id: number;
  name: string;
  code: string;
  token: string | null;
  entry?: Entry;
  vote?: number;
  hidden?: boolean;
  snow: number;
  lastSnow: number;
  points: number;
};
type State = {
  code: string;
  game: Game | null;
  phase: Phase;
  prompt: string;
  round: string;
  endsAt: number | null;
  teams: Team[];
};

const fail = (msg: string, status = 400): never => {
  throw new AppError(status, msg);
};

function teamCode(used: Set<string>) {
  let code: string;
  do {
    code = randomBytes(4).toString("hex").toUpperCase();
  } while (used.has(code));
  used.add(code);
  return code;
}

function memberCount(teamId: number) {
  return teamId <= 2 ? 8 : 7;
}

function fresh(): State {
  const codes = new Set<string>();
  return {
    code: randomBytes(12).toString("hex"),
    game: null,
    phase: "lobby",
    prompt: "",
    round: randomUUID(),
    endsAt: null,
    teams: Array.from({ length: 6 }, (_, i) => ({
      id: i + 1,
      name: "Команда " + (i + 1),
      code: teamCode(codes),
      token: null,
      snow: 0,
      lastSnow: 0,
      points: 0,
    })),
  };
}

async function read(): Promise<State | null> {
  const { rows } = await pool.query<{ state: State }>(
    "SELECT state FROM keep_show WHERE id=1",
  );
  return rows[0]?.state ?? null;
}

async function mutate<T>(
  fn: (s: State | null) => { state: State; value: T },
): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    // Сериализуем и первое создание шоу, когда строки для FOR UPDATE ещё нет.
    await c.query("SELECT pg_advisory_xact_lock(43726031)");
    const { rows } = await c.query<{ state: State }>(
      "SELECT state FROM keep_show WHERE id=1 FOR UPDATE",
    );
    const { state, value } = fn(rows[0]?.state ?? null);
    await c.query(
      "INSERT INTO keep_show(id,state) VALUES(1,$1) ON CONFLICT(id) DO UPDATE SET state=excluded.state",
      [JSON.stringify(state)],
    );
    await c.query("COMMIT");
    return value;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

function must(s: State | null): State {
  return s ?? fail("Ведущий ещё не создал игру.", 404);
}

function team(s: State, token: unknown): Team {
  if (typeof token !== "string" || token.length !== 64)
    return fail("Подключитесь к команде.", 401);
  return (
    s.teams.find((t) => t.token === token) ??
    fail("Подключитесь к команде заново.", 401)
  );
}

function scores(s: State) {
  return s.teams.map((t) => ({
    id: t.id,
    score:
      s.game === "snow"
        ? t.snow
        : s.teams.filter((x) => x.vote === t.id).length,
  }));
}

function publicView(s: State, t?: Team, admin = false) {
  // Рисунки нужны ведущему при проверке, залу и голосующим — во время голосования.
  const reveal = admin
    ? s.phase === "review"
    : s.phase === "vote" && t?.vote === undefined;
  const entries = reveal
    ? s.teams
        .filter((x) => x.entry !== undefined && (admin || !x.hidden))
        .map((x) => ({ id: x.id, entry: x.entry!, hidden: !!x.hidden }))
    : [];
  const result = s.phase === "results" ? scores(s) : undefined;
  return {
    ...(admin ? { code: s.code } : {}),
    game: s.game,
    phase: s.phase,
    prompt: s.prompt,
    round: s.round,
    endsAt: s.endsAt,
    now: Date.now(),
    teams: s.teams.map((x) => ({
      id: x.id,
      name: x.name,
      members: memberCount(x.id),
      connected: !!x.token,
      submitted: x.entry !== undefined,
      voted: x.vote !== undefined,
      snow: s.game === "snow" ? x.snow : 0,
      points: x.points,
      ...(admin ? { joinCode: x.code } : {}),
    })),
    entries,
    result,
    me: t ? { id: t.id, vote: t.vote } : undefined,
  };
}

export async function hostState() {
  const s = await read();
  return s ? publicView(s, undefined, true) : null;
}

export async function createShow(round: unknown) {
  return mutate((old) => {
    if ((old?.round ?? null) !== round)
      fail("Шоу изменилось. Проверьте пульт ведущего.", 409);
    const s = fresh();
    return { state: s, value: publicView(s, undefined, true) };
  });
}

export async function screenState(room: unknown) {
  const s = must(await read());
  if (room !== s.code) fail("Неверный код зала.", 404);
  return publicView(s);
}

export async function joinShow(joinCode: unknown) {
  if (typeof joinCode !== "string" || !/^[a-f0-9]{8}$/i.test(joinCode.trim()))
    return fail("Неверный код команды.", 404);
  return mutate((old) => {
    const s = must(old);
    const t =
      s.teams.find((x) => x.code === joinCode.trim().toUpperCase()) ??
      fail("Неверный код команды.", 404);
    if (t.token)
      fail("Команда уже подключена. Ведущий может выдать новый код.", 409);
    t.token = randomBytes(32).toString("hex");
    return { state: s, value: { token: t.token, state: publicView(s, t) } };
  });
}

export async function teamState(token: unknown) {
  const s = must(await read());
  return publicView(s, team(s, token));
}

export async function hostAction(body: Record<string, unknown>) {
  return mutate((old) => {
    const s = must(old);
    if (body.round !== s.round) fail("Экран устарел. Обновите состояние.", 409);
    const hasEntries = s.teams.some((t) => t.entry !== undefined && !t.hidden);
    switch (body.action) {
      case "reconnect": {
        const t =
          s.teams.find((x) => x.id === body.teamId) ??
          fail("Команда не найдена.");
        t.code = teamCode(new Set(s.teams.map((x) => x.code)));
        t.token = null;
        break;
      }
      case "start": {
        if (s.phase !== "lobby" && s.phase !== "results")
          fail("Сначала завершите текущий раунд.");
        const game = body.game;
        if (game !== "answers" && game !== "drawing" && game !== "snow")
          return fail("Неизвестная игра.");
        const prompt =
          typeof body.prompt === "string"
            ? body.prompt.trim().slice(0, 180)
            : "";
        if (game !== "snow" && !prompt) fail("Введите задание.");
        s.game = game;
        s.phase = "play";
        s.prompt = game === "snow" ? "Встряхни снег" : prompt;
        s.round = randomUUID();
        s.endsAt = game === "snow" ? Date.now() + 30_000 : null;
        for (const t of s.teams) {
          delete t.entry;
          delete t.vote;
          delete t.hidden;
          t.snow = 0;
          t.lastSnow = s.endsAt ? s.endsAt - 30_000 : 0;
        }
        break;
      }
      case "review":
        if (s.phase !== "play" || s.game === "snow")
          fail("Сейчас нельзя открыть ответы.");
        s.phase = "review";
        break;
      case "hide": {
        if (s.phase !== "review")
          fail("Редактировать показ можно только при проверке.");
        const t =
          s.teams.find((x) => x.id === body.teamId) ??
          fail("Команда не найдена.");
        if (t.entry === undefined) fail("Команда не сдала работу.");
        t.hidden = !t.hidden;
        break;
      }
      case "vote":
        if (s.phase !== "review") fail("Сначала проверьте ответы.");
        if (!hasEntries) fail("Нет работ для голосования.");
        s.phase = "vote";
        break;
      case "finish":
        if (s.endsAt && Date.now() < s.endsAt)
          fail("Дождитесь окончания таймера.");
        if (!(
          s.phase === "vote" ||
          (s.phase === "play" && s.game === "snow") ||
          (s.phase === "review" && !hasEntries)
        ))
          fail("Раунд ещё не готов к завершению.");
        // При равном счёте делим место. Вычитаем только команды со строго лучшим результатом.
        {
          const results = scores(s);
          for (const t of s.teams) {
            const score = results.find((r) => r.id === t.id)!.score;
            if (
              s.game === "snow"
                ? t.snow > 0
                : t.entry !== undefined &&
                  !t.hidden &&
                  results.some((r) => r.score > 0)
            )
              t.points += 6 - results.filter((r) => r.score > score).length;
          }
        }
        s.endsAt = null;
        s.phase = "results";
        break;
      default:
        fail("Неизвестное действие.");
    }
    return { state: s, value: publicView(s, undefined, true) };
  });
}

function parseDrawing(value: unknown, members: number): Stroke[] {
  if (!Array.isArray(value) || !value.length || value.length > 90)
    return fail("Добавьте рисунок (до 90 линий).");
  let count = 0;
  const strokes = value.map((st) => {
    if (
      !st ||
      !Number.isInteger(st.color) ||
      st.color < 0 ||
      st.color >= members ||
      !Array.isArray(st.points) ||
      !st.points.length
    )
      return fail("Некорректный рисунок.");
    count += st.points.length;
    if (count > 2400) fail("Слишком много точек рисунка.");
    const points = st.points.map((p: unknown) => {
      if (
        !Array.isArray(p) ||
        p.length !== 2 ||
        p.some(
          (v) => typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1,
        )
      )
        return fail("Некорректная точка.");
      return p as Point;
    });
    return { color: st.color, points };
  });
  if (new Set(strokes.map((st) => st.color)).size !== members)
    fail("Рисунок должен включать ход каждого участника.");
  return strokes;
}

export async function teamAction(
  token: unknown,
  body: Record<string, unknown>,
) {
  return mutate((old) => {
    const s = must(old),
      t = team(s, token);
    if (body.round !== s.round) fail("Раунд изменился.", 409);
    if (body.action === "submit") {
      if (s.phase !== "play" || s.game === "snow")
        fail("Приём работ завершён.");
      if (t.entry !== undefined) fail("Работа уже отправлена.");
      if (s.game === "answers") {
        if (
          typeof body.entry !== "string" ||
          !body.entry.trim() ||
          body.entry.length > 160
        )
          return fail("Введите ответ до 160 символов.");
        t.entry = body.entry.trim();
      } else t.entry = parseDrawing(body.entry, memberCount(t.id));
    } else if (body.action === "vote") {
      if (s.phase !== "vote" || t.vote !== undefined)
        fail("Голосование недоступно.");
      const target =
        s.teams.find(
          (x) =>
            x.id === body.teamId &&
            x.id !== t.id &&
            x.entry !== undefined &&
            !x.hidden,
        ) ?? fail("Выберите другую команду.");
      t.vote = target.id;
    } else if (body.action === "snow") {
      const now = Date.now();
      if (
        s.game !== "snow" ||
        s.phase !== "play" ||
        !s.endsAt ||
        now >= s.endsAt
      )
        fail("Снежный раунд завершён.");
      const count = body.count;
      if (
        typeof count !== "number" ||
        !Number.isInteger(count) ||
        count < 1 ||
        count > 8
      )
        return fail("Некорректное число движений.");
      // До восьми движений в секунду с учётом времени между пакетами.
      const allowance = Math.min(8, Math.floor((now - t.lastSnow) / 125));
      if (allowance > 0) {
        const accepted = Math.min(count, allowance);
        t.snow += accepted;
        t.lastSnow = Math.max(t.lastSnow, now - 1000) + accepted * 125;
      }
    } else fail("Неизвестное действие.");
    return { state: s, value: publicView(s, t) };
  });
}
