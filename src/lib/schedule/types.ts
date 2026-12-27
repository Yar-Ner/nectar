/** All absolute instants stored/compared as UTC ISO strings. */

export type LessonFormat = "online" | "offline" | "hybrid";

export interface TimeWindow {
  /** 0=Mon ... 6=Sun (ISO weekday - 1) */
  weekday: number;
  /** minutes from midnight in the owner's timezone */
  startMin: number;
  endMin: number;
}

export interface AvailabilityRule {
  id: string;
  ownerId: string;
  ownerType: "tutor" | "student";
  timezone: string;
  windows: TimeWindow[];
  /** UTC ISO ranges when unavailable (vacation, sick) */
  exceptions: Array<{ startUtc: string; endUtc: string; reason?: string }>;
  maxHoursPerWeek?: number;
  bufferMin: number;
}

export interface Room {
  id: string;
  name: string;
  capacity: number;
  location?: string;
  equipment: string[];
  active: boolean;
}

export interface PlannedLesson {
  id: string;
  tutorId: string;
  studentId: string;
  subject: string;
  format: LessonFormat;
  roomId?: string;
  startUtc: string;
  endUtc: string;
  status: "planned" | "completed" | "cancelled" | "no_show" | "draft";
  scheduleRunId?: string;
}

export interface SlotCandidate {
  startUtc: string;
  endUtc: string;
  tutorId: string;
  roomId?: string;
  score: number;
  reasons: string[];
}

export interface GenerateRequest {
  fromUtc: string;
  toUtc: string;
  timezone: string;
  tasks: Array<{
    studentId: string;
    tutorId: string;
    subject: string;
    format: LessonFormat;
    durationMin: number;
    count: number;
    preferredWeekdays?: number[];
  }>;
  tutorAvailability: AvailabilityRule[];
  studentAvailability: AvailabilityRule[];
  rooms: Room[];
  existingLessons: PlannedLesson[];
  holidaysUtc: string[]; // date YYYY-MM-DD in org timezone
  bufferMin: number;
  draft: boolean;
}

export interface GenerateResult {
  assigned: PlannedLesson[];
  unassigned: Array<{ taskIndex: number; studentId: string; reason: string }>;
  conflicts: string[];
  bottlenecks: string[];
}

export interface CollisionCheckInput {
  startUtc: string;
  endUtc: string;
  tutorId: string;
  studentId?: string;
  roomId?: string;
  format: LessonFormat;
  existing: PlannedLesson[];
  rooms: Room[];
  bufferMin: number;
  ignoreLessonId?: string;
}

export interface CollisionResult {
  ok: boolean;
  reasons: string[];
}
