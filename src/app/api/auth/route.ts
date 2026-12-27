import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB } from "@/lib/db";
import { normalizeRole } from "@/lib/access";

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();
  const db = await readDB();
  const user = db.users.find((u) => u.email === email && u.password === password);
  if (!user) {
    return NextResponse.json({ error: "Неверный email или пароль" }, { status: 401 });
  }
  const { password: _, ...safe } = user;
  return NextResponse.json({
    user: {
      ...safe,
      role: normalizeRole(user.role as string),
      schoolId: user.schoolId || "school-1",
    },
  });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, name, email } = body as { id?: string; name?: string; email?: string };
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const db = await readDB();
  const idx = db.users.findIndex((u) => u.id === id);
  if (idx === -1) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (email && email !== db.users[idx].email) {
    const taken = db.users.some((u) => u.email === email && u.id !== id);
    if (taken) return NextResponse.json({ error: "Этот email уже занят" }, { status: 409 });
  }
  if (name != null) db.users[idx].name = String(name).trim() || db.users[idx].name;
  if (email != null) db.users[idx].email = String(email).trim() || db.users[idx].email;

  const u = db.users[idx];
  if (normalizeRole(u.role as string) === "student") {
    const st = db.students.find((s) => s.userId === u.id);
    if (st) {
      if (name != null) st.fullName = db.users[idx].name;
      if (email != null) st.email = db.users[idx].email;
      st.updatedAt = new Date().toISOString();
    }
  }
  await writeDB(db);
  const { password: _, ...safe } = db.users[idx];
  return NextResponse.json({
    user: { ...safe, role: normalizeRole(u.role as string), schoolId: u.schoolId || "school-1" },
  });
}
