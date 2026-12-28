import { NextRequest, NextResponse } from "next/server";
import { readDB, writeDB } from "@/lib/db";
import { getActorFromRequest } from "@/lib/access";
import type { SchoolLanding } from "@/lib/types";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json({ error: "Нет доступа" }, { status: 401 });
  const school = db.schools.find((s) => s.id === actor.schoolId) || db.schools[0];
  const teachers = db.users.filter(
    (u) => u.schoolId === actor.schoolId && (u.role === "teacher" || u.role === "admin")
  );
  return NextResponse.json({
    school,
    teachers: teachers.map(({ password: _, ...u }) => u),
    stats: {
      students: db.students.filter((s) => s.schoolId === actor.schoolId).length,
      teachers: teachers.filter((t) => t.role === "teacher").length,
      lessons: db.lessons.filter((l) => (l.schoolId || "school-1") === actor.schoolId).length,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor || actor.role !== "admin") {
    return NextResponse.json({ error: "Только админ школы" }, { status: 403 });
  }
  const body = await req.json();
  const idx = db.schools.findIndex((s) => s.id === actor.schoolId);
  if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (body.name) db.schools[idx].name = String(body.name).trim();
  if (body.timezone) db.schools[idx].timezone = String(body.timezone).trim();

  if (body.slug != null) {
    const slug = String(body.slug)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48);
    if (!slug) {
      return NextResponse.json({ error: "Некорректный адрес (slug)" }, { status: 400 });
    }
    const taken = db.schools.some((s) => s.slug === slug && s.id !== actor.schoolId);
    if (taken) {
      return NextResponse.json({ error: "Такой адрес уже занят" }, { status: 409 });
    }
    db.schools[idx].slug = slug;
  }

  if (body.landing && typeof body.landing === "object") {
    const prev = db.schools[idx].landing || {
      enabled: true,
      headline: db.schools[idx].name,
      subheadline: "",
      about: "",
      subjects: [],
      benefits: [],
      ctaText: "Оставить заявку",
    };
    const L = body.landing as Partial<SchoolLanding>;
    db.schools[idx].landing = {
      enabled: L.enabled ?? prev.enabled,
      headline: L.headline ?? prev.headline,
      subheadline: L.subheadline ?? prev.subheadline,
      about: L.about ?? prev.about,
      subjects: Array.isArray(L.subjects) ? L.subjects.map(String).filter(Boolean) : prev.subjects,
      benefits: Array.isArray(L.benefits) ? L.benefits.map(String).filter(Boolean) : prev.benefits,
      ctaText: L.ctaText ?? prev.ctaText,
      phone: L.phone ?? prev.phone,
      email: L.email ?? prev.email,
      telegram: L.telegram ?? prev.telegram,
      primaryColor: L.primaryColor ?? prev.primaryColor,
      coverEmoji: L.coverEmoji ?? prev.coverEmoji,
    };
  }

  await writeDB(db);
  return NextResponse.json(db.schools[idx]);
}
