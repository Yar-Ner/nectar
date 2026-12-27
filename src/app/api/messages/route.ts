import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import type { Message } from "@/lib/types";

const MAX_IMAGE = 3 * 1024 * 1024; // ~3MB data URL budget for JSON store
const MAX_AUDIO = 5 * 1024 * 1024;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const conversationId = searchParams.get("conversationId");
  const studentId = searchParams.get("studentId");
  const db = await readDB();

  if (conversationId) {
    const messages = db.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return NextResponse.json(messages);
  }

  if (studentId) {
    const conversations = db.conversations.filter((c) => c.studentId === studentId);
    const convIds = new Set(conversations.map((c) => c.id));
    const messages = db.messages.filter((m) => convIds.has(m.conversationId));
    return NextResponse.json({ conversations, messages, students: db.students });
  }

  return NextResponse.json({
    conversations: db.conversations,
    messages: db.messages,
    students: db.students,
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  let conversationId = body.conversationId as string | undefined;

  if (!conversationId && body.studentId) {
    let conv = db.conversations.find((c) => c.studentId === body.studentId);
    if (!conv) {
      conv = {
        id: uid("conv"),
        studentId: body.studentId,
        lastMessageAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      db.conversations.push(conv);
    }
    conversationId = conv.id;
  }

  if (!conversationId) {
    return NextResponse.json({ error: "conversationId or studentId required" }, { status: 400 });
  }

  const attachmentType = body.attachmentType as Message["attachmentType"] | undefined;
  const attachmentUrl = body.attachmentUrl as string | undefined;

  if (attachmentUrl && attachmentType === "image" && attachmentUrl.length > MAX_IMAGE) {
    return NextResponse.json({ error: "Изображение слишком большое (макс ~2 МБ)" }, { status: 400 });
  }
  if (attachmentUrl && attachmentType === "audio" && attachmentUrl.length > MAX_AUDIO) {
    return NextResponse.json({ error: "Голосовое слишком большое (макс ~3 МБ)" }, { status: 400 });
  }
  if (attachmentType && !["image", "video", "audio", "file"].includes(attachmentType)) {
    return NextResponse.json({ error: "Недопустимый тип вложения" }, { status: 400 });
  }
  if (!body.body?.trim() && !attachmentUrl) {
    return NextResponse.json({ error: "Пустое сообщение" }, { status: 400 });
  }

  const msg: Message = {
    id: uid("msg"),
    conversationId,
    senderId: body.senderId || "tutor-1",
    senderRole: body.senderRole || "tutor",
    body: (body.body || "").trim() || (attachmentType === "audio" ? "🎤 Голосовое" : attachmentType === "image" ? "🖼 Фото" : ""),
    attachmentUrl,
    attachmentType,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  db.messages.push(msg);
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (conv) conv.lastMessageAt = msg.createdAt;
  await writeDB(db);
  return NextResponse.json(msg, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  if (body.markRead && body.conversationId) {
    for (const m of db.messages) {
      if (m.conversationId === body.conversationId && m.senderId !== body.readerId) {
        m.isRead = true;
      }
    }
    await writeDB(db);
  }
  return NextResponse.json({ ok: true });
}
