import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest } from "@/lib/access";
import type { Room } from "@/lib/types";

const DEFAULT_SCHOOL = "school-1";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  const schoolId = actor?.schoolId || DEFAULT_SCHOOL;
  return NextResponse.json(
    (db.rooms || []).filter((r) => (r.schoolId || DEFAULT_SCHOOL) === schoolId)
  );
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || actor.role !== "admin") {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  const room: Room = {
    id: uid("room"),
    schoolId: actor.schoolId,
    name: body.name,
    capacity: Number(body.capacity) || 4,
    location: body.location,
    equipment: body.equipment || [],
    active: body.active !== false,
  };
  db.rooms.unshift(room);
  await writeDB(db);
  return NextResponse.json(room, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || actor.role !== "admin") {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  const idx = db.rooms.findIndex((r) => r.id === body.id);
  if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if ((db.rooms[idx].schoolId || DEFAULT_SCHOOL) !== actor.schoolId) {
    return NextResponse.json({ error: "Чужая школа" }, { status: 403 });
  }
  const { id: _i, schoolId: _s, ...patch } = body;
  db.rooms[idx] = { ...db.rooms[idx], ...patch, schoolId: db.rooms[idx].schoolId };
  await writeDB(db);
  return NextResponse.json(db.rooms[idx]);
}
