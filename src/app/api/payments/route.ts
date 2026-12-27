import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import type { Payment, Package } from "@/lib/types";

export async function GET() {
  const db = await readDB();
  return NextResponse.json({ payments: db.payments, packages: db.packages });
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
