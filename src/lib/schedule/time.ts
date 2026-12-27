/** Deterministic time helpers. Prefer UTC for storage; convert with explicit timezone for display. */

export function parseHmToMinutes(hm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!m) throw new Error(`Invalid time: ${hm}`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) throw new Error(`Invalid time: ${hm}`);
  return h * 60 + min;
}

export function minutesToHm(total: number): string {
  const t = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(t / 60);
  const m = t % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** ISO weekday: Mon=0 ... Sun=6 */
export function utcWeekdayMon0(isoUtc: string): number {
  const d = new Date(isoUtc);
  const js = d.getUTCDay(); // Sun=0
  return js === 0 ? 6 : js - 1;
}

export function addMinutesUtc(isoUtc: string, minutes: number): string {
  return new Date(new Date(isoUtc).getTime() + minutes * 60_000).toISOString();
}

export function overlaps(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
  bufferMin = 0
): boolean {
  const as = new Date(aStart).getTime() - bufferMin * 60_000;
  const ae = new Date(aEnd).getTime() + bufferMin * 60_000;
  const bs = new Date(bStart).getTime();
  const be = new Date(bEnd).getTime();
  return as < be && bs < ae;
}

/** Build UTC ISO for a local date+time in a fixed offset timezone like Europe/Moscow (+03:00).
 *  For production use Temporal or a TZ library; here we support fixed offsets and IANA via Intl. */
export function localToUtcIso(
  dateYmd: string,
  hm: string,
  timeZone: string
): string {
  const [y, mo, d] = dateYmd.split("-").map(Number);
  const [hh, mm] = hm.split(":").map(Number);
  // Approximate via iterative offset (works for common zones without historical transitions in short windows)
  const guess = new Date(Date.UTC(y, mo - 1, d, hh, mm, 0));
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  // Binary search offset
  let t = guess.getTime();
  for (let i = 0; i < 3; i++) {
    const parts = Object.fromEntries(
      fmt.formatToParts(new Date(t)).map((p) => [p.type, p.value])
    );
    const asUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );
    const diff = asUtc - t;
    t = guess.getTime() - diff;
  }
  return new Date(t).toISOString();
}

export function eachDateYmd(fromUtc: string, toUtc: string, timeZone: string): string[] {
  const out: string[] = [];
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  let t = new Date(fromUtc).getTime();
  const end = new Date(toUtc).getTime();
  const seen = new Set<string>();
  while (t <= end) {
    const ymd = fmt.format(new Date(t));
    if (!seen.has(ymd)) {
      seen.add(ymd);
      out.push(ymd);
    }
    t += 12 * 3600_000; // step 12h to not skip DST days
  }
  return out;
}

export function isoWeekdayMon0FromYmd(ymd: string, timeZone: string): number {
  // noon local to avoid DST edge
  const iso = localToUtcIso(ymd, "12:00", timeZone);
  return utcWeekdayMon0(iso);
}
