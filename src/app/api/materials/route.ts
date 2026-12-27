import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import type { Material, Homework } from "@/lib/types";

export async function GET() {
  const db = await readDB();
  return NextResponse.json({ materials: db.materials, homeworks: db.homeworks });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  if (body.type === "homework") {
    const hw: Homework = {
      id: uid("hw"),
      studentId: body.studentId,
      lessonId: body.lessonId,
      title: body.title,
      description: body.description,
      dueAt: body.dueAt,
      status: "assigned",
      assignmentFileUrl: body.assignmentFileUrl,
      assignmentFileName: body.assignmentFileName,
      createdAt: new Date().toISOString(),
    };
    db.homeworks.unshift(hw);
    await writeDB(db);
    return NextResponse.json(hw, { status: 201 });
  }
  const mat: Material = {
    id: uid("mat"),
    title: body.title,
    description: body.description,
    fileUrl: body.fileUrl,
    fileName: body.fileName,
    studentIds: body.studentIds || [],
    createdAt: new Date().toISOString(),
  };
  db.materials.unshift(mat);
  await writeDB(db);
  return NextResponse.json(mat, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  if (body.type === "homework") {
    const idx = db.homeworks.findIndex((h) => h.id === body.id);
    if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const prev = db.homeworks[idx];
    const next: Homework = { ...prev };

    if (body.action === "submit") {
      next.status = "submitted";
      next.submission = body.submission ?? prev.submission;
      next.submissionFileUrl = body.submissionFileUrl ?? prev.submissionFileUrl;
      next.submissionFileName = body.submissionFileName ?? prev.submissionFileName;
      next.submittedAt = new Date().toISOString();
    } else if (body.action === "review") {
      next.status = "reviewed";
      next.feedback = body.feedback;
      next.grade = body.grade;
    } else {
      Object.assign(next, body);
      delete (next as any).type;
      delete (next as any).action;
    }

    db.homeworks[idx] = next;
    await writeDB(db);
    return NextResponse.json(next);
  }
  if (body.type === "material") {
    const idx = db.materials.findIndex((m) => m.id === body.id);
    if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const { type: _t, id: _id, action: _a, ...patch } = body;
    db.materials[idx] = { ...db.materials[idx], ...patch };
    await writeDB(db);
    return NextResponse.json(db.materials[idx]);
  }
  return NextResponse.json({ error: "Unknown type" }, { status: 400 });
}
