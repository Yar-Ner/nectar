"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatTime, formatDate, statusLabels, statusColors } from "@/lib/utils";
import type { Student, Lead, Lesson } from "@/lib/types";

export default function DashboardPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/students").then((r) => r.json()),
      fetch("/api/leads").then((r) => r.json()),
      fetch("/api/lessons").then((r) => r.json()),
    ]).then(([s, l, les]) => {
      setStudents(s);
      setLeads(l);
      setLessons(les);
      setLoading(false);
    });
  }, []);

  const today = new Date().toDateString();
  const todayLessons = lessons
    .filter((l) => new Date(l.startsAt).toDateString() === today)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const newLeads = leads.filter((l) => l.status === "new");
  const activeStudents = students.filter((s) => s.status === "active");

  function studentName(id: string) {
    return students.find((s) => s.id === id)?.fullName || "—";
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-400">
        Загрузка...
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Дашборд</h1>
        <p className="text-sm text-slate-500">
          {new Date().toLocaleDateString("ru-RU", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
      </div>

      {/* Stats */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Занятий сегодня", value: todayLessons.length, color: "text-blue-600", href: "/dashboard/schedule" },
          { label: "Новые заявки", value: newLeads.length, color: "text-amber-600", href: "/dashboard/leads" },
          { label: "Активные ученики", value: activeStudents.length, color: "text-emerald-600", href: "/dashboard/students" },
          { label: "Всего учеников", value: students.length, color: "text-slate-700", href: "/dashboard/students" },
        ].map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
          >
            <div className="text-sm text-slate-500">{s.label}</div>
            <div className={`mt-1 text-3xl font-bold ${s.color}`}>{s.value}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Today lessons */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="font-semibold text-slate-900">Занятия сегодня</h2>
            <Link href="/dashboard/schedule" className="text-xs font-medium text-blue-600 hover:underline">
              Все →
            </Link>
          </div>
          <div className="divide-y divide-slate-50">
            {todayLessons.length === 0 && (
              <p className="px-5 py-8 text-center text-sm text-slate-400">Нет занятий на сегодня</p>
            )}
            {todayLessons.map((l) => (
              <div key={l.id} className="flex items-center gap-3 px-5 py-3">
                <div className="w-12 text-sm font-medium text-slate-500">
                  {formatTime(l.startsAt)}
                </div>
                <div className="flex-1">
                  <div className="font-medium text-slate-800">{studentName(l.studentId)}</div>
                  <div className="text-xs text-slate-500">
                    {l.subject} · {l.durationMin} мин · {statusLabels[l.format]}
                  </div>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[l.status]}`}>
                  {statusLabels[l.status]}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* New leads */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="font-semibold text-slate-900">Новые заявки</h2>
            <Link href="/dashboard/leads" className="text-xs font-medium text-blue-600 hover:underline">
              Все →
            </Link>
          </div>
          <div className="divide-y divide-slate-50">
            {newLeads.length === 0 && (
              <p className="px-5 py-8 text-center text-sm text-slate-400">Нет новых заявок</p>
            )}
            {newLeads.map((l) => (
              <div key={l.id} className="px-5 py-3">
                <div className="flex items-center justify-between">
                  <div className="font-medium text-slate-800">{l.name}</div>
                  <span className="text-xs text-slate-400">{formatDate(l.createdAt)}</span>
                </div>
                <div className="mt-0.5 text-sm text-slate-500">{l.phone}</div>
                {l.about && <div className="mt-1 text-xs text-slate-400 line-clamp-1">{l.about}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
