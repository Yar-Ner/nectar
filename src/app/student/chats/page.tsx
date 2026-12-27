"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ChatThread from "@/components/ChatThread";
import { clearSession, getSession } from "@/lib/auth";
import type { Conversation, Message, Student } from "@/lib/types";

export default function StudentChatsPage() {
  const [student, setStudent] = useState<Student | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const session = typeof window !== "undefined" ? getSession() : null;

  async function resolveStudent(): Promise<Student | null> {
    const s = getSession();
    if (!s || s.role !== "student") {
      window.location.href = "/login";
      return null;
    }
    const list: Student[] = await fetch("/api/students").then((r) => r.json());
    const st =
      list.find((x) => x.userId === s.id) ||
      list.find((x) => x.email && x.email === s.email) ||
      null;
    return st;
  }

  async function load(studentId: string) {
    const data = await fetch(`/api/messages?studentId=${encodeURIComponent(studentId)}`).then(
      (r) => r.json()
    );
    const convs: Conversation[] = [...(data.conversations || [])].sort((a, b) =>
      b.lastMessageAt.localeCompare(a.lastMessageAt)
    );
    setConversations(convs);
    setMessages(data.messages || []);
    if (!activeId && convs.length) setActiveId(convs[0].id);
    return convs;
  }

  useEffect(() => {
    (async () => {
      const st = await resolveStudent();
      if (!st) return;
      setStudent(st);
      const convs = await load(st.id);
      // auto-open / create conversation with tutor
      if (convs.length === 0) {
        await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId: st.id,
            body: "Здравствуйте!",
            senderId: getSession()?.id || "student-user-1",
            senderRole: "student",
          }),
        });
        await load(st.id);
      }
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (!student) return;
    const t = setInterval(() => load(student.id), 8000);
    return () => clearInterval(t);
  }, [student]);

  function convMessages(convId: string) {
    return messages
      .filter((m) => m.conversationId === convId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async function send(payload: {
    body: string;
    attachmentUrl?: string;
    attachmentType?: "image" | "audio";
  }) {
    if (!student) return;
    let convId = activeId;
    if (!convId) {
      // will create via studentId
    }
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationId: convId || undefined,
        studentId: student.id,
        body: payload.body,
        attachmentUrl: payload.attachmentUrl,
        attachmentType: payload.attachmentType,
        senderId: session?.id || student.userId || "student-user-1",
        senderRole: "student",
      }),
    });
    const convs = await load(student.id);
    if (!activeId && convs[0]) setActiveId(convs[0].id);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-400">
        Загрузка чата...
      </div>
    );
  }

  const active = conversations.find((c) => c.id === activeId) || conversations[0];
  const activeConvId = active?.id || activeId;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Link href="/student" className="text-sm text-slate-500 hover:text-blue-600">
              ← Кабинет
            </Link>
            <span className="font-semibold text-slate-900">Чат с преподавателем</span>
          </div>
          <button
            onClick={() => {
              clearSession();
              window.location.href = "/login";
            }}
            className="text-sm text-slate-400 hover:text-red-600"
          >
            Выйти
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-2 py-4 sm:px-4">
        {!student ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800">
            Профиль не привязан. Войдите как anna@demo.ru / demo123
          </div>
        ) : (
          <div className="flex min-h-[70vh] flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-4 py-3 text-sm text-slate-600">
              Переписка · {student.fullName}
            </div>
            <div className="min-h-0 flex-1">
              <ChatThread
                messages={activeConvId ? convMessages(activeConvId) : []}
                selfRole="student"
                selfId={session?.id || student.userId || ""}
                onSend={send}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
