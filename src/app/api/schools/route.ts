import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB } from "@/lib/db";
import { getActorFromRequest } from "@/lib/access";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 401 });
  const school = db.schools.find((s) => s.id === actor.schoolId) || db.schools[0];
  const teachers = db.users.filter(
    (u) => u.schoolId === actor.schoolId && (u.role === "teacher" || u.role === "admin")
  );
  return NextResponse.json({
    school,
    teachers: teachers.map(({ password: _, ...u }) => u),
    stats: {
      students: db.students.filter((s) => s.schoolId === actor.schoolId).length,
      teachers: teachers.filter((t) => t.role === "teacher").length,
      lessons: db.lessons.filter((l) => (l.schoolId || "school-1") === actor.schoolId).length,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || actor.role !== "admin") {
    return NextResponse.json({ error: "Только админ школы" }, { status: 403 });
  }
  const body = await req.json();
  const idx = db.schools.findIndex((s) => s.id === actor.schoolId);
  if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (body.name) db.schools[idx].name = body.name;
  if (body.timezone) db.schools[idx].timezone = body.timezone;
  await writeDB(db);
  return NextResponse.json(db.schools[idx]);
}
