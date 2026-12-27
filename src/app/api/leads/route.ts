import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest } from "@/lib/access";
import type { Lead } from "@/lib/types";

const DEFAULT_SCHOOL = "school-1";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || actor.role !== "admin") return NextResponse.json([]);
  return NextResponse.json(
    db.leads.filter((l) => (l.schoolId || DEFAULT_SCHOOL) === actor.schoolId)
  );
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  const schoolId = body.schoolId || actor?.schoolId || DEFAULT_SCHOOL;
  const lead: Lead = {
    id: uid("lead"),
    schoolId,
    name: body.name,
    phone: body.phone,
    email: body.email,
    about: body.about,
    subject: body.subject,
    status: "new",
    preferredFormat: body.preferredFormat,
    availabilityNote: body.availabilityNote,
    createdAt: new Date().toISOString(),
  };
  db.leads.unshift(lead);
  await writeDB(db);
  return NextResponse.json(lead, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || actor.role !== "admin") {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  const idx = db.leads.findIndex((l) => l.id === body.id);
  if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if ((db.leads[idx].schoolId || DEFAULT_SCHOOL) !== actor.schoolId) {
    return NextResponse.json({ error: "Чужая школа" }, { status: 403 });
  }
  const { id: _id, schoolId: _s, ...patch } = body;
  db.leads[idx] = { ...db.leads[idx], ...patch, schoolId: db.leads[idx].schoolId };
  await writeDB(db);
  return NextResponse.json(db.leads[idx]);
}
