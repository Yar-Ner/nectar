"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSession, clearSession, type SessionUser } from "@/lib/auth";

const links = [
  { href: "/dashboard", label: "Дашборд", icon: "📊", exact: true },
  { href: "/dashboard/leads", label: "Заявки", icon: "📥" },
  { href: "/dashboard/students", label: "Ученики", icon: "👥" },
  { href: "/dashboard/schedule", label: "Расписание", icon: "📅" },
  { href: "/dashboard/chats", label: "Чаты", icon: "💬" },
  { href: "/dashboard/materials", label: "Материалы", icon: "📚" },
  { href: "/dashboard/finance", label: "Финансы", icon: "💳" },
  { href: "/dashboard/admin", label: "Админ", icon: "🛡️" },
  { href: "/dashboard/settings", label: "Профиль и тема", icon: "⚙️" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [newLeads, setNewLeads] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const s = getSession();
    if (!s || s.role === "student") {
      router.replace("/login");
      return;
    }
    setUser(s);
    fetch("/api/leads")
      .then((r) => r.json())
      .then((leads) => setNewLeads(leads.filter((l: { status: string }) => l.status === "new").length))
      .catch(() => {});
  }, [router, pathname]);

  function logout() {
    clearSession();
    window.location.href = "/login";
  }

  const nav = (
    <>
      <div className="flex h-14 items-center gap-2 border-b border-slate-100 px-4">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white">
          УШ
        </span>
        <span className="font-semibold text-slate-900">Умная Школа</span>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-auto p-2">
        {links.map((l) => {
          const active = l.exact ? pathname === l.href : pathname.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span className="text-base">{l.icon}</span>
              <span className="flex-1">{l.label}</span>
              {l.href === "/dashboard/leads" && newLeads > 0 && (
                <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {newLeads}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-100 p-3">
        <div className="rounded-lg bg-slate-50 px-3 py-2">
          <div className="text-xs font-medium text-slate-900">{user?.name || "…"}</div>
          <div className="text-xs text-slate-500">{user?.email || ""}</div>
        </div>
        <button
          onClick={logout}
          className="mt-2 w-full text-center text-xs text-slate-400 hover:text-red-600"
        >
          Выйти
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-12 items-center gap-3 border-b border-slate-200 bg-white px-3 lg:hidden">
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg border border-slate-200 px-2 py-1 text-sm"
        >
          ☰
        </button>
        <span className="font-semibold text-slate-900">Умная Школа</span>
      </div>

      {/* Mobile overlay */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-white shadow-xl">
            {nav}
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        {nav}
      </aside>
    </>
  );
}
