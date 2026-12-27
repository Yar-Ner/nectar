import { promises as fs } from "fs";
import path from "path";
import type { DB } from "./types";

const DATA_PATH = path.join(process.cwd(), "data", "db.json");

const defaultDB: any = {
  users: [
    {
      id: "tutor-1",
      email: "tutor@demo.ru",
      password: "demo123",
      role: "tutor",
      name: "Иван Репетиторов",
      createdAt: new Date().toISOString(),
    },
    {
      id: "student-user-1",
      email: "anna@demo.ru",
      password: "demo123",
      role: "student",
      name: "Анна Козлова",
      createdAt: new Date().toISOString(),
    },
  ],
  students: [
    {
      id: "stu-1",
      fullName: "Анна Козлова",
      phone: "+7 900 111-22-33",
      email: "anna@demo.ru",
      parentName: "Мария Козлова",
      parentPhone: "+7 900 111-22-44",
      grade: "9 класс",
      subjects: ["Математика", "Физика"],
      status: "active",
      source: "Сайт",
      notes: "Готовится к ОГЭ. Сильна в алгебре, слабее геометрия.",
      userId: "student-user-1",
      createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "stu-2",
      fullName: "Максим Петров",
      phone: "+7 900 222-33-44",
      email: "maxim@mail.ru",
      grade: "11 класс",
      subjects: ["Физика"],
      status: "active",
      source: "Рекомендация",
      notes: "ЕГЭ, профиль.",
      createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "stu-3",
      fullName: "Елена Смирнова",
      phone: "+7 900 333-44-55",
      grade: "7 класс",
      subjects: ["Английский"],
      status: "paused",
      source: "Telegram",
      createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  leads: [
    {
      id: "lead-1",
      name: "Дмитрий",
      phone: "+7 900 555-66-77",
      email: "dima@mail.ru",
      about: "Нужна подготовка к ЕГЭ по математике",
      subject: "Математика",
      status: "new",
      createdAt: new Date(Date.now() - 2 * 3600000).toISOString(),
    },
    {
      id: "lead-2",
      name: "Ольга",
      phone: "@olga_eng",
      about: "Английский для ребёнка 5 класс",
      subject: "Английский",
      status: "in_progress",
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ],
  lessons: [
    {
      id: "les-1",
      studentId: "stu-1",
      startsAt: new Date(new Date().setHours(10, 0, 0, 0)).toISOString(),
      durationMin: 60,
      subject: "Математика",
      format: "online",
      meetingUrl: "https://meet.jit.si/demo-math",
      status: "planned",
      createdAt: new Date().toISOString(),
    },
    {
      id: "les-2",
      studentId: "stu-2",
      startsAt: new Date(new Date().setHours(12, 30, 0, 0)).toISOString(),
      durationMin: 90,
      subject: "Физика",
      format: "offline",
      status: "planned",
      createdAt: new Date().toISOString(),
    },
    {
      id: "les-3",
      studentId: "stu-1",
      startsAt: new Date(new Date().setHours(16, 0, 0, 0)).toISOString(),
      durationMin: 60,
      subject: "Физика",
      format: "online",
      meetingUrl: "https://meet.jit.si/demo-phys",
      status: "planned",
      createdAt: new Date().toISOString(),
    },
    {
      id: "les-4",
      studentId: "stu-1",
      startsAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      durationMin: 60,
      subject: "Математика",
      format: "online",
      status: "completed",
      comment: "Разобрали квадратные уравнения. ДЗ: задачи 12-18.",
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
  ],
  conversations: [
    {
      id: "conv-1",
      studentId: "stu-1",
      lastMessageAt: new Date(Date.now() - 3600000).toISOString(),
      createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
    },
    {
      id: "conv-2",
      studentId: "stu-2",
      lastMessageAt: new Date(Date.now() - 86400000).toISOString(),
      createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
    },
  ],
  messages: [
    {
      id: "msg-1",
      conversationId: "conv-1",
      senderId: "tutor-1",
      senderRole: "tutor",
      body: "Привет! Завтра в 10:00 занимаемся. Ссылку скину утром.",
      isRead: true,
      createdAt: new Date(Date.now() - 7200000).toISOString(),
    },
    {
      id: "msg-2",
      conversationId: "conv-1",
      senderId: "student-user-1",
      senderRole: "student",
      body: "Хорошо, спасибо! Можно чуть раньше начать?",
      isRead: false,
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      id: "msg-3",
      conversationId: "conv-2",
      senderId: "tutor-1",
      senderRole: "tutor",
      body: "Максим, не забудь тетрадь с формулами на занятие.",
      isRead: true,
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ],
  materials: [
    {
      id: "mat-1",
      title: "Квадратные уравнения — шпаргалка",
      description: "Формулы и примеры",
      fileUrl: "#",
      studentIds: ["stu-1"],
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    {
      id: "mat-2",
      title: "Законы Ньютона",
      description: "Конспект для ЕГЭ",
      fileUrl: "#",
      studentIds: ["stu-2"],
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
  ],
  homeworks: [
    {
      id: "hw-1",
      studentId: "stu-1",
      lessonId: "les-4",
      title: "Задачи 12–18 по квадратным уравнениям",
      description: "Решить из сборника, прислать фото",
      dueAt: new Date(Date.now() + 2 * 86400000).toISOString(),
      status: "assigned",
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
  ],
  packages: [
    {
      id: "pkg-1",
      studentId: "stu-1",
      lessonsTotal: 8,
      lessonsLeft: 5,
      validUntil: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
      createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
    },
    {
      id: "pkg-2",
      studentId: "stu-2",
      lessonsTotal: 4,
      lessonsLeft: 1,
      createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
    },
  ],
  payments: [
    {
      id: "pay-1",
      studentId: "stu-1",
      packageId: "pkg-1",
      amount: 12000,
      currency: "RUB",
      method: "Перевод",
      paidAt: new Date(Date.now() - 25 * 86400000).toISOString(),
      comment: "Абонемент 8 занятий",
      createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
    },
    {
      id: "pay-2",
      studentId: "stu-2",
      packageId: "pkg-2",
      amount: 6000,
      currency: "RUB",
      method: "Наличные",
      paidAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
    },
  ],
};

function migrate(db: any): DB {
  const empty = {
    rooms: [] as any[],
    availability: [] as any[],
    unavailability: [] as any[],
    studentApplications: [] as any[],
    tutorApplications: [] as any[],
    sessionFeedback: [] as any[],
    ledger: [] as any[],
    auditLogs: [] as any[],
  };
  const merged = { ...empty, ...db };
  if (!merged.rooms?.length) {
    merged.rooms = [
      { id: "room-1", name: "Кабинет 101", capacity: 6, location: "1 этаж", equipment: ["доска", "проектор"], active: true },
      { id: "room-2", name: "Кабинет 203", capacity: 4, location: "2 этаж", equipment: ["доска"], active: true },
    ];
  }
  if (!merged.availability?.length) {
    // Mon-Fri 9-18 tutor, student sample
    const mk = (ownerId: string, ownerType: string, weekday: number, startHm: string, endHm: string) => ({
      id: `av-${ownerId}-${weekday}-${startHm}`,
      ownerId,
      ownerType,
      timezone: "Europe/Moscow",
      weekday,
      startHm,
      endHm,
    });
    merged.availability = [];
    for (let d = 0; d < 5; d++) {
      merged.availability.push(mk("tutor-1", "tutor", d, "09:00", "18:00"));
      merged.availability.push(mk("stu-1", "student", d, "10:00", "17:00"));
    }
  }
  for (const key of Object.keys(empty)) {
    if (!Array.isArray(merged[key])) merged[key] = [];
  }
  return merged as DB;
}

async function ensureDB(): Promise<void> {
  const dir = path.dirname(DATA_PATH);
  await fs.mkdir(dir, { recursive: true });
  try {
    await fs.access(DATA_PATH);
  } catch {
    const seed = migrate(defaultDB as any);
    await fs.writeFile(DATA_PATH, JSON.stringify(seed, null, 2), "utf-8");
  }
}

export async function readDB(): Promise<DB> {
  await ensureDB();
  const raw = await fs.readFile(DATA_PATH, "utf-8");
  const db = migrate(JSON.parse(raw));
  return db;
}

export async function writeDB(db: DB): Promise<void> {
  await ensureDB();
  await fs.writeFile(DATA_PATH, JSON.stringify(db, null, 2), "utf-8");
}

export function uid(prefix = "id"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
