"use client";

import { apiFetch } from "@/lib/auth";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Room = {
  id: string;
  name: string;
  capacity: number;
  location?: string;
  equipment: string[];
  active: boolean;
};

type StudentApp = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  subject: string;
  format: string;
  durationMin: number;
  frequencyPerWeek: number;
  goals?: string;
  status: string;
  studentId?: string;
  createdAt: string;
};

type TutorApp = {
  id: string;
  name: string;
  email: string;
  subjects: string[];
  bio?: string;
  status: string;
  rate?: number;
  createdAt: string;
};

type Overview = {
  students: number;
  activeStudents: number;
  leadsNew: number;
  lessonsPlanned: number;
  homeworksOpen: number;
  messages: number;
  packagesLow: number;
};

export default function AdminPage() {
  const [tab, setTab] = useState<"overview" | "students" | "tutors" | "rooms" | "logs" | "landing" | "invites">("overview");
  const [logs, setLogs] = useState<any[]>([]);
  const [schoolMeta, setSchoolMeta] = useState<{ id: string; name: string; slug: string } | null>(null);
  const [landingForm, setLandingForm] = useState({
    enabled: true,
    slug: "demo",
    name: "",
    headline: "",
    subheadline: "",
    about: "",
    subjects: "",
    benefits: "",
    ctaText: "Оставить заявку",
    phone: "",
    email: "",
    telegram: "",
    primaryColor: "#2563eb",
    coverEmoji: "📚",
  });
  const [landingMsg, setLandingMsg] = useState("");
  const [inviteList, setInviteList] = useState<any[]>([]);
  const [inviteForm, setInviteForm] = useState({
    role: "teacher",
    email: "",
    expiresDays: "7",
    maxUses: "1",
  });
  const [inviteMsg, setInviteMsg] = useState("");
  const [lastJoinPath, setLastJoinPath] = useState("");
  const [studentApps, setStudentApps] = useState<StudentApp[]>([]);
  const [tutorApps, setTutorApps] = useState<TutorApp[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [roomForm, setRoomForm] = useState({
    name: "",
    capacity: "4",
    location: "",
    equipment: "",
  });
  const [rate, setRate] = useState("1500");
  const [lastSync, setLastSync] = useState<string>("");

  const load = useCallback(async () => {
    const [apps, roomsData, students, leads, lessons, materials, payments, messages] =
      await Promise.all([
        apiFetch("/api/applications").then((r) => r.json()),
        apiFetch("/api/rooms").then((r) => r.json()),
        apiFetch("/api/students").then((r) => r.json()),
        apiFetch("/api/leads").then((r) => r.json()),
        apiFetch("/api/lessons").then((r) => r.json()),
        apiFetch("/api/materials").then((r) => r.json()),
        apiFetch("/api/payments").then((r) => r.json()),
        apiFetch("/api/messages").then((r) => r.json()),
      ]);
    setStudentApps(apps.students || []);
    setTutorApps(apps.tutors || []);
    setRooms(roomsData || []);
    const pkgs = payments.packages || [];
    setOverview({
      students: (students || []).length,
      activeStudents: (students || []).filter((s: { status: string }) => s.status === "active")
        .length,
      leadsNew: (leads || []).filter((l: { status: string }) => l.status === "new").length,
      lessonsPlanned: (lessons || []).filter((l: { status: string }) => l.status === "planned")
        .length,
      homeworksOpen: (materials.homeworks || []).filter(
        (h: { status: string }) => h.status === "assigned" || h.status === "submitted"
      ).length,
      messages: (messages.messages || []).length,
      packagesLow: pkgs.filter((p: { lessonsLeft: number }) => p.lessonsLeft <= 2).length,
    });
    setLastSync(new Date().toLocaleTimeString("ru-RU"));
    apiFetch("/api/invites")
      .then((r) => r.json())
      .then((d) => setInviteList(Array.isArray(d) ? d : []))
      .catch(() => {});
    apiFetch("/api/activity")
      .then((r) => r.json())
      .then((d) => setLogs(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  async function approveStudent(id: string) {
    await apiFetch("/api/applications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "approved" }),
    });
    load();
  }

  async function rejectStudent(id: string) {
    await apiFetch("/api/applications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "rejected" }),
    });
    load();
  }

  async function approveTutor(id: string) {
    await apiFetch("/api/applications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "tutor",
        id,
        status: "approved",
        rate: Number(rate) || 0,
      }),
    });
    load();
  }

  async function rejectTutor(id: string) {
    await apiFetch("/api/applications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "tutor", id, status: "rejected" }),
    });
    load();
  }

  async function addRoom(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: roomForm.name,
        capacity: Number(roomForm.capacity),
        location: roomForm.location,
        equipment: roomForm.equipment
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    setRoomForm({ name: "", capacity: "4", location: "", equipment: "" });
    load();
  }

  async function toggleRoom(id: string, active: boolean) {
    await apiFetch("/api/rooms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, active: !active }),
    });
    load();
  }


  async function createInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteMsg("");
    const res = await apiFetch("/api/invites", {
      method: "POST",
      body: JSON.stringify({
        role: inviteForm.role,
        email: inviteForm.email || undefined,
        expiresDays: Number(inviteForm.expiresDays) || 7,
        maxUses: Number(inviteForm.maxUses) || 1,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setInviteMsg(data.error || "Ошибка");
      return;
    }
    setLastJoinPath(data.joinPath || `/join?token=${data.token}`);
    setInviteMsg("Ссылка создана");
    const list = await apiFetch("/api/invites").then((r) => r.json());
    setInviteList(Array.isArray(list) ? list : []);
  }

  async function saveLanding(e: React.FormEvent) {
    e.preventDefault();
    setLandingMsg("");
    const res = await apiFetch("/api/schools", {
      method: "PATCH",
      body: JSON.stringify({
        name: landingForm.name,
        slug: landingForm.slug,
        landing: {
          enabled: landingForm.enabled,
          headline: landingForm.headline,
          subheadline: landingForm.subheadline,
          about: landingForm.about,
          subjects: landingForm.subjects.split(",").map((s) => s.trim()).filter(Boolean),
          benefits: landingForm.benefits.split("\n").map((s) => s.trim()).filter(Boolean),
          ctaText: landingForm.ctaText,
          phone: landingForm.phone,
          email: landingForm.email,
          telegram: landingForm.telegram,
          primaryColor: landingForm.primaryColor,
          coverEmoji: landingForm.coverEmoji,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setLandingMsg(data.error || "Ошибка сохранения");
      return;
    }
    setSchoolMeta({ id: data.id, name: data.name, slug: data.slug });
    setLandingMsg("Сохранено. Публичная страница: /s/" + data.slug);
    load();
  }

  const tabs = [
    { id: "overview" as const, label: "Сводка" },
    { id: "students" as const, label: "Заявки учеников" },
    { id: "tutors" as const, label: "Заявки преподавателей" },
    { id: "rooms" as const, label: "Кабинеты" },
    { id: "logs" as const, label: "Журнал" },
    { id: "landing" as const, label: "Лендинг" },
    { id: "invites" as const, label: "Инвайты" },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Панель администратора</h1>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          {lastSync && <span>обновлено {lastSync}</span>}
          <button
            type="button"
            onClick={() => load()}
            className="rounded border border-slate-200 px-2 py-1 hover:bg-slate-50"
          >
            Обновить
          </button>
        </div>
      </div>
      <p className="mb-6 text-sm text-slate-500">
        Модерация заявок, кабинеты и сводка по разделам платформы (автообновление 10 с)
      </p>

      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              tab === t.id
                ? "bg-blue-600 text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && overview && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Учеников", value: overview.students, href: "/dashboard/students" },
            { label: "Активных", value: overview.activeStudents, href: "/dashboard/students" },
            { label: "Новых заявок (лиды)", value: overview.leadsNew, href: "/dashboard/leads" },
            {
              label: "Занятий запланировано",
              value: overview.lessonsPlanned,
              href: "/dashboard/schedule",
            },
            {
              label: "Открытых ДЗ",
              value: overview.homeworksOpen,
              href: "/dashboard/materials",
            },
            { label: "Сообщений в чатах", value: overview.messages, href: "/dashboard/chats" },
            {
              label: "Абонементы ≤2 урока",
              value: overview.packagesLow,
              href: "/dashboard/finance",
            },
            {
              label: "Заявки анкет",
              value: studentApps.filter((a) => a.status === "new").length,
              href: "#",
              onClick: () => setTab("students"),
            },
          ].map((s) =>
            s.onClick ? (
              <button
                key={s.label}
                type="button"
                onClick={s.onClick}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-blue-200"
              >
                <div className="text-2xl font-bold text-slate-900">{s.value}</div>
                <div className="mt-1 text-sm text-slate-500">{s.label}</div>
              </button>
            ) : (
              <Link
                key={s.label}
                href={s.href}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-blue-200"
              >
                <div className="text-2xl font-bold text-slate-900">{s.value}</div>
                <div className="mt-1 text-sm text-slate-500">{s.label}</div>
              </Link>
            )
          )}
        </div>
      )}

      {tab === "students" && (
        <div className="space-y-3">
          {studentApps.length === 0 && (
            <p className="py-10 text-center text-slate-400">Нет заявок учеников</p>
          )}
          {studentApps.map((a) => (
            <div
              key={a.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900">
                    {a.name}{" "}
                    <span className="text-xs font-normal text-slate-400">· {a.status}</span>
                  </div>
                  <div className="mt-1 text-sm text-slate-500">
                    {a.phone}
                    {a.email ? ` · ${a.email}` : ""}
                  </div>
                  <div className="mt-1 text-sm text-blue-600">
                    {a.subject} · {a.format} · {a.durationMin} мин · {a.frequencyPerWeek}×/нед
                  </div>
                  {a.goals && <p className="mt-2 text-sm text-slate-600">{a.goals}</p>}
                  {a.studentId && (
                    <p className="mt-1 text-xs text-emerald-600">Импортирован: {a.studentId}</p>
                  )}
                </div>
                {(a.status === "new" || a.status === "approved") && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => approveStudent(a.id)}
                      className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                    >
                      Принять → ученик
                    </button>
                    <button
                      onClick={() => rejectStudent(a.id)}
                      className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100"
                    >
                      Отклонить
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "tutors" && (
        <div className="space-y-3">
          <div className="mb-2 flex items-center gap-2 text-sm text-slate-600">
            <span>Ставка при апруве (₽/час):</span>
            <input
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className="w-24 rounded border border-slate-200 px-2 py-1"
            />
          </div>
          {tutorApps.length === 0 && (
            <p className="py-10 text-center text-slate-400">Нет заявок преподавателей</p>
          )}
          {tutorApps.map((a) => (
            <div
              key={a.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900">
                    {a.name}{" "}
                    <span className="text-xs font-normal text-slate-400">· {a.status}</span>
                  </div>
                  <div className="mt-1 text-sm text-slate-500">{a.email}</div>
                  <div className="mt-1 text-sm text-blue-600">
                    {(a.subjects || []).join(", ") || "—"}
                  </div>
                  {a.bio && <p className="mt-2 text-sm text-slate-600">{a.bio}</p>}
                  {a.rate != null && (
                    <p className="mt-1 text-xs text-slate-500">Ставка: {a.rate} ₽</p>
                  )}
                </div>
                {a.status === "pending" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => approveTutor(a.id)}
                      className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                    >
                      Принять
                    </button>
                    <button
                      onClick={() => rejectTutor(a.id)}
                      className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100"
                    >
                      Отклонить
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "invites" && (
        <div className="space-y-4">
          <form onSubmit={createInvite} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Пригласительные ссылки</h2>
            <p className="mt-1 text-sm text-slate-500">
              Репетитор / ученик / родитель регистрируются по ссылке и попадают в вашу школу.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <select
                value={inviteForm.role}
                onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="teacher">Преподаватель</option>
                <option value="student">Ученик</option>
                <option value="parent">Родитель</option>
              </select>
              <input
                placeholder="Email (необяз.)"
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                max={30}
                value={inviteForm.expiresDays}
                onChange={(e) => setInviteForm({ ...inviteForm, expiresDays: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                title="Срок дней"
              />
              <button type="submit" className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white">
                Создать ссылку
              </button>
            </div>
            {inviteMsg && <p className="mt-2 text-sm text-emerald-700">{inviteMsg}</p>}
            {lastJoinPath && (
              <div className="mt-2 break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
                {typeof window !== "undefined" ? window.location.origin : ""}
                {lastJoinPath}
              </div>
            )}
          </form>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2">Роль</th>
                  <th className="px-3 py-2">Использования</th>
                  <th className="px-3 py-2">До</th>
                  <th className="px-3 py-2">Ссылка</th>
                </tr>
              </thead>
              <tbody>
                {inviteList.map((i) => (
                  <tr key={i.id} className="border-b border-slate-50">
                    <td className="px-3 py-2">{i.role}</td>
                    <td className="px-3 py-2">
                      {i.usedCount}/{i.maxUses}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-500">
                      {new Date(i.expiresAt).toLocaleDateString("ru-RU")}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">
                      /join?token={i.token.slice(0, 12)}…
                    </td>
                  </tr>
                ))}
                {inviteList.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                      Пока нет ссылок
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "landing" && (
        <form onSubmit={saveLanding} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Лендинг центра</h2>
              <p className="text-sm text-slate-500">
                Публичная страница для учеников на этом же домене. Позже можно вынести на отдельный сайт.
              </p>
            </div>
            {schoolMeta && (
              <a
                href={`/s/${schoolMeta.slug}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-100"
              >
                Открыть /s/{schoolMeta.slug} ↗
              </a>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={landingForm.enabled}
              onChange={(e) => setLandingForm({ ...landingForm, enabled: e.target.checked })}
            />
            Лендинг включён
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs text-slate-500">Название центра</label>
              <input
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={landingForm.name}
                onChange={(e) => setLandingForm({ ...landingForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Адрес (slug) → /s/…</label>
              <input
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
                value={landingForm.slug}
                onChange={(e) => setLandingForm({ ...landingForm, slug: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-500">Заголовок</label>
            <input
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={landingForm.headline}
              onChange={(e) => setLandingForm({ ...landingForm, headline: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs text-slate-500">Подзаголовок</label>
            <input
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={landingForm.subheadline}
              onChange={(e) => setLandingForm({ ...landingForm, subheadline: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs text-slate-500">О центре</label>
            <textarea
              rows={4}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={landingForm.about}
              onChange={(e) => setLandingForm({ ...landingForm, about: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs text-slate-500">Предметы (через запятую)</label>
            <input
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={landingForm.subjects}
              onChange={(e) => setLandingForm({ ...landingForm, subjects: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs text-slate-500">Преимущества (каждое с новой строки)</label>
            <textarea
              rows={4}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={landingForm.benefits}
              onChange={(e) => setLandingForm({ ...landingForm, benefits: e.target.value })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs text-slate-500">Текст кнопки</label>
              <input
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={landingForm.ctaText}
                onChange={(e) => setLandingForm({ ...landingForm, ctaText: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Цвет акцента</label>
              <input
                type="color"
                className="mt-1 h-10 w-full rounded-lg border border-slate-200"
                value={landingForm.primaryColor}
                onChange={(e) => setLandingForm({ ...landingForm, primaryColor: e.target.value })}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              placeholder="Телефон"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={landingForm.phone}
              onChange={(e) => setLandingForm({ ...landingForm, phone: e.target.value })}
            />
            <input
              placeholder="Email"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={landingForm.email}
              onChange={(e) => setLandingForm({ ...landingForm, email: e.target.value })}
            />
            <input
              placeholder="Telegram"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={landingForm.telegram}
              onChange={(e) => setLandingForm({ ...landingForm, telegram: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs text-slate-500">Эмодзи / логотип-символ</label>
            <input
              className="mt-1 w-24 rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={landingForm.coverEmoji}
              onChange={(e) => setLandingForm({ ...landingForm, coverEmoji: e.target.value })}
            />
          </div>
          {landingMsg && (
            <p className={`text-sm ${landingMsg.includes("Сохранено") ? "text-emerald-600" : "text-red-600"}`}>
              {landingMsg}
            </p>
          )}
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Сохранить лендинг
          </button>
        </form>
      )}

      {tab === "logs" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">
            Журнал действий · кто · что · когда
          </div>
          <ul className="max-h-[28rem] divide-y divide-slate-50 overflow-y-auto text-sm">
            {logs.length === 0 && (
              <li className="px-4 py-8 text-center text-slate-400">Пока нет записей</li>
            )}
            {logs.map((l) => (
              <li key={l.id} className="px-4 py-2.5">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-medium text-slate-900">{l.actorName || l.actorId}</span>
                  <span className="text-slate-500">{l.action}</span>
                  <span className="text-xs text-slate-400">
                    {l.entityType}/{l.entityId}
                  </span>
                  <span className="ml-auto text-xs text-slate-400">
                    {new Date(l.createdAt).toLocaleString("ru-RU")}
                  </span>
                </div>
                {l.meta && (
                  <div className="mt-0.5 text-xs text-slate-400">
                    {typeof l.meta === "object"
                      ? [l.meta.actorRole, l.meta.where, l.meta.subject, l.meta.studentId]
                          .filter(Boolean)
                          .join(" · ")
                      : ""}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "rooms" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-2">
            {rooms.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <div>
                  <div className="font-medium text-slate-900">
                    {r.name}{" "}
                    {!r.active && (
                      <span className="text-xs text-amber-600">неактивен</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">
                    {r.location || "—"} · вместимость {r.capacity}
                    {(r.equipment || []).length > 0 &&
                      ` · ${(r.equipment || []).join(", ")}`}
                  </div>
                </div>
                <button
                  onClick={() => toggleRoom(r.id, r.active)}
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  {r.active ? "Отключить" : "Включить"}
                </button>
              </div>
            ))}
            {rooms.length === 0 && (
              <p className="text-sm text-slate-400">Кабинетов пока нет</p>
            )}
          </div>
          <form
            onSubmit={addRoom}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="mb-3 font-semibold text-slate-900">Новый кабинет</h2>
            <div className="space-y-3 text-sm">
              <input
                required
                placeholder="Название"
                value={roomForm.name}
                onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
              <input
                placeholder="Локация"
                value={roomForm.location}
                onChange={(e) => setRoomForm({ ...roomForm, location: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
              <input
                type="number"
                placeholder="Вместимость"
                value={roomForm.capacity}
                onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
              <input
                placeholder="Оборудование через запятую"
                value={roomForm.equipment}
                onChange={(e) => setRoomForm({ ...roomForm, equipment: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-blue-600 py-2 font-medium text-white hover:bg-blue-700"
              >
                Добавить
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
