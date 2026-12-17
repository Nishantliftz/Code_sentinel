import { useContext, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Mail, LockKeyhole, User } from "lucide-react";
import { Brand, ErrorBox } from "../components/ui";
import Stack from "../assets/Stack";
import { Auth } from "../context/Auth";
import { useAction } from "../hooks/useData";
import { api, allowDemo } from "../services/api";
export default function Sign({ register = false }) {
  const { login, user, expired } = useContext(Auth),
    [show, toggle] = useState(false),
    a = useAction();
  if (user) return <Navigate to="/" replace />;
  return (
    <main className="auth">
      <section className="hero">
        <Brand />
        <Stack />
        <div className="caption">
          <h1>Guard your architecture.</h1>
          <p>
            AI-powered code analysis and architectural governance
            <br className="hidden xl:block" /> for modern engineering teams.
          </p>
        </div>
      </section>
      <section className="entry">
        <div>
          <div className="mobile">
            <Brand />
          </div>
          <h1>{register ? "Create account" : "Welcome back"}</h1>
          <p>
            {register
              ? "Get started with Code Sentinel."
              : "Sign in to your Code Sentinel workspace."}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const body = Object.fromEntries(new FormData(e.currentTarget));
              a.run(async () => {
                let result = await api.auth(
                  register ? "register" : "login",
                  body,
                );
                if (register && !result?.token)
                  result = await api.auth("login", {
                    email: body.email,
                    password: body.password,
                  });
                if (!result?.token) throw Error("No session token received.");
                login(result.token);
              });
            }}
          >
            {register && (
              <label>
                Full name
                <div className="field">
                  <User />
                  <input
                    required
                    name="name"
                    pattern=".*\S.*"
                    autoComplete="name"
                    placeholder="Your name"
                  />
                </div>
              </label>
            )}
            <label>
              Email address
              <div className="field">
                <Mail />
                <input
                  required
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                />
              </div>
            </label>
            <label>
              Password
              <div className="field">
                <LockKeyhole />
                <input
                  name="password"
                  required
                  minLength={register ? 8 : 1}
                  type={show ? "text" : "password"}
                  autoComplete={register ? "new-password" : "current-password"}
                  placeholder={
                    register ? "At least 8 characters" : "Enter your password"
                  }
                />
                <button
                  type="button"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => toggle(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>
            <ErrorBox
              message={
                a.error ||
                (!register && expired
                  ? "Your session has ended. Please sign in again."
                  : "")
              }
            />
            <button className="primary" disabled={a.busy}>
              {a.busy
                ? "Please wait…"
                : register
                  ? "Create account"
                  : "Sign in"}
              <ArrowRight size={18} />
            </button>
          </form>
          {import.meta.env.DEV && allowDemo && (
            <button
              className="w-full mb-5"
              disabled={a.busy}
              onClick={() => {
                sessionStorage.setItem("sentinel.demo", "active");
                window.location.replace("/");
              }}
            >
              Continue with demo account <ArrowRight size={16} />
            </button>
          )}
          <div className="text-center text-zinc-400">
            {register ? "Already have an account? " : "Don’t have an account? "}
            <Link to={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create account"}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
