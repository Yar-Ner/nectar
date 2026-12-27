import { NextRequest } from "next/server";
import type { DB, Role, Student, User } from "./types";

export type Actor = {
  id: string;
  role: Role;
  schoolId: string;
  name: string;
  email: string;
  childStudentIds?: string[];
};

/** Normalize legacy "tutor" → teacher, "director" → admin */
export function normalizeRole(role: string): Role {
  if (role === "tutor") return "teacher";
  if (role === "director") return "admin";
  if (role === "admin" || role === "teacher" || role === "student" || role === "parent") {
    return role;
  }
  return "student";
}

export function getActorFromRequest(req: NextRequest, db: DB): Actor | null {
  const id =
    req.headers.get("x-user-id") ||
    req.nextUrl.searchParams.get("actorId") ||
    "";
  if (!id) return null;
  const user = db.users.find((u) => u.id === id);
  if (!user) return null;
  return userToActor(user);
}

export function userToActor(user: User): Actor {
  return {
    id: user.id,
    role: normalizeRole(user.role),
    schoolId: user.schoolId || "school-1",
    name: user.name,
    email: user.email,
    childStudentIds: user.childStudentIds,
  };
}

export function requireActor(req: NextRequest, db: DB): Actor | null {
  return getActorFromRequest(req, db);
}

/** Students visible to actor within their school */
export function visibleStudents(db: DB, actor: Actor): Student[] {
  const schoolStudents = db.students.filter(
    (s) => (s.schoolId || "school-1") === actor.schoolId
  );
  if (actor.role === "admin") return schoolStudents;
  if (actor.role === "teacher") {
    return schoolStudents.filter(
      (s) =>
        (s.teacherIds || []).includes(actor.id) ||
        // legacy lessons assignment
        db.lessons.some(
          (l) =>
            l.studentId === s.id &&
            (l.tutorId === actor.id || (!l.tutorId && actor.id === "tutor-1"))
        )
    );
  }
  if (actor.role === "student") {
    return schoolStudents.filter((s) => s.userId === actor.id);
  }
  if (actor.role === "parent") {
    const ids = new Set(actor.childStudentIds || []);
    return schoolStudents.filter((s) => ids.has(s.id));
  }
  return [];
}

export function canAccessStudent(db: DB, actor: Actor, studentId: string): boolean {
  return visibleStudents(db, actor).some((s) => s.id === studentId);
}

export function scopeSchool<T extends { schoolId?: string }>(
  items: T[],
  schoolId: string
): T[] {
  return items.filter((i) => (i.schoolId || "school-1") === schoolId);
}
