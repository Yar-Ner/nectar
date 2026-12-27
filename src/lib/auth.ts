"use client";

export type SessionUser = {
  id: string;
  email: string;
  role: "admin" | "teacher" | "student" | "parent" | "tutor";
  name: string;
  schoolId: string;
  childStudentIds?: string[];
};

const KEY = "ush_session";

export function saveSession(user: SessionUser) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(user));
}

export function getSession(): SessionUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const u = JSON.parse(raw) as SessionUser;
    // migrate legacy sessions
    if (!u.schoolId) u.schoolId = "school-1";
    if (u.role === "tutor") u.role = "teacher";
    return u;
  } catch {
    return null;
  }
}

export function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
}

/** fetch with x-user-id for role-scoped APIs */
export async function apiFetch(input: string, init: RequestInit = {}) {
  const s = getSession();
  const headers = new Headers(init.headers || {});
  if (s?.id) headers.set("x-user-id", s.id);
  if (!headers.has("Content-Type") && init.body && typeof init.body === "string") {
    headers.set("Content-Type", "application/json");
  }
  return fetch(input, { ...init, headers });
}

export function homePathForRole(role: string): string {
  const r = role === "tutor" ? "teacher" : role;
  if (r === "admin") return "/dashboard";
  if (r === "teacher") return "/dashboard";
  if (r === "parent") return "/parent";
  return "/student";
}
