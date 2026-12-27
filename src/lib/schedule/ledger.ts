/**
 * Idempotent subscription debit for completed lessons.
 * Critical path: no double charge.
 */

export interface LedgerEntry {
  id: string;
  studentId: string;
  packageId: string;
  lessonId: string;
  type: "debit" | "credit" | "hold" | "release";
  amountLessons: number;
  createdAt: string;
  idempotencyKey: string;
}

export interface PackageState {
  id: string;
  studentId: string;
  lessonsTotal: number;
  lessonsLeft: number;
}

export interface DebitResult {
  ok: boolean;
  package?: PackageState;
  entry?: LedgerEntry;
  error?: string;
}

/** Pure function: apply debit if not already applied for this lesson. */
export function debitLesson(params: {
  studentId: string;
  lessonId: string;
  packages: PackageState[];
  ledger: LedgerEntry[];
  nowIso: string;
}): DebitResult {
  const key = `debit:lesson:${params.lessonId}`;
  const existing = params.ledger.find((e) => e.idempotencyKey === key);
  if (existing) {
    const pkg = params.packages.find((p) => p.id === existing.packageId);
    return { ok: true, package: pkg, entry: existing };
  }

  const pkg = params.packages.find(
    (p) => p.studentId === params.studentId && p.lessonsLeft > 0
  );
  if (!pkg) {
    return { ok: false, error: "Нет активного абонемента с остатком" };
  }

  const nextPkg: PackageState = {
    ...pkg,
    lessonsLeft: Math.max(0, pkg.lessonsLeft - 1),
  };
  const entry: LedgerEntry = {
    id: `led-${params.lessonId}`,
    studentId: params.studentId,
    packageId: pkg.id,
    lessonId: params.lessonId,
    type: "debit",
    amountLessons: 1,
    createdAt: params.nowIso,
    idempotencyKey: key,
  };
  // Caller must persist nextPkg + entry atomically
  return { ok: true, package: nextPkg, entry };
}

export function shouldDebitOnStatus(
  prev: string,
  next: string
): boolean {
  // Debit only on first transition into completed or no_show
  if (prev === "completed" || prev === "no_show") return false;
  return next === "completed" || next === "no_show";
}
