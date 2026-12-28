import { promises as fs } from "fs";
import path from "path";
import type { DB } from "./types";

function resolveDataPath(): string {
  if (process.env.DATA_PATH) return process.env.DATA_PATH;
  if (process.env.VERCEL || process.env.RENDER || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "ush-db.json");
  }
  return path.join(process.cwd(), "data", "db.json");
}

const DATA_PATH = resolveDataPath();
const SCHOOL = "school-1";
const now = () => new Date().toISOString();

const defaultDB: any = {
  schools: [
    {
      id: SCHOOL,
      name: "Демо Онлайн-школа",
      slug: "demo",
      timezone: "Europe/Moscow",
      bufferMin: 10,
      cancellationPolicyHours: 12,
      slotConfirmRole: "student",
      holdTtlMin: 15,
      subjects: ["Математика", "Физика", "Английский", "Русский", "Подготовка к ЕГЭ/ОГЭ"],
      createdAt: now(),
      landing: {
        enabled: true,
        headline: "Учитесь с комфортом — онлайн и офлайн",
        subheadline: "Индивидуальные занятия с проверенными преподавателями. Математика, языки, подготовка к экзаменам.",
        about: "Мы помогаем школьникам и взрослым достигать целей: от подтягивания оценок до поступления. Гибкое расписание, отчёты родителям, занятия прямо на платформе.",
        subjects: ["Математика", "Физика", "Английский", "Русский", "Подготовка к ЕГЭ/ОГЭ"],
        benefits: [
          "Личный кабинет ученика и родителя",
          "Занятия с видео, доской и чатом",
          "Домашние задания и материалы",
          "Прозрачное расписание и абонементы",
        ],
        ctaText: "Записаться на пробное",
        phone: "+7 (900) 000-00-00",
        email: "hello@demo-school.ru",
        telegram: "",
        primaryColor: "#2563eb",
        coverEmoji: "📚",
      },
    },
  ],
  users: [
    {
      id: "admin-1",
      email: "admin@demo.ru",
      password: "demo123",
      role: "admin",
      name: "Админ Школы",
      schoolId: SCHOOL,
      createdAt: now(),
    },
    {
      id: "tutor-1",
      email: "tutor@demo.ru",
      password: "demo123",
      role: "teacher",
      name: "Иван Репетиторов",
      schoolId: SCHOOL,
      createdAt: now(),
    },
    {
      id: "teacher-2",
      email: "teacher2@demo.ru",
      password: "demo123",
      role: "teacher",
      name: "Мария Учителева",
      schoolId: SCHOOL,
      createdAt: now(),
    },
    {
      id: "student-user-1",
      email: "anna@demo.ru",
      password: "demo123",
      role: "student",
      name: "Анна Козлова",
      schoolId: SCHOOL,
      createdAt: now(),
    },
    {
      id: "parent-1",
      email: "parent@demo.ru",
      password: "demo123",
      role: "parent",
      name: "Мария Козлова",
      schoolId: SCHOOL,
      childStudentIds: ["stu-1"],
      createdAt: now(),
    },
  ],
  students: [
    {
      id: "stu-1",
      schoolId: SCHOOL,
      fullName: "Анна Козлова",
      phone: "+7 900 111-22-33",
      email: "anna@demo.ru",
      parentName: "Мария Козлова",
      parentPhone: "+7 900 111-22-44",
      grade: "9 класс",
      subjects: ["Математика", "Физика"],
      status: "active",
      source: "Сайт",
      userId: "student-user-1",
      teacherIds: ["tutor-1"],
      preferredFormat: "online",
      notes: "",
      createdAt: now(),
      updatedAt: now(),
    },
    {
      id: "stu-2",
      schoolId: SCHOOL,
      fullName: "Максим Петров",
      phone: "+7 900 222-33-44",
      email: "maxim@mail.ru",
      grade: "11 класс",
      subjects: ["Английский"],
      status: "active",
      source: "Рекомендация",
      teacherIds: ["teacher-2"],
      notes: "",
      preferredFormat: "hybrid",
      createdAt: now(),
      updatedAt: now(),
    },
  ],
  leads: [
    {
      id: "lead-1",
      schoolId: SCHOOL,
      name: "Дмитрий",
      phone: "+7 900 333-44-55",
      email: "dima@mail.ru",
      about: "Нужна подготовка к ЕГЭ",
      subject: "Математика",
      status: "new",
      preferredFormat: "online",
      createdAt: now(),
    },
  ],
  lessons: [
    {
      id: "les-1",
      schoolId: SCHOOL,
      studentId: "stu-1",
      tutorId: "tutor-1",
      startsAt: new Date(Date.now() + 3600_000).toISOString(),
      durationMin: 60,
      subject: "Математика",
      format: "online",
      meetingUrl: "https://meet.example.com/demo",
      status: "planned",
      createdAt: now(),
    },
    {
      id: "les-2",
      schoolId: SCHOOL,
      studentId: "stu-2",
      tutorId: "teacher-2",
      startsAt: new Date(Date.now() + 7200_000).toISOString(),
      durationMin: 90,
      subject: "Английский",
      format: "online",
      status: "planned",
      createdAt: now(),
    },
  ],
  conversations: [
    {
      id: "conv-1",
      schoolId: SCHOOL,
      studentId: "stu-1",
      teacherId: "tutor-1",
      lastMessageAt: now(),
      createdAt: now(),
    },
  ],
  messages: [
    {
      id: "msg-1",
      conversationId: "conv-1",
      senderId: "tutor-1",
      senderRole: "teacher",
      body: "Здравствуйте! Напишите, если есть вопросы по ДЗ.",
      isRead: true,
      createdAt: new Date(Date.now() - 86400_000).toISOString(),
    },
    {
      id: "msg-2",
      conversationId: "conv-1",
      senderId: "student-user-1",
      senderRole: "student",
      body: "Хорошо, спасибо!",
      isRead: false,
      createdAt: new Date(Date.now() - 86000_000).toISOString(),
    },
  ],
  materials: [
    {
      id: "mat-1",
      schoolId: SCHOOL,
      title: "Формулы алгебры",
      description: "Краткий конспект. https://example.com/math",
      studentIds: ["stu-1"],
      teacherId: "tutor-1",
      createdAt: now(),
    },
  ],
  homeworks: [
    {
      id: "hw-1",
      schoolId: SCHOOL,
      studentId: "stu-1",
      teacherId: "tutor-1",
      title: "Упражнения 12–15",
      description: "Решить задачи. https://example.com/hw",
      dueAt: new Date(Date.now() + 3 * 86400_000).toISOString(),
      status: "assigned",
      createdAt: now(),
    },
  ],
  packages: [
    {
      id: "pkg-1",
      schoolId: SCHOOL,
      studentId: "stu-1",
      lessonsTotal: 8,
      lessonsLeft: 5,
      createdAt: now(),
    },
  ],
  payments: [],
  rooms: [
    {
      id: "room-1",
      schoolId: SCHOOL,
      name: "Кабинет 101",
      capacity: 6,
      location: "1 этаж",
      equipment: ["доска", "проектор"],
      active: true,
    },
  ],
  availability: [],
  unavailability: [],
  studentApplications: [],
  tutorApplications: [],
  sessionFeedback: [],
  ledger: [],
  auditLogs: [],
  notifications: [],
  classrooms: [],
  invites: [],
  slotOffers: [],
};

