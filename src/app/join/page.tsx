"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { saveSession, homePathForRole } from "@/lib/auth";

function JoinForm() {
  const sp = useSearchParams();
  const router = useRouter();
  const token = sp.get("token") || "";
  const [info, setInfo] = useState<{
    role: string;
    schoolName?: string;
    email?: string;
    expiresAt?: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      setError("Нет токена в ссылке");
      return;
    }
    fetch("/api/invites", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Ошибка");
        setInfo(j);
        if (j.email) setEmail(j.email);
      })
      .catch((e) => setError(e.message));
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ошибка");
      saveSession({
        id: data.user.id,
        email: data.user.email,
        role: data.user.role,
        name: data.user.name,
        schoolId: data.user.schoolId,
        childStudentIds: data.user.childStudentIds,
      });
      window.location.href = homePathForRole(data.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка");
      setLoading(false);
    }
  }

  const roleLabel: Record<string, string> = {
    teacher: "преподаватель",
    student: "ученик",
    parent: "родитель",
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">Приглашение в школу</h1>
      {info && (
        <p className="mt-2 text-sm text-slate-600">
          {info.schoolName || "Школа"} · роль:{" "}
          <b>{roleLabel[info.role] || info.role}</b>
        </p>
      )}
      {error && !info && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {info && (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input
            required
            placeholder="Имя"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={!!info.email}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
          />
          <input
            required
            type="password"
            placeholder="Пароль (мин. 6)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {loading ? "Регистрация…" : "Создать аккаунт"}
          </button>
        </form>
      )}
      <p className="mt-4 text-center text-xs text-slate-400">
        Уже есть аккаунт?{" "}
        <button type="button" onClick={() => router.push("/login")} className="text-blue-600">
          Войти
        </button>
      </p>
    </div>
  );
}

export default function JoinPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <Suspense fallback={<div className="text-slate-400">Загрузка…</div>}>
        <JoinForm />
      </Suspense>
    </div>
  );
}
