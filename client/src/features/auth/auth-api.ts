import { api } from "../../shared/api/client";
import type { AuthResponse, LoginInput, User } from "./types";

export const authApi = {
  login: (input: LoginInput) => api.post<AuthResponse>("/auth/login", input),
  loginByQr: (code: string) => api.post<AuthResponse>("/auth/login/qr", { code }),
  me: () => api.get<User>("/auth/me"),
};
