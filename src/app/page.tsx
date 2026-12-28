import Link from "next/link";
import LeadForm from "@/components/LeadForm";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold text-lg text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white text-sm font-bold">
              УШ
            </span>
            Умная Школа
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="hover:text-blue-600 transition-colors">
              Возможности
            </a>
            <a href="#how" className="hover:text-blue-600 transition-colors">
              Как это работает
            </a>
            <a href="#pricing" className="hover:text-blue-600 transition-colors">
              Тарифы
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="hidden text-sm font-medium text-slate-600 hover:text-blue-600 sm:block"
            >
              Войти
            </Link>
            <a
              href="#apply"
              className="rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 transition-colors"
            >
              Оставить заявку
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-blue-50 via-white to-sky-50" />
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div>
                <p className="mb-4 inline-flex items-center rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
                  Для репетиторов и небольших онлайн-школ
                </p>
                <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                  Всё для работы{" "}
                  <span className="text-blue-600">репетитора</span> в одном месте
                </h1>
                <p className="mt-6 text-lg leading-relaxed text-slate-600">
                  Учёт учеников, расписание, чаты, материалы и оплаты.
                  Перестаньте прыгать между Excel, Telegram и Google Calendar.
                </p>
                <div className="mt-8 flex flex-wrap gap-4">
                  <a
                    href="#apply"
                    className="rounded-full bg-blue-600 px-6 py-3 text-base font-semibold text-white shadow-md hover:bg-blue-700 transition-colors"
                  >
                    Попробовать бесплатно
                  </a>
                  <a
                    href="#features"
                    className="rounded-full border border-slate-200 bg-white px-6 py-3 text-base font-semibold text-slate-700 hover:border-slate-300 transition-colors"
                  >
                    Узнать больше
                  </a>
                </div>
                <p className="mt-4 text-sm text-slate-500">
                  Без привязки карты · Можно начать за 5 минут
                </p>
              </div>

              {/* Mock UI card */}
              <div className="relative">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-blue-100/50">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-semibold text-slate-800">Сегодня</h3>
                    <span className="text-xs text-slate-400">13 дек</span>
                  </div>
                  <div className="space-y-3">
                    {[
                      { time: "10:00", name: "Ученик", subject: "Математика", status: "online" },
                      { time: "12:30", name: "Ученик", subject: "Физика", status: "offline" },
                      { time: "16:00", name: "Ученик", subject: "Английский", status: "online" },
                    ].map((lesson) => (
                      <div
                        key={lesson.time}
                        className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3"
                      >
                        <div className="w-12 text-sm font-medium text-slate-500">
                          {lesson.time}
                        </div>
                        <div className="flex-1">
                          <div className="font-medium text-slate-800">{lesson.name}</div>
                          <div className="text-xs text-slate-500">{lesson.subject}</div>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            lesson.status === "online"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {lesson.status === "online" ? "Онлайн" : "Очно"}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex gap-2">
                    <div className="flex-1 rounded-lg bg-blue-50 px-3 py-2 text-center text-xs font-medium text-blue-700">
                      3 занятия сегодня
                    </div>
                    <div className="flex-1 rounded-lg bg-slate-100 px-3 py-2 text-center text-xs font-medium text-slate-600">
                      2 заявки
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-t border-slate-200 bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Всё необходимое для работы
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
                Начинаем с простого сайта и заявок, затем добавляем CRM, расписание,
                чаты и финансы — по мере роста.
              </p>
            </div>

            <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  title: "CRM учеников",
                  desc: "Карточки, статусы, заметки и история в одном месте вместо Excel и блокнотов.",
                  icon: "👥",
                },
                {
                  title: "Расписание",
                  desc: "Календарь занятий, повторения, статусы и напоминания ученикам.",
                  icon: "📅",
                },
                {
                  title: "Чаты",
                  desc: "Переписка с учениками прямо в платформе. Файлы и уведомления.",
                  icon: "💬",
                },
                {
                  title: "Материалы и ДЗ",
                  desc: "Библиотека файлов, домашние задания и обратная связь.",
                  icon: "📚",
                },
                {
                  title: "Финансы",
                  desc: "Абонементы, оплаты и остаток занятий. Видно, кто должен.",
                  icon: "💳",
                },
                {
                  title: "Рост до школы",
                  desc: "Несколько преподавателей, роли и аналитика — когда будете готовы.",
                  icon: "🚀",
                },
              ].map((f) => (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-100 bg-slate-50/50 p-6 transition-shadow hover:shadow-md"
                >
                  <div className="mb-3 text-2xl">{f.icon}</div>
                  <h3 className="text-lg font-semibold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="border-t border-slate-200 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Как это работает
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
                Поэтапный запуск: каждый шаг уже даёт пользу.
              </p>
            </div>

            <div className="mt-14 grid gap-8 md:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Сайт и заявки",
                  desc: "Красивый лендинг, форма заявки и уведомления. Начинаете принимать учеников.",
                },
                {
                  step: "02",
                  title: "CRM и расписание",
                  desc: "Ведёте учеников и занятия в системе. Больше не нужен Excel.",
                },
                {
                  step: "03",
                  title: "Чаты, материалы, деньги",
                  desc: "Полный цикл: общение, ДЗ, абонементы и оплаты в одном кабинете.",
                },
              ].map((s) => (
                <div key={s.step} className="relative">
                  <div className="text-4xl font-bold text-blue-100">{s.step}</div>
                  <h3 className="mt-2 text-xl font-semibold text-slate-900">{s.title}</h3>
                  <p className="mt-2 text-slate-600">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing teaser */}
        <section id="pricing" className="border-t border-slate-200 bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Простые тарифы
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-slate-600">
              На старте — бесплатно для одного репетитора. Платные планы появятся позже.
            </p>
            <div className="mx-auto mt-10 max-w-sm rounded-2xl border-2 border-blue-600 bg-blue-50/50 p-8">
              <div className="text-sm font-medium text-blue-600">Сейчас</div>
              <div className="mt-2 text-4xl font-bold text-slate-900">0 ₽</div>
              <div className="mt-1 text-slate-600">для одного репетитора</div>
              <ul className="mt-6 space-y-2 text-left text-sm text-slate-700">
                <li>✓ Лендинг и приём заявок</li>
                <li>✓ CRM учеников</li>
                <li>✓ Расписание</li>
                <li>✓ Чаты и материалы</li>
              </ul>
              <a
                href="#apply"
                className="mt-8 block rounded-full bg-blue-600 py-3 text-center font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                Начать бесплатно
              </a>
            </div>
          </div>
        </section>

        {/* Application form */}
        <section id="apply" className="border-t border-slate-200 py-20">
          <div className="mx-auto max-w-xl px-4 sm:px-6">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                Оставить заявку
              </h2>
              <p className="mt-3 text-slate-600">
                Расскажите немного о себе — мы свяжемся и поможем запустить платформу.
              </p>
            </div>

            <div className="mt-10">
              <LeadForm />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-900 py-12 text-slate-400">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex items-center gap-2 font-semibold text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold">
                УШ
              </span>
              Умная Школа
            </div>
            <p className="text-sm">
              © 2026 Умная Школа. Платформа для репетиторов.
            </p>
          </div>
        </div>
      <div className="mt-4 text-center text-xs text-slate-400">
              Пример лендинга центра: <a className="text-blue-600 hover:underline" href="/s/demo">/s/demo</a>
            </div>
          </footer>
    </div>
  );
}
