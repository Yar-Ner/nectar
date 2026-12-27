"use client";

import { useEffect, useState } from "react";
import { formatDate, statusLabels, statusColors } from "@/lib/utils";
import { uploadFile } from "@/lib/upload";
import type { Material, Homework, Student } from "@/lib/types";

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [tab, setTab] = useState<"materials" | "homework">("materials");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    studentId: "",
    dueAt: "",
    forAll: true,
  });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [grade, setGrade] = useState("");

  function load() {
    Promise.all([
      fetch("/api/materials").then((r) => r.json()),
      fetch("/api/students").then((r) => r.json()),
    ]).then(([data, s]) => {
      setMaterials(data.materials || []);
      setHomeworks(data.homeworks || []);
      setStudents(s || []);
    });
  }

  useEffect(() => {
    load();
  }, []);

  function studentName(id: string) {
    return students.find((s) => s.id === id)?.fullName || "—";
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      let fileUrl: string | undefined;
      let fileName: string | undefined;
      if (file) {
        const up = await uploadFile(file);
        fileUrl = up.url;
        fileName = up.fileName;
      }

      if (tab === "homework") {
        if (!form.studentId) {
          alert("Выберите ученика");
          return;
        }
        await fetch("/api/materials", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "homework",
            title: form.title,
            description: form.description,
            studentId: form.studentId,
            dueAt: form.dueAt || undefined,
            assignmentFileUrl: fileUrl,
            assignmentFileName: fileName,
          }),
        });
      } else {
        await fetch("/api/materials", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: form.title,
            description: form.description,
            fileUrl,
            fileName,
            studentIds: form.forAll || !form.studentId ? [] : [form.studentId],
          }),
        });
      }
      setShowForm(false);
      setForm({ title: "", description: "", studentId: "", dueAt: "", forAll: true });
      setFile(null);
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  }

  async function review(id: string) {
    await fetch("/api/materials", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "homework",
        id,
        action: "review",
        feedback,
        grade,
      }),
    });
    setReviewId(null);
    setFeedback("");
    setGrade("");
    load();
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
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
              {m.fileUrl && (
                <a
                  href={m.fileUrl}
                  download={m.fileName || true}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline"
                >
                  📎 {m.fileName || "Скачать файл"}
                </a>
              )}
              <div className="mt-3 text-xs text-slate-400">
                {m.studentIds.length > 0
                  ? m.studentIds.map(studentName).join(", ")
                  : "Для всех"}
                {" · "}
                {formatDate(m.createdAt)}
              </div>
            </div>
          ))}
          {materials.length === 0 && (
            <p className="col-span-full py-12 text-center text-slate-400">Нет материалов</p>
          )}
        </div>
      )}

      {tab === "homework" && (
        <div className="space-y-3">
          {homeworks.map((h) => (
            <div
              key={h.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{h.title}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[h.status] || "bg-slate-100"}`}
                    >
                      {statusLabels[h.status] || h.status}
                    </span>
                  </div>
                  <div className="mt-1 text-sm text-slate-500">
                    {studentName(h.studentId)}
                    {h.dueAt ? ` · срок ${formatDate(h.dueAt)}` : ""}
                  </div>
                  {h.description && (
                    <p className="mt-2 text-sm text-slate-600">{h.description}</p>
                  )}
                  {h.assignmentFileUrl && (
                    <a
                      href={h.assignmentFileUrl}
                      download={h.assignmentFileName || true}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-sm text-blue-600 hover:underline"
                    >
                      📎 Задание: {h.assignmentFileName || "файл"}
                    </a>
                  )}
                  {h.submission && (
                    <p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm text-slate-700">
                      Ответ: {h.submission}
                    </p>
                  )}
                  {h.submissionFileUrl && (
                    <a
                      href={h.submissionFileUrl}
                      download={h.submissionFileName || true}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
                    >
                      ↓ Скачать работу: {h.submissionFileName || "файл"}
                    </a>
                  )}
                  {h.feedback && (
                    <p className="mt-2 text-sm text-blue-700">Фидбек: {h.feedback}</p>
                  )}
                  {h.grade && (
                    <p className="text-sm text-slate-600">Оценка: {h.grade}</p>
                  )}
                </div>
                {(h.status === "submitted" || h.status === "assigned") && (
                  <button
                    onClick={() => {
                      setReviewId(h.id);
                      setFeedback(h.feedback || "");
                      setGrade(h.grade || "");
                    }}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50"
                  >
                    Проверить
                  </button>
                )}
              </div>
            </div>
          ))}
          {homeworks.length === 0 && (
            <p className="py-12 text-center text-slate-400">Нет заданий</p>
          )}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={create}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-semibold">
              {tab === "homework" ? "Новое ДЗ" : "Новый материал"}
            </h3>
            <input
              required
              placeholder="Название"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              placeholder="Описание"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              rows={3}
            />
            {tab === "homework" ? (
              <>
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
                  type="date"
                  value={form.dueAt}
                  onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </>
            ) : (
              <>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.forAll}
                    onChange={(e) => setForm({ ...form, forAll: e.target.checked })}
                  />
                  Для всех учеников
                </label>
                {!form.forAll && (
                  <select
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
                )}
              </>
            )}
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Файл (PDF, Word, Excel, изображения… до 8 МБ)
              </label>
              <input
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="mt-1 w-full text-sm"
              />
              {file && (
                <p className="mt-1 text-xs text-slate-500">{file.name}</p>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 rounded-lg border border-slate-200 py-2 text-sm"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {busy ? "Загрузка…" : "Сохранить"}
              </button>
            </div>
          </form>
        </div>
      )}

      {reviewId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold">Проверка ДЗ</h3>
            {(() => {
              const h = homeworks.find((x) => x.id === reviewId);
              if (!h) return null;
              return (
                <div className="space-y-2 text-sm">
                  {h.submissionFileUrl && (
                    <a
                      href={h.submissionFileUrl}
                      download={h.submissionFileName || true}
                      className="inline-flex rounded-lg bg-emerald-50 px-3 py-2 font-medium text-emerald-800"
                    >
                      ↓ Скачать работу ученика
                    </a>
                  )}
                  {h.submission && (
                    <p className="rounded bg-slate-50 p-2">{h.submission}</p>
                  )}
                </div>
              );
            })()}
            <textarea
              placeholder="Комментарий / фидбек"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              rows={3}
            />
            <input
              placeholder="Оценка (необязательно)"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReviewId(null)}
                className="flex-1 rounded-lg border py-2 text-sm"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => review(reviewId)}
                className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-medium text-white"
              >
                Сохранить проверку
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
