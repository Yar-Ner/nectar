"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSession, clearSession, type SessionUser , apiFetch} from "@/lib/auth";
import NotificationBell from "@/components/NotificationBell";
import { formatTime, formatDate, statusLabels, statusColors } from "@/lib/utils";
import { uploadFile } from "@/lib/upload";
import { LinkifiedText } from "@/lib/linkify";
import type { Lesson, Homework, Material, Package, Student } from "@/lib/types";

type BlockId =
  | "package"
  | "stats"
  | "schedule"
  | "upcoming"
  | "busy"
  | "homework"
  | "materials"
  | "history"
  | "offers";

const ALL_BLOCKS: { id: BlockId; label: string; description: string }[] = [
  { id: "package", label: "Абонемент", description: "Остаток занятий" },
  { id: "stats", label: "Сводка", description: "Числа: уроки, ДЗ, материалы" },
  { id: "schedule", label: "Расписание дня", description: "Горизонтальная шкала на выбранный день" },
  { id: "upcoming", label: "Ближайшие занятия", description: "Список предстоящих уроков" },
  { id: "busy", label: "Моя занятость", description: "Личные блоки (спорт и т.п.) — учитываются при записи" },
  { id: "homework", label: "Домашние задания", description: "Активные и сданные ДЗ" },
  { id: "materials", label: "Материалы", description: "Файлы и конспекты" },
  { id: "history", label: "Прошедшие занятия", description: "История и статусы" },
  { id: "offers", label: "Предложенные слоты", description: "Hold / подтверждение записи" },
];

const DEFAULT_BLOCKS: BlockId[] = [
  "package",
  "stats",
  "schedule",
  "upcoming",
  "busy",
  "offers",
  "homework",
  "materials",
];

const STORAGE_KEY = "student-dashboard-blocks-v1";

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

