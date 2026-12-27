"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ChatThread from "@/components/ChatThread";
import { clearSession, getSession, type SessionUser , apiFetch} from "@/lib/auth";
import type { Conversation, Message, Student } from "@/lib/types";

export default function StudentChatsPage() {
  const [session, setSession] = useState<SessionUser | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (studentId: string) => {
    const data = await fetch(
      `/api/messages?studentId=${encodeURIComponent(studentId)}`
    ).then((r) => r.json());
    const convs: Conversation[] = [...(data.conversations || [])].sort((a, b) =>
      b.lastMessageAt.localeCompare(a.lastMessageAt)
    );
    setConversations(convs);
    setMessages(data.messages || []);
    return convs;
  }, []);

  useEffect(() => {
    const s = getSession();
    if (!s || s.role !== "student") {
      window.location.href = "/login";
      return;
    }
    setSession(s);

    (async () => {
      try {
        const list: Student[] = await apiFetch("/api/students").then((r) => r.json());
        const st =
          list.find((x) => x.userId === s.id) ||
          list.find((x) => x.email && x.email === s.email) ||
          null;
        if (!st) {
          setLoading(false);
          return;
        }
        setStudent(st);
        let convs = await load(st.id);
        if (convs.length === 0) {
          const res = await apiFetch("/api/messages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              studentId: st.id,
              body: "Здравствуйте!",
              senderId: s.id,
              senderRole: "student",
            }),
          });
          const msg = await res.json();
          if (res.ok && msg.conversationId) {
            setActiveId(msg.conversationId);
          }
          convs = await load(st.id);
        }
        if (convs[0]) setActiveId(convs[0].id);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка");
      } finally {
        setLoading(false);
      }
    })();
  }, [load]);

  useEffect(() => {
    if (!student) return;
    const t = setInterval(() => {
      load(student.id).then((convs) => {
        setActiveId((prev) => prev || convs[0]?.id || null);
      });
    }, 5000);
    return () => clearInterval(t);
  }, [student, load]);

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
    if (!student || !session) throw new Error("Нет сессии");
    const res = await apiFetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationId: activeId || undefined,
        studentId: student.id,
        body: payload.body,
        attachmentUrl: payload.attachmentUrl,
        attachmentType: payload.attachmentType,
        senderId: session.id,
        senderRole: "student",
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Не удалось отправить");
    if (data.conversationId) setActiveId(data.conversationId);
    await load(student.id);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-400">
        Загрузка чата...
      </div>
    );
  }

  const activeConvId = activeId || conversations[0]?.id || null;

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
        {error && (
          <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}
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