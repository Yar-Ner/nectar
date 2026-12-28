import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest } from "@/lib/access";
import { logActivity } from "@/lib/activity";
import type { Invite } from "@/lib/types";

function token() {
  return `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || actor.role !== "admin") {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  const list = (db.invites || []).filter((i) => i.schoolId === actor.schoolId);
  return NextResponse.json(list);
}

export async function POST(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || actor.role !== "admin") {
    return NextResponse.json({ error: "Только админ школы" }, { status: 403 });
  }
  const body = await req.json();
  const role = body.role as Invite["role"];
  if (!["teacher", "student", "parent"].includes(role)) {
    return NextResponse.json({ error: "role: teacher | student | parent" }, { status: 400 });
  }
  const days = Math.min(Math.max(Number(body.expiresDays) || 7, 1), 30);
  const maxUses = Math.min(Math.max(Number(body.maxUses) || 1, 1), 50);
  const inv: Invite = {
    id: uid("inv"),
    schoolId: actor.schoolId,
    token: token(),
    role,
    email: body.email || undefined,
    childStudentIds: body.childStudentIds,
    createdBy: actor.id,
    expiresAt: new Date(Date.now() + days * 86400_000).toISOString(),
    maxUses,
    usedCount: 0,
    createdAt: new Date().toISOString(),
  };
  db.invites = db.invites || [];
  db.invites.unshift(inv);
  await writeDB(db);
  await logActivity({
    actor,
    action: "invite.create",
    entityType: "invite",
    entityId: inv.id,
    meta: { role, maxUses, expiresAt: inv.expiresAt },
  });
  return NextResponse.json(
    { ...inv, joinPath: `/join?token=${inv.token}` },
    { status: 201 }
  );
}

/** Public validate token */
export async function PUT(req: NextRequest) {
  const { token: t } = await req.json();
  if (!t) return NextResponse.json({ error: "token required" }, { status: 400 });
  const db = await readDB();
  const inv = (db.invites || []).find((i) => i.token === t);
  if (!inv) return NextResponse.json({ error: "Ссылка недействительна" }, { status: 404 });
  if (inv.usedCount >= inv.maxUses) {
    return NextResponse.json({ error: "Ссылка уже использована" }, { status: 410 });
  }
  if (new Date(inv.expiresAt).getTime() < Date.now()) {
    return NextResponse.json({ error: "Срок ссылки истёк" }, { status: 410 });
  }
  const school = db.schools.find((s) => s.id === inv.schoolId);
  return NextResponse.json({
    role: inv.role,
    email: inv.email,
    schoolName: school?.name,
    schoolId: inv.schoolId,
    expiresAt: inv.expiresAt,
  });
}