export default function StudentPortal() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [studentName, setStudentName] = useState("");
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [slotOffers, setSlotOffers] = useState<any[]>([]);
  const [busyList, setBusyList] = useState<
    Array<{ id: string; ownerId: string; startUtc: string; endUtc: string; reason?: string }>
  >([]);
  const [showBusyForm, setShowBusyForm] = useState(false);
  const [busyForm, setBusyForm] = useState({ title: "Спорт", startsAt: "", durationMin: "60" });;
  const [loading, setLoading] = useState(true);
  const [blocks, setBlocks] = useState<BlockId[]>(DEFAULT_BLOCKS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dayOffset, setDayOffset] = useState(0);
  const [submitHwId, setSubmitHwId] = useState<string | null>(null);
  const [submitText, setSubmitText] = useState("");
  const [submitFile, setSubmitFile] = useState<File | null>(null);
  const [submitBusy, setSubmitBusy] = useState(false);

  useEffect(() => {
    setBlocks(loadBlocks());
  }, []);

  useEffect(() => {
    const s = getSession();
    if (!s) {
      window.location.href = "/login";
      return;
    }
    setUser(s);

    Promise.all([
      apiFetch("/api/students").then((r) => r.json()),
      apiFetch("/api/lessons").then((r) => r.json()),
      apiFetch("/api/materials").then((r) => r.json()),
      apiFetch("/api/payments").then((r) => r.json()),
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
      setHomeworks(
        (mat.homeworks || []).filter((h: Homework) => h.studentId === st.id)
      );
      setMaterials(
        (mat.materials || []).filter(
          (m: Material) =>
            !m.studentIds?.length || m.studentIds.includes(st.id)
        )
      );
      setPackages(
        (pay.packages || []).filter((p: Package) => p.studentId === st.id)
      );
      apiFetch("/api/booking")
        .then((r) => r.json())
        .then((o) => setSlotOffers(Array.isArray(o) ? o : []))
        .catch(() => {});
      apiFetch(`/api/busy?ownerId=${encodeURIComponent(st.id)}`)
        .then((r) => r.json())
        .then((b) => setBusyList(Array.isArray(b) ? b : []))
        .catch(() => {});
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

  const dayBusy = useMemo(() => {
    return busyList.filter((b) => {
      const d = new Date(b.startUtc);
      return (
        d.getFullYear() === viewDate.getFullYear() &&
        d.getMonth() === viewDate.getMonth() &&
        d.getDate() === viewDate.getDate()
      );
    });
  }, [busyList, viewDate]);

  const upcoming = useMemo(
    () =>
      lessons
        .filter(
          (l) =>
            l.status === "planned" &&
            new Date(l.startsAt) >= new Date(Date.now() - 3600000)
        )
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    [lessons]
  );

  const history = useMemo(
    () =>
      lessons
        .filter((l) => l.status === "completed" || l.status === "no_show")
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
        .slice(0, 10),
    [lessons]
  );

  const pkg = packages.find((p) => p.lessonsLeft > 0) || packages[0];
  const openHw = homeworks.filter((h) => h.status === "assigned").length;
  const hours = useMemo(() => {
    const list: number[] = [];
    for (let h = DAY_START_H; h <= DAY_END_H; h++) list.push(h);
    return list;
  }, []);

  const dateTitle = viewDate.toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });


  async function submitHomework() {
    if (!submitHwId) return;
    setSubmitBusy(true);
    try {
      let submissionFileUrl: string | undefined;
      let submissionFileName: string | undefined;
      if (submitFile) {
        const up = await uploadFile(submitFile);
        submissionFileUrl = up.url;
        submissionFileName = up.fileName;
      }
      if (!submitText.trim() && !submissionFileUrl) {
        alert("Добавьте текст или файл");
        return;
      }
      await apiFetch("/api/materials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "homework",
          id: submitHwId,
          action: "submit",
          submission: submitText.trim() || undefined,
          submissionFileUrl,
          submissionFileName,
        }),
      });
      // refresh homeworks
      const mat = await apiFetch("/api/materials").then((r) => r.json());
      if (studentId) {
        setHomeworks(
          (mat.homeworks || []).filter((h: Homework) => h.studentId === studentId)
        );
      }
      setSubmitHwId(null);
      setSubmitText("");
      setSubmitFile(null);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка отправки");
    } finally {
      setSubmitBusy(false);
    }
  }


  async function actOffer(id: string, action: string) {
    const res = await apiFetch("/api/booking", {
      method: "PATCH",
      body: JSON.stringify({ id, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Ошибка");
      return;
    }
    const o = await apiFetch("/api/booking").then((r) => r.json());
    setSlotOffers(Array.isArray(o) ? o : []);
    if (action === "confirm") {
      const les = await apiFetch("/api/lessons").then((r) => r.json());
      setLessons(les || []);
    }
  }

  async function addBusy(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId) return;
    const start = new Date(busyForm.startsAt);
    const end = new Date(start.getTime() + parseInt(busyForm.durationMin, 10) * 60_000);
    const res = await apiFetch("/api/busy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ownerId: studentId,
        startUtc: start.toISOString(),
        endUtc: end.toISOString(),
        title: busyForm.title || "Личная занятость",
      }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      alert(d.error || "Ошибка");
      return;
    }
    const list = await apiFetch(`/api/busy?ownerId=${encodeURIComponent(studentId)}`).then((r) =>
      r.json()
    );
    setBusyList(Array.isArray(list) ? list : []);
    setShowBusyForm(false);
    setBusyForm({ title: "Спорт", startsAt: "", durationMin: "60" });
  }

  async function removeBusy(id: string) {
    if (!confirm("Удалить занятость?")) return;
    await apiFetch(`/api/busy?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (studentId) {
      const list = await apiFetch(`/api/busy?ownerId=${encodeURIComponent(studentId)}`).then((r) =>
        r.json()
      );
      setBusyList(Array.isArray(list) ? list : []);
    }
  }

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
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white">
              УШ
            </span>
            Кабинет ученика
          </div>
          <div className="flex items-center gap-2 text-sm sm:gap-3">
            <NotificationBell />
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hidden rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex"
              title="Блоки на главной"
            >
              ⧉ Блоки
            </button>
            <Link
              href="/student/settings"
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              ⚙️ Профиль
            </Link>
            <Link
              href="/student/chats"
              className="rounded-lg bg-[var(--color-primary-soft)] px-3 py-1.5 font-medium text-[var(--color-primary)] hover:opacity-90"
            >
              💬 Чат
            </Link>
            <span className="hidden text-slate-500 sm:inline">
              {studentName || user?.name}
            </span>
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

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        {!studentId && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800">
            Профиль ученика не привязан к этому аккаунту. Обратитесь к репетитору.
          </div>
        )}

        {blocks.map((id) => {
          if (id === "package" && pkg) {
            return (
              <div
                key={id}
                className="rounded-xl border border-blue-200 bg-blue-50 p-5"
              >
                <div className="text-sm text-blue-700">Абонемент</div>
                <div className="mt-1 text-2xl font-bold text-blue-900">
                  {pkg.lessonsLeft}{" "}
                  <span className="text-base font-medium text-blue-600">
                    из {pkg.lessonsTotal} занятий
                  </span>
                </div>
                {pkg.validUntil && (
                  <div className="mt-1 text-xs text-blue-600">
                    действует до {formatDate(pkg.validUntil)}
                  </div>
                )}
              </div>
            );
          }
          if (id === "package" && !pkg) {
            return (
              <div
                key={id}
                className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500"
              >
                Активного абонемента нет
              </div>
            );
          }

          if (id === "stats") {
            return (
              <div key={id} className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: "Ближайших занятий", value: upcoming.length },
                  { label: "Открытых ДЗ", value: openHw },
                  { label: "Материалов", value: materials.length },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="text-2xl font-bold text-slate-900">{s.value}</div>
                    <div className="mt-1 text-sm text-slate-500">{s.label}</div>
                  </div>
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
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                  <div>
                    <h2 className="font-semibold text-slate-900">Моё расписание</h2>
                    <p className="text-xs capitalize text-slate-500">{dateTitle}</p>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setDayOffset((o) => o - 1)}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-sm"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => setDayOffset(0)}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-sm"
                    >
                      Сегодня
                    </button>
                    <button
                      type="button"
                      onClick={() => setDayOffset((o) => o + 1)}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-sm"
                    >
                      →
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto p-4">
                  <div className="min-w-[640px]">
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
                    <div className="relative h-24 rounded-lg bg-slate-50 ring-1 ring-slate-100">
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
                          Нет занятий в этот день
                        </div>
                      )}
                      {dayBusy.map((b, i) => {
                        const start = lessonStartMin(b.startUtc);
                        const end = lessonStartMin(b.endUtc);
                        const dur = Math.max(end - start, 15);
                        const leftMin = Math.max(start, DAY_START_H * 60);
                        const endMin = Math.min(start + dur, DAY_END_H * 60);
                        if (endMin <= DAY_START_H * 60 || leftMin >= DAY_END_H * 60)
                          return null;
                        const left = (leftMin - DAY_START_H * 60) / TOTAL_MIN;
                        const width = (endMin - leftMin) / TOTAL_MIN;
                        return (
                          <div
                            key={b.id}
                            className="absolute z-10 overflow-hidden rounded-md bg-slate-400 px-2 py-1 text-white"
                            style={{
                              left: `${left * 100}%`,
                              width: `${Math.max(width * 100, 5)}%`,
                              top: 8,
                              height: 24,
                            }}
                          >
                            <div className="truncate text-[10px] font-semibold">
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
                        if (endMin <= DAY_START_H * 60 || leftMin >= DAY_END_H * 60)
                          return null;
                        const left = (leftMin - DAY_START_H * 60) / TOTAL_MIN;
                        const width = (endMin - leftMin) / TOTAL_MIN;
                        const colors = [
                          "bg-blue-500",
                          "bg-violet-500",
                          "bg-emerald-500",
                          "bg-amber-500",
                        ];
                        return (
                          <div
                            key={l.id}
                            className={`absolute z-10 overflow-hidden rounded-md px-2 py-1 text-white shadow-sm ${colors[i % colors.length]}`}
                            style={{
                              left: `${left * 100}%`,
                              width: `${Math.max(width * 100, 5)}%`,
                              top: 16 + (i % 2) * 32,
                              height: 28,
                            }}
                            title={`${formatTime(l.startsAt)} · ${l.subject}`}
                          >
                            <div className="truncate text-[11px] font-semibold">
                              {formatTime(l.startsAt)} {l.subject}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {dayLessons.length > 0 && (
                      <ul className="mt-3 space-y-2">
                        {dayLessons.map((l) => (
                          <li
                            key={l.id}
                            className="flex flex-wrap items-center gap-2 text-sm"
                          >
                            <span className="w-12 font-medium text-slate-500">
                              {formatTime(l.startsAt)}
                            </span>
                            <span className="font-medium text-slate-800">{l.subject}</span>
                            <span className="text-slate-400">· {l.durationMin} мин</span>
                            {l.meetingUrl && (
                              <a
                                href={l.meetingUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="ml-auto rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium text-white"
                              >
                                Подключиться
                              </a>
                            )}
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
              <section key={id}>
                <h2 className="mb-3 text-lg font-bold text-slate-900">
                  Ближайшие занятия
                </h2>
                <div className="space-y-2">
                  {upcoming.length === 0 && (
                    <p className="text-sm text-slate-400">Нет запланированных занятий</p>
                  )}
                  {upcoming.map((l) => (
                    <div
                      key={l.id}
                      className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3"
                    >
                      <div className="w-14 text-sm font-medium text-slate-500">
                        {formatTime(l.startsAt)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-slate-800">{l.subject}</div>
                        <div className="text-xs text-slate-500">
                          {formatDate(l.startsAt)} · {l.durationMin} мин ·{" "}
                          {statusLabels[l.format] || l.format}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[l.status] || ""}`}
                      >
                        {statusLabels[l.status] || l.status}
                      </span>
                      <a
                        href={`/student/classroom/${l.id}`}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        ▶ В урок
                      </a>
                      {l.meetingUrl && (
                        <a
                          href={l.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
                        >
                          Внешняя ссылка
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }


          if (id === "offers") {
            const active = slotOffers.filter((o) =>
              ["pending", "held"].includes(o.status)
            );
            return (
              <section key={id}>
                <h2 className="mb-3 text-lg font-bold text-slate-900">Предложенные слоты</h2>
                <div className="space-y-2">
                  {active.length === 0 && (
                    <p className="text-sm text-slate-400">Нет активных предложений</p>
                  )}
                  {active.map((o) => (
                    <div
                      key={o.id}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{o.subject}</div>
                        <div className="text-xs text-slate-500">
                          {new Date(o.startsAt).toLocaleString("ru-RU")} · {o.durationMin} мин ·{" "}
                          {o.status}
                          {o.holdUntil && o.status === "held"
                            ? ` · hold до ${new Date(o.holdUntil).toLocaleTimeString("ru-RU")}`
                            : ""}
                        </div>
                      </div>
                      {o.status === "pending" && (
                        <>
                          <button
                            type="button"
                            onClick={() => actOffer(o.id, "hold")}
                            className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800"
                          >
                            Удержать
                          </button>
                          <button
                            type="button"
                            onClick={() => actOffer(o.id, "confirm")}
                            className="rounded-lg bg-emerald-600 px-2 py-1 text-xs font-medium text-white"
                          >
                            Подтвердить
                          </button>
                          <button
                            type="button"
                            onClick={() => actOffer(o.id, "decline")}
                            className="rounded-lg bg-slate-100 px-2 py-1 text-xs"
                          >
                            Отклонить
                          </button>
                        </>
                      )}
                      {o.status === "held" && (
                        <button
                          type="button"
                          onClick={() => actOffer(o.id, "confirm")}
                          className="rounded-lg bg-emerald-600 px-2 py-1 text-xs font-medium text-white"
                        >
                          Подтвердить запись
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (id === "busy") {
            return (
              <section key={id}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900">Моя занятость</h2>
                  <button
                    type="button"
                    onClick={() => setShowBusyForm(true)}
                    className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    + Добавить
                  </button>
                </div>
                <p className="mb-2 text-xs text-slate-500">
                  Личные дела (спорт, кружки). Преподаватель не сможет поставить урок на это время.
                </p>
                <div className="space-y-2">
                  {busyList.length === 0 && (
                    <p className="text-sm text-slate-400">Пока нет блоков</p>
                  )}
                  {busyList
                    .slice()
                    .sort((a, b) => a.startUtc.localeCompare(b.startUtc))
                    .map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
                      >
                        <span className="text-slate-500">
                          {formatDate(b.startUtc)} {formatTime(b.startUtc)}–
                          {formatTime(b.endUtc)}
                        </span>
                        <span className="font-medium">{b.reason || "Занято"}</span>
                        <button
                          type="button"
                          onClick={() => removeBusy(b.id)}
                          className="ml-auto text-xs text-red-600 hover:underline"
                        >
                          Удалить
                        </button>
                      </div>
                    ))}
                </div>
              </section>
            );
          }

          if (id === "homework") {
            return (
              <section key={id}>
                <h2 className="mb-3 text-lg font-bold text-slate-900">
                  Домашние задания
                </h2>
                <div className="space-y-2">
                  {homeworks.length === 0 && (
                    <p className="text-sm text-slate-400">Нет заданий</p>
                  )}
                  {homeworks.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-xl border border-slate-200 bg-white px-5 py-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{h.title}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[h.status] || "bg-slate-100"}`}
                        >
                          {statusLabels[h.status] || h.status}
                        </span>
                      </div>
                      {h.description && (
                        <p className="mt-1 text-sm text-slate-500">
                          <LinkifiedText text={h.description} />
                        </p>
                      )}
                      {h.dueAt && (
                        <div className="mt-1 text-xs text-slate-400">
                          Срок: {formatDate(h.dueAt)}
                        </div>
                      )}
                      {h.assignmentFileUrl && (
                        <a
                          href={h.assignmentFileUrl}
                          download={h.assignmentFileName || true}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-block text-sm font-medium text-blue-600 hover:underline"
                        >
                          📎 Скачать задание: {h.assignmentFileName || "файл"}
                        </a>
                      )}
                      {h.submissionFileUrl && (
                        <div className="mt-1 text-xs text-slate-500">
                          Вы сдали: {h.submissionFileName || "файл"}
                        </div>
                      )}
                      {h.feedback && (
                        <div className="mt-2 text-sm text-emerald-600">
                          Обратная связь: {h.feedback}
                          {h.grade ? ` · оценка ${h.grade}` : ""}
                        </div>
                      )}
                      {(h.status === "assigned" || h.status === "submitted") && (
                        <button
                          type="button"
                          onClick={() => {
                            setSubmitHwId(h.id);
                            setSubmitText(h.submission || "");
                            setSubmitFile(null);
                          }}
                          className="mt-2 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          {h.status === "submitted" ? "Обновить сдачу" : "Сдать работу"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (id === "materials") {
            return (
              <section key={id}>
                <h2 className="mb-3 text-lg font-bold text-slate-900">Материалы</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {materials.length === 0 && (
                    <p className="text-sm text-slate-400">Нет материалов</p>
                  )}
                  {materials.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="font-medium">{m.title}</div>
                      {m.description && (
                        <p className="mt-1 text-sm text-slate-500">
                          <LinkifiedText text={m.description} />
                        </p>
                      )}
                      {m.fileUrl && (
                        <a
                          href={m.fileUrl}
                          download={m.fileName || true}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 inline-block text-sm font-medium text-blue-600 hover:underline"
                        >
                          ↓ {m.fileName || "Скачать файл"}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (id === "history") {
            return (
              <section key={id}>
                <h2 className="mb-3 text-lg font-bold text-slate-900">
                  Прошедшие занятия
                </h2>
                <div className="space-y-2">
                  {history.length === 0 && (
                    <p className="text-sm text-slate-400">Пока пусто</p>
                  )}
                  {history.map((l) => (
                    <div
                      key={l.id}
                      className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm"
                    >
                      <span className="w-24 text-slate-500">{formatDate(l.startsAt)}</span>
                      <span className="font-medium">{l.subject}</span>
                      <span
                        className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[l.status] || ""}`}
                      >
                        {statusLabels[l.status] || l.status}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          return null;
        })}

        <div className="text-center">
          <Link href="/" className="text-sm text-slate-400 hover:text-slate-600">
            ← На главную
          </Link>
        </div>
      </main>

      
      
      {showBusyForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={addBusy}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-semibold">Личная занятость</h3>
            <input
              required
              value={busyForm.title}
              onChange={(e) => setBusyForm({ ...busyForm, title: e.target.value })}
              placeholder="Спорт, кружок…"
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
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowBusyForm(false)}
                className="flex-1 rounded-lg border py-2 text-sm"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="flex-1 rounded-lg bg-slate-800 py-2 text-sm font-medium text-white"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      )}

      {submitHwId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">Сдать домашнее задание</h3>
            <textarea
              placeholder="Текстовый ответ (необязательно, если есть файл)"
              value={submitText}
              onChange={(e) => setSubmitText(e.target.value)}
              rows={4}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Файл работы (PDF, Word, фото… до 8 МБ)
              </label>
              <input
                type="file"
                className="mt-1 w-full text-sm"
                onChange={(e) => setSubmitFile(e.target.files?.[0] || null)}
              />
              {submitFile && (
                <p className="mt-1 text-xs text-slate-500">{submitFile.name}</p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSubmitHwId(null)}
                className="flex-1 rounded-lg border border-slate-200 py-2 text-sm"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={submitBusy}
                onClick={submitHomework}
                className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {submitBusy ? "Отправка…" : "Сдать"}
              </button>
            </div>
          </div>
        </div>
      )}

      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">Блоки на главной</h3>
            <p className="mt-1 text-sm text-slate-500">
              Включите нужные разделы и меняйте порядок стрелками. Настройки
              сохраняются в этом браузере.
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
              type="button"
              onClick={() => {
                saveBlocks(DEFAULT_BLOCKS);
              }}
              className="mt-3 w-full rounded-lg border border-slate-200 py-2 text-sm text-slate-600 hover:bg-slate-50"
            >
              Сбросить по умолчанию
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="mt-2 w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              Готово
            </button>
          </div>
        </div>
      )}
    </div>
  );
}