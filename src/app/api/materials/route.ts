import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest, visibleStudents } from "@/lib/access";
import type { Material, Homework } from "@/lib/types";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ materials: [], homeworks: [] });
  const sid = actor.schoolId;
  let materials = db.materials.filter((m) => (m.schoolId || "school-1") === sid);
  let homeworks = db.homeworks.filter((h) => (h.schoolId || "school-1") === sid);
  if (actor.role === "teacher") {
    const vids = new Set(visibleStudents(db, actor).map((s) => s.id));
    materials = materials.filter(
      (m) => m.teacherId === actor.id || m.studentIds.some((id) => vids.has(id)) || m.studentIds.length === 0
    );
    homeworks = homeworks.filter((h) => h.teacherId === actor.id || vids.has(h.studentId));
  } else if (actor.role === "student") {
    const vids = visibleStudents(db, actor).map((s) => s.id);
    materials = materials.filter((m) => !m.studentIds.length || m.studentIds.some((id) => vids.includes(id)));
    homeworks = homeworks.filter((h) => vids.includes(h.studentId));
  } else if (actor.role === "parent") {
    const kids = new Set(actor.childStudentIds || []);
    materials = materials.filter((m) => m.studentIds.some((id) => kids.has(id)));
    homeworks = homeworks.filter((h) => kids.has(h.studentId));
  }
  return NextResponse.json({ materials, homeworks });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || (actor.role !== "admin" && actor.role !== "teacher")) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  if (body.type === "homework") {
    const hw: Homework = {
      id: uid("hw"),
      schoolId: actor.schoolId,
      studentId: body.studentId,
      lessonId: body.lessonId,
      teacherId: actor.role === "teacher" ? actor.id : body.teacherId,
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
    schoolId: actor.schoolId,
    title: body.title,
    description: body.description,
    fileUrl: body.fileUrl,
    fileName: body.fileName,
    studentIds: body.studentIds || [],
    teacherId: actor.role === "teacher" ? actor.id : body.teacherId,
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
