"use client";

import { apiFetch } from "@/lib/auth";

import { useEffect, useState } from "react";
import { statusLabels, statusColors, formatDateTime } from "@/lib/utils";
import type { Lead } from "@/lib/types";

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);

  function load() {
    apiFetch("/api/leads").then((r) => r.json()).then(setLeads);
  }
  useEffect(() => { load(); }, []);

  async function updateStatus(id: string, status: string) {
    await apiFetch("/api/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
  }

  async function convertToStudent(lead: Lead) {
    await apiFetch("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: lead.name,
        phone: lead.phone,
        email: lead.email,
        subjects: lead.subject ? [lead.subject] : [],
        source: "Заявка с сайта",
        notes: lead.about,
        leadId: lead.id,
      }),
    });
    load();
    alert(lead.name + " добавлен(а) в ученики");
  }

  return (
    <div className="p-6 lg:p-8">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Заявки</h1>
      <div className="space-y-3">
        {leads.length === 0 && (
          <p className="py-12 text-center text-slate-400">Заявок пока нет</p>
        )}
        {leads.map((l) => (
          <div key={l.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-slate-900">{l.name}</h3>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[l.status]}`}>
                    {statusLabels[l.status]}
                  </span>
                </div>
                <div className="mt-1 text-sm text-slate-500">
                  {l.phone}{l.email ? " · " + l.email : ""}
                </div>
                {l.subject && <div className="mt-1 text-sm text-blue-600">{l.subject}</div>}
                {l.about && <p className="mt-2 text-sm text-slate-600">{l.about}</p>}
                <div className="mt-2 text-xs text-slate-400">{formatDateTime(l.createdAt)}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                {l.status === "new" && (
                  <button
                    onClick={() => updateStatus(l.id, "in_progress")}
                    className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-100"
                  >
                    В работу
                  </button>
                )}
                {(l.status === "new" || l.status === "in_progress") && (
                  <>
                    <button
                      onClick={() => convertToStudent(l)}
                      className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                    >
                      → В ученики
                    </button>
                    <button
                      onClick={() => updateStatus(l.id, "rejected")}
                      className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100"
                    >
                      Отказ
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
