import { io } from "socket.io-client";
import { getToken } from "./auth.js";
import { API_URL } from "./api.js";

export function createSocket() {
  return io(API_URL, {
    auth: { token: getToken() },
    autoConnect: true,
  });
}

// Mirror of the server's fractional positioning so the client can compute
// a new position locally before sending the move (enables optimistic UI).
export function positionBetween(before, after) {
  if (before == null && after == null) return 1;
  if (before == null) return after - 1;
  if (after == null) return before + 1;
  return (before + after) / 2;
}
