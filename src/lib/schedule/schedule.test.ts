/**
 * Lightweight test runner without jest — run via: npx tsx src/lib/schedule/schedule.test.ts
 */
import { checkCollision } from "./collision";
import { debitLesson, shouldDebitOnStatus } from "./ledger";
import { generateSchedule } from "./generate";
import { parseHmToMinutes, overlaps, minutesToHm } from "./time";
import { windowsFromHm } from "./availability";
import type { AvailabilityRule, PlannedLesson, Room } from "./types";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error("FAIL: " + msg);
  console.log("OK:", msg);
}

// --- time ---
assert(parseHmToMinutes("13:00") === 780, "13:00 -> 780");
assert(minutesToHm(780) === "13:00", "780 -> 13:00");
assert(overlaps("2026-01-01T10:00:00.000Z", "2026-01-01T11:00:00.000Z", "2026-01-01T10:30:00.000Z", "2026-01-01T11:30:00.000Z", 0), "overlap");
assert(!overlaps("2026-01-01T10:00:00.000Z", "2026-01-01T11:00:00.000Z", "2026-01-01T11:00:00.000Z", "2026-01-01T12:00:00.000Z", 0), "touching ok without buffer");
assert(overlaps("2026-01-01T10:00:00.000Z", "2026-01-01T11:00:00.000Z", "2026-01-01T11:00:00.000Z", "2026-01-01T12:00:00.000Z", 10), "buffer catches gap");

// --- collision ---
const rooms: Room[] = [{ id: "r1", name: "A1", capacity: 4, equipment: [], active: true }];
const existing: PlannedLesson[] = [
  {
    id: "l1",
    tutorId: "t1",
    studentId: "s1",
    subject: "Math",
    format: "offline",
    roomId: "r1",
    startUtc: "2026-03-02T10:00:00.000Z",
    endUtc: "2026-03-02T11:20:00.000Z",
    status: "planned",
  },
];
const c1 = checkCollision({
  startUtc: "2026-03-02T10:30:00.000Z",
  endUtc: "2026-03-02T11:00:00.000Z",
  tutorId: "t1",
  studentId: "s2",
  roomId: "r1",
  format: "offline",
  existing,
  rooms,
  bufferMin: 0,
});
assert(!c1.ok && c1.reasons.some((r) => r.includes("Преподаватель")), "tutor collision");
assert(c1.reasons.some((r) => r.includes("Кабинет")), "room collision");

const c2 = checkCollision({
  startUtc: "2026-03-02T12:00:00.000Z",
  endUtc: "2026-03-02T13:00:00.000Z",
  tutorId: "t1",
  studentId: "s2",
  roomId: "r1",
  format: "offline",
  existing,
  rooms,
  bufferMin: 0,
});
assert(c2.ok, "no collision later");

// offline without room
const c3 = checkCollision({
  startUtc: "2026-03-02T14:00:00.000Z",
  endUtc: "2026-03-02T15:00:00.000Z",
  tutorId: "t2",
  format: "offline",
  existing,
  rooms,
  bufferMin: 0,
});
assert(!c3.ok, "offline requires room");

// --- ledger idempotency ---
assert(shouldDebitOnStatus("planned", "completed"), "debit on complete");
assert(!shouldDebitOnStatus("completed", "completed"), "no double debit");
const d1 = debitLesson({
  studentId: "s1",
  lessonId: "l1",
  packages: [{ id: "p1", studentId: "s1", lessonsTotal: 8, lessonsLeft: 3 }],
  ledger: [],
  nowIso: new Date().toISOString(),
});
assert(d1.ok && d1.package!.lessonsLeft === 2, "debit once");
const d2 = debitLesson({
  studentId: "s1",
  lessonId: "l1",
  packages: [d1.package!],
  ledger: [d1.entry!],
  nowIso: new Date().toISOString(),
});
assert(d2.ok && d2.package!.lessonsLeft === 2, "idempotent debit");

// --- generate smoke ---
const tutorAv: AvailabilityRule = {
  id: "av-t",
  ownerId: "t1",
  ownerType: "tutor",
  timezone: "UTC",
  windows: [windowsFromHm(0, "09:00", "18:00")], // Monday
  exceptions: [],
  bufferMin: 10,
};
const studAv: AvailabilityRule = {
  id: "av-s",
  ownerId: "s1",
  ownerType: "student",
  timezone: "UTC",
  windows: [windowsFromHm(0, "10:00", "16:00")],
  exceptions: [],
  bufferMin: 10,
};
// Pick a Monday in 2026: 2026-01-05 is Monday
const gen = generateSchedule({
  fromUtc: "2026-01-05T00:00:00.000Z",
  toUtc: "2026-01-05T23:59:59.000Z",
  timezone: "UTC",
  tasks: [
    {
      studentId: "s1",
      tutorId: "t1",
      subject: "Math",
      format: "online",
      durationMin: 60,
      count: 1,
    },
  ],
  tutorAvailability: [tutorAv],
  studentAvailability: [studAv],
  rooms: [],
  existingLessons: [],
  holidaysUtc: [],
  bufferMin: 10,
  draft: true,
});
assert(gen.assigned.length === 1 || gen.unassigned.length === 1, "generate returns assigned or reason");
console.log("All schedule tests passed. assigned=", gen.assigned.length, "unassigned=", gen.unassigned);
