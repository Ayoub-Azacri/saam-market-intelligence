/** Port de « S2. Find due scheduled slots » : un lancement est dû pendant l'heure qui suit le créneau choisi. */
const WD: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function slotFor(now: Date, tz: string, days: number[], time: string, profileKey: string, times?: string[], windowMin = 60) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(now).map((p) => [p.type, p.value]));
  const today = WD[parts.weekday];
  const dayIdx = days.indexOf(today);
  const slotTime = dayIdx >= 0 && Array.isArray(times) && times[dayIdx] ? times[dayIdx] : (time || '09:00');
  const [h, m] = String(slotTime).split(':').map((x) => parseInt(x, 10) || 0);
  const nowMin = parseInt(parts.hour, 10) * 60 + parseInt(parts.minute, 10);
  const slotMin = h * 60 + m;
  const due = dayIdx >= 0 && nowMin >= slotMin && nowMin < slotMin + windowMin;
  const slotKey = `${profileKey}|${parts.year}-${parts.month}-${parts.day}|${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return { due, slotKey };
}

/** Calcule le prochain créneau planifié (jour + heure) dans le fuseau horaire demandé. */
export function nextScheduledSlot(now: Date, tz: string, days: number[], time: string, times?: string[]) {
  if (!days.length) return null;
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const today = WD[parts.weekday] || 1;
  const nowMin = parseInt(parts.hour, 10) * 60 + parseInt(parts.minute, 10);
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
  const dateLabel = new Intl.DateTimeFormat('fr-FR', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(target);
  return { day: bestDay, time: bestTime, dateLabel };
}
