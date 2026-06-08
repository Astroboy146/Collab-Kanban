import { prisma } from "./prisma.js";

// Returns true if the user owns or is a member of the board.
export async function userCanAccessBoard(userId, boardId) {
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { ownerId: true, members: { where: { userId }, select: { id: true } } },
  });
  if (!board) return false;
  return board.ownerId === userId || board.members.length > 0;
}

// Fetch a full board (columns + cards) ordered by position.
export async function getBoardState(boardId) {
  return prisma.board.findUnique({
    where: { id: boardId },
    include: {
      members: { include: { user: { select: { id: true, name: true, email: true } } } },
      columns: {
        orderBy: { position: "asc" },
        include: { cards: { orderBy: { position: "asc" } } },
      },
    },
  });
}
