"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import LeadForm from "@/components/LeadForm";
import type { SchoolLanding } from "@/lib/types";

type PublicSchool = {
  id: string;
  name: string;
  slug: string;
  landing: SchoolLanding;
};

export default function SchoolLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [data, setData] = useState<PublicSchool | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/schools/public?slug=${encodeURIComponent(slug)}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Не найдено");
        setData(j);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-400">
        Загрузка…
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6">
        <p className="text-lg font-semibold text-slate-800">Страница не найдена</p>
        <p className="text-sm text-slate-500">{error || "Проверьте ссылку"}</p>
        <Link href="/" className="text-sm text-blue-600 hover:underline">
          На главную платформы
        </Link>
      </div>
    );
  }

  const L = data.landing;
  const accent = L.primaryColor || "#2563eb";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2 font-semibold">
            <span className="text-xl">{L.coverEmoji || "🎓"}</span>
            {data.name}
          </div>
          <div className="flex items-center gap-3 text-sm">
            {L.phone && (
              <a href={`tel:${L.phone}`} className="hidden text-slate-600 sm:inline">
                {L.phone}
              </a>
            )}
            <a
              href="#apply"
              className="rounded-lg px-3 py-1.5 font-medium text-white"
              style={{ background: accent }}
            >
              {L.ctaText || "Заявка"}
            </a>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-10"
          style={{
            background: `radial-gradient(ellipse at top right, ${accent}, transparent 55%)`,
          }}
        />
        <div className="relative mx-auto grid max-w-5xl gap-10 px-4 py-14 md:grid-cols-2 md:items-center">
          <div>
            <p className="text-sm font-medium" style={{ color: accent }}>
              {data.name}
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              {L.headline}
            </h1>
            <p className="mt-3 text-base text-slate-600">{L.subheadline}</p>
            {L.subjects?.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {L.subjects.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200"
                  >
                    {s}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div id="apply">
            <LeadForm schoolId={data.id} accent={accent} ctaText={L.ctaText} />
          </div>
        </div>
      </section>

      {(L.about || (L.benefits && L.benefits.length > 0)) && (
        <section className="mx-auto max-w-5xl px-4 py-12">
          <div className="grid gap-8 md:grid-cols-2">
            {L.about && (
              <div>
                <h2 className="text-xl font-bold">О центре</h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                  {L.about}
                </p>
              </div>
            )}
            {L.benefits?.length > 0 && (
              <div>
                <h2 className="text-xl font-bold">Почему мы</h2>
                <ul className="mt-3 space-y-2">
                  {L.benefits.map((b) => (
                    <li
                      key={b}
                      className="flex gap-2 rounded-xl bg-white px-3 py-2 text-sm text-slate-700 shadow-sm ring-1 ring-slate-100"
                    >
                      <span style={{ color: accent }}>✓</span>
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 text-sm text-slate-500">
          <div>
            <div className="font-medium text-slate-800">{data.name}</div>
            <div className="text-xs">
              {L.email && <a href={`mailto:${L.email}`}>{L.email}</a>}
              {L.email && L.phone && " · "}
              {L.phone}
              {L.telegram && (
                <>
                  {" · "}
                  <a href={L.telegram.startsWith("http") ? L.telegram : `https://t.me/${L.telegram.replace("@", "")}`}>
                    Telegram
                  </a>
                </>
              )}
            </div>
          </div>
          <Link href="/login" className="text-xs text-slate-400 hover:text-slate-600">
            Вход для сотрудников
          </Link>
        </div>
      </footer>
    </div>
  );
}
