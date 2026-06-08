import { prisma } from "./prisma.js";
import { verifyToken } from "./auth.js";
import { userCanAccessBoard, getBoardState } from "./access.js";

// Tracks who is viewing each board: boardId -> Map(socketId -> {id, name})
const presence = new Map();

function presenceList(boardId) {
  const m = presence.get(boardId);
  if (!m) return [];
  // De-duplicate by user id (a user may have several tabs open).
  const byUser = new Map();
  for (const u of m.values()) byUser.set(u.id, u);
  return [...byUser.values()];
}

export function attachSockets(io) {
  // Authenticate every socket connection with the JWT.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Missing token"));
    try {
      const payload = verifyToken(token);
      socket.user = { id: payload.sub, name: payload.name, email: payload.email };
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    let currentBoard = null;

    // Join a board room after verifying access.
    socket.on("board:join", async (boardId, ack) => {
      if (!(await userCanAccessBoard(socket.user.id, boardId))) {
        return ack?.({ error: "No access" });
      }
      currentBoard = boardId;
      socket.join(boardId);

      if (!presence.has(boardId)) presence.set(boardId, new Map());
      presence.get(boardId).set(socket.id, { id: socket.user.id, name: socket.user.name });

      // Send fresh state to the joiner (this is what makes reconnect resync work)
      // and broadcast updated presence to the room.
      const state = await getBoardState(boardId);
      ack?.({ state });
      io.to(boardId).emit("presence:update", presenceList(boardId));
    });

    // --- Column mutations ---
    socket.on("column:create", async ({ boardId, title, position }, ack) => {
      if (!(await guard(socket, boardId))) return ack?.({ error: "No access" });
      const column = await prisma.column.create({ data: { boardId, title, position } });
      socket.to(boardId).emit("column:created", column);
      ack?.({ column });
    });

    socket.on("column:update", async ({ boardId, id, title, position }, ack) => {
      if (!(await guard(socket, boardId))) return ack?.({ error: "No access" });
      const data = {};
      if (title !== undefined) data.title = title;
      if (position !== undefined) data.position = position;
      const column = await prisma.column.update({ where: { id }, data });
      socket.to(boardId).emit("column:updated", column);
      ack?.({ column });
    });

    socket.on("column:delete", async ({ boardId, id }, ack) => {
      if (!(await guard(socket, boardId))) return ack?.({ error: "No access" });
      await prisma.column.delete({ where: { id } });
      socket.to(boardId).emit("column:deleted", { id });
      ack?.({ ok: true });
    });

    // --- Card mutations ---
    socket.on("card:create", async ({ boardId, columnId, title, position }, ack) => {
      if (!(await guard(socket, boardId))) return ack?.({ error: "No access" });
      const card = await prisma.card.create({ data: { columnId, title, position } });
      socket.to(boardId).emit("card:created", card);
      ack?.({ card });
    });

    socket.on("card:update", async ({ boardId, id, title, description }, ack) => {
      if (!(await guard(socket, boardId))) return ack?.({ error: "No access" });
      const data = {};
      if (title !== undefined) data.title = title;
      if (description !== undefined) data.description = description;
      const card = await prisma.card.update({ where: { id }, data });
      socket.to(boardId).emit("card:updated", card);
      ack?.({ card });
    });

    // Move a card to a (possibly new) column at a fractional position.
    socket.on("card:move", async ({ boardId, id, columnId, position }, ack) => {
      if (!(await guard(socket, boardId))) return ack?.({ error: "No access" });
      const card = await prisma.card.update({ where: { id }, data: { columnId, position } });
      socket.to(boardId).emit("card:moved", card);
      ack?.({ card });
    });

    socket.on("card:delete", async ({ boardId, id }, ack) => {
      if (!(await guard(socket, boardId))) return ack?.({ error: "No access" });
      await prisma.card.delete({ where: { id } });
      socket.to(boardId).emit("card:deleted", { id });
      ack?.({ ok: true });
    });

    socket.on("disconnect", () => {
      if (currentBoard && presence.has(currentBoard)) {
        presence.get(currentBoard).delete(socket.id);
        io.to(currentBoard).emit("presence:update", presenceList(currentBoard));
      }
    });
  });
}

// Re-check access on each mutation (cheap and avoids trusting stale joins).
async function guard(socket, boardId) {
  return userCanAccessBoard(socket.user.id, boardId);
}
