import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest } from "@/lib/access";

const DEFAULT_SCHOOL = "school-1";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  const schoolId = actor?.schoolId || DEFAULT_SCHOOL;
  return NextResponse.json({
    students: (db.studentApplications || []).filter(
      (a) => (a.schoolId || DEFAULT_SCHOOL) === schoolId
    ),
    tutors: (db.tutorApplications || []).filter(
      (a) => (a.schoolId || DEFAULT_SCHOOL) === schoolId
    ),
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  const schoolId = body.schoolId || actor?.schoolId || DEFAULT_SCHOOL;

  if (body.kind === "tutor") {
    const app = {
      id: uid("tapp"),
      schoolId,
      name: body.name,
      email: body.email,
      subjects: body.subjects || [],
      bio: body.bio,
      status: "pending" as const,
      createdAt: new Date().toISOString(),
    };
    db.tutorApplications = db.tutorApplications || [];
    db.tutorApplications.unshift(app);
    await writeDB(db);
    return NextResponse.json(app, { status: 201 });
  }

  const app = {
    id: uid("sapp"),
    schoolId,
    name: body.name,
    phone: body.phone,
    email: body.email,
    subject: body.subject || "Общий",
    format: body.format || "online",
    durationMin: Number(body.durationMin) || 60,
    frequencyPerWeek: Number(body.frequencyPerWeek) || 1,
    goals: body.goals || body.about,
    availability: body.availability || [],
    status: "new" as const,
    createdAt: new Date().toISOString(),
  };
  db.studentApplications = db.studentApplications || [];
  db.studentApplications.unshift(app);
  await writeDB(db);
  return NextResponse.json(app, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);

  if (body.kind === "tutor") {
    const idx = (db.tutorApplications || []).findIndex((a) => a.id === body.id);
    if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
    db.tutorApplications[idx].status = body.status;
    if (body.status === "approved") db.tutorApplications[idx].rate = body.rate;
    await writeDB(db);
    return NextResponse.json(db.tutorApplications[idx]);
  }

  const idx = (db.studentApplications || []).findIndex((a) => a.id === body.id);
  if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const app = db.studentApplications[idx];
  if (body.status === "approved" || body.status === "imported") {
    const studentId = uid("stu");
    db.students.unshift({
      id: studentId,
      schoolId: app.schoolId || actor?.schoolId || DEFAULT_SCHOOL,
      fullName: app.name,
      phone: app.phone,
      email: app.email,
      subjects: [app.subject],
      status: "active",
      source: "Анкета",
      preferredFormat: app.format,
      notes: app.goals,
      teacherIds: actor?.role === "teacher" ? [actor.id] : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    app.status = body.status === "imported" ? "imported" : "approved";
    app.studentId = studentId;
  } else {
    app.status = body.status;
  }
  await writeDB(db);
  return NextResponse.json(app);
}
