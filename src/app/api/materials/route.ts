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
    db.homeworks[idx] = { ...db.homeworks[idx], ...body };
    await writeDB(db);
    return NextResponse.json(db.homeworks[idx]);
  }
  return NextResponse.json({ error: "Unknown type" }, { status: 400 });
}
