export type Role = "tutor" | "student" | "admin";
export type StudentStatus = "active" | "paused" | "archived";
export type LeadStatus = "new" | "in_progress" | "converted" | "rejected";
export type LessonStatus = "planned" | "completed" | "cancelled" | "rescheduled";
export type LessonFormat = "online" | "offline";
export type HomeworkStatus = "assigned" | "submitted" | "reviewed";

export interface User {
  id: string;
  email: string;
  password: string; // plain for demo only
  role: Role;
  name: string;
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
  convertedStudentId?: string;
  createdAt: string;
}

export interface Lesson {
  id: string;
  studentId: string;
  startsAt: string;
  durationMin: number;
  subject: string;
  format: LessonFormat;
  meetingUrl?: string;
  status: LessonStatus;
  comment?: string;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: Role;
  body: string;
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
  studentIds: string[]; // empty = all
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
  submission?: string;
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
}
