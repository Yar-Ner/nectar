export type Role = "admin" | "teacher" | "student" | "parent";
export type StudentStatus = "active" | "paused" | "archived";
export type LeadStatus = "new" | "in_progress" | "converted" | "rejected";
export type LessonStatus =
  | "planned"
  | "completed"
  | "cancelled"
  | "rescheduled"
  | "no_show"
  | "draft";
export type LessonFormat = "online" | "offline" | "hybrid";
export type HomeworkStatus = "assigned" | "submitted" | "reviewed";

/** Online-school tenant (workspace of one admin) */
export interface SchoolLanding {
  enabled: boolean;
  headline: string;
  subheadline: string;
  about: string;
  subjects: string[];
  benefits: string[];
  ctaText: string;
  phone?: string;
  email?: string;
  telegram?: string;
  primaryColor?: string;
  coverEmoji?: string;
}

export interface School {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  createdAt: string;
  landing?: SchoolLanding;
  /** subjects catalog */
  subjects?: string[];
  /** minutes buffer between lessons */
  bufferMin?: number;
  /** free cancel if more than N hours before start */
  cancellationPolicyHours?: number;
  /** who confirms offers: admin | student | teacher */
  slotConfirmRole?: "admin" | "student" | "teacher";
  /** hold TTL minutes */
  holdTtlMin?: number;
}

export interface User {
  id: string;
  email: string;
  password: string;
  role: Role;
  name: string;
  schoolId: string;
  /** parent → linked student ids */
  childStudentIds?: string[];
  timezone?: string;
  createdAt: string;
}

export interface Student {
  id: string;
  schoolId: string;
  fullName: string;
  phone?: string;
  email?: string;
  parentName?: string;
  parentPhone?: string;
  grade?: string;
  subjects: string[];
  status: StudentStatus;
  source?: string;
  notes?: string;
  userId?: string;
  /** assigned teacher user ids */
  teacherIds: string[];
  leadId?: string;
  preferredFormat?: LessonFormat;
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  id: string;
  schoolId: string;
  name: string;
  phone: string;
  email?: string;
  about?: string;
  subject?: string;
  status: LeadStatus;
  preferredFormat?: LessonFormat;
  availabilityNote?: string;
  convertedStudentId?: string;
  createdAt: string;
}

export interface Lesson {
  id: string;
  schoolId: string;
  studentId: string;
  tutorId?: string;
  startsAt: string;
  durationMin: number;
  endAt?: string;
  subject: string;
  format: LessonFormat;
  meetingUrl?: string;
  roomId?: string;
  status: LessonStatus;
  comment?: string;
  scheduleRunId?: string;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: Role | "tutor";
  body: string;
  attachmentUrl?: string;
  attachmentType?: "image" | "video" | "audio" | "file";
  isRead: boolean;
  createdAt: string;
}

export interface Conversation {
  id: string;
  schoolId: string;
  studentId: string;
  teacherId?: string;
  lastMessageAt: string;
  createdAt: string;
}

export interface Material {
  id: string;
  schoolId: string;
  title: string;
  description?: string;
  fileUrl?: string;
  fileName?: string;
  studentIds: string[];
  teacherId?: string;
  createdAt: string;
}

export interface Homework {
  id: string;
  schoolId: string;
  studentId: string;
  lessonId?: string;
  teacherId?: string;
  title: string;
  description?: string;
  dueAt?: string;
  status: HomeworkStatus;
  feedback?: string;
  grade?: string;
  submission?: string;
  assignmentFileUrl?: string;
  assignmentFileName?: string;
  submissionFileUrl?: string;
  submissionFileName?: string;
  submittedAt?: string;
  createdAt: string;
}

export interface Package {
  id: string;
  schoolId: string;
  studentId: string;
  lessonsTotal: number;
  lessonsLeft: number;
  validUntil?: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  schoolId: string;
  studentId: string;
  packageId?: string;
  amount: number;
  currency: string;
  method: string;
  paidAt: string;
  comment?: string;
  createdAt: string;
}

export interface Room {
  id: string;
  schoolId: string;
  name: string;
  capacity: number;
  location?: string;
  equipment: string[];
  active: boolean;
}

export interface AvailabilitySlot {
  id: string;
  schoolId?: string;
  ownerId: string;
  ownerType: "tutor" | "student" | "teacher";
  timezone: string;
  weekday: number;
  startHm: string;
  endHm: string;
}

