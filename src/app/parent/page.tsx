"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSession, clearSession, apiFetch, type SessionUser } from "@/lib/auth";
import NotificationBell from "@/components/NotificationBell";
import { formatDate, formatTime, statusLabels, statusColors } from "@/lib/utils";
import type { Lesson, Homework, Package, Student } from "@/lib/types";

export default function ParentPortal() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [children, setChildren] = useState<Student[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const s = getSession();
    if (!s || s.role !== "parent") {
      window.location.href = "/login";
      return;
    }
    setUser(s);
    Promise.all([
      apiFetch("/api/students").then((r) => r.json()),
      apiFetch("/api/lessons").then((r) => r.json()),
      apiFetch("/api/materials").then((r) => r.json()),
      apiFetch("/api/payments").then((r) => r.json()),
    ]).then(([sts, les, mat, pay]) => {
      setChildren(sts || []);
      setLessons(les || []);
      setHomeworks(mat.homeworks || []);
      setPackages(pay.packages || []);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-400">
        Загрузка...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <div className="font-semibold text-slate-900">Кабинет родителя</div>
          <div className="flex items-center gap-3 text-sm">
            <NotificationBell />
            <Link href="/parent/settings" className="text-slate-500 hover:text-blue-600">
              Настройки
            </Link>
            <span className="text-slate-500">{user?.name}</span>
            <button
              onClick={() => {
                clearSession();
                window.location.href = "/login";
              }}
              className="text-slate-400 hover:text-red-600"
            >
              Выйти
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-8 px-4 py-8">
        <p className="text-sm text-slate-500">
          Вы видите только данные своих детей. Изменять уроки и материалы может школа.
        </p>
        {children.map((child) => {
          const childLessons = lessons
            .filter((l) => l.studentId === child.id && l.status === "planned")
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
          const childHw = homeworks.filter((h) => h.studentId === child.id);
          const pkg = packages.find((p) => p.studentId === child.id);
          return (
            <section
              key={child.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-lg font-bold text-slate-900">{child.fullName}</h2>
              <p className="text-sm text-slate-500">
                {child.grade} · {(child.subjects || []).join(", ")}
              </p>
              {pkg && (
                <p className="mt-2 text-sm text-blue-700">
                  Абонемент: {pkg.lessonsLeft} из {pkg.lessonsTotal}
                </p>
              )}
              <h3 className="mt-4 text-sm font-semibold text-slate-700">Ближайшие уроки</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {childLessons.length === 0 && (
                  <li className="text-slate-400">Нет запланированных</li>
                )}
                {childLessons.slice(0, 5).map((l) => (
                  <li key={l.id} className="flex gap-2">
                    <span className="text-slate-500">
                      {formatDate(l.startsAt)} {formatTime(l.startsAt)}
                    </span>
                    <span>{l.subject}</span>
                  </li>
                ))}
              </ul>
              <h3 className="mt-4 text-sm font-semibold text-slate-700">Домашние задания</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {childHw.length === 0 && <li className="text-slate-400">Нет заданий</li>}
                {childHw.map((h) => (
                  <li key={h.id} className="flex flex-wrap items-center gap-2">
                    <span>{h.title}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${statusColors[h.status] || ""}`}
                    >
                      {statusLabels[h.status] || h.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {children.length === 0 && (
          <p className="text-slate-500">К аккаунту не привязаны дети. Обратитесь к администратору школы.</p>
        )}
      </main>
    </div>
  );
}
