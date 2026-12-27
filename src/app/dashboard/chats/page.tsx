"use client";

import { useEffect, useState } from "react";
import ChatThread from "@/components/ChatThread";
import { getSession } from "@/lib/auth";
import type { Conversation, Message, Student } from "@/lib/types";

export default function ChatsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const session = typeof window !== "undefined" ? getSession() : null;
  const selfId = session?.id || "tutor-1";

  function load() {
    return fetch("/api/messages")
      .then((r) => r.json())
      .then((data) => {
        setConversations(
          [...(data.conversations || [])].sort((a: Conversation, b: Conversation) =>
            b.lastMessageAt.localeCompare(a.lastMessageAt)
          )
        );
        setMessages(data.messages || []);
        setStudents(data.students || []);
        return data;
      });
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);

  function studentName(id: string) {
    return students.find((s) => s.id === id)?.fullName || "—";
  }

  function convMessages(convId: string) {
    return messages
      .filter((m) => m.conversationId === convId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  function lastPreview(convId: string) {
    const msgs = convMessages(convId);
    const m = msgs[msgs.length - 1];
    if (!m) return "Нет сообщений";
    if (m.attachmentType === "image") return "🖼 Фото";
    if (m.attachmentType === "audio") return "🎤 Голосовое";
    return m.body || "—";
  }

  async function send(payload: {
    body: string;
    attachmentUrl?: string;
    attachmentType?: "image" | "audio";
  }) {
    if (!activeId) return;
    const conv = conversations.find((c) => c.id === activeId);
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationId: activeId,
        studentId: conv?.studentId,
        body: payload.body,
        attachmentUrl: payload.attachmentUrl,
        attachmentType: payload.attachmentType,
        senderId: selfId,
        senderRole: "tutor",
      }),
    });
    await load();
  }

  async function startChat(studentId: string) {
    const existing = conversations.find((c) => c.studentId === studentId);
    if (existing) {
      setActiveId(existing.id);
      setShowNew(false);
      return;
    }
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId,
        body: "Здравствуйте! Напишите, если есть вопросы.",
        senderId: selfId,
        senderRole: "tutor",
      }),
    });
    const msg = await res.json();
    await load();
    setActiveId(msg.conversationId);
    setShowNew(false);
  }

  const active = conversations.find((c) => c.id === activeId);

  return (
    <div className="flex h-[calc(100vh-0px)] min-h-[480px] flex-col p-4 sm:p-6 lg:h-[calc(100vh-2rem)] lg:p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Чаты</h1>
        <button
          onClick={() => setShowNew(true)}
          className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          + Новый чат
        </button>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <aside className="w-full max-w-xs shrink-0 border-r border-slate-100 overflow-y-auto sm:w-72">
          {conversations.length === 0 && (
            <p className="p-4 text-sm text-slate-400">Пока нет переписок</p>
          )}
          {conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveId(c.id)}
              className={`block w-full border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 ${
                activeId === c.id ? "bg-blue-50" : ""
              }`}
            >
              <div className="font-medium text-slate-900">{studentName(c.studentId)}</div>
              <div className="truncate text-xs text-slate-500">{lastPreview(c.id)}</div>
            </button>
          ))}
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {!activeId && (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
              Выберите чат или создайте новый
            </div>
          )}
          {activeId && active && (
            <>
              <div className="border-b border-slate-100 px-4 py-3 font-medium text-slate-900">
                {studentName(active.studentId)}
              </div>
              <div className="min-h-0 flex-1">
                <ChatThread
                  messages={convMessages(activeId)}
                  selfRole="tutor"
                  selfId={selfId}
                  onSend={send}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="font-semibold text-slate-900">Новый чат с учеником</h3>
            <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto">
              {students.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => startChat(s.id)}
                  className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50"
                >
                  {s.fullName}
                </button>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="mt-4 w-full rounded-lg border border-slate-200 py-2 text-sm"
            >
              Закрыть
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
