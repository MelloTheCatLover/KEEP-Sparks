import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../../shared/api/client";
import { Button } from "../../shared/ui/Button";
import { useAuth } from "./AuthContext";
import { AuthShell } from "./LoginPage";

export function QrLoginPage() {
  const { user, loading, loginByQr, logout } = useAuth();
  const { hash, pathname } = useLocation();
  const navigate = useNavigate();
  const [code, setCode] = useState(() => hash.slice(1));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // При сканировании другой карточки в той же вкладке меняется только фрагмент.
  if (hash && hash.slice(1) !== code) {
    setCode(hash.slice(1));
    setError("");
  }

  // Фрагмент не уходит на сервер. Убираем его и из истории браузера.
  useEffect(() => {
    if (hash) navigate(pathname, { replace: true });
  }, [hash, pathname, navigate]);

  async function enter() {
    setBusy(true);
    setError("");
    try {
      await loginByQr(code);
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Не удалось войти. Попробуй ещё раз.",
      );
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Вход по QR-коду">
      <div className="flex flex-col gap-3">
        {loading ? (
          <p>Проверяем вход…</p>
        ) : !/^[0-9a-f]{32}$/.test(code) ? (
          <p>Отсканируй QR-код на своей карточке ещё раз.</p>
        ) : user ? (
          <>
            <p>
              Уже открыт профиль {user.f_name}. Для входа по карточке сначала
              выйди из него.
            </p>
            <Button onClick={logout}>Выйти из профиля</Button>
          </>
        ) : (
          <>
            <p>Проверь, что на карточке твоё имя. Код сработает один раз.</p>
            {error && (
              <p role="alert" className="text-[var(--color-danger)]">{error}</p>
            )}
            <Button disabled={busy} onClick={enter}>
              {busy ? "Входим…" : "Войти"}
            </Button>
          </>
        )}
        <Link
          className="text-sm text-[var(--color-brand)]"
          to={user ? "/" : "/login"}
          replace
        >
          {user ? "Вернуться в профиль" : "Войти по паролю"}
        </Link>
      </div>
    </AuthShell>
  );
}
