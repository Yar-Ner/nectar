"use client";

import { useEffect, useState } from "react";
import { getSession, saveSession, type SessionUser } from "@/lib/auth";
import {
  THEMES,
  type ThemeId,
  type ThemePrefs,
  loadThemePrefs,
  saveThemePrefs,
  DEFAULT_PREFS,
} from "@/lib/theme";

export default function SettingsPanel({ title = "Настройки" }: { title?: string }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [prefs, setPrefs] = useState<ThemePrefs>(DEFAULT_PREFS);
  const [themeMsg, setThemeMsg] = useState("");

  useEffect(() => {
    const s = getSession();
    if (s) {
      setUser(s);
      setName(s.name);
      setEmail(s.email);
    }
    setPrefs(loadThemePrefs());
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setProfileErr("");
    setProfileMsg("");
    try {
      const res = await fetch("/api/auth", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id, name, email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileErr(data.error || "Не удалось сохранить");
        return;
      }
      const next = {
        id: data.user.id,
        email: data.user.email,
        role: data.user.role,
        name: data.user.name,
        schoolId: data.user.schoolId || user.schoolId || "school-1",
        childStudentIds: data.user.childStudentIds || user.childStudentIds,
      } as SessionUser;
      saveSession(next);
      setUser(next);
      setProfileMsg("Профиль обновлён");
      setTimeout(() => setProfileMsg(""), 2500);
    } catch {
      setProfileErr("Ошибка сети");
    } finally {
      setSavingProfile(false);
    }
  }

  function updatePrefs(patch: Partial<ThemePrefs>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveThemePrefs(next);
    setThemeMsg("Оформление применено");
    setTimeout(() => setThemeMsg(""), 2000);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">
          Профиль, цвет интерфейса и удобство отображения
        </p>
      </div>

      <form
        onSubmit={saveProfile}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="font-semibold text-slate-900">Профиль</h2>
        <p className="mt-1 text-xs text-slate-500">
          Имя видно в чатах и списках. Email используется для входа.
        </p>
        <div className="mt-4 space-y-3 text-sm">
          <div>
            <label className="text-xs font-medium text-slate-600">Имя</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-ring)]"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-ring)]"
            />
          </div>
          {user && (
            <p className="text-xs text-slate-400">
              Роль: {user.role === "student" ? "ученик" : user.role === "admin" ? "админ" : "преподаватель"}
            </p>
          )}
        </div>
        {profileErr && (
          <p className="mt-2 text-sm text-red-600">{profileErr}</p>
        )}
        {profileMsg && (
          <p className="mt-2 text-sm text-emerald-600">{profileMsg}</p>
        )}
        <button
          type="submit"
          disabled={savingProfile}
          className="mt-4 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--color-primary)" }}
        >
          {savingProfile ? "Сохранение…" : "Сохранить профиль"}
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Цветовая палитра</h2>
        <p className="mt-1 text-xs text-slate-500">
          Акцентный цвет кнопок, ссылок и выделений в интерфейсе
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(Object.keys(THEMES) as ThemeId[]).map((id) => {
            const t = THEMES[id];
            const active = prefs.themeId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => updatePrefs({ themeId: id })}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                  active
                    ? "border-transparent ring-2"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
                style={
                  active
                    ? { boxShadow: `0 0 0 2px ${t.ring}`, background: t.soft }
                    : undefined
                }
              >
                <span
                  className="h-6 w-6 shrink-0 rounded-full"
                  style={{ background: t.primary }}
                />
                <span className="font-medium text-slate-800">{t.label}</span>
              </button>
            );
          })}
        </div>
        {themeMsg && <p className="mt-3 text-sm text-emerald-600">{themeMsg}</p>}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Отображение</h2>
        <div className="mt-4 space-y-4">
          <div>
            <div className="text-sm font-medium text-slate-700">Плотность</div>
            <div className="mt-2 flex gap-2">
              {(
                [
                  ["comfortable", "Обычная"],
                  ["compact", "Компактная"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updatePrefs({ density: id })}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                    prefs.density === id
                      ? "text-white"
                      : "border border-slate-200 text-slate-600"
                  }`}
                  style={
                    prefs.density === id
                      ? { background: "var(--color-primary)" }
                      : undefined
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
            <span>
              <span className="font-medium text-slate-700">Меньше анимаций</span>
              <span className="mt-0.5 block text-xs text-slate-500">
                Отключает плавную прокрутку и лишние переходы
              </span>
            </span>
            <input
              type="checkbox"
              checked={prefs.reducedMotion}
              onChange={(e) => updatePrefs({ reducedMotion: e.target.checked })}
              className="h-4 w-4"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
