"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { api } from "../lib/api.js";
import { createSocket, positionBetween } from "../lib/socket.js";
import { getUser } from "../lib/auth.js";
import Column from "./Column.js";

// Sort helpers keep local state in the same order the server would return.
const byPos = (a, b) => a.position - b.position;
const sortBoard = (cols) =>
  [...cols].sort(byPos).map((c) => ({ ...c, cards: [...c.cards].sort(byPos) }));

export default function KanbanBoard({ boardId }) {
  const router = useRouter();
  const [board, setBoard] = useState(null);
  const [columns, setColumns] = useState([]);
  const [people, setPeople] = useState([]);
  const [connected, setConnected] = useState(false);
  const [activeCard, setActiveCard] = useState(null);
  const socketRef = useRef(null);
  const me = getUser();

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  // --- Local state mutators (used by both DnD and incoming socket events) ---
  const upsertCard = useCallback((card) => {
    setColumns((cols) =>
      sortBoard(
        cols.map((c) => {
          const without = c.cards.filter((x) => x.id !== card.id);
          if (c.id === card.columnId) return { ...c, cards: [...without, card] };
          return { ...c, cards: without };
        })
      )
    );
  }, []);

  const removeCard = useCallback((id) => {
    setColumns((cols) => cols.map((c) => ({ ...c, cards: c.cards.filter((x) => x.id !== id) })));
  }, []);

  // --- Socket lifecycle: join on (re)connect => automatic resync ---
  useEffect(() => {
    api.getBoard(boardId).then(setBoard).catch(() => router.replace("/"));

    const socket = createSocket();
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      // Joining (re)fetches authoritative state — this is the reconnect resync.
      socket.emit("board:join", boardId, (res) => {
        if (res?.error) return router.replace("/");
        if (res?.state) {
          setBoard(res.state);
          setColumns(sortBoard(res.state.columns));
        }
      });
    });
    socket.on("disconnect", () => setConnected(false));

    socket.on("presence:update", setPeople);
    socket.on("card:created", upsertCard);
    socket.on("card:moved", upsertCard);
    socket.on("card:updated", upsertCard);
    socket.on("card:deleted", ({ id }) => removeCard(id));
    socket.on("column:created", (col) =>
      setColumns((cols) => sortBoard([...cols, { ...col, cards: [] }]))
    );
    socket.on("column:updated", (col) =>
      setColumns((cols) => sortBoard(cols.map((c) => (c.id === col.id ? { ...c, ...col } : c))))
    );
    socket.on("column:deleted", ({ id }) =>
      setColumns((cols) => cols.filter((c) => c.id !== id))
    );

    return () => socket.disconnect();
  }, [boardId, router, upsertCard, removeCard]);

  // --- Actions (optimistic local update, then emit) ---
  function emit(event, payload) {
    socketRef.current?.emit(event, { boardId, ...payload });
  }

  function addCard(columnId, title) {
    const col = columns.find((c) => c.id === columnId);
    const last = col.cards[col.cards.length - 1];
    const position = positionBetween(last ? last.position : null, null);
    // Optimistic: temp card replaced when the server's ack/broadcast arrives.
    const temp = { id: `tmp-${Date.now()}`, columnId, title, description: "", position };
    upsertCard(temp);
    socketRef.current?.emit("card:create", { boardId, columnId, title, position }, (res) => {
      if (res?.card) {
        removeCard(temp.id);
        upsertCard(res.card);
      }
    });
  }

  function addColumn() {
    const title = prompt("Column title?");
    if (!title) return;
    const last = columns[columns.length - 1];
    const position = positionBetween(last ? last.position : null, null);
    emit("column:create", { title, position });
  }

  async function share() {
    const email = prompt("Share with which email?");
    if (!email) return;
    try {
      await api.shareBoard(boardId, email);
      alert("Shared!");
    } catch (e) {
      alert(e.message);
    }
  }

  // --- Drag and drop ---
  function findColumnOf(cardId) {
    return columns.find((c) => c.cards.some((card) => card.id === cardId));
  }

  function onDragStart({ active }) {
    const col = findColumnOf(active.id);
    setActiveCard(col?.cards.find((c) => c.id === active.id) || null);
  }

  function onDragEnd({ active, over }) {
    setActiveCard(null);
    if (!over) return;

    const sourceCol = findColumnOf(active.id);
    if (!sourceCol) return;

    // `over` is either a card id or a column (droppable) id.
    const overColumn = columns.find((c) => c.id === over.id) || findColumnOf(over.id);
    if (!overColumn) return;

    // Build the destination card list excluding the dragged card.
    const destCards = overColumn.cards.filter((c) => c.id !== active.id);

    // Index to insert at.
    let index;
    if (over.id === overColumn.id) {
      index = destCards.length; // dropped on empty column area -> end
    } else {
      index = destCards.findIndex((c) => c.id === over.id);
      if (index === -1) index = destCards.length;
    }

    const before = index > 0 ? destCards[index - 1].position : null;
    const after = index < destCards.length ? destCards[index].position : null;

    // No-op if dropped exactly where it was.
    if (sourceCol.id === overColumn.id && before == null && after == null && sourceCol.cards.length === 1) {
      return;
    }

    const position = positionBetween(before, after);
    const moved = { ...activeCardOrFind(active.id, sourceCol), columnId: overColumn.id, position };
    upsertCard(moved); // optimistic
    emit("card:move", { id: moved.id, columnId: overColumn.id, position });
  }

  function activeCardOrFind(id, col) {
    return col.cards.find((c) => c.id === id);
  }

  if (!board) return <p className="muted" style={{ padding: 28 }}>Loading board…</p>;

  return (
    <>
      <div className="board-head">
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button className="btn ghost sm" onClick={() => router.push("/")}>← Boards</button>
          <h2 style={{ fontSize: 22 }}>{board.name}</h2>
          <span className="dot" title={connected ? "connected" : "reconnecting"} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div className="presence" title={people.map((p) => p.name).join(", ")}>
            {people.slice(0, 5).map((p) => (
              <div key={p.id} className="avatar">{initials(p.name)}</div>
            ))}
            {people.length > 0 && (
              <span className="muted" style={{ marginLeft: 8 }}>
                {people.length} viewing
              </span>
            )}
          </div>
          <button className="btn ghost sm" onClick={share}>Share</button>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      >
        <div className="columns">
          {columns.map((col) => (
            <Column key={col.id} column={col} onAddCard={addCard} />
          ))}
          <div className="add-column">
            <button className="add-card" onClick={addColumn}>+ Add column</button>
          </div>
        </div>
        <DragOverlay>
          {activeCard ? (
            <div className="card">
              <div className="title">{activeCard.title}</div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </>
  );
}

function initials(name = "?") {
  return name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}
