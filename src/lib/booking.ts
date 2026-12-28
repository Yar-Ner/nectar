import type { DB, Lesson, SlotOffer, Unavailability } from "./types";

export function lessonEndIso(startsAt: string, durationMin: number): string {
  return new Date(new Date(startsAt).getTime() + durationMin * 60_000).toISOString();
}

export function overlaps(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
  bufferMin = 0
): boolean {
  const as = new Date(aStart).getTime() - bufferMin * 60_000;
  const ae = new Date(aEnd).getTime() + bufferMin * 60_000;
  const bs = new Date(bStart).getTime();
  const be = new Date(bEnd).getTime();
  return as < be && bs < ae;
}

export type Conflict = { code: string; message: string };

/** Unified conflict check for tutor, student, room, busy, active holds */
export function findConflicts(
  db: DB,
  opts: {
    schoolId: string;
    startsAt: string;
    endsAt: string;
    tutorId: string;
    studentId?: string;
    roomId?: string;
    bufferMin?: number;
    ignoreLessonId?: string;
    ignoreOfferId?: string;
  }
): Conflict[] {
  const bufferMin = opts.bufferMin ?? 5;
  const conflicts: Conflict[] = [];
  const schoolId = opts.schoolId;

  for (const l of db.lessons) {
    if (l.status === "cancelled") continue;
    if ((l.schoolId || "school-1") !== schoolId) continue;
    if (opts.ignoreLessonId && l.id === opts.ignoreLessonId) continue;
    const lEnd =
      l.endAt ||
      lessonEndIso(l.startsAt, l.durationMin || 60);
    if (!overlaps(opts.startsAt, opts.endsAt, l.startsAt, lEnd, bufferMin)) continue;
    if ((l.tutorId || "") === opts.tutorId) {
      conflicts.push({ code: "tutor_lesson", message: `Преподаватель занят: «${l.subject}»` });
    }
    if (opts.studentId && l.studentId === opts.studentId) {
      conflicts.push({ code: "student_lesson", message: `Ученик занят: «${l.subject}»` });
    }
    if (opts.roomId && l.roomId === opts.roomId) {
      conflicts.push({ code: "room_lesson", message: "Кабинет занят другим уроком" });
    }
  }

  for (const b of db.unavailability || []) {
    if (!overlaps(opts.startsAt, opts.endsAt, b.startUtc, b.endUtc, bufferMin)) continue;
    if (b.ownerId === opts.tutorId) {
      conflicts.push({
        code: "tutor_busy",
        message: `Личная занятость преподавателя: ${b.reason || "занято"}`,
      });
    }
    if (opts.studentId && b.ownerId === opts.studentId) {
      conflicts.push({
        code: "student_busy",
        message: `Личная занятость ученика: ${b.reason || "занято"}`,
      });
    }
  }

  const now = Date.now();
  for (const o of db.slotOffers || []) {
    if ((o.schoolId || "school-1") !== schoolId) continue;
    if (opts.ignoreOfferId && o.id === opts.ignoreOfferId) continue;
    if (o.status !== "held" && o.status !== "pending" && o.status !== "confirmed") continue;
    if (o.status === "held" && o.holdUntil && new Date(o.holdUntil).getTime() < now) continue;
    if (o.status === "pending") {
      // pending offers also block double-offer same tutor/time lightly
    }
    if (!overlaps(opts.startsAt, opts.endsAt, o.startsAt, o.endsAt, bufferMin)) continue;
    if (o.tutorId === opts.tutorId && (o.status === "held" || o.status === "confirmed")) {
      conflicts.push({ code: "tutor_hold", message: "Слот преподавателя уже в удержании/подтверждён" });
    }
    if (opts.studentId && o.studentId === opts.studentId && o.status === "held") {
      conflicts.push({ code: "student_hold", message: "У ученика уже есть удержание слота" });
    }
    if (opts.roomId && o.roomId === opts.roomId && o.status === "held") {
      conflicts.push({ code: "room_hold", message: "Кабинет в удержании" });
    }
  }

  return conflicts;
}

export function expireHolds(db: DB): number {
  const now = Date.now();
  let n = 0;
  for (const o of db.slotOffers || []) {
    if (o.status === "held" && o.holdUntil && new Date(o.holdUntil).getTime() < now) {
      o.status = "expired";
      n++;
    }
    if (o.status === "pending" && o.holdUntil && new Date(o.holdUntil).getTime() < now) {
      // optional expiry for pending offers if holdUntil set
    }
  }
  return n;
}
