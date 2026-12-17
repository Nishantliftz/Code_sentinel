import { useContext, useState } from "react";
import { NavLink, Navigate, Outlet } from "react-router-dom";
import {
  LayoutDashboard,
  FolderGit2,
  ScanLine,
  ShieldAlert,
  Sparkles,
  LogOut,
  Menu,
} from "lucide-react";
import { Brand } from "../components/ui";
import { Auth } from "../context/Auth";
import { demo, session } from "../services/api";
export default function Shell() {
  const { user } = useContext(Auth),
    [open, set] = useState(false);
  if (!user) return <Navigate to="/login" replace />;
  return (
    <div className="shell">
      <button className="md:hidden m-4" onClick={() => set(!open)}>
        <Menu />
        Menu
      </button>
      <aside className={open ? "flex" : "hidden md:flex"}>
        <Brand />
        <nav>
          {[LayoutDashboard, FolderGit2, ScanLine, ShieldAlert, Sparkles].map(
            (Icon, i) => (
              <NavLink
                key={i}
                onClick={() => set(false)}
                to={
                  [
                    "/",
                    "/projects",
                    "/analysis",
                    "/violations",
                    "/recommendations",
                  ][i]
                }
              >
                <Icon size={19} />
                {
                  [
                    "Dashboard",
                    "Projects",
                    "Code analysis",
                    "Violations",
                    "AI recommendations",
                  ][i]
                }
              </NavLink>
            ),
          )}
        </nav>
        <div className="mt-auto">
          <strong>{user.name}</strong>
          <p className="mb-4">{user.email}</p>
          <button onClick={() => session.clear()}>
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>
      <main>
        {import.meta.env.DEV && demo && (
          <div className="mb-6 rounded-xl border border-violet-400/30 bg-violet-500/10 p-4 text-violet-200">
            <strong>Local demo</strong> · Projects and rules stay in this tab
            until sign-out. Analysis requires the backend.
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
