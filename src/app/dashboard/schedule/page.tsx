"use client";

import { useEffect, useState } from "react";
import { formatTime, formatDate, statusLabels, statusColors } from "@/lib/utils";
import type { Lesson, Student } from "@/lib/types";

export default function SchedulePage() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [completeId, setCompleteId] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [form, setForm] = useState({
    studentId: "",
    startsAt: "",
    durationMin: "60",
    subject: "",
    format: "online",
    meetingUrl: "",
  });

  function load() {
    Promise.all([
      fetch("/api/lessons").then((r) => r.json()),
      fetch("/api/students").then((r) => r.json()),
    ]).then(([l, s]) => {
      setLessons(l.sort((a: Lesson, b: Lesson) => a.startsAt.localeCompare(b.startsAt)));
      setStudents(s);
    });
  }
  useEffect(() => {
    load();
  }, []);

  function studentName(id: string) {
    return students.find((s) => s.id === id)?.fullName || "—";
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/lessons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        durationMin: parseInt(form.durationMin),
        startsAt: new Date(form.startsAt).toISOString(),
      }),
    });
    setShowForm(false);
    setForm({
      studentId: "",
      startsAt: "",
      durationMin: "60",
      subject: "",
      format: "online",
      meetingUrl: "",
    });
    load();
  }

  async function setStatus(id: string, status: string, commentText?: string) {
    // Critical path: completed / cancelled / no_show go through idempotent complete API
    if (status === "completed" || status === "cancelled" || status === "no_show") {
      const res = await fetch("/api/lessons/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: id,
          status,
          comment: commentText,
          feedback:
            status === "completed" && commentText
              ? { progressNote: commentText }
              : undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Не удалось обновить занятие");
        return;
      }
    } else {
      await fetch("/api/lessons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status, comment: commentText }),
      });
    }
    setCompleteId(null);
    setComment("");
    load();
  }

  const grouped: Record<string, Lesson[]> = {};
  lessons.forEach((l) => {
    const d = new Date(l.startsAt).toDateString();
    if (!grouped[d]) grouped[d] = [];
    grouped[d].push(l);
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Расписание</h1>
        <button
          onClick={() => setShowForm(true)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          + Занятие
        </button>
      </div>

      <div className="space-y-6">
        {Object.keys(grouped).length === 0 && (
          <p className="py-12 text-center text-slate-400">Занятий пока нет</p>
        )}
        {Object.entries(grouped).map(([date, items]) => (
          <div key={date}>
            <h2 className="mb-3 text-sm font-semibold text-slate-500">
              {formatDate(items[0].startsAt, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </h2>
            <div className="space-y-2">
              {items.map((l) => (
                <div
                  key={l.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:gap-4 sm:px-5"
                >
                  <div className="w-14 text-center">
                    <div className="text-lg font-bold text-slate-800">{formatTime(l.startsAt)}</div>
                    <div className="text-xs text-slate-400">{l.durationMin} мин</div>
                  </div>
                  <div className="hidden h-10 w-px bg-slate-100 sm:block" />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-900">{studentName(l.studentId)}</div>
                    <div className="text-sm text-slate-500">
                      {l.subject} · {statusLabels[l.format]}
                      {l.meetingUrl && (
                        <a
                          href={l.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-2 text-blue-600 hover:underline"
                        >
                          Ссылка
                        </a>
                      )}
                    </div>
                    {l.comment && (
                      <div className="mt-1 text-xs text-slate-400">{l.comment}</div>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[l.status]}`}
                  >
                    {statusLabels[l.status]}
                  </span>
                  {l.status === "planned" && (
                    <div className="flex gap-1">
                      <button
                        onClick={() => {
                          setCompleteId(l.id);
                          setComment("");
                        }}
                        className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                        title="Проведено"
                      >
                        ✓
                      </button>
                      <button
                        onClick={() => setStatus(l.id, "cancelled")}
                        className="rounded-lg bg-red-50 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-100"
                        title="Отменить"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 className="mb-4 text-lg font-bold">Новое занятие</h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600">Ученик *</label>
                <select
                  required
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">Выберите</option>
                  {students
                    .filter((s) => s.status === "active")
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Дата и время *</label>
                <input
                  type="datetime-local"
                  required
                  value={form.startsAt}
                  onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600">Длительность</label>
                  <input
                    type="number"
                    value={form.durationMin}
                    onChange={(e) => setForm({ ...form, durationMin: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600">Формат</label>
                  <select
                    value={form.format}
                    onChange={(e) => setForm({ ...form, format: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="online">Онлайн</option>
                    <option value="offline">Очно</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Предмет *</label>
                <input
                  required
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Ссылка на видеозвонок</label>
                <input
                  value={form.meetingUrl}
                  onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 rounded-lg border border-slate-200 py-2 text-sm font-medium"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-medium text-white"
              >
                Создать
              </button>
            </div>
          </form>
        </div>
      )}

      {completeId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-3 text-lg font-bold">Занятие проведено</h2>
            <p className="mb-3 text-sm text-slate-500">
              Можно оставить комментарий (что прошли, что задать).
            </p>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="Комментарий к занятию..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                onClick={() => {
                  setCompleteId(null);
                  setComment("");
                }}
                className="flex-1 rounded-lg border border-slate-200 py-2 text-sm"
              >
                Отмена
              </button>
              <button
                onClick={() => setStatus(completeId, "no_show", comment || undefined)}
                className="flex-1 rounded-lg bg-amber-100 py-2 text-sm font-medium text-amber-800"
              >
                Неявка
              </button>
              <button
                onClick={() => setStatus(completeId, "completed", comment || undefined)}
                className="flex-1 rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white"
              >
                Проведено
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
