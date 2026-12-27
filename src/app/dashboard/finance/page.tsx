"use client";

import { apiFetch } from "@/lib/auth";

import { useEffect, useState } from "react";
import { formatDate, formatMoney } from "@/lib/utils";
import type { Payment, Package, Student } from "@/lib/types";

export default function FinancePage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    studentId: "", lessonsTotal: "8", amount: "", method: "Перевод", validUntil: "",
  });

  function load() {
    Promise.all([
      apiFetch("/api/payments").then((r) => r.json()),
      apiFetch("/api/students").then((r) => r.json()),
    ]).then(([data, s]) => {
      setPayments(data.payments);
      setPackages(data.packages);
      setStudents(s);
    });
  }
  useEffect(() => { load(); }, []);

  function studentName(id: string) {
    return students.find((s) => s.id === id)?.fullName || "—";
  }

  const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);
  const lowPackages = packages.filter((p) => p.lessonsLeft <= 2);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "package",
        studentId: form.studentId,
        lessonsTotal: parseInt(form.lessonsTotal),
        amount: parseInt(form.amount) || 0,
        method: form.method,
        validUntil: form.validUntil || undefined,
      }),
    });
    setShowForm(false);
    setForm({ studentId: "", lessonsTotal: "8", amount: "", method: "Перевод", validUntil: "" });
    load();
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Финансы</h1>
        <button
          onClick={() => setShowForm(true)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          + Абонемент / Оплата
        </button>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-sm text-slate-500">Всего получено</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">{formatMoney(totalRevenue)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-sm text-slate-500">Активных абонементов</div>
          <div className="mt-1 text-2xl font-bold text-blue-600">
            {packages.filter((p) => p.lessonsLeft > 0).length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-sm text-slate-500">Мало занятий (≤2)</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">{lowPackages.length}</div>
        </div>
      </div>

      {lowPackages.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <h3 className="text-sm font-semibold text-amber-800">⚠ Заканчиваются абонементы</h3>
          <ul className="mt-2 space-y-1">
            {lowPackages.map((p) => (
              <li key={p.id} className="text-sm text-amber-700">
                {studentName(p.studentId)} — осталось {p.lessonsLeft} из {p.lessonsTotal}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 font-semibold text-slate-900">Абонементы</h2>
          <div className="space-y-2">
            {packages.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="font-medium text-slate-900">{studentName(p.studentId)}</div>
                  <div className={`text-sm font-bold ${p.lessonsLeft <= 2 ? "text-amber-600" : "text-slate-700"}`}>
                    {p.lessonsLeft} / {p.lessonsTotal}
                  </div>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${p.lessonsLeft <= 2 ? "bg-amber-400" : "bg-blue-500"}`}
                    style={{ width: `${(p.lessonsLeft / p.lessonsTotal) * 100}%` }}
                  />
                </div>
                {p.validUntil && (
                  <div className="mt-1 text-xs text-slate-400">до {formatDate(p.validUntil)}</div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="mb-3 font-semibold text-slate-900">Платежи</h2>
          <div className="space-y-2">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <div>
                  <div className="font-medium text-slate-900">{studentName(p.studentId)}</div>
                  <div className="text-xs text-slate-400">
                    {formatDate(p.paidAt)} · {p.method}
                    {p.comment && ` · ${p.comment}`}
                  </div>
                </div>
                <div className="font-bold text-emerald-600">{formatMoney(p.amount, p.currency)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <form onSubmit={handleCreate} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold">Новый абонемент</h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600">Ученик *</label>
                <select required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                  <option value="">Выберите</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600">Кол-во занятий</label>
                  <input type="number" value={form.lessonsTotal} onChange={(e) => setForm({ ...form, lessonsTotal: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600">Сумма (₽)</label>
                  <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Способ оплаты</label>
                <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                  <option>Перевод</option>
                  <option>Наличные</option>
                  <option>Карта</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Действует до</label>
                <input type="date" value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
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