function migrate(db: any): DB {
  if (!db.schools?.length) {
    db.schools = defaultDB.schools;
  }
  const schoolId = db.schools[0]?.id || SCHOOL;

  const ensureSchool = (arr: any[], key = "schoolId") => {
    if (!Array.isArray(arr)) return [];
    return arr.map((item) => ({ ...item, [key]: item[key] || schoolId }));
  };

  db.users = (db.users || []).map((u: any) => ({
    ...u,
    schoolId: u.schoolId || schoolId,
    role:
      u.role === "tutor"
        ? "teacher"
        : u.role === "director"
          ? "admin"
          : u.role || "student",
  }));

  db.students = (db.students || []).map((s: any) => ({
    ...s,
    schoolId: s.schoolId || schoolId,
    teacherIds: s.teacherIds || (s.id === "stu-1" ? ["tutor-1"] : s.id === "stu-2" ? ["teacher-2"] : []),
  }));

  db.leads = ensureSchool(db.leads);
  db.lessons = ensureSchool(db.lessons);
  db.conversations = ensureSchool(db.conversations);
  db.materials = ensureSchool(db.materials);
  db.homeworks = ensureSchool(db.homeworks);
  db.packages = ensureSchool(db.packages);
  db.payments = ensureSchool(db.payments);
  db.rooms = ensureSchool(db.rooms);
  db.studentApplications = ensureSchool(db.studentApplications);
  db.tutorApplications = ensureSchool(db.tutorApplications);

  const emptyKeys = [
    "schools",
    "users",
    "students",
    "leads",
    "lessons",
    "conversations",
    "messages",
    "materials",
    "homeworks",
    "packages",
    "payments",
    "rooms",
    "availability",
    "unavailability",
    "studentApplications",
    "tutorApplications",
    "sessionFeedback",
    "ledger",
    "auditLogs",
    "notifications",
    "classrooms",
    "invites",
    "slotOffers",
  ];
  for (const k of emptyKeys) {
    if (!Array.isArray(db[k])) db[k] = defaultDB[k] || [];
  }

  // seed parent if missing
  if (!db.users.some((u: any) => u.role === "parent")) {
    db.users.push(defaultDB.users.find((u: any) => u.role === "parent"));
  }
  if (!db.users.some((u: any) => u.role === "admin")) {
    db.users.push(defaultDB.users.find((u: any) => u.role === "admin"));
  }

  return db as DB;
}

let memory: DB | null = null;
let writeQueue: Promise<void> = Promise.resolve();

async function ensureDB(): Promise<void> {
  if (memory) return;
  try {
    await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  } catch {
    /* ok */
  }
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ DATA_PATH, "utf-8");
    memory = migrate(JSON.parse(raw));
  } catch {
    memory = migrate(JSON.parse(JSON.stringify(defaultDB)));
    try {
      await fs.writeFile(/*turbopackIgnore: true*/ DATA_PATH, JSON.stringify(memory, null, 2), "utf-8");
    } catch {
      /* memory only */
    }
  }
}

export async function readDB(): Promise<DB> {
  await ensureDB();
  return memory as DB;
}

export async function writeDB(db: DB): Promise<void> {
  memory = db;
  writeQueue = writeQueue.then(async () => {
    try {
      await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
      await fs.writeFile(/*turbopackIgnore: true*/ DATA_PATH, JSON.stringify(db, null, 2), "utf-8");
    } catch (e) {
      console.error("writeDB fs failed", e);
    }
  });
  await writeQueue;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
