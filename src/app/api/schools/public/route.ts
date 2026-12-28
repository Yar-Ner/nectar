import { NextRequest, NextResponse } from "next/server";
import { readDB } from "@/lib/db";

/** Public landing data by slug — no auth */
export async function GET(req: NextRequest) {
  const slug = (req.nextUrl.searchParams.get("slug") || "").toLowerCase().trim();
  if (!slug) return NextResponse.json({ error: "slug required" }, { status: 400 });
  const db = await readDB();
  const school = db.schools.find((s) => s.slug.toLowerCase() === slug);
  if (!school) return NextResponse.json({ error: "Школа не найдена" }, { status: 404 });
  if (school.landing && school.landing.enabled === false) {
    return NextResponse.json({ error: "Лендинг отключён" }, { status: 404 });
  }
  const landing = school.landing || {
    enabled: true,
    headline: school.name,
    subheadline: "Онлайн-школа",
    about: "",
    subjects: [] as string[],
    benefits: [] as string[],
    ctaText: "Оставить заявку",
    coverEmoji: "🎓",
  };
  return NextResponse.json({
    id: school.id,
    name: school.name,
    slug: school.slug,
    landing,
  });
}
