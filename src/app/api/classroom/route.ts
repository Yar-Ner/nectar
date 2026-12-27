import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest, canAccessStudent } from "@/lib/access";
import type { ClassroomSession } from "@/lib/types";
import { logActivity } from "@/lib/activity";

function ensureSession(db: Awaited<ReturnType<typeof readDB>>, lessonId: string, schoolId: string): ClassroomSession {
  db.classrooms = db.classrooms || [];
  let s = db.classrooms.find((c) => c.lessonId === lessonId);
  if (!s) {
    s = {
      lessonId,
      schoolId,
      strokes: [],
      chat: [],
      presence: [],
      signals: [],
      updatedAt: new Date().toISOString(),
    };
    db.classrooms.push(s);
  }
  return s;
}

export async function GET(req: NextRequest) {
  const lessonId = req.nextUrl.searchParams.get("lessonId");
  if (!lessonId) return NextResponse.json({ error: "lessonId required" }, { status: 400 });
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });

  const lesson = db.lessons.find((l) => l.id === lessonId);
  if (!lesson || (lesson.schoolId || "school-1") !== actor.schoolId) {
    return NextResponse.json({ error: "Урок не найден" }, { status: 404 });
  }
  const allowed =
    actor.role === "admin" ||
    lesson.tutorId === actor.id ||
    canAccessStudent(db, actor, lesson.studentId);
  if (!allowed) return NextResponse.json({ error: "Нет доступа к уроку" }, { status: 403 });

  const session = ensureSession(db, lessonId, actor.schoolId);
  // prune stale presence (>45s)
  const cutoff = Date.now() - 45_000;
  session.presence = session.presence.filter(
    (p) => new Date(p.lastSeenAt).getTime() > cutoff
  );
  // prune old signals (>2 min)
  const sigCut = Date.now() - 120_000;
  session.signals = session.signals.filter((s) => new Date(s.createdAt).getTime() > sigCut);
  await writeDB(db);

  const student = db.students.find((s) => s.id === lesson.studentId);
  return NextResponse.json({
    lesson,
    studentName: student?.fullName,
    session: {
      ...session,
      // only signals for me or from me
      signals: session.signals.filter(
        (s) => s.toUserId === actor.id || s.fromUserId === actor.id
      ),
    },
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { lessonId, action } = body as { lessonId?: string; action?: string };
  if (!lessonId || !action) {
    return NextResponse.json({ error: "lessonId and action required" }, { status: 400 });
  }
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });

  const lesson = db.lessons.find((l) => l.id === lessonId);
  if (!lesson || (lesson.schoolId || "school-1") !== actor.schoolId) {
    return NextResponse.json({ error: "Урок не найден" }, { status: 404 });
  }
  const allowed =
    actor.role === "admin" ||
    lesson.tutorId === actor.id ||
    canAccessStudent(db, actor, lesson.studentId);
  if (!allowed) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });

  const session = ensureSession(db, lessonId, actor.schoolId);
  const now = new Date().toISOString();

  if (action === "presence") {
    const existing = session.presence.find((p) => p.userId === actor.id);
    if (existing) {
      existing.lastSeenAt = now;
      existing.userName = actor.name;
    } else {
      session.presence.push({
        userId: actor.id,
        userName: actor.name,
        role: actor.role,
        joinedAt: now,
        lastSeenAt: now,
      });
      await logActivity({
        actor,
        action: "classroom.join",
        entityType: "lesson",
        entityId: lessonId,
        meta: { where: "classroom", studentId: lesson.studentId },
      });
    }
  } else if (action === "leave") {
    session.presence = session.presence.filter((p) => p.userId !== actor.id);
    await logActivity({
      actor,
      action: "classroom.leave",
      entityType: "lesson",
      entityId: lessonId,
    });
  } else if (action === "stroke") {
    const stroke = {
      id: uid("str"),
      userId: actor.id,
      userName: actor.name,
      color: body.color || "#2563eb",
      width: body.width || 3,
      points: body.points || [],
      createdAt: now,
    };
    session.strokes.push(stroke);
    if (session.strokes.length > 400) session.strokes = session.strokes.slice(-400);
  } else if (action === "clear_board") {
    if (actor.role === "teacher" || actor.role === "admin" || lesson.tutorId === actor.id) {
      session.strokes = [];
      await logActivity({
        actor,
        action: "classroom.clear_board",
        entityType: "lesson",
        entityId: lessonId,
      });
    }
  } else if (action === "chat") {
    if (!body.body?.trim()) {
      return NextResponse.json({ error: "Пустое сообщение" }, { status: 400 });
    }
    session.chat.push({
      id: uid("ccm"),
      userId: actor.id,
      userName: actor.name,
      body: String(body.body).trim().slice(0, 2000),
      createdAt: now,
    });
    if (session.chat.length > 200) session.chat = session.chat.slice(-200);
  } else if (action === "signal") {
    // WebRTC signaling
    session.signals.push({
      id: uid("sig"),
      fromUserId: actor.id,
      toUserId: body.toUserId,
      type: body.signalType,
      payload: body.payload,
      createdAt: now,
    });
    if (session.signals.length > 100) session.signals = session.signals.slice(-100);
  } else if (action === "ack_signals") {
    const ids: string[] = body.ids || [];
    session.signals = session.signals.filter((s) => !ids.includes(s.id));
  } else {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  session.updatedAt = now;
  await writeDB(db);
  return NextResponse.json({ ok: true, updatedAt: now });
}
