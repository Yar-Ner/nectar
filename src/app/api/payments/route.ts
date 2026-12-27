import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest, visibleStudents } from "@/lib/access";
import type { Payment, Package } from "@/lib/types";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ payments: [], packages: [] });
  const sid = actor.schoolId;
  let payments = db.payments.filter((p) => (p.schoolId || "school-1") === sid);
  let packages = db.packages.filter((p) => (p.schoolId || "school-1") === sid);
  if (actor.role === "teacher") {
    const vids = new Set(visibleStudents(db, actor).map((s) => s.id));
    payments = payments.filter((p) => vids.has(p.studentId));
    packages = packages.filter((p) => vids.has(p.studentId));
  } else if (actor.role === "student") {
    const vids = visibleStudents(db, actor).map((s) => s.id);
    payments = payments.filter((p) => vids.includes(p.studentId));
    packages = packages.filter((p) => vids.includes(p.studentId));
  } else if (actor.role === "parent") {
    const kids = new Set(actor.childStudentIds || []);
    payments = payments.filter((p) => kids.has(p.studentId));
    packages = packages.filter((p) => kids.has(p.studentId));
  }
  return NextResponse.json({ payments, packages });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await readDB();
  const now = new Date().toISOString();

  if (body.type === "package") {
    const pkg: Package = {
      id: uid("pkg"),
      studentId: body.studentId,
      lessonsTotal: body.lessonsTotal,
      lessonsLeft: body.lessonsTotal,
      validUntil: body.validUntil,
      createdAt: now,
    };
    db.packages.unshift(pkg);
    if (body.amount) {
      const pay: Payment = {
        id: uid("pay"),
        studentId: body.studentId,
        packageId: pkg.id,
        amount: body.amount,
        currency: body.currency || "RUB",
        method: body.method || "Перевод",
        paidAt: now,
        comment: body.comment || `Абонемент ${body.lessonsTotal} занятий`,
        createdAt: now,
      };
      db.payments.unshift(pay);
    }
    await writeDB(db);
    return NextResponse.json(pkg, { status: 201 });
  }

  const pay: Payment = {
    id: uid("pay"),
    studentId: body.studentId,
    packageId: body.packageId,
    amount: body.amount,
    currency: body.currency || "RUB",
    method: body.method || "Перевод",
    paidAt: body.paidAt || now,
    comment: body.comment,
    createdAt: now,
  };
  db.payments.unshift(pay);
  await writeDB(db);
  return NextResponse.json(pay, { status: 201 });
}
