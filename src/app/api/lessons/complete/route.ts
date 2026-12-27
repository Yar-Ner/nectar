import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest } from "@/lib/access";
import { logActivity, notifyUser } from "@/lib/activity";
import { debitLesson, shouldDebitOnStatus } from "@/lib/schedule/ledger";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { lessonId, status, comment, feedback } = body;
  if (!lessonId || !status) {
    return NextResponse.json({ error: "lessonId and status required" }, { status: 400 });
  }
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || (actor.role !== "admin" && actor.role !== "teacher")) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }

  const idx = db.lessons.findIndex((l) => l.id === lessonId);
  if (idx === -1) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  const prev = db.lessons[idx];
  if ((prev.schoolId || "school-1") !== actor.schoolId) {
    return NextResponse.json({ error: "Чужая школа" }, { status: 403 });
  }
  if (actor.role === "teacher" && prev.tutorId && prev.tutorId !== actor.id) {
    return NextResponse.json({ error: "Не ваш урок" }, { status: 403 });
  }

  const prevStatus = prev.status;
  db.lessons[idx] = { ...prev, status, comment: comment ?? prev.comment };

  let debitResult = null as any;
  if (shouldDebitOnStatus(prevStatus, status)) {
    const packages = db.packages.map((p) => ({
      id: p.id,
      studentId: p.studentId,
      lessonsTotal: p.lessonsTotal,
      lessonsLeft: p.lessonsLeft,
    }));
    const result = debitLesson({
      studentId: prev.studentId,
      lessonId,
      packages,
      ledger: db.ledger || [],
      nowIso: new Date().toISOString(),
    });
    debitResult = result;
    if (result.ok && result.package && result.entry) {
      const already = (db.ledger || []).some(
        (e) => e.idempotencyKey === result.entry!.idempotencyKey
      );
      if (!already) {
        db.ledger = db.ledger || [];
        db.ledger.push(result.entry as any);
        const pIdx = db.packages.findIndex((p) => p.id === result.package!.id);
        if (pIdx >= 0) {
          db.packages[pIdx] = {
            ...db.packages[pIdx],
            lessonsLeft: result.package.lessonsLeft,
          };
        }
      }
    }
  }

  if (feedback) {
    db.sessionFeedback = db.sessionFeedback || [];
    db.sessionFeedback.push({
      id: uid("fb"),
      lessonId,
      ...feedback,
      createdAt: new Date().toISOString(),
    });
  }

  await writeDB(db);

  await logActivity({
    actor,
    action: `lesson.${status}`,
    entityType: "lesson",
    entityId: lessonId,
    meta: {
      prevStatus,
      debit: debitResult?.ok ?? false,
      subject: prev.subject,
      studentId: prev.studentId,
    },
  });

  const st = db.students.find((s) => s.id === prev.studentId);
  const statusLabel =
    status === "completed" ? "проведён" : status === "no_show" ? "неявка" : status;
  if (st?.userId) {
    await notifyUser({
      schoolId: actor.schoolId,
      userId: st.userId,
      title: `Урок ${statusLabel}`,
      body: `${prev.subject}${comment ? " · " + String(comment).slice(0, 80) : ""}`,
      type: "lesson",
      href: "/student",
      entityType: "lesson",
      entityId: lessonId,
    });
  }
  for (const u of db.users) {
    if (u.role === "parent" && (u.childStudentIds || []).includes(prev.studentId)) {
      await notifyUser({
        schoolId: actor.schoolId,
        userId: u.id,
        title: `Урок ${statusLabel}: ${st?.fullName || ""}`,
        body: prev.subject + (feedback?.noteForParent ? " · " + feedback.noteForParent : ""),
        type: "lesson",
        href: "/parent",
        entityType: "lesson",
        entityId: lessonId,
      });
    }
  }

  return NextResponse.json({ lesson: db.lessons[idx], debit: debitResult });
}
