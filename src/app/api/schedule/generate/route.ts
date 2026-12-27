import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { generateSchedule } from "@/lib/schedule/generate";
import { windowsFromHm } from "@/lib/schedule/availability";
import type { AvailabilityRule, PlannedLesson } from "@/lib/schedule/types";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    fromUtc, toUtc, timezone = "Europe/Moscow", tasks,
    bufferMin = 10, draft = true, publish = false, holidaysUtc = [], actorId = "director-1",
  } = body;
  if (!fromUtc || !toUtc || !Array.isArray(tasks)) {
    return NextResponse.json({ error: "fromUtc, toUtc, tasks required" }, { status: 400 });
  }
  const db = await readDB();
  const toRule = (ownerId: string, ownerType: "tutor" | "student"): AvailabilityRule => {
    const slots = (db.availability || []).filter((a) => a.ownerId === ownerId && a.ownerType === ownerType);
    return {
      id: `rule-${ownerId}`, ownerId, ownerType,
      timezone: slots[0]?.timezone || timezone,
      windows: slots.map((s) => windowsFromHm(s.weekday, s.startHm, s.endHm)),
      exceptions: (db.unavailability || []).filter((u) => u.ownerId === ownerId)
        .map((u) => ({ startUtc: u.startUtc, endUtc: u.endUtc, reason: u.reason })),
      bufferMin,
    };
  };
  const tutorIds = [...new Set(tasks.map((t: any) => t.tutorId))] as string[];
  const studentIds = [...new Set(tasks.map((t: any) => t.studentId))] as string[];
  const existing: PlannedLesson[] = db.lessons.filter((l) => l.status !== "cancelled").map((l) => ({
    id: l.id, tutorId: l.tutorId || "tutor-1", studentId: l.studentId, subject: l.subject,
    format: (l.format as any) || "online", roomId: l.roomId, startUtc: l.startsAt,
    endUtc: l.endAt || new Date(new Date(l.startsAt).getTime() + (l.durationMin || 60) * 60000).toISOString(),
    status: l.status as any,
  }));
  const result = generateSchedule({
    fromUtc, toUtc, timezone, tasks,
    tutorAvailability: tutorIds.map((id) => toRule(id, "tutor")),
    studentAvailability: studentIds.map((id) => toRule(id, "student")),
    rooms: (db.rooms || []).map((r) => ({ ...r, equipment: r.equipment || [] })),
    existingLessons: existing, holidaysUtc, bufferMin, draft: draft && !publish,
  });
  if (publish && result.assigned.length) {
    for (const a of result.assigned) {
      db.lessons.push({
        id: a.id,
        schoolId: "school-1",
        studentId: a.studentId,
        tutorId: a.tutorId,
        startsAt: a.startUtc,
        endAt: a.endUtc,
        durationMin: Math.round((new Date(a.endUtc).getTime() - new Date(a.startUtc).getTime()) / 60000),
        subject: a.subject,
        format: a.format,
        roomId: a.roomId,
        status: "planned",
        scheduleRunId: a.scheduleRunId,
        createdAt: new Date().toISOString(),
      });
    }
    db.auditLogs = db.auditLogs || [];
    db.auditLogs.push({
      id: uid("aud"), actorId, action: "schedule.publish", entityType: "schedule_run",
      entityId: result.assigned[0]?.scheduleRunId || "run",
      meta: { assigned: result.assigned.length, unassigned: result.unassigned.length },
      createdAt: new Date().toISOString(),
    });
    await writeDB(db);
  }
  return NextResponse.json({ success: true, report: result });
}
