import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";

export async function GET() {
  const db = await readDB();
  return NextResponse.json(db.rooms || []);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const room = {
    id: uid("room"), name: body.name, capacity: Number(body.capacity) || 4,
    location: body.location, equipment: body.equipment || [], active: body.active !== false,
  };
  db.rooms = db.rooms || [];
  db.rooms.push(room);
  await writeDB(db);
  return NextResponse.json(room, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const idx = (db.rooms || []).findIndex((r) => r.id === body.id);
  if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  db.rooms[idx] = { ...db.rooms[idx], ...body };
  await writeDB(db);
  return NextResponse.json(db.rooms[idx]);
}
