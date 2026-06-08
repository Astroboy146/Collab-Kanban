"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { getToken } from "../../../lib/auth.js";
import KanbanBoard from "../../../components/KanbanBoard.js";

export default function BoardPage() {
  const router = useRouter();
  const params = useParams();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) router.replace("/login");
    else setReady(true);
  }, [router]);

  if (!ready) return null;
  return <KanbanBoard boardId={params.id} />;
}
