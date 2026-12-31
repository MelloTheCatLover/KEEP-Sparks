import { pool } from "../config/db";
import { AppError } from "../middleware/error";

interface LoginCard {
  name: string;
  number: number | null;
  code: string;
  expires_at: Date;
}

export async function issueLoginCards(
  shiftId: number,
  userId: string | null,
): Promise<LoginCard[]> {
  // Генерируем один случайный код на участника. В таблице остаётся только хеш.
  const { rows } = await pool.query<LoginCard>(
    `WITH cards AS MATERIALIZED (
       SELECT m.user_id, concat_ws(' ', u.l_name, u.f_name, u.m_name) AS name,
              replace(gen_random_uuid()::text, '-', '') AS code
         FROM shift_members m JOIN user_main u ON u.id = m.user_id
        WHERE m.shift_id = $1 AND u.role = 'child'
          AND ($2::uuid IS NULL OR m.user_id = $2)
        FOR SHARE OF u
     ), issued AS (
       UPDATE shift_members m
          SET login_code_hash = sha256(convert_to(c.code, 'UTF8')),
              login_code_expires_at = NOW() + INTERVAL '24 hours'
         FROM cards c
        WHERE m.shift_id = $1 AND m.user_id = c.user_id
       RETURNING c.name, m.number, c.code, m.login_code_expires_at AS expires_at
     )
     SELECT * FROM issued ORDER BY name, number`,
    [shiftId, userId],
  );
  if (!rows.length) {
    throw new AppError(404, "В составе смены нет выбранных участников.");
  }
  return rows;
}
