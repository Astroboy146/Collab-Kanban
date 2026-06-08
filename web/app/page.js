"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "../lib/api.js";
import { getToken, getUser, clearSession } from "../lib/auth.js";

export default function Dashboard() {
  const router = useRouter();
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    setUser(getUser());
    api
      .listBoards()
      .then(setBoards)
      .catch(() => router.replace("/login"))
      .finally(() => setLoading(false));
  }, [router]);

  async function createBoard() {
    const name = prompt("Board name?");
    if (!name) return;
    const board = await api.createBoard(name);
    router.push(`/board/${board.id}`);
  }

  function logout() {
    clearSession();
    router.replace("/login");
  }

  return (
    <>
      <div className="topbar">
        <div className="brand">Synap<span>tic</span></div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {user && <span className="muted">{user.name}</span>}
          <button className="btn ghost sm" onClick={logout}>Log out</button>
        </div>
      </div>
      <div className="wrap">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h1 style={{ fontSize: 32 }}>Your boards</h1>
          <button className="btn accent" onClick={createBoard}>+ New board</button>
        </div>
        {loading ? (
          <p className="muted" style={{ marginTop: 24 }}>Loading…</p>
        ) : boards.length === 0 ? (
          <p className="muted" style={{ marginTop: 24 }}>No boards yet. Create your first one.</p>
        ) : (
          <div className="board-grid">
            {boards.map((b) => (
              <Link key={b.id} href={`/board/${b.id}`} className="board-tile">
                <h3>{b.name}</h3>
                <span className="meta mono">{new Date(b.createdAt).toLocaleDateString()}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
