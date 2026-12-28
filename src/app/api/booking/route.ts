import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB, uid } from "@/lib/db";
import { getActorFromRequest, canAccessStudent } from "@/lib/access";
import { findConflicts, expireHolds, lessonEndIso } from "@/lib/booking";
import { logActivity, notifyUser } from "@/lib/activity";
import type { Lesson, SlotOffer } from "@/lib/types";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json([]);
  expireHolds(db);
  await writeDB(db);

  let offers = (db.slotOffers || []).filter(
    (o) => (o.schoolId || "school-1") === actor.schoolId
  );
  if (actor.role === "teacher") {
    offers = offers.filter((o) => o.tutorId === actor.id);
  } else if (actor.role === "student") {
    const st = db.students.find((s) => s.userId === actor.id);
    offers = offers.filter((o) => o.studentId === st?.id);
  } else if (actor.role === "parent") {
    const kids = new Set(actor.childStudentIds || []);
    offers = offers.filter((o) => o.studentId && kids.has(o.studentId));
  }
  return NextResponse.json(offers);
}

/** Create offer(s) — admin or teacher */
export async function POST(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || (actor.role !== "admin" && actor.role !== "teacher")) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  expireHolds(db);

  const body = await req.json();
  const school = db.schools.find((s) => s.id === actor.schoolId);
  const bufferMin = school?.bufferMin ?? 10;

  const slots: Array<{
    startsAt: string;
    durationMin?: number;
    tutorId?: string;
    studentId?: string;
    applicationId?: string;
    subject?: string;
    format?: string;
    roomId?: string;
  }> = body.slots || [
    {
      startsAt: body.startsAt,
      durationMin: body.durationMin,
      tutorId: body.tutorId,
      studentId: body.studentId,
      applicationId: body.applicationId,
      subject: body.subject,
      format: body.format,
      roomId: body.roomId,
    },
  ];

  const created: SlotOffer[] = [];
  for (const s of slots) {
    if (!s.startsAt) continue;
    const durationMin = s.durationMin || 60;
    const startsAt = new Date(s.startsAt).toISOString();
    const endsAt = lessonEndIso(startsAt, durationMin);
    const tutorId = actor.role === "teacher" ? actor.id : s.tutorId || actor.id;
    const studentId = s.studentId;

    const conflicts = findConflicts(db, {
      schoolId: actor.schoolId,
      startsAt,
      endsAt,
      tutorId,
      studentId,
      roomId: s.roomId,
      bufferMin,
    });
    if (conflicts.length) {
      return NextResponse.json(
        { error: conflicts[0].message, conflicts },
        { status: 409 }
      );
    }

    const offer: SlotOffer = {
      id: uid("offer"),
      schoolId: actor.schoolId,
      studentId,
      applicationId: s.applicationId,
      tutorId,
      subject: s.subject || "Занятие",
      format: (s.format as any) || "online",
      startsAt,
      endsAt,
      durationMin,
      roomId: s.roomId,
      status: "pending",
      createdBy: actor.id,
      createdAt: new Date().toISOString(),
    };
    db.slotOffers = db.slotOffers || [];
    db.slotOffers.unshift(offer);
    created.push(offer);

    if (studentId) {
      const st = db.students.find((x) => x.id === studentId);
      if (st?.userId) {
        await notifyUser({
          schoolId: actor.schoolId,
          userId: st.userId,
          title: "Предложен слот",
          body: `${offer.subject} · ${new Date(startsAt).toLocaleString("ru-RU")}`,
          type: "lesson",
          href: "/student",
          entityType: "slot_offer",
          entityId: offer.id,
        });
      }
    }
  }

  await writeDB(db);
  await logActivity({
    actor,
    action: "offer.create",
    entityType: "slot_offer",
    entityId: created[0]?.id || "",
    meta: { count: created.length },
  });
  return NextResponse.json({ offers: created }, { status: 201 });
}

/**
 * PATCH actions: hold | confirm | decline | cancel
 * Confirm creates Lesson atomically after re-check conflicts.
 */
