"use client";

import { useEffect, useState } from "react";
import { getSession, saveSession, type SessionUser } from "@/lib/auth";

export default function SettingsPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const s = getSession();
    if (s) {
      setUser(s);
      setName(s.name);
      setEmail(s.email);
    }
  }, []);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const next = { ...user, name, email };
    saveSession(next);
    setUser(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Настройки</h1>
      <div className="max-w-lg space-y-6">
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="font-semibold text-slate-900">Профиль</h2>
          <div className="mt-4 space-y-3 text-sm">
            <div>
              <label className="text-xs text-slate-500">Имя</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Email</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </div>
          </div>
          <button
            type="submit"
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            {saved ? "Сохранено ✓" : "Сохранить"}
          </button>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Демо-доступ</h2>
          <p className="mt-2 text-sm text-slate-500">Войти можно с учётками:</p>
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            <li>
              <code className="rounded bg-slate-100 px-1">tutor@demo.ru</code> /{" "}
              <code className="rounded bg-slate-100 px-1">demo123</code> — репетитор
            </li>
            <li>
              <code className="rounded bg-slate-100 px-1">anna@demo.ru</code> /{" "}
              <code className="rounded bg-slate-100 px-1">demo123</code> — ученик
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
