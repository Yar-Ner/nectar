import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest, visibleStudents, canAccessStudent } from "@/lib/access";
import { logActivity, notifyUser } from "@/lib/activity";
import type { Message } from "@/lib/types";

const MAX_IMAGE = 3 * 1024 * 1024;
const MAX_AUDIO = 5 * 1024 * 1024;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const conversationId = searchParams.get("conversationId");
  const studentId = searchParams.get("studentId");
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });

  const vids = new Set(visibleStudents(db, actor).map((s) => s.id));

  if (conversationId) {
    const conv = db.conversations.find((c) => c.id === conversationId);
    if (!conv || (conv.schoolId || "school-1") !== actor.schoolId) {
      return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
    }
    if (actor.role !== "admin" && !vids.has(conv.studentId) && conv.teacherId !== actor.id) {
      return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
    }
    const messages = db.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return NextResponse.json(messages);
  }

  if (studentId) {
    if (!canAccessStudent(db, actor, studentId) && actor.role !== "admin") {
      return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
    }
    const conversations = db.conversations.filter(
      (c) => c.studentId === studentId && (c.schoolId || "school-1") === actor.schoolId
    );
    const convIds = new Set(conversations.map((c) => c.id));
    const messages = db.messages.filter((m) => convIds.has(m.conversationId));
    return NextResponse.json({
      conversations,
      messages,
      students: visibleStudents(db, actor),
    });
  }

  let conversations = db.conversations.filter(
    (c) => (c.schoolId || "school-1") === actor.schoolId
  );
  if (actor.role === "teacher") {
    conversations = conversations.filter(
      (c) => c.teacherId === actor.id || vids.has(c.studentId)
    );
  } else if (actor.role === "student" || actor.role === "parent") {
    conversations = conversations.filter((c) => vids.has(c.studentId));
  }
  const convIds = new Set(conversations.map((c) => c.id));
  const messages = db.messages.filter((m) => convIds.has(m.conversationId));
  return NextResponse.json({
    conversations,
    messages,
    students: visibleStudents(db, actor),
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });

  let conversationId = body.conversationId as string | undefined;

  if (!conversationId && body.studentId) {
    if (!canAccessStudent(db, actor, body.studentId) && actor.role !== "admin") {
      return NextResponse.json({ error: "Не ваш ученик" }, { status: 403 });
    }
    let conv = db.conversations.find(
      (c) =>
        c.studentId === body.studentId &&
        (c.schoolId || "school-1") === actor.schoolId &&
        (actor.role !== "teacher" || !c.teacherId || c.teacherId === actor.id)
    );
    if (!conv) {
      conv = {
        id: uid("conv"),
        schoolId: actor.schoolId,
        studentId: body.studentId,
        teacherId: actor.role === "teacher" ? actor.id : body.teacherId,
        lastMessageAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      db.conversations.unshift(conv);
    }
    conversationId = conv.id;
  }

  if (!conversationId) {
    return NextResponse.json({ error: "conversationId or studentId required" }, { status: 400 });
  }

  const convCheck = db.conversations.find((c) => c.id === conversationId);
  if (!convCheck || (convCheck.schoolId || "school-1") !== actor.schoolId) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }

  const attachmentUrl = body.attachmentUrl as string | undefined;
  const attachmentType = body.attachmentType as Message["attachmentType"] | undefined;
  if (attachmentType === "image" && attachmentUrl && attachmentUrl.length > MAX_IMAGE) {
    return NextResponse.json({ error: "Изображение слишком большое (макс ~2 МБ)" }, { status: 400 });
  }
  if (attachmentType === "audio" && attachmentUrl && attachmentUrl.length > MAX_AUDIO) {
    return NextResponse.json({ error: "Голосовое слишком большое (макс ~3 МБ)" }, { status: 400 });
  }
  if (attachmentType && !["image", "video", "audio", "file"].includes(attachmentType)) {
    return NextResponse.json({ error: "Недопустимый тип вложения" }, { status: 400 });
  }
  const text = (body.body || "").trim();
  if (!text && !attachmentUrl) {
    return NextResponse.json({ error: "Пустое сообщение" }, { status: 400 });
  }

  const msg: Message = {
    id: uid("msg"),
    conversationId,
    senderId: actor.id,
    senderRole: actor.role,
    body:
      text ||
      (attachmentType === "audio"
        ? "🎤 Голосовое"
        : attachmentType === "image"
          ? "🖼 Фото"
          : ""),
    attachmentUrl,
    attachmentType,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  db.messages.push(msg);
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (conv) conv.lastMessageAt = msg.createdAt;
  await writeDB(db);

  await logActivity({
    actor,
    action: "message.send",
    entityType: "conversation",
    entityId: conversationId,
    meta: { preview: msg.body.slice(0, 80) },
  });

  if (conv) {
    const st = db.students.find((s) => s.id === conv.studentId);
    const targets = new Set<string>();
    if (st?.userId && msg.senderId !== st.userId) targets.add(st.userId);
    if (conv.teacherId && msg.senderId !== conv.teacherId) targets.add(conv.teacherId);
    for (const u of db.users) {
      if (
        u.role === "parent" &&
        (u.childStudentIds || []).includes(conv.studentId) &&
        u.id !== msg.senderId
      ) {
        targets.add(u.id);
      }
    }
    for (const targetId of targets) {
      await notifyUser({
        schoolId: conv.schoolId || actor.schoolId,
        userId: targetId,
        title: "Новое сообщение",
        body: msg.body.slice(0, 120),
        type: "message",
        href:
          actor.role === "student"
            ? "/dashboard/chats"
            : targetId === st?.userId
              ? "/student/chats"
              : "/parent",
        entityType: "conversation",
        entityId: conversationId,
      });
    }
  }

  return NextResponse.json(msg, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  if (body.markRead && body.conversationId) {
    for (const m of db.messages) {
      if (m.conversationId === body.conversationId && m.senderId !== actor.id) {
        m.isRead = true;
      }
    }
    await writeDB(db);
  }
  return NextResponse.json({ ok: true });
}
