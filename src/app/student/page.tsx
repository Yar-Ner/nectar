"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSession, clearSession, type SessionUser } from "@/lib/auth";
import { formatTime, formatDate, statusLabels, statusColors } from "@/lib/utils";
import type { Lesson, Homework, Material, Package, Student } from "@/lib/types";

export default function StudentPortal() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [studentName, setStudentName] = useState("");
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const s = getSession();
    if (!s) {
      window.location.href = "/login";
      return;
    }
    setUser(s);

    Promise.all([
      fetch("/api/students").then((r) => r.json()),
      fetch("/api/lessons").then((r) => r.json()),
      fetch("/api/materials").then((r) => r.json()),
      fetch("/api/payments").then((r) => r.json()),
    ]).then(([students, les, mat, pay]) => {
      const st =
        students.find((x: Student) => x.userId === s.id) ||
        students.find((x: Student) => x.email === s.email);
      if (!st) {
        setLoading(false);
        return;
      }
      setStudentId(st.id);
      setStudentName(st.fullName);
      setLessons(les.filter((l: Lesson) => l.studentId === st.id));
      setHomeworks(mat.homeworks.filter((h: Homework) => h.studentId === st.id));
      setMaterials(
        mat.materials.filter(
          (m: Material) => m.studentIds.length === 0 || m.studentIds.includes(st.id)
        )
      );
      setPackages(pay.packages.filter((p: Package) => p.studentId === st.id));
      setLoading(false);
    });
  }, []);

  const upcoming = lessons
    .filter((l) => l.status === "planned" && new Date(l.startsAt) >= new Date(Date.now() - 3600000))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const pkg = packages.find((p) => p.lessonsLeft > 0) || packages[0];

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-400">Загрузка...</div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white">
              УШ
            </span>
            Кабинет ученика
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-500">{studentName || user?.name}</span>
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
        {!studentId && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800">
            Профиль ученика не привязан к этому аккаунту. Обратитесь к репетитору.
          </div>
        )}

        {pkg && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-5">
            <div className="text-sm text-blue-700">Абонемент</div>
            <div className="mt-1 text-2xl font-bold text-blue-900">
              Осталось {pkg.lessonsLeft} из {pkg.lessonsTotal} занятий
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-blue-200">
              <div
                className="h-full rounded-full bg-blue-600"
                style={{ width: `${(pkg.lessonsLeft / pkg.lessonsTotal) * 100}%` }}
              />
            </div>
          </div>
        )}

        <section>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Ближайшие занятия</h2>
          <div className="space-y-2">
            {upcoming.length === 0 && (
              <p className="text-sm text-slate-400">Нет запланированных занятий</p>
            )}
            {upcoming.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3"
              >
                <div className="text-center">
                  <div className="text-lg font-bold">{formatTime(l.startsAt)}</div>
                  <div className="text-xs text-slate-400">{formatDate(l.startsAt)}</div>
                </div>
                <div className="flex-1">
                  <div className="font-medium">{l.subject}</div>
                  <div className="text-sm text-slate-500">
                    {statusLabels[l.format]} · {l.durationMin} мин
                  </div>
                </div>
                {l.meetingUrl && (
                  <a
                    href={l.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Подключиться
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Домашние задания</h2>
          <div className="space-y-2">
            {homeworks.length === 0 && <p className="text-sm text-slate-400">Нет заданий</p>}
            {homeworks.map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-200 bg-white px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{h.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[h.status]}`}
                  >
                    {statusLabels[h.status]}
                  </span>
                </div>
                {h.description && <p className="mt-1 text-sm text-slate-500">{h.description}</p>}
                {h.dueAt && (
                  <div className="mt-1 text-xs text-slate-400">Срок: {formatDate(h.dueAt)}</div>
                )}
                {h.feedback && (
                  <div className="mt-2 text-sm text-emerald-600">Обратная связь: {h.feedback}</div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Материалы</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {materials.length === 0 && <p className="text-sm text-slate-400">Нет материалов</p>}
            {materials.map((m) => (
              <div key={m.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="font-medium">{m.title}</div>
                {m.description && <p className="mt-1 text-sm text-slate-500">{m.description}</p>}
              </div>
            ))}
          </div>
        </section>

        <div className="text-center">
          <Link href="/" className="text-sm text-slate-400 hover:text-slate-600">
            ← На главную
          </Link>
        </div>
      </main>
    </div>
  );
}
