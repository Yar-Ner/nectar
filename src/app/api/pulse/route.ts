import { NextRequest, NextResponse } from "next/server";
import { readDB } from "@/lib/db";
import { getActorFromRequest, visibleStudents } from "@/lib/access";

/** School Pulse — live KPIs, risks, heat, presence */
export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || (actor.role !== "admin" && actor.role !== "teacher")) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }

  const schoolId = actor.schoolId;
  const students = visibleStudents(db, actor);
  const studentIds = new Set(students.map((s) => s.id));

  let lessons = db.lessons.filter((l) => (l.schoolId || "school-1") === schoolId);
  if (actor.role === "teacher") {
    lessons = lessons.filter((l) => l.tutorId === actor.id || studentIds.has(l.studentId));
  }

  const now = Date.now();
  const dayAgo = now - 86400_000;
  const weekAhead = now + 7 * 86400_000;

  const plannedSoon = lessons.filter(
    (l) =>
      l.status === "planned" &&
      new Date(l.startsAt).getTime() >= now - 3600_000 &&
      new Date(l.startsAt).getTime() <= weekAhead
  );
  const completedWeek = lessons.filter(
    (l) =>
      l.status === "completed" &&
      new Date(l.startsAt).getTime() >= now - 7 * 86400_000
  );
  const noShowWeek = lessons.filter(
    (l) =>
      l.status === "no_show" &&
      new Date(l.startsAt).getTime() >= now - 7 * 86400_000
  );

  // risks
  const packages = db.packages.filter(
    (p) => (p.schoolId || "school-1") === schoolId && studentIds.has(p.studentId)
  );
  const hw = db.homeworks.filter(
    (h) => (h.schoolId || "school-1") === schoolId && studentIds.has(h.studentId)
  );

  type Risk = {
    studentId: string;
    name: string;
    level: "high" | "medium";
    reasons: string[];
  };
  const risks: Risk[] = [];
  for (const st of students) {
    if (st.status !== "active") continue;
    const reasons: string[] = [];
    const pkg = packages.find((p) => p.studentId === st.id);
    if (!pkg) reasons.push("нет абонемента");
    else if (pkg.lessonsLeft <= 1) reasons.push(`абонемент: ${pkg.lessonsLeft} ур.`);
    const overdue = hw.filter(
      (h) =>
        h.studentId === st.id &&
        h.status === "assigned" &&
        h.dueAt &&
        new Date(h.dueAt).getTime() < now
    );
    if (overdue.length) reasons.push(`просрочено ДЗ: ${overdue.length}`);
    const noshow = lessons.filter(
      (l) => l.studentId === st.id && l.status === "no_show"
    ).length;
    if (noshow >= 2) reasons.push(`неявки: ${noshow}`);
    if (reasons.length) {
      risks.push({
        studentId: st.id,
        name: st.fullName,
        level: pkg && pkg.lessonsLeft === 0 ? "high" : reasons.length >= 2 ? "high" : "medium",
        reasons,
      });
    }
  }
  risks.sort((a, b) => (a.level === "high" ? -1 : 1));

  // heat map: weekday 0-6 x hour 8-20 counts of planned+completed
  const heat: number[][] = Array.from({ length: 7 }, () => Array(13).fill(0));
  for (const l of lessons) {
    if (l.status === "cancelled") continue;
    const d = new Date(l.startsAt);
    const wd = (d.getDay() + 6) % 7; // mon=0
    const h = d.getHours();
    if (h >= 8 && h <= 20) heat[wd][h - 8] += 1;
  }

  // live classrooms
  const live: Array<{
    lessonId: string;
    subject: string;
    studentName: string;
    people: string[];
  }> = [];
  for (const room of db.classrooms || []) {
    const active = (room.presence || []).filter(
      (p) => now - new Date(p.lastSeenAt).getTime() < 45_000
    );
    if (!active.length) continue;
    const les = db.lessons.find((l) => l.id === room.lessonId);
    if (!les || !studentIds.has(les.studentId)) continue;
    const st = students.find((s) => s.id === les.studentId);
    live.push({
      lessonId: room.lessonId,
      subject: les.subject,
      studentName: st?.fullName || "—",
      people: active.map((p) => p.userName),
    });
  }

  // next free hour hint for teacher (rough): next 3 days 10-18 without lesson
  const freeSlots: string[] = [];
  if (actor.role === "teacher" || actor.role === "admin") {
    for (let day = 0; day < 3 && freeSlots.length < 4; day++) {
      const base = new Date();
      base.setHours(0, 0, 0, 0);
      base.setDate(base.getDate() + day);
      for (let h = 10; h <= 17 && freeSlots.length < 4; h++) {
        const start = new Date(base);
        start.setHours(h, 0, 0, 0);
        if (start.getTime() < now) continue;
        const end = start.getTime() + 60 * 60_000;
        const busy = lessons.some((l) => {
          if (l.status === "cancelled") return false;
          if (actor.role === "teacher" && l.tutorId !== actor.id) return false;
          const ls = new Date(l.startsAt).getTime();
          const le = ls + (l.durationMin || 60) * 60_000;
          return ls < end && start.getTime() < le;
        });
        if (!busy) {
          freeSlots.push(
            start.toLocaleString("ru-RU", {
              weekday: "short",
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })
          );
        }
      }
    }
  }

  const unreadNtf = (db.notifications || []).filter(
    (n) => n.userId === actor.id && !n.read
  ).length;

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    kpis: {
      students: students.filter((s) => s.status === "active").length,
      plannedWeek: plannedSoon.length,
      completedWeek: completedWeek.length,
      noShowWeek: noShowWeek.length,
      risks: risks.length,
      liveRooms: live.length,
      unread: unreadNtf,
    },
    risks: risks.slice(0, 8),
    live,
    heat,
    freeSlots,
  });
}
