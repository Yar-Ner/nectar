import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { logActivity, notifyUser } from "@/lib/activity";
import type { User } from "@/lib/types";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { token, name, email, password } = body as {
    token?: string;
    name?: string;
    email?: string;
    password?: string;
  };
  if (!token || !name || !email || !password) {
    return NextResponse.json(
      { error: "token, name, email, password required" },
      { status: 400 }
    );
  }
  if (String(password).length < 6) {
    return NextResponse.json({ error: "Пароль минимум 6 символов" }, { status: 400 });
  }

  const db = await readDB();
  const inv = (db.invites || []).find((i) => i.token === token);
  if (!inv) return NextResponse.json({ error: "Ссылка недействительна" }, { status: 404 });
  if (inv.usedCount >= inv.maxUses) {
    return NextResponse.json({ error: "Ссылка уже использована" }, { status: 410 });
  }
  if (new Date(inv.expiresAt).getTime() < Date.now()) {
    return NextResponse.json({ error: "Срок ссылки истёк" }, { status: 410 });
  }
  if (inv.email && inv.email.toLowerCase() !== String(email).toLowerCase()) {
    return NextResponse.json({ error: "Email не совпадает с приглашением" }, { status: 400 });
  }
  if (db.users.some((u) => u.email.toLowerCase() === String(email).toLowerCase())) {
    return NextResponse.json({ error: "Пользователь с таким email уже есть" }, { status: 409 });
  }

  const user: User = {
    id: uid(inv.role === "teacher" ? "tutor" : inv.role),
    email: String(email).trim(),
    password: String(password),
    role: inv.role,
    name: String(name).trim(),
    schoolId: inv.schoolId,
    childStudentIds: inv.childStudentIds,
    timezone: "Europe/Moscow",
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);

  if (inv.role === "student") {
    db.students.unshift({
      id: uid("stu"),
      schoolId: inv.schoolId,
      fullName: user.name,
      email: user.email,
      subjects: [],
      status: "active",
      source: "Инвайт",
      userId: user.id,
      teacherIds: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  inv.usedCount += 1;
  if (inv.usedCount >= inv.maxUses) inv.consumedAt = new Date().toISOString();

  await writeDB(db);

  await logActivity({
    actorId: user.id,
    schoolId: inv.schoolId,
    action: "invite.accept",
    entityType: "invite",
    entityId: inv.id,
    meta: { role: inv.role, email: user.email },
  });

  const admins = db.users.filter((u) => u.schoolId === inv.schoolId && u.role === "admin");
  for (const a of admins) {
    await notifyUser({
      schoolId: inv.schoolId,
      userId: a.id,
      title: "Приглашение принято",
      body: `${user.name} (${inv.role}) зарегистрировался по ссылке`,
      type: "system",
      href: "/dashboard/admin",
    });
  }

  const { password: _, ...safe } = user;
  return NextResponse.json({ user: safe }, { status: 201 });
}
