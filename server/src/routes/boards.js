import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth } from "../auth.js";
import { userCanAccessBoard, getBoardState } from "../access.js";

const router = Router();
router.use(requireAuth);

// List boards the user owns or is a member of.
router.get("/", async (req, res) => {
  const boards = await prisma.board.findMany({
    where: {
      OR: [{ ownerId: req.user.id }, { members: { some: { userId: req.user.id } } }],
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, ownerId: true, createdAt: true },
  });
  res.json(boards);
});

// Create a board with three default columns.
router.post("/", async (req, res) => {
  const { name } = req.body || {};
  if (!name) return res.status(400).json({ error: "name is required" });

  const board = await prisma.board.create({
    data: {
      name,
      ownerId: req.user.id,
      members: { create: { userId: req.user.id, role: "owner" } },
      columns: {
        create: [
          { title: "To Do", position: 1 },
          { title: "In Progress", position: 2 },
          { title: "Done", position: 3 },
        ],
      },
    },
  });
  res.status(201).json(board);
});

// Full board state (columns + cards), used on load and on socket reconnect.
router.get("/:id", async (req, res) => {
  if (!(await userCanAccessBoard(req.user.id, req.params.id))) {
    return res.status(403).json({ error: "No access to this board" });
  }
  const board = await getBoardState(req.params.id);
  if (!board) return res.status(404).json({ error: "Board not found" });
  res.json(board);
});

// Share a board with another user by email.
router.post("/:id/share", async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: "email is required" });

  const board = await prisma.board.findUnique({ where: { id: req.params.id } });
  if (!board) return res.status(404).json({ error: "Board not found" });
  if (board.ownerId !== req.user.id) {
    return res.status(403).json({ error: "Only the owner can share" });
  }

  const target = await prisma.user.findUnique({ where: { email } });
  if (!target) return res.status(404).json({ error: "No user with that email" });

  await prisma.membership.upsert({
    where: { boardId_userId: { boardId: board.id, userId: target.id } },
    create: { boardId: board.id, userId: target.id, role: "editor" },
    update: {},
  });
  res.json({ ok: true, sharedWith: { id: target.id, email: target.email, name: target.name } });
});

export default router;
