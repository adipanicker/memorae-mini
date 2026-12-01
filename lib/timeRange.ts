/*
 * Examples (assuming local `now` = Wed 2026-12-02 14:30:00 local time):
 * 1. "What did I do today?"
 *    -> { from: 2026-12-02 00:00:00.000, to: 2026-12-02 14:30:00.000 }
 * 2. "What happened yesterday?"
 *    -> { from: 2026-12-01 00:00:00.000, to: 2026-12-01 23:59:59.999 }
 * 3. "What did I do this week?"
 *    -> { from: 2026-11-30 00:00:00.000 (Mon), to: 2026-12-02 14:30:00.000 }
 * 4. "Summarize last week"
 *    -> { from: 2026-11-23 00:00:00.000 (prev Mon), to: 2026-11-30 00:00:00.000 (this Mon) }
 * 5. "Anything from this month?"
 *    -> { from: 2026-12-01 00:00:00.000, to: 2026-12-02 14:30:00.000 }
 * 6. "What did I log last month?"
 *    -> { from: 2026-11-01 00:00:00.000, to: 2026-12-01 00:00:00.000 }
 * 7. "How have I felt over the last 10 days?" / "past 3 days"
 *    -> { from: 2026-11-22 00:00:00.000, to: 2026-12-02 14:30:00.000 }
 * 8. "When is Darshana's birthday?"
 *    -> null
 */

export interface TimeRange {
  from: Date;
  to: Date;
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function startOfLocalWeekMonday(date: Date): Date {
  const dayStart = startOfLocalDay(date);
  const daysSinceMonday = (dayStart.getDay() + 6) % 7;
  dayStart.setDate(dayStart.getDate() - daysSinceMonday);
  return dayStart;
}

export function parseTimeRange(text: string, now: Date): TimeRange | null {
  const lower = text.toLowerCase();

  if (/\btoday\b/.test(lower)) {
    return {
      from: startOfLocalDay(now),
      to: new Date(now.getTime()),
    };
  }

  if (/\byesterday\b/.test(lower)) {
    const todayStart = startOfLocalDay(now);
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);
    const yesterdayEnd = new Date(todayStart.getTime() - 1);
    return {
      from: yesterdayStart,
      to: yesterdayEnd,
    };
  }

  if (/\bthis week\b/.test(lower)) {
    return {
      from: startOfLocalWeekMonday(now),
      to: new Date(now.getTime()),
    };
  }

  if (/\blast week\b/.test(lower)) {
    const thisMonday = startOfLocalWeekMonday(now);
    const prevMonday = new Date(thisMonday);
    prevMonday.setDate(prevMonday.getDate() - 7);
    return {
      from: prevMonday,
      to: thisMonday,
    };
  }

  if (/\bpast week\b/.test(lower)) {
    const from = startOfLocalDay(now);
    from.setDate(from.getDate() - 7);
    return {
      from,
      to: new Date(now.getTime()),
    };
  }

  if (/\bthis month\b/.test(lower)) {
    return {
      from: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0),
      to: new Date(now.getTime()),
    };
  }

  if (/\blast month\b/.test(lower)) {
    const thisMonthStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
      0,
      0,
      0,
      0,
    );
    const lastMonthStart = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      1,
      0,
      0,
      0,
      0,
    );
    return {
      from: lastMonthStart,
      to: thisMonthStart,
    };
  }

  const daysMatch = /\b(?:last|past)\s+(\d+)\s+days?\b/.exec(lower);
  if (daysMatch) {
    const days = Number.parseInt(daysMatch[1], 10);
    if (Number.isFinite(days) && days > 0) {
      const from = startOfLocalDay(now);
      from.setDate(from.getDate() - days);
      return {
        from,
        to: new Date(now.getTime()),
      };
    }
  }

  return null;
}
