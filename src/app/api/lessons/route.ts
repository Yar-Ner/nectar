import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import type { Lesson } from "@/lib/types";

export async function GET() {
  const db = await readDB();
  return NextResponse.json(db.lessons);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const lesson: Lesson = {
    id: uid("les"),
    studentId: body.studentId,
    startsAt: body.startsAt,
    durationMin: body.durationMin || 60,
    subject: body.subject,
    format: body.format || "online",
    meetingUrl: body.meetingUrl,
    status: "planned",
    createdAt: new Date().toISOString(),
  };
  db.lessons.unshift(lesson);
  await writeDB(db);
  return NextResponse.json(lesson, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const idx = db.lessons.findIndex((l) => l.id === body.id);
  if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const wasCompleted = db.lessons[idx].status === "completed";
  db.lessons[idx] = { ...db.lessons[idx], ...body };
  if (body.status === "completed" && !wasCompleted) {
    const pkg = db.packages.find(
      (p) => p.studentId === db.lessons[idx].studentId && p.lessonsLeft > 0
    );
    if (pkg) pkg.lessonsLeft = Math.max(0, pkg.lessonsLeft - 1);
  }
  await writeDB(db);
  return NextResponse.json(db.lessons[idx]);
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const db = await readDB();
  db.lessons = db.lessons.filter((l) => l.id !== id);
  await writeDB(db);
  return NextResponse.json({ ok: true });
}
