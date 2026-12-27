import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";

export async function GET() {
  const db = await readDB();
  return NextResponse.json({ students: db.studentApplications || [], tutors: db.tutorApplications || [] });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  if (body.kind === "tutor") {
    const app = {
      id: uid("tapp"), name: body.name, email: body.email, subjects: body.subjects || [],
      bio: body.bio, status: "pending" as const, createdAt: new Date().toISOString(),
    };
    db.tutorApplications = db.tutorApplications || [];
    db.tutorApplications.unshift(app);
    await writeDB(db);
    return NextResponse.json(app, { status: 201 });
  }
  const app = {
    id: uid("sapp"), name: body.name, phone: body.phone, email: body.email,
    subject: body.subject || "Общий", format: body.format || "online",
    durationMin: Number(body.durationMin) || 60, frequencyPerWeek: Number(body.frequencyPerWeek) || 1,
    goals: body.goals || body.about, availability: body.availability || [],
    status: "new" as const, createdAt: new Date().toISOString(),
  };
  db.studentApplications = db.studentApplications || [];
  db.studentApplications.unshift(app);
  await writeDB(db);
  return NextResponse.json(app, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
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
      id: studentId, fullName: app.name, phone: app.phone, email: app.email,
      subjects: [app.subject], status: "active", source: "Анкета", preferredFormat: app.format,
      notes: app.goals, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    });
    for (const av of app.availability || []) {
      db.availability = db.availability || [];
      db.availability.push({
        id: uid("av"), ownerId: studentId, ownerType: "student", timezone: "Europe/Moscow",
        weekday: av.weekday, startHm: av.startHm, endHm: av.endHm,
      });
    }
    app.status = "imported";
    app.studentId = studentId;
  } else {
    app.status = body.status;
  }
  await writeDB(db);
  return NextResponse.json(app);
}
