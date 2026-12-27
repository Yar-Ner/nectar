import { checkCollision } from "./collision";
import { expandAvailability, intersectIntervals } from "./availability";
import { addMinutesUtc } from "./time";
import type {
  GenerateRequest,
  GenerateResult,
  PlannedLesson,
  Room,
  SlotCandidate,
} from "./types";

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function stepMinutes(durationMin: number): number {
  // search granularity: 15 min or half duration
  return Math.min(15, Math.max(5, Math.floor(durationMin / 2)));
}

/** Score: prefer earlier in preferred window, online without room pressure, lower load. */
function scoreSlot(
  startUtc: string,
  format: string,
  roomId: string | undefined,
  tutorLoad: number
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 100;
  const hour = new Date(startUtc).getUTCHours();
  // Prefer daytime UTC+3 ~ 8-18 local rough
  if (hour >= 5 && hour <= 15) {
    score += 10;
    reasons.push("дневное время");
  } else {
    score -= 5;
  }
  if (format === "online") {
    score += 5;
    reasons.push("онлайн — без кабинета");
  }
  if (roomId) reasons.push(`кабинет ${roomId}`);
  score -= tutorLoad * 2;
  if (tutorLoad > 20) reasons.push("высокая нагрузка преподавателя");
  return { score, reasons };
}

