import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { debitLesson, shouldDebitOnStatus } from "@/lib/schedule/ledger";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { lessonId, status, comment, feedback, actorId = "tutor-1" } = body;
  if (!lessonId || !status) {
    return NextResponse.json({ error: "lessonId and status required" }, { status: 400 });
  }
  const db = await readDB();
  const idx = db.lessons.findIndex((l) => l.id === lessonId);
  if (idx === -1) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  const prev = db.lessons[idx];
  const prevStatus = prev.status;
  db.lessons[idx] = { ...prev, status, comment: comment ?? prev.comment };

  let debitResult = null as any;
  if (shouldDebitOnStatus(prevStatus, status)) {
    const packages = db.packages.map((p) => ({
      id: p.id, studentId: p.studentId, lessonsTotal: p.lessonsTotal, lessonsLeft: p.lessonsLeft,
    }));
    const result = debitLesson({
      studentId: prev.studentId, lessonId, packages, ledger: db.ledger || [], nowIso: new Date().toISOString(),
    });
    debitResult = result;
    if (result.ok && result.package && result.entry) {
      const already = (db.ledger || []).some((e) => e.idempotencyKey === result.entry!.idempotencyKey);
      if (!already) {
        db.ledger = db.ledger || [];
        db.ledger.push(result.entry as any);
        const pIdx = db.packages.findIndex((p) => p.id === result.package!.id);
        if (pIdx >= 0) db.packages[pIdx] = { ...db.packages[pIdx], lessonsLeft: result.package.lessonsLeft };
      }
    }
  }

  if (feedback) {
    db.sessionFeedback = db.sessionFeedback || [];
    db.sessionFeedback.push({ id: uid("fb"), lessonId, ...feedback, createdAt: new Date().toISOString() });
  }

  db.auditLogs = db.auditLogs || [];
  db.auditLogs.push({
    id: uid("aud"), actorId, action: `lesson.${status}`, entityType: "lesson", entityId: lessonId,
    meta: { prevStatus, debit: debitResult?.ok ?? false }, createdAt: new Date().toISOString(),
  });

  await writeDB(db);
  return NextResponse.json({ lesson: db.lessons[idx], debit: debitResult });
}
