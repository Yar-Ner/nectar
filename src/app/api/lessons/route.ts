import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest, canAccessStudent, visibleStudents } from "@/lib/access";
import { logActivity, notifyUser } from "@/lib/activity";
import type { Lesson } from "@/lib/types";

function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string, bufferMin = 0) {
  const as = new Date(aStart).getTime() - bufferMin * 60_000;
  const ae = new Date(aEnd).getTime() + bufferMin * 60_000;
  const bs = new Date(bStart).getTime();
  const be = new Date(bEnd).getTime();
  return as < be && bs < ae;
}

function lessonEnd(startsAt: string, durationMin: number) {
  return new Date(new Date(startsAt).getTime() + durationMin * 60_000).toISOString();
}

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json([]);

  let lessons = db.lessons.filter((l) => (l.schoolId || "school-1") === actor.schoolId);

  if (actor.role === "teacher") {
    lessons = lessons.filter((l) => l.tutorId === actor.id);
  } else if (actor.role === "student") {
    const mine = visibleStudents(db, actor).map((s) => s.id);
    lessons = lessons.filter((l) => mine.includes(l.studentId));
  } else if (actor.role === "parent") {
    const kids = new Set(actor.childStudentIds || []);
    lessons = lessons.filter((l) => kids.has(l.studentId));
  }
  // admin: all school lessons
  return NextResponse.json(lessons);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || (actor.role !== "admin" && actor.role !== "teacher")) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }

  const startsAt = body.startsAt;
  const durationMin = body.durationMin || 60;
  const endAt = lessonEnd(startsAt, durationMin);
  const tutorId = actor.role === "teacher" ? actor.id : body.tutorId || actor.id;
  const studentId = body.studentId;
  const bufferMin = 5;

  if (!studentId || !startsAt) {
    return NextResponse.json({ error: "studentId and startsAt required" }, { status: 400 });
  }
  if (!canAccessStudent(db, actor, studentId) && actor.role !== "admin") {
    // admin can assign any school student; teacher only visible
    return NextResponse.json({ error: "Не ваш ученик" }, { status: 403 });
  }
  if (actor.role === "admin") {
    const st = db.students.find((s) => s.id === studentId);
    if (!st || st.schoolId !== actor.schoolId) {
      return NextResponse.json({ error: "Ученик другой школы" }, { status: 403 });
    }
  }

  const conflicts: string[] = [];
  for (const l of db.lessons) {
    if (l.status === "cancelled") continue;
    if ((l.schoolId || "school-1") !== actor.schoolId) continue;
    const lEnd = l.endAt || lessonEnd(l.startsAt, l.durationMin || 60);
    if (!overlaps(startsAt, endAt, l.startsAt, lEnd, bufferMin)) continue;
    if ((l.tutorId || "") === tutorId) conflicts.push(`Преподаватель уже занят: «${l.subject}»`);
    if (l.studentId === studentId) conflicts.push(`Ученик уже занят: «${l.subject}»`);
  }
  for (const b of db.unavailability || []) {
    if (!overlaps(startsAt, endAt, b.startUtc, b.endUtc, bufferMin)) continue;
    if (b.ownerId === tutorId) conflicts.push(`Личная занятость преподавателя: ${b.reason || ""}`);
    if (b.ownerId === studentId) conflicts.push(`Личная занятость ученика: ${b.reason || ""}`);
  }
  if (conflicts.length) {
    return NextResponse.json({ error: conflicts[0], conflicts }, { status: 409 });
  }

  const lesson: Lesson = {
    id: uid("les"),
    schoolId: actor.schoolId,
    studentId,
    tutorId,
    startsAt,
    endAt,
    durationMin,
    subject: body.subject,
    format: body.format || "online",
    meetingUrl: body.meetingUrl,
    roomId: body.roomId,
    status: "planned",
    createdAt: new Date().toISOString(),
  };
  db.lessons.unshift(lesson);
  await writeDB(db);

  await logActivity({
    actor,
    action: "lesson.create",
    entityType: "lesson",
    entityId: lesson.id,
    meta: {
      studentId,
      tutorId,
      startsAt,
      subject: lesson.subject,
      where: "api/lessons",
    },
  });

  const st = db.students.find((s) => s.id === studentId);
  if (st?.userId) {
    await notifyUser({
      schoolId: actor.schoolId,
      userId: st.userId,
      title: "Новый урок",
      body: `${lesson.subject} · ${new Date(startsAt).toLocaleString("ru-RU")}`,
      type: "lesson",
      href: `/student/classroom/${lesson.id}`,
      entityType: "lesson",
      entityId: lesson.id,
    });
  }
  // notify parents
  for (const u of db.users) {
    if (u.role === "parent" && (u.childStudentIds || []).includes(studentId)) {
      await notifyUser({
        schoolId: actor.schoolId,
        userId: u.id,
        title: "Урок у ребёнка",
        body: `${st?.fullName || "Ученик"}: ${lesson.subject}`,
        type: "lesson",
        href: "/parent",
        entityType: "lesson",
        entityId: lesson.id,
      });
    }
  }

  return NextResponse.json(lesson, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  const idx = db.lessons.findIndex((l) => l.id === body.id);
  if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const les = db.lessons[idx];
  if ((les.schoolId || "school-1") !== actor.schoolId) {
    return NextResponse.json({ error: "Чужая школа" }, { status: 403 });
  }
  if (actor.role === "teacher" && les.tutorId !== actor.id) {
    return NextResponse.json({ error: "Не ваш урок" }, { status: 403 });
  }
  if (actor.role === "student" || actor.role === "parent") {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  const wasCompleted = les.status === "completed";
  const { id: _id, schoolId: _s, ...patch } = body;
  db.lessons[idx] = { ...les, ...patch, schoolId: les.schoolId };
  if (body.status === "completed" && !wasCompleted) {
    const pkg = db.packages.find(
      (p) => p.studentId === db.lessons[idx].studentId && p.lessonsLeft > 0
    );
    if (pkg) pkg.lessonsLeft = Math.max(0, pkg.lessonsLeft - 1);
  }
  await writeDB(db);
  return NextResponse.json(db.lessons[idx]);
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || (actor.role !== "admin" && actor.role !== "teacher")) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  const les = db.lessons.find((l) => l.id === id);
  if (!les) return NextResponse.json({ ok: true });
  if ((les.schoolId || "school-1") !== actor.schoolId) {
    return NextResponse.json({ error: "Чужая школа" }, { status: 403 });
  }
  if (actor.role === "teacher" && les.tutorId !== actor.id) {
    return NextResponse.json({ error: "Не ваш урок" }, { status: 403 });
  }
  db.lessons = db.lessons.filter((l) => l.id !== id);
  await writeDB(db);
  return NextResponse.json({ ok: true });
}
