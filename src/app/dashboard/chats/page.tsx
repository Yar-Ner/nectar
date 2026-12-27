"use client";

import { useEffect, useState, useRef } from "react";
import { formatTime } from "@/lib/utils";
import type { Conversation, Message, Student } from "@/lib/types";

export default function ChatsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [showNew, setShowNew] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  function load() {
    return fetch("/api/messages")
      .then((r) => r.json())
      .then((data) => {
        setConversations(
          data.conversations.sort((a: Conversation, b: Conversation) =>
            b.lastMessageAt.localeCompare(a.lastMessageAt)
          )
        );
        setMessages(data.messages);
        setStudents(data.students);
        return data;
      });
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeId, messages]);

  function studentName(id: string) {
    return students.find((s) => s.id === id)?.fullName || "—";
  }

  function convMessages(convId: string) {
    return messages
      .filter((m) => m.conversationId === convId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  function lastMsg(convId: string) {
    const msgs = convMessages(convId);
    return msgs[msgs.length - 1];
  }

  async function send() {
    if (!text.trim() || !activeId) return;
    const conv = conversations.find((c) => c.id === activeId);
    const body = text.trim();
    setText("");
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationId: activeId,
        studentId: conv?.studentId,
        body,
        senderId: "tutor-1",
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
        senderId: "tutor-1",
        senderRole: "tutor",
      }),
    });
    const msg = await res.json();
    await load();
    setActiveId(msg.conversationId);
    setShowNew(false);
  }

  const active = conversations.find((c) => c.id === activeId);
  const studentsWithoutChat = students.filter(
    (s) => s.status === "active" && !conversations.some((c) => c.studentId === s.id)
  );

  return (
    <div className="flex h-[calc(100vh-3rem)] lg:h-screen">
      <div className="flex w-full flex-col border-r border-slate-200 bg-white sm:w-72 sm:shrink-0">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
          <h1 className="font-bold text-slate-900">Чаты</h1>
          <button
            onClick={() => setShowNew(true)}
            className="rounded-lg bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            + Новый
          </button>
        </div>
        <div className="flex-1 overflow-auto">
          {conversations.map((c) => {
            const last = lastMsg(c.id);
            return (
              <button
                key={c.id}
                onClick={() => setActiveId(c.id)}
                className={`flex w-full flex-col px-4 py-3 text-left hover:bg-slate-50 ${
                  activeId === c.id ? "bg-blue-50" : ""
                }`}
              >
                <div className="font-medium text-slate-900">{studentName(c.studentId)}</div>
                {last && (
                  <div className="mt-0.5 truncate text-xs text-slate-500">
                    {last.senderRole === "tutor" ? "Вы: " : ""}
                    {last.body}
                  </div>
                )}
              </button>
            );
          })}
          {conversations.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-slate-400">Нет диалогов</p>
          )}
        </div>
      </div>

      <div className={`${activeId ? "flex" : "hidden sm:flex"} flex-1 flex-col`}>
        {active ? (
          <>
            <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-5 py-3">
              <button className="sm:hidden text-slate-400" onClick={() => setActiveId(null)}>
                ←
              </button>
              <div className="font-semibold text-slate-900">{studentName(active.studentId)}</div>
            </div>
            <div className="flex-1 space-y-3 overflow-auto p-5">
              {convMessages(active.id).map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.senderRole === "tutor" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-xs rounded-2xl px-4 py-2 text-sm ${
                      m.senderRole === "tutor"
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-800"
                    }`}
                  >
                    {m.body}
                    <div
                      className={`mt-1 text-[10px] ${
                        m.senderRole === "tutor" ? "text-blue-200" : "text-slate-400"
                      }`}
                    >
                      {formatTime(m.createdAt)}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
            <div className="border-t border-slate-200 bg-white p-4">
              <div className="flex gap-2">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
                  placeholder="Написать сообщение..."
                  className="flex-1 rounded-full border border-slate-200 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                <button
                  onClick={send}
                  className="rounded-full bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Отправить
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-slate-400">
            Выберите диалог или начните новый
          </div>
        )}
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="mb-3 font-bold text-slate-900">Новый чат</h2>
            <div className="max-h-64 space-y-1 overflow-auto">
              {students
                .filter((s) => s.status === "active")
                .map((s) => (
                  <button
                    key={s.id}
                    onClick={() => startChat(s.id)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50"
                  >
                    <span>{s.fullName}</span>
                    {conversations.some((c) => c.studentId === s.id) && (
                      <span className="text-xs text-slate-400">есть чат</span>
                    )}
                  </button>
                ))}
              {studentsWithoutChat.length === 0 && students.filter((s) => s.status === "active").length === 0 && (
                <p className="py-4 text-center text-sm text-slate-400">Нет активных учеников</p>
              )}
            </div>
            <button
              onClick={() => setShowNew(false)}
              className="mt-3 w-full rounded-lg border border-slate-200 py-2 text-sm"
            >
              Отмена
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
