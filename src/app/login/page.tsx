"use client";

import { useState } from "react";
import Link from "next/link";
import { saveSession, homePathForRole } from "@/lib/auth";

export default function LoginPage() {
  const [email, setEmail] = useState("admin@demo.ru / tutor@demo.ru");
  const [password, setPassword] = useState("demo123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Ошибка входа");
        setLoading(false);
        return;
      }
      saveSession(data.user);
      window.location.href = homePathForRole(data.user.role);
    } catch {
      setError("Ошибка сети. Проверьте, что сервер запущен.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2 text-lg font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
              УШ
            </span>
            Умная Школа
          </Link>
          <h1 className="mt-6 text-2xl font-bold text-slate-900">Вход в кабинет</h1>
          <p className="mt-2 text-sm text-slate-600">Демо: tutor@demo.ru / demo123</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <div>
            <label className="block text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-4 py-2.5 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Пароль</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-4 py-2.5 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          {error && <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? "Входим..." : "Войти"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          <Link href="/" className="hover:text-slate-600">
            ← На главную
          </Link>
        </p>
      
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
          <div className="font-semibold text-slate-800">Демо-аккаунты (пароль demo123)</div>
          <ul className="mt-2 space-y-1">
            <li><b>Админ школы:</b> admin@demo.ru</li>
            <li><b>Преподаватель:</b> tutor@demo.ru (ученик Анна)</li>
            <li><b>Преподаватель 2:</b> teacher2@demo.ru (ученик Максим)</li>
            <li><b>Ученик:</b> anna@demo.ru</li>
            <li><b>Родитель:</b> parent@demo.ru</li>
          </ul>
        </div>
</div>
    </div>
  );
}
