import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB } from "@/lib/db";
import { notifyUser } from "@/lib/activity";
import { expireHolds } from "@/lib/booking";

/**
 * Cron-friendly endpoint: scan upcoming lessons and send in-app reminders.
 * Call periodically (e.g. every 5–10 min) via external cron or platform job.
 * Optional header x-cron-secret if CRON_SECRET env set.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("x-cron-secret") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await readDB();
  expireHolds(db);

  const now = Date.now();
  const windows = [
    { key: "2h", min: 110, max: 130 },
    { key: "15m", min: 12, max: 18 },
  ];

  let sent = 0;
  db.notifications = db.notifications || [];

  for (const lesson of db.lessons) {
    if (lesson.status !== "planned") continue;
    const start = new Date(lesson.startsAt).getTime();
    const mins = (start - now) / 60_000;
    for (const w of windows) {
      if (mins < w.min || mins > w.max) continue;
      const stamp = `remind:${lesson.id}:${w.key}`;
      const already = db.notifications.some(
        (n) => n.entityId === lesson.id && n.title.includes(w.key === "2h" ? "через ~2 ч" : "через ~15 мин")
      );
      if (already) continue;

      const st = db.students.find((s) => s.id === lesson.studentId);
      const targets: string[] = [];
      if (st?.userId) targets.push(st.userId);
      if (lesson.tutorId) targets.push(lesson.tutorId);
      for (const u of db.users) {
        if (
          u.role === "parent" &&
          (u.childStudentIds || []).includes(lesson.studentId)
        ) {
          targets.push(u.id);
        }
      }

      const when = w.key === "2h" ? "через ~2 ч" : "через ~15 мин";
      const hrefOnline =
        lesson.format === "online" || lesson.format === "hybrid"
          ? true
          : false;

      for (const userId of [...new Set(targets)]) {
        const isTutor = userId === lesson.tutorId;
        await notifyUser({
          schoolId: lesson.schoolId || "school-1",
          userId,
          title: `Урок ${when}`,
          body: `${lesson.subject} · ${new Date(lesson.startsAt).toLocaleString("ru-RU")}${
            hrefOnline ? " · можно войти в комнату" : " · офлайн"
          }`,
          type: "lesson",
          href: isTutor
            ? `/dashboard/classroom/${lesson.id}`
            : `/student/classroom/${lesson.id}`,
          entityType: "lesson",
          entityId: lesson.id,
        });
        sent++;
      }
    }
  }

  await writeDB(db);
  return NextResponse.json({ ok: true, sent, expiredHolds: true });
}

export async function GET() {
  return NextResponse.json({
    hint: "POST /api/reminders periodically; optional header x-cron-secret",
  });
}
