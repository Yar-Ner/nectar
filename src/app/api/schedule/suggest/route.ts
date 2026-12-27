import { NextRequest, NextResponse } from "next/server";
import { readDB } from "@/lib/db";
import { suggestSlots } from "@/lib/schedule/generate";
import { windowsFromHm } from "@/lib/schedule/availability";
import type { AvailabilityRule, PlannedLesson } from "@/lib/schedule/types";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    studentId, tutorId = "tutor-1", format = "online", durationMin = 60,
    fromUtc, toUtc, bufferMin = 10, limit = 10,
  } = body;
  if (!studentId || !fromUtc || !toUtc) {
    return NextResponse.json({ error: "studentId, fromUtc, toUtc required" }, { status: 400 });
  }
  const db = await readDB();
  const timezone = "Europe/Moscow";
  const build = (ownerId: string, ownerType: "tutor" | "student"): AvailabilityRule => {
    const slots = (db.availability || []).filter((a) => a.ownerId === ownerId && a.ownerType === ownerType);
    return {
      id: `rule-${ownerId}`, ownerId, ownerType,
      timezone: slots[0]?.timezone || timezone,
      windows: slots.map((s) => windowsFromHm(s.weekday, s.startHm, s.endHm)),
      exceptions: (db.unavailability || []).filter((u) => u.ownerId === ownerId)
        .map((u) => ({ startUtc: u.startUtc, endUtc: u.endUtc })),
      bufferMin,
    };
  };
  const existing: PlannedLesson[] = db.lessons.filter((l) => l.status !== "cancelled").map((l) => ({
    id: l.id, tutorId: l.tutorId || "tutor-1", studentId: l.studentId, subject: l.subject,
    format: (l.format as any) || "online", roomId: l.roomId, startUtc: l.startsAt,
    endUtc: l.endAt || new Date(new Date(l.startsAt).getTime() + (l.durationMin || 60) * 60000).toISOString(),
    status: l.status as any,
  }));
  const slots = suggestSlots({
    fromUtc, toUtc, durationMin, tutorId, studentId, format,
    tutorAvail: build(tutorId, "tutor"), studentAvail: build(studentId, "student"),
    rooms: db.rooms || [], existing, bufferMin, limit,
  });
  return NextResponse.json({ slots });
}