export function suggestSlots(params: {
  fromUtc: string;
  toUtc: string;
  durationMin: number;
  tutorId: string;
  studentId: string;
  format: "online" | "offline" | "hybrid";
  tutorAvail: GenerateRequest["tutorAvailability"][0];
  studentAvail: GenerateRequest["studentAvailability"][0];
  rooms: Room[];
  existing: PlannedLesson[];
  bufferMin: number;
  limit?: number;
}): SlotCandidate[] {
  const {
    fromUtc,
    toUtc,
    durationMin,
    tutorId,
    studentId,
    format,
    tutorAvail,
    studentAvail,
    rooms,
    existing,
    bufferMin,
    limit = 10,
  } = params;

  const tutorSlots = expandAvailability(tutorAvail, fromUtc, toUtc);
  const studentSlots = expandAvailability(studentAvail, fromUtc, toUtc);
  const windows = intersectIntervals(tutorSlots, studentSlots);
  const candidates: SlotCandidate[] = [];
  const step = stepMinutes(durationMin);
  const needRoom = format === "offline" || format === "hybrid";
  const roomPool = needRoom ? rooms.filter((r) => r.active) : [undefined];

  if (needRoom && roomPool.length === 0) {
    return [];
  }

  const tutorLoad = existing.filter(
    (l) => l.tutorId === tutorId && l.status !== "cancelled"
  ).length;

  for (const w of windows) {
    let t = new Date(w.startUtc).getTime();
    const wEnd = new Date(w.endUtc).getTime();
    while (t + durationMin * 60_000 <= wEnd) {
      const startUtc = new Date(t).toISOString();
      const endUtc = addMinutesUtc(startUtc, durationMin);
      for (const room of roomPool) {
        const roomId = room?.id;
        const coll = checkCollision({
          startUtc,
          endUtc,
          tutorId,
          studentId,
          roomId,
          format,
          existing,
          rooms,
          bufferMin,
        });
        if (!coll.ok) {
          t += step * 60_000;
          continue;
        }
        const { score, reasons } = scoreSlot(startUtc, format, roomId, tutorLoad);
        candidates.push({
          startUtc,
          endUtc,
          tutorId,
          roomId,
          score,
          reasons,
        });
      }
      t += step * 60_000;
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  // dedupe by start+room
  const seen = new Set<string>();
  const unique: SlotCandidate[] = [];
  for (const c of candidates) {
    const k = `${c.startUtc}|${c.roomId || ""}`;
    if (seen.has(k)) continue;
    seen.add(k);
    unique.push(c);
    if (unique.length >= limit) break;
  }
  return unique;
}

/**
 * Year/period generator: greedy assignment by task order.
 * Deterministic given same input order.
 */
export function generateSchedule(req: GenerateRequest): GenerateResult {
  const assigned: PlannedLesson[] = [];
  const unassigned: GenerateResult["unassigned"] = [];
  const conflicts: string[] = [];
  const bottlenecks: string[] = [];
  const working: PlannedLesson[] = [
    ...req.existingLessons.filter((l) => l.status !== "cancelled"),
  ];
  const runId = req.draft ? `draft-${uid("run")}` : uid("run");

  const holidaySet = new Set(req.holidaysUtc);

  for (let ti = 0; ti < req.tasks.length; ti++) {
    const task = req.tasks[ti];
    const tutorRule = req.tutorAvailability.find((a) => a.ownerId === task.tutorId);
    const studentRule = req.studentAvailability.find(
      (a) => a.ownerId === task.studentId
    );
    if (!tutorRule || !studentRule) {
      unassigned.push({
        taskIndex: ti,
        studentId: task.studentId,
        reason: !tutorRule ? "нет доступности преподавателя" : "нет доступности ученика",
      });
      continue;
    }

    let placed = 0;
    for (let n = 0; n < task.count; n++) {
      const slots = suggestSlots({
        fromUtc: req.fromUtc,
        toUtc: req.toUtc,
        durationMin: task.durationMin,
        tutorId: task.tutorId,
        studentId: task.studentId,
        format: task.format,
        tutorAvail: tutorRule,
        studentAvail: studentRule,
        rooms: req.rooms,
        existing: working,
        bufferMin: req.bufferMin,
        limit: 30,
      }).filter((s) => {
        if (task.preferredWeekdays && task.preferredWeekdays.length) {
          const wd = new Date(s.startUtc).getUTCDay();
          const mon0 = wd === 0 ? 6 : wd - 1;
          // preferred in local tz would be better; use UTC weekday as approx + filter holidays by date
          if (!task.preferredWeekdays.includes(mon0)) return false;
        }
        const ymd = s.startUtc.slice(0, 10);
        if (holidaySet.has(ymd)) return false;
        return true;
      });

      if (slots.length === 0) {
        unassigned.push({
          taskIndex: ti,
          studentId: task.studentId,
          reason: `не найден слот #${n + 1} (формат ${task.format}, ${task.durationMin} мин)`,
        });
        bottlenecks.push(
          `Ученик ${task.studentId} / преподаватель ${task.tutorId}: нет пересечения окон или заняты кабинеты`
        );
        break;
      }

      const best = slots[0];
      const lesson: PlannedLesson = {
        id: uid("les"),
        tutorId: task.tutorId,
        studentId: task.studentId,
        subject: task.subject,
        format: task.format,
        roomId: best.roomId,
        startUtc: best.startUtc,
        endUtc: best.endUtc,
        status: req.draft ? "draft" : "planned",
        scheduleRunId: runId,
      };
      // final collision guard
      const guard = checkCollision({
        startUtc: lesson.startUtc,
        endUtc: lesson.endUtc,
        tutorId: lesson.tutorId,
        studentId: lesson.studentId,
        roomId: lesson.roomId,
        format: lesson.format,
        existing: working,
        rooms: req.rooms,
        bufferMin: req.bufferMin,
      });
      if (!guard.ok) {
        conflicts.push(...guard.reasons);
        unassigned.push({
          taskIndex: ti,
          studentId: task.studentId,
          reason: guard.reasons.join("; "),
        });
        break;
      }
      working.push(lesson);
      assigned.push(lesson);
      placed++;
    }
    if (placed < task.count && placed > 0) {
      bottlenecks.push(
        `Частично: ${task.studentId} — ${placed}/${task.count}`
      );
    }
  }

  return { assigned, unassigned, conflicts, bottlenecks };
}
