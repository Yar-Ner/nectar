import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import type { Message } from "@/lib/types";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const conversationId = searchParams.get("conversationId");
  const db = await readDB();
  if (conversationId) {
    const messages = db.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return NextResponse.json(messages);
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
  let conversationId = body.conversationId;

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

  const msg: Message = {
    id: uid("msg"),
    conversationId,
    senderId: body.senderId || "tutor-1",
    senderRole: body.senderRole || "tutor",
    body: body.body,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  db.messages.push(msg);
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (conv) conv.lastMessageAt = msg.createdAt;
  await writeDB(db);
  return NextResponse.json(msg, { status: 201 });
}
