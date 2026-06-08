import { getToken } from "./auth.js";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

async function request(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  register: (email, password, name) =>
    request("/api/auth/register", { method: "POST", body: { email, password, name }, auth: false }),
  login: (email, password) =>
    request("/api/auth/login", { method: "POST", body: { email, password }, auth: false }),
  listBoards: () => request("/api/boards"),
  createBoard: (name) => request("/api/boards", { method: "POST", body: { name } }),
  getBoard: (id) => request(`/api/boards/${id}`),
  shareBoard: (id, email) => request(`/api/boards/${id}/share`, { method: "POST", body: { email } }),
};

export { API_URL };
