import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB } from "@/lib/db";
import { getActorFromRequest } from "@/lib/access";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json([]);
  const list = (db.notifications || [])
    .filter((n) => n.userId === actor.id && (n.schoolId || "school-1") === actor.schoolId)
    .slice(0, 50);
  return NextResponse.json(list);
}

export async function PATCH(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  const body = await req.json();
  if (body.markAll) {
    for (const n of db.notifications || []) {
      if (n.userId === actor.id) n.read = true;
    }
  } else if (body.id) {
    const n = (db.notifications || []).find((x) => x.id === body.id && x.userId === actor.id);
    if (n) n.read = true;
  }
  await writeDB(db);
  return NextResponse.json({ ok: true });
}
