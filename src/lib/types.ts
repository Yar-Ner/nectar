export type Role = "tutor" | "student" | "admin" | "director";
export type StudentStatus = "active" | "paused" | "archived";
export type LeadStatus = "new" | "in_progress" | "converted" | "rejected";
export type LessonStatus = "planned" | "completed" | "cancelled" | "rescheduled" | "no_show" | "draft";
export type LessonFormat = "online" | "offline" | "hybrid";
export type HomeworkStatus = "assigned" | "submitted" | "reviewed";

export interface User {
  id: string;
  email: string;
  password: string;
  role: Role;
  name: string;
  timezone?: string;
  createdAt: string;
}

export interface Student {
  id: string;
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
  leadId?: string;
  preferredFormat?: LessonFormat;
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  id: string;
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
  senderRole: Role;
  body: string;
  attachmentUrl?: string;
  attachmentType?: "image" | "video" | "audio" | "file";
  isRead: boolean;
  createdAt: string;
}

export interface Conversation {
  id: string;
  studentId: string;
  lastMessageAt: string;
  createdAt: string;
}

export interface Material {
  id: string;
  title: string;
  description?: string;
  fileUrl?: string;
  fileName?: string;
  studentIds: string[];
  createdAt: string;
}

export interface Homework {
  id: string;
  studentId: string;
  lessonId?: string;
  title: string;
  description?: string;
  dueAt?: string;
  status: HomeworkStatus;
  feedback?: string;
  grade?: string;
  /** Text answer from student */
  submission?: string;
  /** File attached by tutor to the assignment */
  assignmentFileUrl?: string;
  assignmentFileName?: string;
  /** File submitted by student */
  submissionFileUrl?: string;
  submissionFileName?: string;
  submittedAt?: string;
  createdAt: string;
}

export interface Package {
  id: string;
  studentId: string;
  lessonsTotal: number;
  lessonsLeft: number;
  validUntil?: string;
  createdAt: string;
}

export interface Payment {
  id: string;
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
  name: string;
  capacity: number;
  location?: string;
  equipment: string[];
  active: boolean;
}

export interface AvailabilitySlot {
  id: string;
  ownerId: string;
  ownerType: "tutor" | "student";
  timezone: string;
  weekday: number;
  startHm: string;
  endHm: string;
}

export interface Unavailability {
  id: string;
  ownerId: string;
  startUtc: string;
  endUtc: string;
  reason?: string;
}

export interface StudentApplication {
  id: string;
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
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  meta?: Record<string, unknown>;
  createdAt: string;
}

export interface DB {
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
}
