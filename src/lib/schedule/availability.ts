import type { AvailabilityRule, TimeWindow } from "./types";
import {
  eachDateYmd,
  isoWeekdayMon0FromYmd,
  localToUtcIso,
  minutesToHm,
  overlaps,
  parseHmToMinutes,
} from "./time";

export function isInException(
  rule: AvailabilityRule,
  startUtc: string,
  endUtc: string
): boolean {
  return rule.exceptions.some((ex) =>
    overlaps(startUtc, endUtc, ex.startUtc, ex.endUtc, 0)
  );
}

/** Expand availability windows into concrete UTC intervals for a date range. */
export function expandAvailability(
  rule: AvailabilityRule,
  fromUtc: string,
  toUtc: string
): Array<{ startUtc: string; endUtc: string }> {
  const dates = eachDateYmd(fromUtc, toUtc, rule.timezone);
  const slots: Array<{ startUtc: string; endUtc: string }> = [];
  for (const ymd of dates) {
    const wd = isoWeekdayMon0FromYmd(ymd, rule.timezone);
    for (const w of rule.windows) {
      if (w.weekday !== wd) continue;
      if (w.endMin <= w.startMin) continue;
      const startUtc = localToUtcIso(ymd, minutesToHm(w.startMin), rule.timezone);
      const endUtc = localToUtcIso(ymd, minutesToHm(w.endMin), rule.timezone);
      if (isInException(rule, startUtc, endUtc)) continue;
      if (new Date(endUtc) <= new Date(fromUtc) || new Date(startUtc) >= new Date(toUtc))
        continue;
      slots.push({ startUtc, endUtc });
    }
  }
  return slots;
}

export function windowsFromHm(
  weekday: number,
  startHm: string,
  endHm: string
): TimeWindow {
  return {
    weekday,
    startMin: parseHmToMinutes(startHm),
    endMin: parseHmToMinutes(endHm),
  };
}

/** Intersect two UTC intervals lists into possible placement windows for a duration. */
export function intersectIntervals(
  a: Array<{ startUtc: string; endUtc: string }>,
  b: Array<{ startUtc: string; endUtc: string }>
): Array<{ startUtc: string; endUtc: string }> {
  const out: Array<{ startUtc: string; endUtc: string }> = [];
  for (const x of a) {
    for (const y of b) {
      const start = new Date(Math.max(new Date(x.startUtc).getTime(), new Date(y.startUtc).getTime()));
      const end = new Date(Math.min(new Date(x.endUtc).getTime(), new Date(y.endUtc).getTime()));
      if (start < end) {
        out.push({ startUtc: start.toISOString(), endUtc: end.toISOString() });
      }
    }
  }
  return out;
}
