import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import type { Lead } from "@/lib/types";

export async function GET() {
  const db = await readDB();
  return NextResponse.json(db.leads);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const lead: Lead = {
    id: uid("lead"),
    name: String(body.name || "").trim(),
    phone: String(body.phone || "").trim(),
    email: body.email ? String(body.email).trim() : undefined,
    about: body.about ? String(body.about).trim() : body.message ? String(body.message).trim() : undefined,
    subject: body.subject,
    status: "new",
    createdAt: new Date().toISOString(),
  };
  if (!lead.name || !lead.phone) {
    return NextResponse.json({ error: "Имя и телефон обязательны" }, { status: 400 });
  }
  db.leads.unshift(lead);
  await writeDB(db);
  return NextResponse.json({ ok: true, lead }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const idx = db.leads.findIndex((l) => l.id === body.id);
  if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
  db.leads[idx] = { ...db.leads[idx], ...body };
  await writeDB(db);
  return NextResponse.json(db.leads[idx]);
}
