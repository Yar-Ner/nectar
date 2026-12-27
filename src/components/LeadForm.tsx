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

export default function LeadForm() {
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
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
        <div className="text-3xl">✓</div>
        <h3 className="mt-3 text-xl font-semibold text-emerald-800">Заявка отправлена!</h3>
        <p className="mt-2 text-emerald-700">
          Мы получили анкету и свяжемся с вами. После одобрения расписание из анкеты
          попадёт в личный кабинет.
        </p>
        <button
          onClick={() => setStatus("idle")}
          className="mt-6 text-sm font-medium text-emerald-700 underline hover:no-underline"
        >
          Отправить ещё одну
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-slate-700">
          Имя
        </label>
        <input
          type="text"
          id="name"
          name="name"
          required
          placeholder="Как к вам обращаться"
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>
      <div>
        <label htmlFor="phone" className="block text-sm font-medium text-slate-700">
          Телефон или Telegram
        </label>
        <input
          type="text"
          id="phone"
          name="phone"
          required
          placeholder="+7 или @username"
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-slate-700">
          Email
        </label>
        <input
          type="email"
          id="email"
          name="email"
          placeholder="email@example.com"
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>
      <div>
        <label htmlFor="subject" className="block text-sm font-medium text-slate-700">
          Предмет / цель
        </label>
        <input
          type="text"
          id="subject"
          name="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Например: математика, ЕГЭ, английский"
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div>
        <span className="block text-sm font-medium text-slate-700">Формат занятий</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {(
            [
              ["online", "Онлайн"],
              ["offline", "Офлайн"],
              ["hybrid", "Гибрид"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => setFormat(v)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                format === v
                  ? "bg-blue-600 text-white"
                  : "border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-slate-700">Длительность, мин</label>
          <select
            value={durationMin}
            onChange={(e) => setDurationMin(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
          >
            <option value="45">45</option>
            <option value="60">60</option>
            <option value="90">90</option>
            <option value="120">120</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">Раз в неделю</label>
          <select
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
          >
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
          </select>
        </div>
      </div>

      <div>
        <span className="block text-sm font-medium text-slate-700">Удобные дни</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {WEEKDAYS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => toggleDay(d.id)}
              className={`rounded-full px-3 py-1 text-sm font-medium ${
                days.includes(d.id)
                  ? "bg-blue-100 text-blue-700"
                  : "border border-slate-200 text-slate-500"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-slate-700">С</label>
          <input
            type="time"
            value={timeFrom}
            onChange={(e) => setTimeFrom(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">До</label>
          <input
            type="time"
            value={timeTo}
            onChange={(e) => setTimeTo(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
          />
        </div>
      </div>

      <div>
        <label htmlFor="about" className="block text-sm font-medium text-slate-700">
          Комментарий
        </label>
        <textarea
          id="about"
          name="about"
          rows={3}
          placeholder="Цели, уровень, пожелания к преподавателю..."
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      {status === "error" && (
        <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{errorMsg}</p>
      )}

      <button
        type="submit"
        disabled={status === "loading"}
        className="w-full rounded-full bg-blue-600 py-3 font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-60"
      >
        {status === "loading" ? "Отправляем..." : "Отправить заявку"}
      </button>
      <p className="text-center text-xs text-slate-500">
        Нажимая кнопку, вы соглашаетесь на обработку персональных данных
      </p>
    </form>
  );
}
