"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, getSession } from "@/lib/auth";
import { formatTime } from "@/lib/utils";
import type { BoardStroke, ClassroomChatMsg, ClassroomPresence, ClassroomSignal, Lesson } from "@/lib/types";

type Props = { lessonId: string; backHref: string };

export default function ClassroomRoom({ lessonId, backHref }: Props) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [studentName, setStudentName] = useState("");
  const [strokes, setStrokes] = useState<BoardStroke[]>([]);
  const [chat, setChat] = useState<ClassroomChatMsg[]>([]);
  const [presence, setPresence] = useState<ClassroomPresence[]>([]);
  const [text, setText] = useState("");
  const [color, setColor] = useState("#2563eb");
  const [camOn, setCamOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [error, setError] = useState("");
  const [drawing, setDrawing] = useState(false);
  const pointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const processedSignals = useRef<Set<string>>(new Set());
  const session = getSession();
  const selfId = session?.id || "";
  const chatEndRef = useRef<HTMLDivElement>(null);

  const redraw = useCallback((list: BoardStroke[]) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    for (const s of list) {
      if (!s.points?.length) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
    }
  }, []);

  const load = useCallback(async () => {
    const res = await apiFetch(`/api/classroom?lessonId=${encodeURIComponent(lessonId)}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Ошибка загрузки комнаты");
      return;
    }
    setLesson(data.lesson);
    setStudentName(data.studentName || "");
    setStrokes(data.session.strokes || []);
    setChat(data.session.chat || []);
    setPresence(data.session.presence || []);
    redraw(data.session.strokes || []);
    await handleSignals(data.session.signals || []);
  }, [lessonId, redraw]);

  async function heartbeat() {
    await apiFetch("/api/classroom", {
      method: "POST",
      body: JSON.stringify({ lessonId, action: "presence" }),
    });
  }

  useEffect(() => {
    load();
    heartbeat();
    const t = setInterval(() => {
      heartbeat();
      load();
    }, 2500);
    return () => {
      clearInterval(t);
      apiFetch("/api/classroom", {
        method: "POST",
        body: JSON.stringify({ lessonId, action: "leave" }),
      }).catch(() => {});
      localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      pcRef.current?.close();
    };
  }, [lessonId]); // eslint-disable-line

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  function canvasPos(e: React.PointerEvent) {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * c.width,
      y: ((e.clientY - r.top) / r.height) * c.height,
    };
  }

  function onPointerDown(e: React.PointerEvent) {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDrawing(true);
    pointsRef.current = [canvasPos(e)];
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drawing) return;
    pointsRef.current.push(canvasPos(e));
    // live local draw
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!ctx || pointsRef.current.length < 2) return;
    const pts = pointsRef.current;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pts[pts.length - 2].x, pts[pts.length - 2].y);
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
  }
  async function onPointerUp() {
    if (!drawing) return;
    setDrawing(false);
    const points = pointsRef.current;
    pointsRef.current = [];
    if (points.length < 2) return;
    await apiFetch("/api/classroom", {
      method: "POST",
      body: JSON.stringify({
        lessonId,
        action: "stroke",
        color,
        width: 3,
        points,
      }),
    });
    load();
  }

  async function sendChat() {
    if (!text.trim()) return;
    const body = text.trim();
    setText("");
    await apiFetch("/api/classroom", {
      method: "POST",
      body: JSON.stringify({ lessonId, action: "chat", body }),
    });
    load();
  }

  async function clearBoard() {
    await apiFetch("/api/classroom", {
      method: "POST",
      body: JSON.stringify({ lessonId, action: "clear_board" }),
    });
    load();
  }

  async function ensurePc() {
    if (pcRef.current) return pcRef.current;
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    pc.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      const peers = presence.filter((p) => p.userId !== selfId);
      for (const peer of peers) {
        apiFetch("/api/classroom", {
          method: "POST",
          body: JSON.stringify({
            lessonId,
            action: "signal",
            toUserId: peer.userId,
            signalType: "ice",
            payload: JSON.stringify(ev.candidate),
          }),
        });
      }
    };
    pc.ontrack = (ev) => {
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = ev.streams[0];
      }
    };
    pcRef.current = pc;
    return pc;
  }

  async function handleSignals(signals: ClassroomSignal[]) {
    const mine = signals.filter((s) => s.toUserId === selfId && !processedSignals.current.has(s.id));
    if (!mine.length) return;
    const pc = await ensurePc();
    const ackIds: string[] = [];
    for (const s of mine) {
      processedSignals.current.add(s.id);
      ackIds.push(s.id);
      try {
        if (s.type === "offer") {
          await pc.setRemoteDescription(JSON.parse(s.payload));
          if (localStreamRef.current) {
            for (const track of localStreamRef.current.getTracks()) {
              pc.addTrack(track, localStreamRef.current);
            }
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await apiFetch("/api/classroom", {
            method: "POST",
            body: JSON.stringify({
              lessonId,
              action: "signal",
              toUserId: s.fromUserId,
              signalType: "answer",
              payload: JSON.stringify(answer),
            }),
          });
        } else if (s.type === "answer") {
          await pc.setRemoteDescription(JSON.parse(s.payload));
        } else if (s.type === "ice") {
          await pc.addIceCandidate(JSON.parse(s.payload));
        }
      } catch (e) {
        console.warn("signal error", e);
      }
    }
    if (ackIds.length) {
      await apiFetch("/api/classroom", {
        method: "POST",
        body: JSON.stringify({ lessonId, action: "ack_signals", ids: ackIds }),
      });
    }
  }

  async function toggleCam() {
    if (camOn) {
      localStreamRef.current?.getVideoTracks().forEach((t) => t.stop());
      if (localVideoRef.current) localVideoRef.current.srcObject = null;
      setCamOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: micOn,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      setCamOn(true);
      const pc = await ensurePc();
      for (const track of stream.getTracks()) {
        pc.addTrack(track, stream);
      }
      // call peers
      const peers = presence.filter((p) => p.userId !== selfId);
      for (const peer of peers) {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await apiFetch("/api/classroom", {
          method: "POST",
          body: JSON.stringify({
            lessonId,
            action: "signal",
            toUserId: peer.userId,
            signalType: "offer",
            payload: JSON.stringify(offer),
          }),
        });
      }
    } catch {
      setError("Нет доступа к камере/микрофону");
    }
  }

  async function toggleMic() {
    if (!localStreamRef.current) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: camOn });
        localStreamRef.current = stream;
        if (localVideoRef.current && camOn) localVideoRef.current.srcObject = stream;
        setMicOn(true);
      } catch {
        setError("Нет доступа к микрофону");
      }
      return;
    }
    const tracks = localStreamRef.current.getAudioTracks();
    if (tracks.length) {
      const next = !tracks[0].enabled;
      tracks.forEach((t) => (t.enabled = next));
      setMicOn(next);
    } else {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getAudioTracks().forEach((t) => localStreamRef.current?.addTrack(t));
      setMicOn(true);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-900 text-white">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 px-4 py-3">
        <div>
          <a href={backHref} className="text-sm text-slate-400 hover:text-white">
            ← Назад
          </a>
          <h1 className="text-lg font-semibold">
            {lesson?.subject || "Занятие"}
            {studentName ? ` · ${studentName}` : ""}
          </h1>
          <p className="text-xs text-slate-400">
            Онлайн-комната · доска, чат, видео
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {presence.map((p) => (
            <span
              key={p.userId}
              className="rounded-full bg-emerald-600/30 px-2 py-1 text-emerald-200"
            >
              ● {p.userName}
            </span>
          ))}
          {presence.length === 0 && (
            <span className="text-slate-500">Никого в комнате…</span>
          )}
        </div>
      </header>

      {error && (
        <div className="bg-red-900/40 px-4 py-2 text-sm text-red-200">{error}</div>
      )}

      <div className="grid flex-1 gap-3 p-3 lg:grid-cols-[1fr_320px]">
        <div className="flex min-h-0 flex-col gap-3">
          {/* Video */}
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-800">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 left-2 rounded bg-black/50 px-2 py-0.5 text-xs">
                Вы
              </span>
            </div>
            <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-800">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 left-2 rounded bg-black/50 px-2 py-0.5 text-xs">
                Собеседник
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={toggleCam}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${camOn ? "bg-blue-600" : "bg-slate-700"}`}
            >
              {camOn ? "Камера вкл" : "Камера"}
            </button>
            <button
              type="button"
              onClick={toggleMic}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${micOn ? "bg-blue-600" : "bg-slate-700"}`}
            >
              {micOn ? "Микрофон вкл" : "Микрофон"}
            </button>
            <button
              type="button"
              onClick={clearBoard}
              className="rounded-lg bg-slate-700 px-3 py-2 text-sm"
            >
              Очистить доску
            </button>
            <div className="flex items-center gap-1">
              {["#2563eb", "#e11d48", "#059669", "#0f172a", "#f59e0b"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full border-2 ${color === c ? "border-white" : "border-transparent"}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>

          {/* Board */}
          <div className="min-h-[280px] flex-1 overflow-hidden rounded-xl border border-slate-700 bg-white">
            <canvas
              ref={canvasRef}
              width={960}
              height={540}
              className="h-full w-full touch-none cursor-crosshair"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={onPointerUp}
            />
          </div>
        </div>

        {/* Chat */}
        <div className="flex max-h-[70vh] flex-col rounded-xl border border-slate-700 bg-slate-800 lg:max-h-none">
          <div className="border-b border-slate-700 px-3 py-2 text-sm font-medium">
            Чат занятия
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {chat.length === 0 && (
              <p className="text-slate-500">Сообщений пока нет</p>
            )}
            {chat.map((m) => (
              <div
                key={m.id}
                className={`rounded-lg px-2 py-1.5 ${
                  m.userId === selfId ? "bg-blue-600/40 ml-4" : "bg-slate-700 mr-4"
                }`}
              >
                <div className="text-[10px] text-slate-300">
                  {m.userName} · {formatTime(m.createdAt)}
                </div>
                <div className="whitespace-pre-wrap">{m.body}</div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <div className="flex gap-2 border-t border-slate-700 p-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendChat()}
              placeholder="Сообщение…"
              className="flex-1 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={sendChat}
              className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium"
            >
              →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
