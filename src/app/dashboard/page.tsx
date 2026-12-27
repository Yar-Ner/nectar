"use client";

import SchoolPulse from "@/components/SchoolPulse";
import { apiFetch } from "@/lib/auth";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatTime, statusLabels, statusColors } from "@/lib/utils";
import type { Student, Lesson, Package } from "@/lib/types";

type BlockId = "schedule" | "stats" | "upcoming" | "packages";

const ALL_BLOCKS: { id: BlockId; label: string; description: string }[] = [
  {
    id: "schedule",
    label: "Расписание дня",
    description: "Горизонтальная шкала: когда и с кем занятия",
  },
  {
    id: "stats",
    label: "Сводка",
    description: "Числа: сегодня, ученики, абонементы",
  },
  {
    id: "upcoming",
    label: "Ближайшие занятия",
    description: "Список на ближайшие дни",
  },
  {
    id: "packages",
    label: "Абонементы с малым остатком",
    description: "Кого напомнить о продлении",
  },
];

const DEFAULT_BLOCKS: BlockId[] = ["schedule", "stats", "upcoming"];
const STORAGE_KEY = "dashboard-blocks-v1";

const DAY_START_H = 8;
const DAY_END_H = 21;
const TOTAL_MIN = (DAY_END_H - DAY_START_H) * 60;

function loadBlocks(): BlockId[] {
  if (typeof window === "undefined") return DEFAULT_BLOCKS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BLOCKS;
    const parsed = JSON.parse(raw) as BlockId[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_BLOCKS;
    return parsed.filter((id) => ALL_BLOCKS.some((b) => b.id === id));
  } catch {
    return DEFAULT_BLOCKS;
  }
}

