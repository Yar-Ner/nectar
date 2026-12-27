import { NextRequest, NextResponse } from "next/server";
import { readDB } from "@/lib/db";

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();
  const db = await readDB();
  const user = db.users.find((u) => u.email === email && u.password === password);
  if (!user) {
    return NextResponse.json({ error: "Неверный email или пароль" }, { status: 401 });
  }
  const { password: _, ...safe } = user;
  return NextResponse.json({ user: safe });
}
