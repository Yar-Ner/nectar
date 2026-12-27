import { uid, readDB, writeDB } from "./db";
import type { Actor } from "./access";
import type { Notification } from "./types";

export async function logActivity(opts: {
  actor?: Actor | null;
  actorId?: string;
  schoolId?: string;
  action: string;
  entityType: string;
  entityId: string;
  meta?: Record<string, unknown>;
}) {
  const db = await readDB();
  const schoolId =
    opts.schoolId || opts.actor?.schoolId || (opts.meta?.schoolId as string) || "school-1";
  db.auditLogs = db.auditLogs || [];
  db.auditLogs.unshift({
    id: uid("log"),
    schoolId,
    actorId: opts.actor?.id || opts.actorId || "system",
    action: opts.action,
    entityType: opts.entityType,
    entityId: opts.entityId,
    meta: {
      ...opts.meta,
      at: new Date().toISOString(),
      actorName: opts.actor?.name,
      actorRole: opts.actor?.role,
    },
    createdAt: new Date().toISOString(),
  });
  // keep last 500
  if (db.auditLogs.length > 500) db.auditLogs = db.auditLogs.slice(0, 500);
  await writeDB(db);
}

export async function notifyUser(opts: {
  schoolId: string;
  userId: string;
  title: string;
  body: string;
  type: Notification["type"];
  href?: string;
  entityType?: string;
  entityId?: string;
}) {
  if (!opts.userId) return;
  const db = await readDB();
  db.notifications = db.notifications || [];
  db.notifications.unshift({
    id: uid("ntf"),
    schoolId: opts.schoolId,
    userId: opts.userId,
    title: opts.title,
    body: opts.body,
    type: opts.type,
    href: opts.href,
    entityType: opts.entityType,
    entityId: opts.entityId,
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 1000) db.notifications = db.notifications.slice(0, 1000);
  await writeDB(db);
}