export async function PATCH(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  expireHolds(db);

  const body = await req.json();
  const { id, action } = body as { id?: string; action?: string };
  if (!id || !action) {
    return NextResponse.json({ error: "id and action required" }, { status: 400 });
  }

  const offer = (db.slotOffers || []).find((o) => o.id === id);
  if (!offer || offer.schoolId !== actor.schoolId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const school = db.schools.find((s) => s.id === actor.schoolId);
  const ttl = school?.holdTtlMin ?? 15;
  const confirmRole = school?.slotConfirmRole || "student";
  const bufferMin = school?.bufferMin ?? 10;

  if (action === "hold") {
    if (offer.status !== "pending" && offer.status !== "expired") {
      return NextResponse.json({ error: "Слот нельзя удержать" }, { status: 400 });
    }
    // student or admin can hold
    if (actor.role === "student") {
      const st = db.students.find((s) => s.userId === actor.id);
      if (!st || offer.studentId !== st.id) {
        return NextResponse.json({ error: "Не ваш слот" }, { status: 403 });
      }
    } else if (actor.role !== "admin" && actor.role !== "teacher") {
      return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
    }
    const conflicts = findConflicts(db, {
      schoolId: actor.schoolId,
      startsAt: offer.startsAt,
      endsAt: offer.endsAt,
      tutorId: offer.tutorId,
      studentId: offer.studentId,
      roomId: offer.roomId,
      bufferMin,
      ignoreOfferId: offer.id,
    });
    if (conflicts.length) {
      return NextResponse.json({ error: conflicts[0].message, conflicts }, { status: 409 });
    }
    offer.status = "held";
    offer.holdUntil = new Date(Date.now() + ttl * 60_000).toISOString();
    offer.holdByUserId = actor.id;
    await writeDB(db);
    return NextResponse.json(offer);
  }

  if (action === "decline" || action === "cancel") {
    if (actor.role === "student") {
      const st = db.students.find((s) => s.userId === actor.id);
      if (!st || offer.studentId !== st.id) {
        return NextResponse.json({ error: "Не ваш слот" }, { status: 403 });
      }
    } else if (actor.role === "teacher" && offer.tutorId !== actor.id) {
      return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
    } else if (actor.role === "parent") {
      return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
    }
    offer.status = action === "decline" ? "declined" : "cancelled";
    await writeDB(db);
    return NextResponse.json(offer);
  }

  if (action === "confirm") {
    // permission by policy
    const allowed =
      actor.role === "admin" ||
      (confirmRole === "student" && actor.role === "student") ||
      (confirmRole === "teacher" && actor.role === "teacher" && offer.tutorId === actor.id);
    if (!allowed) {
      return NextResponse.json(
        { error: `Подтверждает роль: ${confirmRole}` },
        { status: 403 }
      );
    }
    if (actor.role === "student") {
      const st = db.students.find((s) => s.userId === actor.id);
      if (!st || offer.studentId !== st.id) {
        return NextResponse.json({ error: "Не ваш слот" }, { status: 403 });
      }
    }
    if (offer.status === "expired") {
      return NextResponse.json({ error: "Слот истёк" }, { status: 410 });
    }
    if (offer.status === "confirmed") {
      return NextResponse.json(offer);
    }

    const conflicts = findConflicts(db, {
      schoolId: actor.schoolId,
      startsAt: offer.startsAt,
      endsAt: offer.endsAt,
      tutorId: offer.tutorId,
      studentId: offer.studentId,
      roomId: offer.roomId,
      bufferMin,
      ignoreOfferId: offer.id,
    });
    if (conflicts.length) {
      return NextResponse.json({ error: conflicts[0].message, conflicts }, { status: 409 });
    }
    if (!offer.studentId) {
      return NextResponse.json({ error: "Нет studentId у оффера" }, { status: 400 });
    }

    const lesson: Lesson = {
      id: uid("les"),
      schoolId: actor.schoolId,
      studentId: offer.studentId,
      tutorId: offer.tutorId,
      startsAt: offer.startsAt,
      endAt: offer.endsAt,
      durationMin: offer.durationMin,
      subject: offer.subject,
      format: offer.format,
      roomId: offer.roomId,
      status: "planned",
      createdAt: new Date().toISOString(),
    };
    db.lessons.unshift(lesson);
    offer.status = "confirmed";
    offer.lessonId = lesson.id;
    // bind teacher to student
    const st = db.students.find((s) => s.id === offer.studentId);
    if (st && !(st.teacherIds || []).includes(offer.tutorId)) {
      st.teacherIds = [...(st.teacherIds || []), offer.tutorId];
    }
    await writeDB(db);

    await logActivity({
      actor,
      action: "offer.confirm",
      entityType: "lesson",
      entityId: lesson.id,
      meta: { offerId: offer.id },
    });

    if (st?.userId) {
      await notifyUser({
        schoolId: actor.schoolId,
        userId: st.userId,
        title: "Урок подтверждён",
        body: `${lesson.subject} · ${new Date(lesson.startsAt).toLocaleString("ru-RU")}`,
        type: "lesson",
        href: `/student/classroom/${lesson.id}`,
        entityType: "lesson",
        entityId: lesson.id,
      });
    }
    await notifyUser({
      schoolId: actor.schoolId,
      userId: offer.tutorId,
      title: "Урок в расписании",
      body: `${lesson.subject} · ${new Date(lesson.startsAt).toLocaleString("ru-RU")}`,
      type: "lesson",
      href: `/dashboard/classroom/${lesson.id}`,
      entityType: "lesson",
      entityId: lesson.id,
    });

    return NextResponse.json({ offer, lesson });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
