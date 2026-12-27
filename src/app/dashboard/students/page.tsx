"use client";

import { apiFetch } from "@/lib/auth";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { statusLabels, statusColors, formatDate } from "@/lib/utils";
import type { Student } from "@/lib/types";

export default function StudentsPage() {
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<Student | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    grade: "",
    subjects: "",
    notes: "",
    status: "active",
  });

  function load() {
    apiFetch("/api/students")
      .then((r) => r.json())
      .then(setStudents);
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = students.filter((s) => {
    if (filter !== "all" && s.status !== filter) return false;
    if (search && !s.fullName.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        subjects: form.subjects
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    setShowForm(false);
    setForm({
      fullName: "",
      phone: "",
      email: "",
      grade: "",
      subjects: "",
      notes: "",
      status: "active",
    });
    load();
  }

  async function updateStatus(id: string, status: string) {
    await apiFetch("/api/students", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
    if (selected?.id === id) setSelected({ ...selected, status: status as Student["status"] });
  }

  async function saveNotes() {
    if (!selected) return;
    const res = await apiFetch("/api/students", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: selected.id, notes: editNotes }),
    });
    const updated = await res.json();
    setSelected(updated);
    load();
  }

  async function openChat(studentId: string) {
    await apiFetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId,
        body: "Здравствуйте!",
        senderId: "tutor-1",
        senderRole: "tutor",
      }),
    });
    router.push("/dashboard/chats");
  }

  return (
    <div className="flex h-[calc(100vh-3rem)] lg:h-screen">
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Ученики</h1>
            <p className="text-sm text-slate-500">{students.length} всего</p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + Добавить
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-white px-4 py-3 sm:px-6">
          <input
            type="text"
            placeholder="Поиск..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
          <div className="flex flex-wrap gap-1">
            {["all", "active", "paused", "archived"].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  filter === f ? "bg-blue-100 text-blue-700" : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                {f === "all" ? "Все" : statusLabels[f]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium sm:px-6">Имя</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Контакты</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Класс</th>
                <th className="hidden px-4 py-3 font-medium lg:table-cell">Предметы</th>
                <th className="px-4 py-3 font-medium">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => {
                    setSelected(s);
                    setEditNotes(s.notes || "");
                  }}
                  className={`cursor-pointer hover:bg-blue-50/50 ${
                    selected?.id === s.id ? "bg-blue-50" : ""
                  }`}
                >
                  <td className="px-4 py-3 font-medium text-slate-900 sm:px-6">{s.fullName}</td>
                  <td className="hidden px-4 py-3 text-slate-500 sm:table-cell">
                    {s.phone || s.email || "—"}
                  </td>
                  <td className="hidden px-4 py-3 text-slate-500 md:table-cell">
                    {s.grade || "—"}
                  </td>
                  <td className="hidden px-4 py-3 text-slate-500 lg:table-cell">
                    {s.subjects.join(", ") || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[s.status]}`}
                    >
                      {statusLabels[s.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="absolute inset-y-0 right-0 z-20 w-full max-w-sm overflow-auto border-l border-slate-200 bg-white p-5 shadow-xl sm:relative sm:max-w-xs sm:shadow-none lg:w-80 lg:max-w-none">
          <div className="mb-4 flex items-start justify-between">
            <h2 className="text-lg font-bold text-slate-900">{selected.fullName}</h2>
            <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600">
              ✕
            </button>
          </div>
          <div className="space-y-3 text-sm">
            <div>
              <span className="text-slate-400">Телефон:</span> {selected.phone || "—"}
            </div>
            <div>
              <span className="text-slate-400">Email:</span> {selected.email || "—"}
            </div>
            <div>
              <span className="text-slate-400">Класс:</span> {selected.grade || "—"}
            </div>
            <div>
              <span className="text-slate-400">Предметы:</span>{" "}
              {selected.subjects.join(", ") || "—"}
            </div>
            <div>
              <span className="text-slate-400">Источник:</span> {selected.source || "—"}
            </div>
            <div>
              <span className="text-slate-400">С:</span> {formatDate(selected.createdAt)}
            </div>
            {selected.parentName && (
              <div>
                <span className="text-slate-400">Родитель:</span> {selected.parentName}{" "}
                {selected.parentPhone}
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-slate-500">Заметки</label>
              <textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                onClick={saveNotes}
                className="mt-1 text-xs font-medium text-blue-600 hover:underline"
              >
                Сохранить заметки
              </button>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {(["active", "paused", "archived"] as const).map((st) => (
              <button
                key={st}
                onClick={() => updateStatus(selected.id, st)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  selected.status === st
                    ? statusColors[st]
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
              >
                {statusLabels[st]}
              </button>
            ))}
          </div>
          <button
            onClick={() => openChat(selected.id)}
            className="mt-4 w-full rounded-lg bg-blue-50 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100"
          >
            💬 Написать в чат
          </button>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 className="mb-4 text-lg font-bold">Новый ученик</h2>
            <div className="space-y-3">
              {[
                { key: "fullName", label: "ФИО *", req: true },
                { key: "phone", label: "Телефон" },
                { key: "email", label: "Email" },
                { key: "grade", label: "Класс" },
                { key: "subjects", label: "Предметы (через запятую)" },
              ].map((f) => (
                <div key={f.key}>
                  <label className="text-xs font-medium text-slate-600">{f.label}</label>
                  <input
                    required={f.req}
                    value={(form as Record<string, string>)[f.key]}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              ))}
              <div>
                <label className="text-xs font-medium text-slate-600">Заметки</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 rounded-lg border border-slate-200 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
