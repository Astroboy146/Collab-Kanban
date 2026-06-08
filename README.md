# Synaptic — Real-Time Collaborative Kanban

A multi-user kanban board where every change syncs live across all connected clients. Move a card in one browser and it moves in everyone else's within ~100 ms. Built to demonstrate WebSocket state synchronization, optimistic UI, and reconnect handling — the parts of full-stack work a CRUD app doesn't exercise.

> **Add a GIF here** showing two browser windows side by side: drag a card in the left window, watch it move in the right. This is the first thing a reviewer should see.

**Live demo:** _add your deployed URL_ · **Stack:** Next.js · Node + Socket.IO · Postgres + Prisma · Docker

---

## What it demonstrates

- **Real-time multi-user sync** over WebSockets (Socket.IO), with one room per board.
- **Optimistic UI** — the acting user sees changes instantly; the server broadcast reconciles every other client.
- **Reconnect resync** — on socket reconnect the client re-joins and refetches authoritative board state, so a client that dropped offline never stays desynced.
- **Live presence** — see who else is viewing a board.
- **JWT auth** and board sharing by email.

## The one design decision worth asking about: fractional positioning

Cards and columns store an ordering `position` as a **float**, not an integer index. To drop a card between two neighbours, the new position is the **average** of their positions:

```
between 1.0 and 2.0  ->  1.5
between 1.5 and 2.0  ->  1.75
```

This makes every reorder an **O(1) single-row update** instead of reindexing the whole column on each move — which matters precisely because many clients reorder concurrently. The logic is a tiny pure function (`server/src/position.js`) and is unit-tested (`server/test/position.test.js`), including the property that repeated midpoint inserts stay strictly ordered.

The known trade-off: after very many inserts into the same gap, floats lose precision. In production you'd periodically renormalize positions per column; for this scope, averaging is the right call and the tests document the boundary.

## Architecture

```
web (Next.js)  ──REST──▶  server (Express)  ──▶  Postgres (Prisma)
      │                        │
      └──────WebSocket─────────┘   rooms: one per board, broadcasts on every mutation
```

REST handles auth, board listing, and the initial/resync state fetch. All card/column **mutations go over the socket** so they persist and broadcast in one place.

## Run locally

### With Docker (one command)

```bash
docker compose up --build
```

Then open http://localhost:3000. The API runs migrations on startup.

### Without Docker

```bash
# 1. Postgres running locally, then:
cd server
cp .env.example .env          # adjust DATABASE_URL if needed
npm install
npx prisma migrate dev
npm run dev                   # API + WebSocket on :4000

# 2. in another terminal
cd web
cp .env.local.example .env.local
npm install
npm run dev                   # app on :3000
```

## Try the real-time behavior

1. Register an account and create a board.
2. Open the same board in a second browser (or an incognito window with a second account you've shared the board with).
3. Drag cards, add cards, add columns in one window — they appear live in the other.
4. Kill your network briefly and restore it: the connection dot recovers and state resyncs.

## Tests

```bash
cd server && npm test
```

## Tech notes

- `@dnd-kit` for accessible drag-and-drop with a `DragOverlay`.
- Socket auth via JWT in the handshake; every mutation re-checks board access server-side.
- `reactStrictMode` is off in dev to avoid duplicate socket connections from double-mounting.

## Possible next steps

Card descriptions/editing modal, board renaming, server-side position renormalization, and a presence cursor. Deliberately left out to keep the core tight.
