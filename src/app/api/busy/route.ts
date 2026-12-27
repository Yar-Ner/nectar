import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest } from "@/lib/access";
import { logActivity } from "@/lib/activity";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const ownerId = searchParams.get("ownerId");
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json([]);
  const list = db.unavailability || [];
  if (ownerId) {
    // self or admin can read; teacher can read student busy for scheduling
    if (
      ownerId !== actor.id &&
      actor.role !== "admin" &&
      actor.role !== "teacher"
    ) {
      return NextResponse.json([]);
    }
    return NextResponse.json(list.filter((u) => u.ownerId === ownerId));
  }
  if (actor.role === "admin") return NextResponse.json(list);
  return NextResponse.json(list.filter((u) => u.ownerId === actor.id));
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });

  const ownerId = body.ownerId || actor.id;
  // only self or admin
  if (ownerId !== actor.id && actor.role !== "admin") {
    return NextResponse.json({ error: "Нельзя создавать занятость за другого" }, { status: 403 });
  }
  const { startUtc, endUtc, reason, title } = body as {
    startUtc?: string;
    endUtc?: string;
    reason?: string;
    title?: string;
  };
  if (!startUtc || !endUtc) {
    return NextResponse.json({ error: "startUtc, endUtc required" }, { status: 400 });
  }
  if (new Date(endUtc) <= new Date(startUtc)) {
    return NextResponse.json({ error: "Конец должен быть позже начала" }, { status: 400 });
  }
  const entry = {
    id: uid("busy"),
    schoolId: actor.schoolId,
    ownerId,
    startUtc,
    endUtc,
    reason: title || reason || "Личная занятость",
  };
  db.unavailability = db.unavailability || [];
  db.unavailability.unshift(entry);
  await writeDB(db);
  await logActivity({
    actor,
    action: "busy.create",
    entityType: "unavailability",
    entityId: entry.id,
    meta: { startUtc, endUtc, reason: entry.reason },
  });
  return NextResponse.json(entry, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  const item = (db.unavailability || []).find((u) => u.id === id);
  if (!item) return NextResponse.json({ ok: true });
  if (item.ownerId !== actor.id && actor.role !== "admin") {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  db.unavailability = (db.unavailability || []).filter((u) => u.id !== id);
  await writeDB(db);
  await logActivity({
    actor,
    action: "busy.delete",
    entityType: "unavailability",
    entityId: id,
  });
  return NextResponse.json({ ok: true });
}
