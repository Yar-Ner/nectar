"use client";

import { useState, FormEvent } from "react";

const WEEKDAYS = [
  { id: 0, label: "Пн" },
  { id: 1, label: "Вт" },
  { id: 2, label: "Ср" },
  { id: 3, label: "Чт" },
  { id: 4, label: "Пт" },
  { id: 5, label: "Сб" },
  { id: 6, label: "Вс" },
];

type Props = {
  schoolId?: string;
  accent?: string;
  ctaText?: string;
};

export default function LeadForm({ schoolId, accent = "#2563eb", ctaText }: Props) {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [format, setFormat] = useState<"online" | "offline" | "hybrid">("online");
  const [durationMin, setDurationMin] = useState("60");
  const [frequency, setFrequency] = useState("1");
  const [subject, setSubject] = useState("");
  const [days, setDays] = useState<number[]>([0, 2, 4]);
  const [timeFrom, setTimeFrom] = useState("10:00");
  const [timeTo, setTimeTo] = useState("18:00");

  function toggleDay(id: number) {
    setDays((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    setErrorMsg("");

    const form = e.currentTarget;
    const formData = new FormData(form);

    if (days.length === 0) {
      setStatus("error");
      setErrorMsg("Выберите хотя бы один день недели");
      return;
    }

    const availability = days.map((weekday) => ({
      weekday,
      startHm: timeFrom,
      endHm: timeTo,
    }));

    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolId,
          name: formData.get("name"),
          phone: formData.get("phone"),
          email: formData.get("email"),
          subject: subject || formData.get("subject") || "Общий",
          goals: formData.get("about"),
          format,
          durationMin: Number(durationMin) || 60,
          frequencyPerWeek: Number(frequency) || 1,
          availability,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Ошибка отправки");
      }

      setStatus("success");
      form.reset();
      setSubject("");
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Что-то пошло не так");
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <div className="text-3xl">✅</div>
        <p className="mt-2 font-semibold text-emerald-900">Заявка отправлена!</p>
        <p className="mt-1 text-sm text-emerald-800">Мы свяжемся с вами в ближайшее время.</p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-4 text-sm text-emerald-700 underline"
        >
          Отправить ещё одну
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-lg font-bold text-slate-900">{ctaText || "Оставить заявку"}</h3>
      <input
        required
        name="name"
        placeholder="Имя"
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
      />
      <input
        required
        name="phone"
        placeholder="Телефон"
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
      />
      <input
        name="email"
        type="email"
        placeholder="Email (необязательно)"
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
      />
      <input
        name="subject"
        placeholder="Предмет"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
      />
      <textarea
        name="about"
        placeholder="Цели / комментарий"
        rows={2}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
      />
      <div className="grid grid-cols-3 gap-2">
        <select
          value={format}
          onChange={(e) => setFormat(e.target.value as any)}
          className="rounded-lg border border-slate-200 px-2 py-2 text-sm"
        >
          <option value="online">Онлайн</option>
          <option value="offline">Офлайн</option>
          <option value="hybrid">Гибрид</option>
        </select>
        <select
          value={durationMin}
          onChange={(e) => setDurationMin(e.target.value)}
          className="rounded-lg border border-slate-200 px-2 py-2 text-sm"
        >
          <option value="45">45 мин</option>
          <option value="60">60 мин</option>
          <option value="90">90 мин</option>
        </select>
        <select
          value={frequency}
          onChange={(e) => setFrequency(e.target.value)}
          className="rounded-lg border border-slate-200 px-2 py-2 text-sm"
        >
          <option value="1">1×/нед</option>
          <option value="2">2×/нед</option>
          <option value="3">3×/нед</option>
        </select>
      </div>
      <div>
        <div className="mb-1 text-xs text-slate-500">Удобные дни</div>
        <div className="flex flex-wrap gap-1">
          {WEEKDAYS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => toggleDay(d.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                days.includes(d.id) ? "text-white" : "bg-slate-100 text-slate-600"
              }`}
              style={days.includes(d.id) ? { background: accent } : undefined}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input
          type="time"
          value={timeFrom}
          onChange={(e) => setTimeFrom(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <input
          type="time"
          value={timeTo}
          onChange={(e) => setTimeTo(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
      </div>
      {status === "error" && (
        <p className="text-sm text-red-600">{errorMsg}</p>
      )}
      <button
        type="submit"
        disabled={status === "loading"}
        className="w-full rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        style={{ background: accent }}
      >
        {status === "loading" ? "Отправка…" : ctaText || "Отправить заявку"}
      </button>
    </form>
  );
}
