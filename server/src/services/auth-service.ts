import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import { pool } from "../config/db";
import { env } from "../config/env";
import { AppError } from "../middleware/error";
import { AuthResponse, LoginInput } from "../types/auth";
import { User } from "../types/user";

const SAFE_COLUMNS =
  "id, f_name, m_name, l_name, login, role, created_at, updated_at";

function sign(user: User): string {
  return jwt.sign({ userId: user.id, login: user.login }, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn,
  } as SignOptions);
}

// Accounts are issued by admins, not self-registered. Auth only logs in
// existing users and returns the current one.
export async function login(input: LoginInput): Promise<AuthResponse> {
  const { rows } = await pool.query<User & { passwd: string }>(
    `SELECT ${SAFE_COLUMNS}, passwd FROM user_main WHERE login = $1`,
    [input.login],
  );

  const row = rows[0];
  if (!row || !(await bcrypt.compare(input.password, row.passwd))) {
    throw new AppError(401, "Invalid login or password");
  }

  const { passwd: _passwd, ...user } = row;
  return { token: sign(user), user };
}

export async function loginByQr(code: string): Promise<AuthResponse> {
  // Проверка и погашение в одном UPDATE, даже при двух одновременных входах.
  const { rows } = await pool.query<User>(
    `UPDATE shift_members m
        SET login_code_hash = NULL, login_code_expires_at = NULL
       FROM user_main u
      WHERE m.login_code_hash = $1 AND m.login_code_expires_at > NOW()
        AND u.id = m.user_id AND u.role = 'child'
      RETURNING u.id, u.f_name, u.m_name, u.l_name, u.login, u.role,
                u.created_at, u.updated_at`,
    [createHash("sha256").update(code).digest()],
  );
  const user = rows[0];
  if (!user) {
    throw new AppError(401, "QR-код недействителен. Попроси новую карточку у администратора.");
  }
  return { token: sign(user), user };
}

export async function getById(userId: string): Promise<User> {
  const { rows } = await pool.query<User>(
    `SELECT ${SAFE_COLUMNS} FROM user_main WHERE id = $1`,
    [userId],
  );
  if (rows.length === 0) {
    throw new AppError(404, "User not found");
  }
  return rows[0];
}
