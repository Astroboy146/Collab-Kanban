"use client";
import { useState } from "react";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import SortableCard from "./SortableCard.js";

export default function Column({ column, onAddCard }) {
  const { setNodeRef } = useDroppable({ id: column.id, data: { type: "column", column } });
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");

  function submit() {
    const t = text.trim();
    if (t) onAddCard(column.id, t);
    setText("");
    setAdding(false);
  }

  return (
    <div className="column">
      <div className="column-head">
        <h3>{column.title}</h3>
        <span className="column-count">{column.cards.length}</span>
      </div>
      <div className="cards" ref={setNodeRef}>
        <SortableContext items={column.cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {column.cards.map((card) => (
            <SortableCard key={card.id} card={card} />
          ))}
        </SortableContext>
        {adding ? (
          <textarea
            autoFocus
            className="field"
            rows={2}
            value={text}
            placeholder="Card title…"
            onChange={(e) => setText(e.target.value)}
            onBlur={submit}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
              if (e.key === "Escape") { setText(""); setAdding(false); }
            }}
          />
        ) : (
          <button className="add-card" onClick={() => setAdding(true)}>+ Add card</button>
        )}
      </div>
    </div>
  );
}