function lessonStartMin(iso: string): number {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

export default function DashboardPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);
  const [blocks, setBlocks] = useState<BlockId[]>(DEFAULT_BLOCKS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dayOffset, setDayOffset] = useState(0);

  useEffect(() => {
    setBlocks(loadBlocks());
  }, []);

  useEffect(() => {
    Promise.all([
      apiFetch("/api/students").then((r) => r.json()),
      apiFetch("/api/lessons").then((r) => r.json()),
      apiFetch("/api/payments").then((r) => r.json()).catch(() => ({ packages: [] })),
    ]).then(([s, les, pay]) => {
      setStudents(Array.isArray(s) ? s : []);
      setLessons(Array.isArray(les) ? les : []);
      setPackages(Array.isArray(pay?.packages) ? pay.packages : []);
      setLoading(false);
    });
  }, []);

  function saveBlocks(next: BlockId[]) {
    setBlocks(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function toggleBlock(id: BlockId) {
    if (blocks.includes(id)) {
      if (blocks.length === 1) return;
      saveBlocks(blocks.filter((b) => b !== id));
    } else {
      saveBlocks([...blocks, id]);
    }
  }

  function moveBlock(id: BlockId, dir: -1 | 1) {
    const idx = blocks.indexOf(id);
    if (idx < 0) return;
    const next = [...blocks];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    saveBlocks(next);
  }

  const viewDate = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + dayOffset);
    return d;
  }, [dayOffset]);

  const dayLessons = useMemo(() => {
    return lessons
      .filter((l) => {
        const d = new Date(l.startsAt);
        return (
          d.getFullYear() === viewDate.getFullYear() &&
          d.getMonth() === viewDate.getMonth() &&
          d.getDate() === viewDate.getDate() &&
          l.status !== "cancelled"
        );
      })
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }, [lessons, viewDate]);

  const upcoming = useMemo(() => {
    const now = Date.now();
    return lessons
      .filter((l) => new Date(l.startsAt).getTime() >= now - 30 * 60_000 && l.status !== "cancelled")
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .slice(0, 8);
  }, [lessons]);

  function studentName(id: string) {
    return students.find((s) => s.id === id)?.fullName || "Ученик";
  }

  const hours = useMemo(() => {
    const list: number[] = [];
    for (let h = DAY_START_H; h <= DAY_END_H; h++) list.push(h);
    return list;
  }, []);

  const lowPackages = packages.filter((p) => p.lessonsLeft <= 2);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-400">
        Загрузка...
      </div>
    );
  }

  const dateTitle = viewDate.toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <SchoolPulse />

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Мой день</h1>
          <p className="text-sm capitalize text-slate-500">{dateTitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setDayOffset((o) => o - 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
          >
            ←
          </button>
          <button
            onClick={() => setDayOffset(0)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
          >
            Сегодня
          </button>
          <button
            onClick={() => setDayOffset((o) => o + 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
          >
            →
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="ml-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            ⚙️ Блоки
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {blocks.map((id) => {
          if (id === "stats") {
            return (
              <div key={id} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: "Занятий в этот день",
                    value: dayLessons.length,
                    href: "/dashboard/schedule",
                  },
                  {
                    label: "Активные ученики",
                    value: students.filter((s) => s.status === "active").length,
                    href: "/dashboard/students",
                  },
                  {
                    label: "Всего учеников",
                    value: students.length,
                    href: "/dashboard/students",
                  },
                  {
                    label: "К расписанию",
                    value: "→",
                    href: "/dashboard/schedule",
                  },
                ].map((s) => (
                  <Link
                    key={s.label}
                    href={s.href}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-200"
                  >
                    <div className="text-2xl font-bold text-slate-900">{s.value}</div>
                    <div className="mt-1 text-sm text-slate-500">{s.label}</div>
                  </Link>
                ))}
              </div>
            );
          }

          if (id === "schedule") {
            return (
              <div
                key={id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
                  <h2 className="font-semibold text-slate-900">
                    Расписание · горизонтально
                  </h2>
                  <Link
                    href="/dashboard/schedule"
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Управление →
                  </Link>
                </div>

                {/* Hour labels */}
                <div className="relative overflow-x-auto">
                  <div className="min-w-[720px] p-4 sm:p-5">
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

                    {/* Timeline track */}
                    <div className="relative h-28 rounded-lg bg-slate-50 ring-1 ring-slate-100">
                      {/* hour grid lines */}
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

                      {/* now marker */}
                      {dayOffset === 0 && (() => {
                        const now = new Date();
                        const m = now.getHours() * 60 + now.getMinutes();
                        if (m < DAY_START_H * 60 || m > DAY_END_H * 60) return null;
                        const left = (m - DAY_START_H * 60) / TOTAL_MIN;
                        return (
                          <div
                            className="absolute top-0 bottom-0 z-20 w-0.5 bg-red-500"
                            style={{ left: `${left * 100}%` }}
                            title="Сейчас"
                          />
                        );
                      })()}

                      {dayLessons.length === 0 && (
                        <div className="flex h-full items-center justify-center text-sm text-slate-400">
                          Нет занятий в этот день
                        </div>
                      )}

                      {dayLessons.map((l, i) => {
                        const start = lessonStartMin(l.startsAt);
                        const dur = l.durationMin || 60;
                        const leftMin = Math.max(start, DAY_START_H * 60);
                        const endMin = Math.min(start + dur, DAY_END_H * 60);
                        if (endMin <= DAY_START_H * 60 || leftMin >= DAY_END_H * 60)
                          return null;
                        const left = (leftMin - DAY_START_H * 60) / TOTAL_MIN;
                        const width = (endMin - leftMin) / TOTAL_MIN;
                        const colors = [
                          "bg-blue-500",
                          "bg-violet-500",
                          "bg-emerald-500",
                          "bg-amber-500",
                          "bg-rose-500",
                          "bg-cyan-500",
                        ];
                        const color = colors[i % colors.length];
                        const top = 12 + (i % 3) * 28;
                        return (
                          <Link
                            key={l.id}
                            href="/dashboard/schedule"
                            className={`absolute z-10 overflow-hidden rounded-md px-2 py-1 text-white shadow-sm hover:brightness-110 ${color}`}
                            style={{
                              left: `${left * 100}%`,
                              width: `${Math.max(width * 100, 4)}%`,
                              top,
                              height: 26,
                            }}
                            title={`${formatTime(l.startsAt)} · ${studentName(l.studentId)} · ${l.subject}`}
                          >
                            <div className="truncate text-[11px] font-semibold leading-tight">
                              {formatTime(l.startsAt)} {studentName(l.studentId)}
                            </div>
                            <div className="truncate text-[10px] opacity-90 leading-tight">
                              {l.subject} · {l.durationMin}м
                              {l.format === "offline" ? " · офлайн" : ""}
                            </div>
                          </Link>
                        );
                      })}
                    </div>

                    {/* Legend list under timeline */}
                    {dayLessons.length > 0 && (
                      <ul className="mt-4 space-y-2">
                        {dayLessons.map((l) => (
                          <li
                            key={l.id}
                            className="flex flex-wrap items-center gap-2 text-sm text-slate-700"
                          >
                            <span className="w-12 font-medium text-slate-500">
                              {formatTime(l.startsAt)}
                            </span>
                            <span className="font-medium">{studentName(l.studentId)}</span>
                            <span className="text-slate-400">·</span>
                            <span>{l.subject}</span>
                            <span className="text-slate-400">·</span>
                            <span>{l.durationMin} мин</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[l.status] || "bg-slate-100"}`}
                            >
                              {statusLabels[l.status] || l.status}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            );
          }

          if (id === "upcoming") {
            return (
              <div
                key={id}
                className="rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                  <h2 className="font-semibold text-slate-900">Ближайшие занятия</h2>
                  <Link
                    href="/dashboard/schedule"
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Все →
                  </Link>
                </div>
                <div className="divide-y divide-slate-50">
                  {upcoming.length === 0 && (
                    <p className="px-5 py-8 text-center text-sm text-slate-400">
                      Нет предстоящих занятий
                    </p>
                  )}
                  {upcoming.map((l) => (
                    <div key={l.id} className="flex items-center gap-3 px-5 py-3">
                      <div className="w-14 shrink-0 text-sm font-medium text-slate-500">
                        {formatTime(l.startsAt)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-slate-800">
                          {studentName(l.studentId)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {new Date(l.startsAt).toLocaleDateString("ru-RU", {
                            day: "numeric",
                            month: "short",
                          })}{" "}
                          · {l.subject} · {l.durationMin} мин
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[l.status] || ""}`}
                      >
                        {statusLabels[l.status] || l.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          if (id === "packages") {
            return (
              <div
                key={id}
                className="rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                  <h2 className="font-semibold text-slate-900">
                    Абонементы (мало уроков)
                  </h2>
                  <Link
                    href="/dashboard/finance"
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Финансы →
                  </Link>
                </div>
                <div className="divide-y divide-slate-50">
                  {lowPackages.length === 0 && (
                    <p className="px-5 py-8 text-center text-sm text-slate-400">
                      Нет абонементов с остатком ≤ 2 (или данные в разделе Финансы)
                    </p>
                  )}
                  {lowPackages.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-5 py-3 text-sm"
                    >
                      <span className="font-medium text-slate-800">
                        {studentName(p.studentId)}
                      </span>
                      <span className="text-amber-600">
                        осталось {p.lessonsLeft} из {p.lessonsTotal}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          return null;
        })}
      </div>

      {/* Settings modal — only layout, no application moderation */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">
              Блоки на дашборде
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Включите нужные разделы и задайте порядок. Модерация заявок — только на
              страницах «Заявки» и «Админ».
            </p>
            <ul className="mt-4 space-y-2">
              {ALL_BLOCKS.map((b) => {
                const on = blocks.includes(b.id);
                const order = blocks.indexOf(b.id);
                return (
                  <li
                    key={b.id}
                    className="flex items-start gap-3 rounded-xl border border-slate-200 p-3"
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggleBlock(b.id)}
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-800">{b.label}</div>
                      <div className="text-xs text-slate-500">{b.description}</div>
                    </div>
                    {on && (
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => moveBlock(b.id, -1)}
                          disabled={order <= 0}
                          className="rounded border border-slate-200 px-2 text-xs disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveBlock(b.id, 1)}
                          disabled={order >= blocks.length - 1}
                          className="rounded border border-slate-200 px-2 text-xs disabled:opacity-30"
                        >
                          ↓
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <button
              onClick={() => setSettingsOpen(false)}
              className="mt-5 w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              Готово
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