export interface Unavailability {
  id: string;
  schoolId?: string;
  ownerId: string;
  startUtc: string;
  endUtc: string;
  reason?: string;
}

export interface StudentApplication {
  id: string;
  schoolId: string;
  name: string;
  phone: string;
  email?: string;
  subject: string;
  format: LessonFormat;
  durationMin: number;
  frequencyPerWeek: number;
  goals?: string;
  availability: Array<{ weekday: number; startHm: string; endHm: string }>;
  status: "new" | "approved" | "rejected" | "imported";
  studentId?: string;
  createdAt: string;
}

export interface TutorApplication {
  id: string;
  schoolId: string;
  name: string;
  email: string;
  subjects: string[];
  bio?: string;
  status: "pending" | "approved" | "rejected";
  rate?: number;
  createdAt: string;
}

export interface SessionFeedback {
  id: string;
  lessonId: string;
  rating?: number;
  progressNote?: string;
  homework?: string;
  noteForParent?: string;
  noteForAdmin?: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  studentId: string;
  packageId: string;
  lessonId: string;
  type: "debit" | "credit" | "hold" | "release";
  amountLessons: number;
  createdAt: string;
  idempotencyKey: string;
}

export interface AuditLog {
  id: string;
  schoolId?: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  meta?: Record<string, unknown>;
  createdAt: string;
}


export interface Notification {
  id: string;
  schoolId: string;
  userId: string;
  title: string;
  body: string;
  type: "lesson" | "homework" | "message" | "system" | "finance" | "application";
  href?: string;
  entityType?: string;
  entityId?: string;
  read: boolean;
  createdAt: string;
}

export interface BoardStroke {
  id: string;
  userId: string;
  userName: string;
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
  createdAt: string;
  tool?: "pen" | "highlighter" | "eraser" | "line" | "rect" | "ellipse";
}

export interface ClassroomChatMsg {
  id: string;
  userId: string;
  userName: string;
  body: string;
  createdAt: string;
}

export interface ClassroomPresence {
  userId: string;
  userName: string;
  role: string;
  joinedAt: string;
  lastSeenAt: string;
}

export interface ClassroomSignal {
  id: string;
  fromUserId: string;
  toUserId: string;
  type: "offer" | "answer" | "ice";
  payload: string;
  createdAt: string;
}

export interface ClassroomSession {
  lessonId: string;
  schoolId: string;
  strokes: BoardStroke[];
  chat: ClassroomChatMsg[];
  presence: ClassroomPresence[];
  signals: ClassroomSignal[];
  updatedAt: string;
}


/** Invite link for onboarding tutor/student/parent into a school */
export interface Invite {
  id: string;
  schoolId: string;
  token: string;
  role: "teacher" | "student" | "parent";
  email?: string;
  /** for parent invite — prebind children */
  childStudentIds?: string[];
  createdBy: string;
  expiresAt: string;
  maxUses: number;
  usedCount: number;
  consumedAt?: string;
  createdAt: string;
}

export type SlotOfferStatus = "pending" | "held" | "confirmed" | "expired" | "declined" | "cancelled";

/** Proposed time options for a student (from application or admin) */
export interface SlotOffer {
  id: string;
  schoolId: string;
  studentId?: string;
  applicationId?: string;
  tutorId: string;
  subject: string;
  format: LessonFormat;
  startsAt: string;
  endsAt: string;
  durationMin: number;
  roomId?: string;
  status: SlotOfferStatus;
  holdUntil?: string;
  holdByUserId?: string;
  lessonId?: string;
  createdBy: string;
  createdAt: string;
}

export interface DB {
  schools: School[];
  users: User[];
  students: Student[];
  leads: Lead[];
  lessons: Lesson[];
  conversations: Conversation[];
  messages: Message[];
  materials: Material[];
  homeworks: Homework[];
  packages: Package[];
  payments: Payment[];
  rooms: Room[];
  availability: AvailabilitySlot[];
  unavailability: Unavailability[];
  studentApplications: StudentApplication[];
  tutorApplications: TutorApplication[];
  sessionFeedback: SessionFeedback[];
  ledger: LedgerEntry[];
  auditLogs: AuditLog[];
  notifications: Notification[];
  classrooms: ClassroomSession[];
  invites: Invite[];
  slotOffers: SlotOffer[];
}
