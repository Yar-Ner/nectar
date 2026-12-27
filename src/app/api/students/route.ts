import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import type { Student } from "@/lib/types";

export async function GET() {
  const db = await readDB();
  return NextResponse.json(db.students);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const now = new Date().toISOString();
  const student: Student = {
    id: uid("stu"),
    fullName: body.fullName,
    phone: body.phone,
    email: body.email,
    parentName: body.parentName,
    parentPhone: body.parentPhone,
    grade: body.grade,
    subjects: body.subjects || [],
    status: body.status || "active",
    source: body.source,
    notes: body.notes,
    leadId: body.leadId,
    createdAt: now,
    updatedAt: now,
  };
  db.students.unshift(student);
  if (body.leadId) {
    const lead = db.leads.find((l) => l.id === body.leadId);
    if (lead) {
      lead.status = "converted";
      lead.convertedStudentId = student.id;
    }
  }
  await writeDB(db);
  return NextResponse.json(student, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const idx = db.students.findIndex((s) => s.id === body.id);
  if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
  db.students[idx] = { ...db.students[idx], ...body, updatedAt: new Date().toISOString() };
  await writeDB(db);
  return NextResponse.json(db.students[idx]);
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const db = await readDB();
  db.students = db.students.filter((s) => s.id !== id);
  await writeDB(db);
  return NextResponse.json({ ok: true });
}
