"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../lib/api.js";
import { saveSession } from "../../lib/auth.js";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      const res =
        mode === "login"
          ? await api.login(email, password)
          : await api.register(email, password, name);
      saveSession(res.token, res.user);
      router.push("/");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <h1>
          Synaptic
        </h1>
        <p className="sub">Real-time collaborative kanban. {mode === "login" ? "Welcome back." : "Create your account."}</p>
        <div className="stack">
          {mode === "register" && (
            <input className="field" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          )}
          <input className="field" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input
            className="field"
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
          <div className="error">{error}</div>
          <button className="btn accent" onClick={submit} disabled={busy}>
            {busy ? "…" : mode === "login" ? "Log in" : "Sign up"}
          </button>
        </div>
        <p className="sub" style={{ marginTop: 18, marginBottom: 0 }}>
          {mode === "login" ? "No account?" : "Already have one?"}{" "}
          <button className="linkbtn" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
            {mode === "login" ? "Sign up" : "Log in"}
          </button>
        </p>
      </div>
    </div>
  );
}
