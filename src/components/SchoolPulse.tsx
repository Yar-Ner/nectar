"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/auth";

type Pulse = {
  generatedAt: string;
  kpis: {
    students: number;
    plannedWeek: number;
    completedWeek: number;
    noShowWeek: number;
    risks: number;
    liveRooms: number;
    unread: number;
  };
  risks: Array<{
    studentId: string;
    name: string;
    level: "high" | "medium";
    reasons: string[];
  }>;
  live: Array<{
    lessonId: string;
    subject: string;
    studentName: string;
    people: string[];
  }>;
  heat: number[][];
  freeSlots: string[];
};

const WD = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export default function SchoolPulse() {
  const [data, setData] = useState<Pulse | null>(null);
  const [err, setErr] = useState("");

  function load() {
    apiFetch("/api/pulse")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Ошибка");
        setData(j);
        setErr("");
      })
      .catch((e) => setErr(e.message));
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 12000);
    return () => clearInterval(t);
  }, []);

  if (err) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Пульс: {err}
      </div>
    );
  }
  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-400">
        Загрузка пульса школы…
      </div>
    );
  }

  const maxHeat = Math.max(1, ...data.heat.flat());

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-800 to-blue-900 text-white shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3">
        <div>
          <h2 className="text-base font-bold tracking-tight">Пульс школы</h2>
          <p className="text-[11px] text-slate-300">
            Живые метрики · риски · свободные слоты · обновление каждые 12 с
          </p>
        </div>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">
          {new Date(data.generatedAt).toLocaleTimeString("ru-RU")}
        </span>
      </div>

      <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Ученики", value: data.kpis.students, tone: "text-white" },
          { label: "Уроки (7 дн)", value: data.kpis.plannedWeek, tone: "text-sky-300" },
          { label: "Проведено", value: data.kpis.completedWeek, tone: "text-emerald-300" },
          {
            label: "Риски",
            value: data.kpis.risks,
            tone: data.kpis.risks ? "text-amber-300" : "text-slate-300",
          },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10"
          >
            <div className="text-[11px] uppercase tracking-wide text-slate-400">
              {k.label}
            </div>
            <div className={`mt-1 text-2xl font-bold tabular-nums ${k.tone}`}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 px-4 pb-4 lg:grid-cols-3">
        {/* Live rooms */}
        <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Сейчас в эфире ({data.live.length})
          </div>
          {data.live.length === 0 && (
            <p className="text-xs text-slate-400">Нет активных комнат занятия</p>
          )}
          <ul className="space-y-2">
            {data.live.map((l) => (
              <li key={l.lessonId}>
                <Link
                  href={`/dashboard/classroom/${l.lessonId}`}
                  className="block rounded-lg bg-emerald-500/10 px-3 py-2 text-xs hover:bg-emerald-500/20"
                >
                  <div className="font-medium text-emerald-200">
                    {l.subject} · {l.studentName}
                  </div>
                  <div className="text-slate-400">{l.people.join(", ")}</div>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Risks */}
        <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
          <div className="mb-2 text-sm font-semibold">Зона внимания</div>
          {data.risks.length === 0 && (
            <p className="text-xs text-slate-400">Рисков не видно — отлично</p>
          )}
          <ul className="space-y-2">
            {data.risks.map((r) => (
              <li
                key={r.studentId}
                className={`rounded-lg px-3 py-2 text-xs ${
                  r.level === "high"
                    ? "bg-amber-500/15 text-amber-100"
                    : "bg-white/5 text-slate-200"
                }`}
              >
                <div className="font-medium">{r.name}</div>
                <div className="text-[11px] opacity-80">{r.reasons.join(" · ")}</div>
              </li>
            ))}
          </ul>
        </div>

        {/* Free + heat */}
        <div className="space-y-3">
          <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
            <div className="mb-2 text-sm font-semibold">Свободные слоты</div>
            {data.freeSlots.length === 0 ? (
              <p className="text-xs text-slate-400">Ближайшие дни плотные</p>
            ) : (
              <ul className="space-y-1 text-xs text-sky-200">
                {data.freeSlots.map((s) => (
                  <li key={s}>○ {s}</li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
            <div className="mb-2 text-sm font-semibold">Нагрузка по часам</div>
            <div className="overflow-x-auto">
              <div
                className="grid gap-0.5"
                style={{ gridTemplateColumns: `28px repeat(13, minmax(0, 1fr))` }}
              >
                <div />
                {Array.from({ length: 13 }, (_, i) => (
                  <div
                    key={i}
                    className="text-center text-[8px] text-slate-500"
                  >
                    {i + 8}
                  </div>
                ))}
                {data.heat.map((row, wi) => (
                  <Fragment key={wi}>
                    <div className="text-[9px] leading-4 text-slate-400">
                      {WD[wi]}
                    </div>
                    {row.map((v, hi) => {
                      const intensity = v / maxHeat;
                      return (
                        <div
                          key={`${wi}-${hi}`}
                          title={`${WD[wi]} ${hi + 8}:00 — ${v}`}
                          className="h-3 rounded-sm"
                          style={{
                            background: `rgba(56, 189, 248, ${0.08 + intensity * 0.85})`,
                          }}
                        />
                      );
                    })}
                  </Fragment>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
