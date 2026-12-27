"use client";

import { useEffect, useState } from "react";
import { formatDate, statusLabels, statusColors } from "@/lib/utils";
import type { Material, Homework, Student } from "@/lib/types";

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [tab, setTab] = useState<"materials" | "homework">("materials");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", studentId: "", dueAt: "" });

  function load() {
    Promise.all([
      fetch("/api/materials").then((r) => r.json()),
      fetch("/api/students").then((r) => r.json()),
    ]).then(([data, s]) => {
      setMaterials(data.materials);
      setHomeworks(data.homeworks);
      setStudents(s);
    });
  }
  useEffect(() => { load(); }, []);

  function studentName(id: string) {
    return students.find((s) => s.id === id)?.fullName || "—";
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (tab === "homework") {
      await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "homework",
          title: form.title,
          description: form.description,
          studentId: form.studentId,
          dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : undefined,
        }),
      });
    } else {
      await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          studentIds: form.studentId ? [form.studentId] : [],
        }),
      });
    }
    setShowForm(false);
    setForm({ title: "", description: "", studentId: "", dueAt: "" });
    load();
  }

  async function reviewHw(id: string) {
    await fetch("/api/materials", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "homework", id, status: "reviewed", feedback: "Принято" }),
    });
    load();
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Материалы и ДЗ</h1>
          <div className="mt-2 flex gap-2">
            <button
              onClick={() => setTab("materials")}
              className={`rounded-full px-3 py-1 text-sm font-medium ${tab === "materials" ? "bg-blue-100 text-blue-700" : "text-slate-500"}`}
            >
              Материалы
            </button>
            <button
              onClick={() => setTab("homework")}
              className={`rounded-full px-3 py-1 text-sm font-medium ${tab === "homework" ? "bg-blue-100 text-blue-700" : "text-slate-500"}`}
            >
              Домашние задания
            </button>
          </div>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          + Добавить
        </button>
      </div>

      {tab === "materials" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {materials.map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-semibold text-slate-900">{m.title}</h3>
              {m.description && <p className="mt-1 text-sm text-slate-500">{m.description}</p>}
              <div className="mt-3 text-xs text-slate-400">
                {m.studentIds.length > 0
                  ? m.studentIds.map(studentName).join(", ")
                  : "Для всех"}
                {" · "}{formatDate(m.createdAt)}
              </div>
            </div>
          ))}
          {materials.length === 0 && <p className="col-span-full py-12 text-center text-slate-400">Нет материалов</p>}
        </div>
      )}

      {tab === "homework" && (
        <div className="space-y-3">
          {homeworks.map((h) => (
            <div key={h.id} className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-slate-900">{h.title}</h3>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[h.status]}`}>
                    {statusLabels[h.status]}
                  </span>
                </div>
                <div className="mt-1 text-sm text-slate-500">{studentName(h.studentId)}</div>
                {h.description && <p className="mt-1 text-sm text-slate-600">{h.description}</p>}
                {h.dueAt && <div className="mt-1 text-xs text-slate-400">Срок: {formatDate(h.dueAt)}</div>}
                {h.feedback && <div className="mt-2 text-sm text-emerald-600">Обратная связь: {h.feedback}</div>}
              </div>
              {h.status !== "reviewed" && (
                <button
                  onClick={() => reviewHw(h.id)}
                  className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                >
                  Принять
                </button>
              )}
            </div>
          ))}
          {homeworks.length === 0 && <p className="py-12 text-center text-slate-400">Нет заданий</p>}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <form onSubmit={handleCreate} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold">
              {tab === "homework" ? "Новое ДЗ" : "Новый материал"}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600">Название *</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Описание</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Ученик {tab === "homework" ? "*" : ""}</label>
                <select required={tab === "homework"} value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                  <option value="">{tab === "homework" ? "Выберите" : "Все ученики"}</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
                </select>
              </div>
              {tab === "homework" && (
                <div>
                  <label className="text-xs font-medium text-slate-600">Срок</label>
                  <input type="date" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                </div>
              )}
            </div>
            <div className="mt-5 flex gap-3">
              <button type="button" onClick={() => setShowForm(false)} className="flex-1 rounded-lg border border-slate-200 py-2 text-sm">Отмена</button>
              <button type="submit" className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-medium text-white">Сохранить</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
