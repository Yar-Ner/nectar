import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest, visibleStudents } from "@/lib/access";
import type { Student } from "@/lib/types";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) {
    // unauthenticated: empty (public should not list students)
    return NextResponse.json([]);
  }
  return NextResponse.json(visibleStudents(db, actor));
}

export async function POST(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || (actor.role !== "admin" && actor.role !== "teacher")) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  const body = await req.json();
  const student: Student = {
    id: uid("stu"),
    schoolId: actor.schoolId,
    fullName: body.fullName,
    phone: body.phone,
    email: body.email,
    parentName: body.parentName,
    parentPhone: body.parentPhone,
    grade: body.grade,
    subjects: body.subjects || [],
    status: "active",
    source: body.source,
    notes: body.notes,
    teacherIds:
      actor.role === "teacher"
        ? [actor.id]
        : body.teacherIds || (body.teacherId ? [body.teacherId] : []),
    preferredFormat: body.preferredFormat,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.students.unshift(student);
  await writeDB(db);
  return NextResponse.json(student, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || (actor.role !== "admin" && actor.role !== "teacher")) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  const body = await req.json();
  const idx = db.students.findIndex((s) => s.id === body.id);
  if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (db.students[idx].schoolId !== actor.schoolId) {
    return NextResponse.json({ error: "Чужая школа" }, { status: 403 });
  }
  if (actor.role === "teacher") {
    const allowed = visibleStudents(db, actor).some((s) => s.id === body.id);
    if (!allowed) return NextResponse.json({ error: "Не ваш ученик" }, { status: 403 });
  }
  const { id: _i, schoolId: _s, ...patch } = body;
  db.students[idx] = {
    ...db.students[idx],
    ...patch,
    schoolId: db.students[idx].schoolId,
    updatedAt: new Date().toISOString(),
  };
  await writeDB(db);
  return NextResponse.json(db.students[idx]);
}
