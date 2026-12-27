import { NextRequest, NextResponse } from "next/server";
import { readDB } from "@/lib/db";
import { getActorFromRequest } from "@/lib/access";

export async function GET(req: NextRequest) {
  const db = await readDB();
  const actor = getActorFromRequest(req, db);
  if (!actor) return NextResponse.json([]);
  let logs = (db.auditLogs || []).filter(
    (l) => (l.schoolId || "school-1") === actor.schoolId
  );
  if (actor.role === "teacher") {
    logs = logs.filter(
      (l) =>
        l.actorId === actor.id ||
        (l.meta as any)?.teacherId === actor.id ||
        (l.meta as any)?.tutorId === actor.id
    );
  } else if (actor.role !== "admin") {
    logs = logs.filter((l) => l.actorId === actor.id);
  }
  // enrich with actor names
  const users = Object.fromEntries(db.users.map((u) => [u.id, u.name]));
  return NextResponse.json(
    logs.slice(0, 100).map((l) => ({
      ...l,
      actorName: users[l.actorId] || (l.meta as any)?.actorName || l.actorId,
    }))
  );
}
