import type { CollisionCheckInput, CollisionResult, PlannedLesson } from "./types";
import { overlaps } from "./time";

const ACTIVE = new Set(["planned", "completed", "draft", "no_show"]);

export function checkCollision(input: CollisionCheckInput): CollisionResult {
  const reasons: string[] = [];
  const {
    startUtc,
    endUtc,
    tutorId,
    studentId,
    roomId,
    format,
    existing,
    rooms,
    bufferMin,
    ignoreLessonId,
  } = input;

  if (new Date(endUtc) <= new Date(startUtc)) {
    reasons.push("Конец раньше начала");
    return { ok: false, reasons };
  }

  if ((format === "offline" || format === "hybrid") && !roomId) {
    reasons.push("Для офлайн/гибрид нужен кабинет");
  }

  if (roomId) {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) reasons.push("Кабинет не найден");
    else if (!room.active) reasons.push("Кабинет неактивен");
  }

  for (const les of existing) {
    if (ignoreLessonId && les.id === ignoreLessonId) continue;
    if (!ACTIVE.has(les.status) || les.status === "cancelled") continue;
    if (les.status === "cancelled") continue;

    if (!overlaps(startUtc, endUtc, les.startUtc, les.endUtc, bufferMin)) continue;

    if (les.tutorId === tutorId) {
      reasons.push(`Преподаватель занят (${les.id})`);
    }
    if (studentId && les.studentId === studentId) {
      reasons.push(`Ученик занят (${les.id})`);
    }
    if (roomId && les.roomId && les.roomId === roomId) {
      reasons.push(`Кабинет занят (${les.id})`);
    }
  }

  return { ok: reasons.length === 0, reasons };
}

export function filterActiveLessons(lessons: PlannedLesson[]): PlannedLesson[] {
  return lessons.filter((l) => l.status !== "cancelled");
}
