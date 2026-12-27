import { promises as fs } from "fs";
import path from "path";
import type { DB } from "./types";

function resolveDataPath(): string {
  if (process.env.DATA_PATH) return process.env.DATA_PATH;
  // Vercel/Render: only /tmp is writable
  if (process.env.VERCEL || process.env.RENDER || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "ush-db.json");
  }
  return path.join(process.cwd(), "data", "db.json");
}

const DATA_PATH = resolveDataPath();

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
      userId: "student-user-1",
      notes: "",
      preferredFormat: "online",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "stu-2",
      fullName: "Максим Петров",
      phone: "+7 900 222-33-44",
      email: "maxim@mail.ru",
      grade: "11 класс",
      subjects: ["Английский"],
      status: "active",
      source: "Рекомендация",
      notes: "",
      preferredFormat: "hybrid",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  leads: [
    {
      id: "lead-1",
      name: "Дмитрий",
      phone: "+7 900 333-44-55",
      email: "dima@mail.ru",
      about: "Нужна подготовка к ЕГЭ",
      subject: "Математика",
      status: "new",
      preferredFormat: "online",
      createdAt: new Date().toISOString(),
    },
  ],
  lessons: [
    {
      id: "les-1",
      studentId: "stu-1",
      tutorId: "tutor-1",
      startsAt: new Date(Date.now() + 3600_000).toISOString(),
      durationMin: 60,
      subject: "Математика",
      format: "online",
      meetingUrl: "https://meet.example.com/demo",
      status: "planned",
      createdAt: new Date().toISOString(),
    },
    {
      id: "les-2",
      studentId: "stu-2",
      tutorId: "tutor-1",
      startsAt: new Date(Date.now() + 7200_000).toISOString(),
      durationMin: 90,
      subject: "Английский",
      format: "online",
      status: "planned",
      createdAt: new Date().toISOString(),
    },
  ],
  conversations: [
    {
      id: "conv-1",
      studentId: "stu-1",
      lastMessageAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    },
  ],
  messages: [
    {
      id: "msg-1",
      conversationId: "conv-1",
      senderId: "tutor-1",
      senderRole: "tutor",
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
      title: "Формулы алгебры",
      description: "Краткий конспект. Сайт справочник: https://example.com/math",
      studentIds: ["stu-1"],
      createdAt: new Date().toISOString(),
    },
  ],
  homeworks: [
    {
      id: "hw-1",
      studentId: "stu-1",
      title: "Упражнения 12–15",
      description: "Решить задачи. Подробности: https://example.com/hw",
      dueAt: new Date(Date.now() + 3 * 86400_000).toISOString(),
      status: "assigned",
      createdAt: new Date().toISOString(),
    },
  ],
  packages: [
    {
      id: "pkg-1",
      studentId: "stu-1",
      lessonsTotal: 8,
      lessonsLeft: 5,
      createdAt: new Date().toISOString(),
    },
  ],
  payments: [],
  rooms: [],
  availability: [],
  unavailability: [],
  studentApplications: [],
  tutorApplications: [],
  sessionFeedback: [],
  ledger: [],
  auditLogs: [],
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
    materials: [] as any[],
    homeworks: [] as any[],
    packages: [] as any[],
    payments: [] as any[],
    messages: [] as any[],
    conversations: [] as any[],
    lessons: [] as any[],
    students: [] as any[],
    leads: [] as any[],
    users: [] as any[],
  };
  const merged = { ...empty, ...db };
  if (!merged.rooms?.length) {
    merged.rooms = [
      {
        id: "room-1",
        name: "Кабинет 101",
        capacity: 6,
        location: "1 этаж",
        equipment: ["доска", "проектор"],
        active: true,
      },
      {
        id: "room-2",
        name: "Кабинет 203",
        capacity: 4,
        location: "2 этаж",
        equipment: ["доска"],
        active: true,
      },
    ];
  }
  if (!merged.availability?.length) {
    const mk = (
      ownerId: string,
      ownerType: string,
      weekday: number,
      startHm: string,
      endHm: string
    ) => ({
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

/** Process-local cache so serverless instances keep writes for the warm lifetime */
let memory: DB | null = null;
let writeQueue: Promise<void> = Promise.resolve();

async function ensureDB(): Promise<void> {
  if (memory) return;
  const dir = path.dirname(DATA_PATH);
  try {
    await fs.mkdir(dir, { recursive: true });
  } catch {
    /* /tmp always exists */
  }
  try {
    const raw = await fs.readFile(DATA_PATH, "utf-8");
    memory = migrate(JSON.parse(raw));
  } catch {
    memory = migrate(defaultDB);
    try {
      await fs.writeFile(DATA_PATH, JSON.stringify(memory, null, 2), "utf-8");
    } catch {
      /* memory-only fallback */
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
      const dir = path.dirname(DATA_PATH);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(DATA_PATH, JSON.stringify(db, null, 2), "utf-8");
    } catch (e) {
      console.error("writeDB filesystem failed, using memory only", e);
    }
  });
  await writeQueue;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
