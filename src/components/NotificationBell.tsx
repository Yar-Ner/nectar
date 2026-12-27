"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/auth";
import { formatTime } from "@/lib/utils";

type Ntf = {
  id: string;
  title: string;
  body: string;
  href?: string;
  read: boolean;
  createdAt: string;
  type: string;
};

export default function NotificationBell() {
  const [items, setItems] = useState<Ntf[]>([]);
  const [open, setOpen] = useState(false);

  function load() {
    apiFetch("/api/notifications")
      .then((r) => r.json())
      .then((d) => setItems(Array.isArray(d) ? d : []))
      .catch(() => {});
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);

  const unread = items.filter((i) => !i.read).length;

  async function markAll() {
    await apiFetch("/api/notifications", {
      method: "PATCH",
      body: JSON.stringify({ markAll: true }),
    });
    load();
  }

  async function openOne(n: Ntf) {
    await apiFetch("/api/notifications", {
      method: "PATCH",
      body: JSON.stringify({ id: n.id }),
    });
    setOpen(false);
    if (n.href) window.location.href = n.href;
    else load();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm hover:bg-slate-50"
        title="Уведомления"
      >
        🔔
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[90vw] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
            <span className="text-sm font-semibold text-slate-900">Уведомления</span>
            <button type="button" onClick={markAll} className="text-xs text-blue-600">
              Прочитать все
            </button>
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {items.length === 0 && (
              <li className="px-3 py-6 text-center text-sm text-slate-400">Пока пусто</li>
            )}
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => openOne(n)}
                  className={`block w-full px-3 py-2 text-left hover:bg-slate-50 ${
                    !n.read ? "bg-blue-50/50" : ""
                  }`}
                >
                  <div className="text-sm font-medium text-slate-900">{n.title}</div>
                  <div className="text-xs text-slate-500 line-clamp-2">{n.body}</div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {formatTime(n.createdAt)}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
