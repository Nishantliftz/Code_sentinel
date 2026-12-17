import { createContext, useState, useEffect, type ReactNode } from "react";
import { api, demo, session } from "../services/api";
import { useData } from "../hooks/useData";
import { Load } from "../components/ui";
import type { User } from "../types";
export const Auth = createContext<{
  user?: User;
  login: (token: string) => void;
  expired: boolean;
}>({ login: () => {}, expired: false });
export function Provider({ children }: { children: ReactNode }) {
  const [token, set] = useState(session.token),
    [expired, expire] = useState(false);
  const q = useData(token || "", api.me);
  useEffect(() => {
    function logout() {
      set(null);
      expire(true);
    }
    function sync() {
      set(session.token);
    }
    window.addEventListener("logout", logout);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("logout", logout);
      window.removeEventListener("storage", sync);
    };
  }, []);
  function login(t: string) {
    localStorage.setItem("sentinel.jwt", t);
    expire(false);
    set(t);
  }
  return (
    <Auth.Provider
      value={{
        user:
          import.meta.env.DEV && demo
            ? { name: "Demo user", email: "demo@sentinel.test" }
            : q.data,
        login,
        expired,
      }}
    >
      {token ? <Load q={q}>{() => children}</Load> : children}
      {token && q.error && (
        <button onClick={() => session.clear()}>Return to sign in</button>
      )}
    </Auth.Provider>
  );
}
