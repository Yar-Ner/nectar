"use client";

import { useEffect, useRef, useState } from "react";
import { formatTime } from "@/lib/utils";
import { apiFetch, getSession } from "@/lib/auth";
import type { Message } from "@/lib/types";

type Props = {
  messages: Message[];
  selfRole: "tutor" | "student";
  selfId: string;
  onSend: (payload: {
    body: string;
    attachmentUrl?: string;
    attachmentType?: "image" | "audio";
  }) => Promise<void>;
  disabled?: boolean;
};

export default function ChatThread({ messages, selfRole, selfId, onSend, disabled }: Props) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recError, setRecError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function submitText() {
    if (!text.trim() || sending) return;
    setSending(true);
    setRecError("");
    try {
      await onSend({ body: text.trim() });
      setText("");
    } catch (e) {
      setRecError(e instanceof Error ? e.message : "Ошибка отправки");
    } finally {
      setSending(false);
    }
  }

  async function onPickImage(file: File) {
    if (!file.type.startsWith("image/")) {
      alert("Можно только изображения");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert("Максимум 2 МБ для фото");
      return;
    }
    const dataUrl = await readAsDataURL(file);
    setSending(true);
    setRecError("");
    try {
      await onSend({ body: "", attachmentUrl: dataUrl, attachmentType: "image" });
    } catch (e) {
      setRecError(e instanceof Error ? e.message : "Ошибка отправки фото");
    } finally {
      setSending(false);
    }
  }

  async function toggleRecord() {
    setRecError("");
    if (recording && mediaRef.current) {
      mediaRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        if (blob.size < 200) return;
        if (blob.size > 3 * 1024 * 1024) {
          setRecError("Слишком длинная запись");
          return;
        }
        const dataUrl = await blobToDataURL(blob);
        setSending(true);
        try {
          await onSend({ body: "", attachmentUrl: dataUrl, attachmentType: "audio" });
        } finally {
          setSending(false);
        }
      };
      mediaRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setRecError("Нет доступа к микрофону");
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="py-12 text-center text-sm text-slate-400">Начните переписку</p>
        )}
        {messages.map((m) => {
          const mine =
            m.senderRole === selfRole || m.senderId === selfId;
          return (
            <div
              key={m.id}
              className={`flex ${mine ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                  mine
                    ? "rounded-br-md bg-blue-600 text-white"
                    : "rounded-bl-md bg-slate-100 text-slate-800"
                }`}
              >
                {m.attachmentType === "image" && m.attachmentUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.attachmentUrl}
                    alt="Вложение"
                    className="mb-1 max-h-56 max-w-full rounded-lg object-contain"
                  />
                )}
                {m.attachmentType === "audio" && m.attachmentUrl && (
                  <audio
                    controls
                    src={m.attachmentUrl}
                    className={`mb-1 max-w-full ${mine ? "accent-white" : ""}`}
                    preload="metadata"
                  />
                )}
                {m.body && !(m.attachmentType && (m.body === "🎤 Голосовое" || m.body === "🖼 Фото")) && (
                  <div className="whitespace-pre-wrap break-words">{m.body}</div>
                )}
                {m.attachmentType && !m.body && null}
                <div
                  className={`mt-0.5 text-[10px] ${mine ? "text-blue-100" : "text-slate-400"}`}
                >
                  {formatTime(m.createdAt)}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {recError && (
        <p className="px-4 text-xs text-red-600">{recError}</p>
      )}

      <div className="border-t border-slate-200 p-3">
        <div className="flex items-end gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onPickImage(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={disabled || sending}
            onClick={() => fileRef.current?.click()}
            className="rounded-lg border border-slate-200 px-2.5 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
            title="Фото"
          >
            🖼
          </button>
          <button
            type="button"
            disabled={disabled || sending}
            onClick={toggleRecord}
            className={`rounded-lg border px-2.5 py-2 text-sm disabled:opacity-50 ${
              recording
                ? "border-red-300 bg-red-50 text-red-700"
                : "border-slate-200 hover:bg-slate-50"
            }`}
            title={recording ? "Стоп" : "Голосовое"}
          >
            {recording ? "⏹" : "🎤"}
          </button>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitText();
              }
            }}
            rows={1}
            disabled={disabled || sending || recording}
            placeholder="Сообщение…"
            className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={disabled || sending || !text.trim()}
            onClick={submitText}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            →
          </button>
        </div>
        <p className="mt-1.5 text-[10px] text-slate-400">
          Enter — отправить · Shift+Enter — новая строка · фото до 2 МБ · голосовое через микрофон
        </p>
      </div>
    </div>
  );
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}
