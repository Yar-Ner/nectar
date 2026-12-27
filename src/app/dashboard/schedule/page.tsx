"use client";

import { useEffect, useMemo, useState } from "react";
import { formatTime, formatDate, statusLabels, statusColors } from "@/lib/utils";
import { getSession , apiFetch} from "@/lib/auth";
import type { Lesson, Student } from "@/lib/types";

type Busy = {
  id: string;
  ownerId: string;
  startUtc: string;
  endUtc: string;
  reason?: string;
};

const DAY_START_H = 8;
const DAY_END_H = 21;
const TOTAL_MIN = (DAY_END_H - DAY_START_H) * 60;

function lessonStartMin(iso: string): number {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

export default function SchedulePage() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [busy, setBusy] = useState<Busy[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [showBusy, setShowBusy] = useState(false);
  const [completeId, setCompleteId] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [dayOffset, setDayOffset] = useState(0);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    studentId: "",
    startsAt: "",
    durationMin: "60",
    subject: "",
    format: "online",
    meetingUrl: "",
  });
  const [busyForm, setBusyForm] = useState({
    title: "Спорт",
    startsAt: "",
    durationMin: "60",
  });

  const tutorId = typeof window !== "undefined" ? getSession()?.id || "tutor-1" : "tutor-1";

  function load() {
    Promise.all([
      apiFetch("/api/lessons").then((r) => r.json()),
      apiFetch("/api/students").then((r) => r.json()),
      fetch(`/api/busy?ownerId=${encodeURIComponent(tutorId)}`).then((r) => r.json()),
    ]).then(([l, s, b]) => {
      setLessons(
        (l || []).sort((a: Lesson, b: Lesson) => a.startsAt.localeCompare(b.startsAt))
      );
      setStudents(s || []);
      setBusy(Array.isArray(b) ? b : []);
    });
  }

  useEffect(() => {
    load();
  }, []);

  function studentName(id: string) {
    return students.find((s) => s.id === id)?.fullName || "—";
  }

  const viewDate = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + dayOffset);
    return d;
  }, [dayOffset]);

  const dateTitle = viewDate.toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const dayLessons = useMemo(() => {
    return lessons.filter((l) => {
      const d = new Date(l.startsAt);
      return (
        d.getFullYear() === viewDate.getFullYear() &&
        d.getMonth() === viewDate.getMonth() &&
        d.getDate() === viewDate.getDate() &&
        l.status !== "cancelled"
      );
    });
  }, [lessons, viewDate]);

  const dayBusy = useMemo(() => {
    return busy.filter((b) => {
      const d = new Date(b.startUtc);
      return (
        d.getFullYear() === viewDate.getFullYear() &&
        d.getMonth() === viewDate.getMonth() &&
        d.getDate() === viewDate.getDate()
      );
    });
  }, [busy, viewDate]);

  const hours = useMemo(() => {
    const list: number[] = [];
    for (let h = DAY_START_H; h <= DAY_END_H; h++) list.push(h);
    return list;
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    const res = await apiFetch("/api/lessons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        tutorId,
        durationMin: parseInt(form.durationMin, 10),
        startsAt: new Date(form.startsAt).toISOString(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFormError(data.error || "Не удалось создать");
      return;
    }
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

  async function handleBusy(e: React.FormEvent) {
    e.preventDefault();
    const start = new Date(busyForm.startsAt);
    const end = new Date(start.getTime() + parseInt(busyForm.durationMin, 10) * 60_000);
    const res = await apiFetch("/api/busy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ownerId: tutorId,
        startUtc: start.toISOString(),
        endUtc: end.toISOString(),
        title: busyForm.title || "Личная занятость",
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "Ошибка");
      return;
    }
    setShowBusy(false);
    setBusyForm({ title: "Спорт", startsAt: "", durationMin: "60" });
    load();
  }

  async function deleteBusy(id: string) {
    if (!confirm("Удалить эту занятость?")) return;
    await fetch(`/api/busy?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    load();
  }

  async function setStatus(id: string, status: string, commentText?: string) {
    if (status === "completed" || status === "cancelled" || status === "no_show") {
      const res = await apiFetch("/api/lessons/complete", {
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
      await apiFetch("/api/lessons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status, comment: commentText }),
      });
    }
    setCompleteId(null);
    setComment("");
    load();
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Расписание</h1>
          <p className="text-sm capitalize text-slate-500">{dateTitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setDayOffset((o) => o - 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm"
          >
            ←
          </button>
          <button
            onClick={() => setDayOffset(0)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm"
          >
            Сегодня
          </button>
          <button
            onClick={() => setDayOffset((o) => o + 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm"
          >
            →
          </button>
          <button
            onClick={() => setShowBusy(true)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700"
          >
            + Занятость
          </button>
          <button
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            + Урок
          </button>
        </div>
      </div>

      {/* Horizontal timeline */}
      <div className="mb-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">
          День · горизонтально
          <span className="ml-3 text-xs font-normal text-slate-400">
            синий — уроки · серый — личная занятость
          </span>
        </div>
        <div className="overflow-x-auto p-4 sm:p-5">
          <div className="min-w-[720px]">
            <div className="relative mb-2 flex h-5 text-[10px] text-slate-400">
              {hours.map((h) => {
                const left = ((h - DAY_START_H) * 60) / TOTAL_MIN;
                return (
                  <div
                    key={h}
                    className="absolute -translate-x-1/2"
                    style={{ left: `${left * 100}%` }}
                  >
                    {String(h).padStart(2, "0")}:00
                  </div>
                );
              })}
            </div>
            <div className="relative h-32 rounded-lg bg-slate-50 ring-1 ring-slate-100">
              {hours.map((h) => {
                const left = ((h - DAY_START_H) * 60) / TOTAL_MIN;
                return (
                  <div
                    key={h}
                    className="absolute top-0 bottom-0 w-px bg-slate-200/80"
                    style={{ left: `${left * 100}%` }}
                  />
                );
              })}
              {dayOffset === 0 &&
                (() => {
                  const now = new Date();
                  const m = now.getHours() * 60 + now.getMinutes();
                  if (m < DAY_START_H * 60 || m > DAY_END_H * 60) return null;
                  const left = (m - DAY_START_H * 60) / TOTAL_MIN;
                  return (
                    <div
                      className="absolute top-0 bottom-0 z-20 w-0.5 bg-red-500"
                      style={{ left: `${left * 100}%` }}
                    />
                  );
                })()}

              {dayLessons.length === 0 && dayBusy.length === 0 && (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Нет уроков и занятостей в этот день
                </div>
              )}

              {dayBusy.map((b, i) => {
                const start = lessonStartMin(b.startUtc);
                const end = lessonStartMin(b.endUtc);
                const dur = Math.max(end - start, 15);
                const leftMin = Math.max(start, DAY_START_H * 60);
                const endMin = Math.min(start + dur, DAY_END_H * 60);
                if (endMin <= DAY_START_H * 60 || leftMin >= DAY_END_H * 60) return null;
                const left = (leftMin - DAY_START_H * 60) / TOTAL_MIN;
                const width = (endMin - leftMin) / TOTAL_MIN;
                return (
                  <div
                    key={b.id}
                    className="absolute z-10 overflow-hidden rounded-md bg-slate-400 px-2 py-1 text-white shadow-sm"
                    style={{
                      left: `${left * 100}%`,
                      width: `${Math.max(width * 100, 4)}%`,
                      top: 8 + (i % 2) * 28,
                      height: 26,
                    }}
                    title={b.reason}
                  >
                    <div className="truncate text-[11px] font-semibold">
                      {formatTime(b.startUtc)} {b.reason || "Занято"}
                    </div>
                  </div>
                );
              })}

              {dayLessons.map((l, i) => {
                const start = lessonStartMin(l.startsAt);
                const dur = l.durationMin || 60;
                const leftMin = Math.max(start, DAY_START_H * 60);
                const endMin = Math.min(start + dur, DAY_END_H * 60);
                if (endMin <= DAY_START_H * 60 || leftMin >= DAY_END_H * 60) return null;
                const left = (leftMin - DAY_START_H * 60) / TOTAL_MIN;
                const width = (endMin - leftMin) / TOTAL_MIN;
                const colors = [
                  "bg-blue-500",
                  "bg-violet-500",
                  "bg-emerald-500",
                  "bg-amber-500",
                  "bg-rose-500",
                ];
                return (
                  <div
                    key={l.id}
                    className={`absolute z-10 overflow-hidden rounded-md px-2 py-1 text-white shadow-sm ${colors[i % colors.length]}`}
                    style={{
                      left: `${left * 100}%`,
                      width: `${Math.max(width * 100, 4)}%`,
                      top: 64 + (i % 2) * 28,
                      height: 26,
                    }}
                    title={`${studentName(l.studentId)} · ${l.subject}`}
                  >
                    <div className="truncate text-[11px] font-semibold">
                      {formatTime(l.startsAt)} {studentName(l.studentId)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* List for the day + actions */}
      <div className="mb-6 space-y-2">
        <h2 className="text-sm font-semibold text-slate-500">Уроки этого дня</h2>
        {dayLessons.length === 0 && (
          <p className="text-sm text-slate-400">Нет уроков</p>
        )}
        {dayLessons.map((l) => (
          <div
            key={l.id}
            className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3"
          >
            <span className="w-12 text-sm font-medium text-slate-500">
              {formatTime(l.startsAt)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-medium">{studentName(l.studentId)}</div>
              <div className="text-xs text-slate-500">
                {l.subject} · {l.durationMin} мин · {statusLabels[l.format] || l.format}
              </div>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[l.status] || ""}`}
            >
              {statusLabels[l.status] || l.status}
            </span>
            {l.status === "planned" && (
              <div className="flex gap-1">
                <a
                  href={`/dashboard/classroom/${l.id}`}
                  className="rounded-lg bg-blue-600 px-2 py-1 text-xs font-medium text-white"
                >
                  ▶ В урок
                </a>
                <button
                  onClick={() => setCompleteId(l.id)}
                  className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700"
                >
                  ✓
                </button>
                <button
                  onClick={() => setStatus(l.id, "cancelled")}
                  className="rounded-lg bg-red-50 px-2 py-1 text-xs font-medium text-red-600"
                >
                  ✕
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mb-6 space-y-2">
        <h2 className="text-sm font-semibold text-slate-500">Личные занятости</h2>
        {busy.length === 0 && (
          <p className="text-sm text-slate-400">Нет личных блоков — добавьте «Занятость»</p>
        )}
        {busy
          .slice()
          .sort((a, b) => a.startUtc.localeCompare(b.startUtc))
          .map((b) => (
            <div
              key={b.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
            >
              <span className="text-sm font-medium text-slate-600">
                {formatDate(b.startUtc)} {formatTime(b.startUtc)}–{formatTime(b.endUtc)}
              </span>
              <span className="font-medium text-slate-800">{b.reason || "Занято"}</span>
              <button
                type="button"
                onClick={() => deleteBusy(b.id)}
                className="ml-auto text-xs text-red-600 hover:underline"
              >
                Удалить
              </button>
            </div>
          ))}
      </div>

      {/* All upcoming list short */}
      <h2 className="mb-3 text-sm font-semibold text-slate-500">Ближайшие уроки</h2>
      <div className="space-y-2">
        {lessons
          .filter((l) => l.status === "planned")
          .slice(0, 12)
          .map((l) => (
            <div
              key={l.id}
              className="flex gap-3 rounded-lg border border-slate-100 bg-white px-4 py-2 text-sm"
            >
              <span className="text-slate-500">
                {formatDate(l.startsAt)} {formatTime(l.startsAt)}
              </span>
              <span className="font-medium">{studentName(l.studentId)}</span>
              <span className="text-slate-400">{l.subject}</span>
            </div>
          ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-semibold">Новый урок</h3>
            {formError && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                {formError}
              </p>
            )}
            <select
              required
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Ученик</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName}
                </option>
              ))}
            </select>
            <input
              required
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Предмет"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={form.durationMin}
                onChange={(e) => setForm({ ...form, durationMin: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="Минут"
              />
              <select
                value={form.format}
                onChange={(e) => setForm({ ...form, format: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="online">Онлайн</option>
                <option value="offline">Офлайн</option>
                <option value="hybrid">Гибрид</option>
              </select>
            </div>
            <input
              placeholder="Ссылка на встречу"
              value={form.meetingUrl}
              onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 rounded-lg border py-2 text-sm"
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

      {showBusy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleBusy}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-semibold">Личная занятость</h3>
            <p className="text-xs text-slate-500">
              Блок учитывается при создании уроков: пересечение будет отклонено.
            </p>
            <input
              required
              placeholder="Название (спорт, дорога…)"
              value={busyForm.title}
              onChange={(e) => setBusyForm({ ...busyForm, title: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              type="datetime-local"
              value={busyForm.startsAt}
              onChange={(e) => setBusyForm({ ...busyForm, startsAt: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={busyForm.durationMin}
              onChange={(e) => setBusyForm({ ...busyForm, durationMin: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="30">30 мин</option>
              <option value="60">1 час</option>
              <option value="90">1.5 часа</option>
              <option value="120">2 часа</option>
              <option value="180">3 часа</option>
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowBusy(false)}
                className="flex-1 rounded-lg border py-2 text-sm"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="flex-1 rounded-lg bg-slate-800 py-2 text-sm font-medium text-white"
              >
                Добавить
              </button>
            </div>
          </form>
        </div>
      )}

      {completeId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold">Завершить занятие</h3>
            <textarea
              placeholder="Комментарий / прогресс"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              rows={3}
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                onClick={() => {
                  setCompleteId(null);
                  setComment("");
                }}
                className="flex-1 rounded-lg border py-2 text-sm"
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