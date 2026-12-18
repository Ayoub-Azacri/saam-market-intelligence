/** Port de « S2. Find due scheduled slots » : un lancement est dû pendant la fenêtre qui suit le créneau choisi. */
const WD: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export type ScheduleOpts = {
  frequency?: string;
  dayOfMonth?: number;
  endDate?: string;
  onceDate?: string;
};

export function computeEndDateIso(months: number, now = new Date()): string {
  if (!Number.isFinite(months) || months <= 0) return '';
  const d = new Date(now.getTime());
  d.setUTCMonth(d.getUTCMonth() + Math.min(6, Math.max(1, Math.round(months))));
  return d.toISOString().slice(0, 10);
}

export function formatEndDateFr(iso: string | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function slotFor(
  now: Date,
  tz: string,
  days: number[],
  time: string,
  profileKey: string,
  times?: string[],
  windowMin = 60,
  opts?: ScheduleOpts
) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    }).formatToParts(now).map((p) => [p.type, p.value])
  );
  const todayIso = `${parts.year}-${parts.month}-${parts.day}`;
  if (opts?.endDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.endDate) && todayIso > opts.endDate) {
    return { due: false, slotKey: `${profileKey}|${todayIso}|${time || '09:00'}` };
  }

  const nowMin = parseInt(parts.hour, 10) * 60 + parseInt(parts.minute, 10);

  if (opts?.frequency === 'Run once' && opts?.onceDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.onceDate)) {
    const slotTime = time || '09:00';
    const [h, m] = String(slotTime).split(':').map((x) => parseInt(x, 10) || 0);
    const slotMin = h * 60 + m;
    const due = todayIso === opts.onceDate && nowMin >= slotMin && nowMin < slotMin + windowMin;
    const slotKey = `${profileKey}|${todayIso}|${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    return { due, slotKey };
  }

  if (opts?.frequency === 'Monthly') {
    const requestedDay = Math.min(31, Math.max(1, Number(opts.dayOfMonth) || 1));
    const daysInMonth = new Date(Date.UTC(parseInt(parts.year, 10), parseInt(parts.month, 10), 0)).getUTCDate();
    const targetDay = Math.min(requestedDay, daysInMonth);
    const slotTime = time || '09:00';
    const [h, m] = String(slotTime).split(':').map((x) => parseInt(x, 10) || 0);
    const slotMin = h * 60 + m;
    const due = parseInt(parts.day, 10) === targetDay && nowMin >= slotMin && nowMin < slotMin + windowMin;
    const slotKey = `${profileKey}|${todayIso}|${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    return { due, slotKey };
  }

  const today = WD[parts.weekday];
  const dayIdx = days.indexOf(today);
  const slotTime = dayIdx >= 0 && Array.isArray(times) && times[dayIdx] ? times[dayIdx] : (time || '09:00');
  const [h, m] = String(slotTime).split(':').map((x) => parseInt(x, 10) || 0);
  const slotMin = h * 60 + m;
  const due = dayIdx >= 0 && nowMin >= slotMin && nowMin < slotMin + windowMin;
  const slotKey = `${profileKey}|${todayIso}|${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return { due, slotKey };
}

/** Calcule le prochain créneau planifié (jour + heure) dans le fuseau horaire demandé. */
export function nextScheduledSlot(now: Date, tz: string, days: number[], time: string, times?: string[], opts?: ScheduleOpts) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const todayIso = `${parts.year}-${parts.month}-${parts.day}`;
  if (opts?.endDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.endDate) && todayIso > opts.endDate) return null;

  const nowMin = parseInt(parts.hour, 10) * 60 + parseInt(parts.minute, 10);

  if (opts?.frequency === 'Run once' && opts?.onceDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.onceDate)) {
    const slotTime = time || '09:00';
    const [h, m] = String(slotTime).split(':').map((x) => parseInt(x, 10) || 0);
    const slotMin = h * 60 + m;
    if (todayIso > opts.onceDate || (todayIso === opts.onceDate && slotMin <= nowMin)) return null;
    const [y, mo, d] = opts.onceDate.split('-').map(Number);
    const target = new Date(Date.UTC(y, mo - 1, d, 12, 0));
    const dateLabel = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(target);
    return { day: d, time: slotTime, dateLabel };
  }

  if (opts?.frequency === 'Monthly') {
    const requestedDay = Math.min(31, Math.max(1, Number(opts.dayOfMonth) || 1));
    const slotTime = time || '09:00';
    const [h, m] = String(slotTime).split(':').map((x) => parseInt(x, 10) || 0);
    const slotMin = h * 60 + m;
    let year = parseInt(parts.year, 10);
    let month = parseInt(parts.month, 10);
    const curDay = parseInt(parts.day, 10);
    const curMonthMax = new Date(Date.UTC(year, month, 0)).getUTCDate();
    let targetDay = Math.min(requestedDay, curMonthMax);
    if (curDay > targetDay || (curDay === targetDay && slotMin <= nowMin)) {
      month += 1;
      if (month > 12) { month = 1; year += 1; }
      const nextMonthMax = new Date(Date.UTC(year, month, 0)).getUTCDate();
      targetDay = Math.min(requestedDay, nextMonthMax);
    }
    const nextIso = `${year}-${String(month).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
    if (opts?.endDate && nextIso > opts.endDate) return null;
    const target = new Date(Date.UTC(year, month - 1, targetDay, 12, 0));
    const dateLabel = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(target);
    return { day: targetDay, time: slotTime, dateLabel };
  }

  if (!days.length) return null;
  const today = WD[parts.weekday] || 1;
  let bestOffset = Infinity;
  let bestTime = time || '09:00';
  let bestDay = days[0];

  days.forEach((day, idx) => {
    const t = Array.isArray(times) && times[idx] ? times[idx] : (time || '09:00');
    const [h, m] = String(t).split(':').map((x) => parseInt(x, 10) || 0);
    const slotMin = h * 60 + m;
    let diffDays = (day - today + 7) % 7;
    if (diffDays === 0 && slotMin <= nowMin) diffDays = 7;
    const totalOffset = diffDays * 1440 + slotMin;
    if (totalOffset < bestOffset) {
      bestOffset = totalOffset;
      bestTime = t;
      bestDay = day;
    }
  });

  if (!Number.isFinite(bestOffset)) return null;
  const diffDays = Math.floor(bestOffset / 1440);
  const target = new Date(now.getTime() + diffDays * 86400000);
  const targetIso = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(target);
  if (opts?.endDate && targetIso > opts.endDate) return null;
  const dateLabel = new Intl.DateTimeFormat('fr-FR', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(target);
  return { day: bestDay, time: bestTime, dateLabel };
}
