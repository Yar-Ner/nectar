"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, getSession } from "@/lib/auth";
import { formatTime } from "@/lib/utils";
import type {
  BoardStroke,
  ClassroomChatMsg,
  ClassroomPresence,
  ClassroomSignal,
  Lesson,
} from "@/lib/types";

type Props = { lessonId: string; backHref: string };
type Tool = "pen" | "highlighter" | "eraser" | "line" | "rect" | "ellipse";

type LocalStroke = BoardStroke & { pending?: boolean };

const COLORS = ["#2563eb", "#e11d48", "#059669", "#0f172a", "#f59e0b", "#7c3aed", "#ffffff"];
const WIDTHS = [2, 4, 8, 14];

function strokeStyle(s: BoardStroke): { color: string; width: number; composite: GlobalCompositeOperation; alpha: number } {
  if (s.color === "eraser" || (s as any).tool === "eraser") {
    return { color: "#000", width: s.width || 20, composite: "destination-out", alpha: 1 };
  }
  if ((s as any).tool === "highlighter") {
    return { color: s.color, width: s.width || 16, composite: "source-over", alpha: 0.35 };
  }
  return { color: s.color, width: s.width || 3, composite: "source-over", alpha: 1 };
}

function drawStroke(ctx: CanvasRenderingContext2D, s: BoardStroke) {
  if (!s.points?.length) return;
  const st = strokeStyle(s);
  ctx.save();
  ctx.globalCompositeOperation = st.composite;
  ctx.globalAlpha = st.alpha;
  ctx.strokeStyle = st.color;
  ctx.fillStyle = st.color;
  ctx.lineWidth = st.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const tool = (s as any).tool as Tool | undefined;
  const pts = s.points;

  if (tool === "line" && pts.length >= 2) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
  } else if (tool === "rect" && pts.length >= 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  } else if (tool === "ellipse" && pts.length >= 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const rx = Math.abs(b.x - a.x) / 2;
    const ry = Math.abs(b.y - a.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(rx, 1), Math.max(ry, 1), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

export default function ClassroomRoom({ lessonId, backHref }: Props) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [studentName, setStudentName] = useState("");
  const [chat, setChat] = useState<ClassroomChatMsg[]>([]);
  const [presence, setPresence] = useState<ClassroomPresence[]>([]);
  const [text, setText] = useState("");
  const [color, setColor] = useState("#2563eb");
  const [width, setWidth] = useState(4);
  const [tool, setTool] = useState<Tool>("pen");
  const [camOn, setCamOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [error, setError] = useState("");
  const [connState, setConnState] = useState("new");
  const [peerLabel, setPeerLabel] = useState("Ожидание…");

  const strokesRef = useRef<LocalStroke[]>([]);
  const drawingRef = useRef(false);
  const pointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const processedSignals = useRef<Set<string>>(new Set());
  const makingOffer = useRef(false);
  const ignoreOffer = useRef(false);
  const politeRef = useRef(false);
  const presenceRef = useRef<ClassroomPresence[]>([]);
  const selfIdRef = useRef("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const boardVersionRef = useRef(0);

  const session = getSession();
  selfIdRef.current = session?.id || "";

  const redrawAll = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, c.width, c.height);
    // subtle grid
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    for (let x = 0; x < c.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, c.height);
      ctx.stroke();
    }
    for (let y = 0; y < c.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(c.width, y);
      ctx.stroke();
    }
    for (const s of strokesRef.current) drawStroke(ctx, s);
  }, []);

  const mergeStrokes = useCallback(
    (server: BoardStroke[]) => {
      const pending = strokesRef.current.filter((s) => s.pending);
      const byId = new Map<string, LocalStroke>();
      for (const s of server) byId.set(s.id, s);
      // keep pending that aren't on server yet
      for (const p of pending) {
        if (!byId.has(p.id)) byId.set(p.id, p);
      }
      // order by createdAt
      const merged = [...byId.values()].sort((a, b) =>
        (a.createdAt || "").localeCompare(b.createdAt || "")
      );
      strokesRef.current = merged;
      if (!drawingRef.current) redrawAll();
    },
    [redrawAll]
  );

  async function postAction(body: Record<string, unknown>) {
    return apiFetch("/api/classroom", {
      method: "POST",
      body: JSON.stringify({ lessonId, ...body }),
    });
  }

  // --- WebRTC ---
  const ensurePc = useCallback(async () => {
    if (pcRef.current) return pcRef.current;
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
      ],
    });

    pc.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      const peers = presenceRef.current.filter((p) => p.userId !== selfIdRef.current);
      for (const peer of peers) {
        postAction({
          action: "signal",
          toUserId: peer.userId,
          signalType: "ice",
          payload: JSON.stringify(ev.candidate),
        }).catch(() => {});
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0] || new MediaStream([ev.track]);
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = stream;
        remoteVideoRef.current.play().catch(() => {});
      }
      setPeerLabel("Видео собеседника");
    };

    pc.onconnectionstatechange = () => {
      setConnState(pc.connectionState);
    };

    pc.onnegotiationneeded = async () => {
      try {
        makingOffer.current = true;
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const peers = presenceRef.current.filter((p) => p.userId !== selfIdRef.current);
        for (const peer of peers) {
          await postAction({
            action: "signal",
            toUserId: peer.userId,
            signalType: "offer",
            payload: JSON.stringify(pc.localDescription),
          });
        }
      } catch (e) {
        console.warn("negotiation", e);
      } finally {
        makingOffer.current = false;
      }
    };

    // attach existing local tracks
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    pcRef.current = pc;
    return pc;
  }, [lessonId]);

  const handleSignals = useCallback(
    async (signals: ClassroomSignal[]) => {
      const mine = signals.filter(
        (s) => s.toUserId === selfIdRef.current && !processedSignals.current.has(s.id)
      );
      if (!mine.length) return;
      const pc = await ensurePc();
      const ackIds: string[] = [];

      for (const s of mine) {
        processedSignals.current.add(s.id);
        ackIds.push(s.id);
        try {
          if (s.type === "offer") {
            const offerCollision =
              makingOffer.current || pc.signalingState !== "stable";
            ignoreOffer.current = !politeRef.current && offerCollision;
            if (ignoreOffer.current) continue;
            await pc.setRemoteDescription(JSON.parse(s.payload));
            // ensure local tracks
            if (localStreamRef.current) {
              const senders = pc.getSenders();
              for (const track of localStreamRef.current.getTracks()) {
                if (!senders.some((x) => x.track?.id === track.id)) {
                  pc.addTrack(track, localStreamRef.current);
                }
              }
            }
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await postAction({
              action: "signal",
              toUserId: s.fromUserId,
              signalType: "answer",
              payload: JSON.stringify(pc.localDescription),
            });
          } else if (s.type === "answer") {
            if (pc.signalingState === "have-local-offer") {
              await pc.setRemoteDescription(JSON.parse(s.payload));
            }
          } else if (s.type === "ice") {
            try {
              await pc.addIceCandidate(JSON.parse(s.payload));
            } catch (e) {
              if (!ignoreOffer.current) console.warn("ice", e);
            }
          }
        } catch (e) {
          console.warn("signal error", e);
        }
      }
      if (ackIds.length) {
        await postAction({ action: "ack_signals", ids: ackIds });
      }
    },
    [ensurePc, lessonId]
  );

  const startCall = useCallback(async () => {
    const pc = await ensurePc();
    const peers = presenceRef.current.filter((p) => p.userId !== selfIdRef.current);
    if (!peers.length) {
      setPeerLabel("Ждём собеседника…");
      return;
    }
    // polite = lexicographically greater id
    for (const peer of peers) {
      politeRef.current = selfIdRef.current > peer.userId;
      try {
        makingOffer.current = true;
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await postAction({
          action: "signal",
          toUserId: peer.userId,
          signalType: "offer",
          payload: JSON.stringify(pc.localDescription),
        });
      } catch (e) {
        console.warn(e);
      } finally {
        makingOffer.current = false;
      }
    }
  }, [ensurePc, lessonId]);

  // --- Poll ---
  const load = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/classroom?lessonId=${encodeURIComponent(lessonId)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Ошибка комнаты");
        return;
      }
      setLesson(data.lesson);
      setStudentName(data.studentName || "");
      setChat(data.session.chat || []);
      const pres = data.session.presence || [];
      setPresence(pres);
      presenceRef.current = pres;

      const serverStrokes: BoardStroke[] = data.session.strokes || [];
      const ver = serverStrokes.length + (data.session.updatedAt || "");
      if (ver !== String(boardVersionRef.current) || serverStrokes.length !== strokesRef.current.filter(s => !s.pending).length) {
        boardVersionRef.current = ver as any;
        mergeStrokes(serverStrokes);
      }

      // decide polite relative to first peer
      const peer = pres.find((p: ClassroomPresence) => p.userId !== selfIdRef.current);
      if (peer) {
        politeRef.current = selfIdRef.current > peer.userId;
        setPeerLabel(peer.userName);
      }

      await handleSignals(data.session.signals || []);

      // auto-offer if we have media and peer and not connected
      const pc = pcRef.current;
      if (
        peer &&
        localStreamRef.current &&
        (!pc || pc.connectionState === "new" || pc.connectionState === "failed")
      ) {
        startCall().catch(() => {});
      }
    } catch (e) {
      console.warn(e);
    }
  }, [lessonId, mergeStrokes, handleSignals, startCall]);

  useEffect(() => {
    load();
    postAction({ action: "presence" });
    const t = setInterval(() => {
      postAction({ action: "presence" });
      load();
    }, 900);
    return () => {
      clearInterval(t);
      postAction({ action: "leave" }).catch(() => {});
      localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      pcRef.current?.close();
      pcRef.current = null;
    };
  }, [lessonId]); // eslint-disable-line

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  // --- Board pointers ---
  function canvasPos(e: React.PointerEvent) {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * c.width,
      y: ((e.clientY - r.top) / r.height) * c.height,
    };
  }

  function onPointerDown(e: React.PointerEvent) {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drawingRef.current = true;
    pointsRef.current = [canvasPos(e)];
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drawingRef.current) return;
    const p = canvasPos(e);
    pointsRef.current.push(p);
    // live preview: redraw all + current path
    redrawAll();
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!ctx) return;
    const preview: BoardStroke = {
      id: "preview",
      userId: selfIdRef.current,
      userName: "",
      color: tool === "eraser" ? "eraser" : color,
      width: tool === "eraser" ? Math.max(width * 3, 16) : tool === "highlighter" ? width * 3 : width,
      points: pointsRef.current,
      createdAt: "",
      ...( { tool } as any),
    };
    drawStroke(ctx, preview);
  }

  async function onPointerUp() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const points = pointsRef.current;
    pointsRef.current = [];
    if (points.length < 2) {
      redrawAll();
      return;
    }
    const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const stroke: LocalStroke = {
      id,
      userId: selfIdRef.current,
      userName: session?.name || "",
      color: tool === "eraser" ? "eraser" : color,
      width: tool === "eraser" ? Math.max(width * 3, 16) : tool === "highlighter" ? width * 3 : width,
      points,
      createdAt: new Date().toISOString(),
      pending: true,
      ...( { tool } as any),
    };
    strokesRef.current = [...strokesRef.current, stroke];
    redrawAll();

    try {
      const res = await postAction({
        action: "stroke",
        color: stroke.color,
        width: stroke.width,
        points: stroke.points,
        tool,
        clientId: id,
      });
      const data = await res.json().catch(() => ({}));
      if (data.strokeId) {
        strokesRef.current = strokesRef.current.map((s) =>
          s.id === id ? { ...s, id: data.strokeId, pending: false } : s
        );
      } else {
        strokesRef.current = strokesRef.current.map((s) =>
          s.id === id ? { ...s, pending: false } : s
        );
      }
    } catch {
      /* keep local */
    }
  }

  async function undo() {
    const mine = [...strokesRef.current].reverse().find((s) => s.userId === selfIdRef.current);
    if (!mine) return;
    strokesRef.current = strokesRef.current.filter((s) => s.id !== mine.id);
    redrawAll();
    await postAction({ action: "undo_stroke", strokeId: mine.id });
  }

  async function clearBoard() {
    strokesRef.current = [];
    redrawAll();
    await postAction({ action: "clear_board" });
  }

  async function sendChat() {
    if (!text.trim()) return;
    const body = text.trim();
    setText("");
    await postAction({ action: "chat", body });
    load();
  }

  async function enableMedia(wantCam: boolean, wantMic: boolean) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: wantCam ? { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } : false,
        audio: wantMic
          ? { echoCancellation: true, noiseSuppression: true }
          : false,
      });
      // merge with existing
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => {
          if (wantCam && t.kind === "video") t.stop();
          if (wantMic && t.kind === "audio") t.stop();
        });
        const kept = localStreamRef.current
          .getTracks()
          .filter((t) => (t.kind === "video" && !wantCam) || (t.kind === "audio" && !wantMic));
        for (const t of kept) stream.addTrack(t);
      }
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        await localVideoRef.current.play().catch(() => {});
      }
      setCamOn(!!stream.getVideoTracks().length && stream.getVideoTracks()[0].enabled);
      setMicOn(!!stream.getAudioTracks().length && stream.getAudioTracks()[0].enabled);

      const pc = await ensurePc();
      const senders = pc.getSenders();
      for (const track of stream.getTracks()) {
        const existing = senders.find((s) => s.track?.kind === track.kind);
        if (existing) await existing.replaceTrack(track);
        else pc.addTrack(track, stream);
      }
      await startCall();
      setError("");
    } catch {
      setError("Нет доступа к камере/микрофону. Разрешите в браузере (HTTPS или localhost).");
    }
  }

  async function toggleCam() {
    if (camOn && localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = false;
        t.stop();
      });
      const audio = localStreamRef.current.getAudioTracks();
      localStreamRef.current = audio.length ? new MediaStream(audio) : null;
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      setCamOn(false);
      return;
    }
    await enableMedia(true, micOn || true);
  }

  async function toggleMic() {
    if (!localStreamRef.current) {
      await enableMedia(camOn, true);
      return;
    }
    const tracks = localStreamRef.current.getAudioTracks();
    if (tracks.length) {
      const next = !tracks[0].enabled;
      tracks.forEach((t) => (t.enabled = next));
      setMicOn(next);
    } else {
      await enableMedia(camOn, true);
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
            Связь: {connState}
            {presence.length ? ` · в комнате: ${presence.map((p) => p.userName).join(", ")}` : ""}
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
        </div>
      </header>

      {error && (
        <div className="bg-red-900/40 px-4 py-2 text-sm text-red-200">{error}</div>
      )}

      <div className="grid flex-1 gap-3 p-3 lg:grid-cols-[1fr_300px]">
        <div className="flex min-h-0 flex-col gap-3">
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
                Вы {!camOn && "(камера выкл)"}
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
                {peerLabel} · {connState}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleCam}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${camOn ? "bg-blue-600" : "bg-slate-700"}`}
            >
              {camOn ? "Камера ✓" : "Камера"}
            </button>
            <button
              type="button"
              onClick={toggleMic}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${micOn ? "bg-blue-600" : "bg-slate-700"}`}
            >
              {micOn ? "Микрофон ✓" : "Микрофон"}
            </button>
            <button
              type="button"
              onClick={() => startCall()}
              className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium"
            >
              Соединить
            </button>
          </div>

          {/* Tools */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-800/80 p-2">
            {(
              [
                ["pen", "✏️"],
                ["highlighter", "🖍"],
                ["eraser", "🧽"],
                ["line", "／"],
                ["rect", "▭"],
                ["ellipse", "◯"],
              ] as [Tool, string][]
            ).map(([t, icon]) => (
              <button
                key={t}
                type="button"
                onClick={() => setTool(t)}
                className={`rounded-lg px-2.5 py-1.5 text-sm ${
                  tool === t ? "bg-blue-600" : "bg-slate-700 hover:bg-slate-600"
                }`}
                title={t}
              >
                {icon}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-slate-600" />
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-7 w-7 rounded-full border-2 ${
                  color === c ? "border-white" : "border-transparent"
                }`}
                style={{ background: c }}
              />
            ))}
            <span className="mx-1 h-5 w-px bg-slate-600" />
            {WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWidth(w)}
                className={`rounded-lg px-2 py-1 text-xs ${
                  width === w ? "bg-blue-600" : "bg-slate-700"
                }`}
              >
                {w}px
              </button>
            ))}
            <button
              type="button"
              onClick={undo}
              className="ml-auto rounded-lg bg-slate-700 px-3 py-1.5 text-xs"
            >
              ↩ Отмена
            </button>
            <button
              type="button"
              onClick={clearBoard}
              className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs"
            >
              Очистить
            </button>
          </div>

          <div className="min-h-[320px] flex-1 overflow-hidden rounded-xl border border-slate-600 bg-slate-100">
            <canvas
              ref={canvasRef}
              width={1280}
              height={720}
              className="h-full w-full touch-none cursor-crosshair"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />
          </div>
        </div>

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
                  m.userId === selfIdRef.current ? "ml-4 bg-blue-600/40" : "mr-4 bg-slate-700"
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
