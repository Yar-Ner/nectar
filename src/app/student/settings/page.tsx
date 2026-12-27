"use client";

import Link from "next/link";
import { clearSession, getSession } from "@/lib/auth";
import SettingsPanel from "@/components/SettingsPanel";
import { useEffect } from "react";

export default function StudentSettingsPage() {
  useEffect(() => {
    const s = getSession();
    if (!s) window.location.href = "/login";
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link href="/student" className="text-sm text-slate-500 hover:text-[var(--color-primary)]">
            ← Кабинет
          </Link>
          <button
            type="button"
            onClick={() => {
              clearSession();
              window.location.href = "/login";
            }}
            className="text-sm text-slate-400 hover:text-red-600"
          >
            Выйти
          </button>
        </div>
      </header>
      <main className="px-4 py-8">
        <SettingsPanel title="Настройки ученика" />
      </main>
    </div>
  );
}
