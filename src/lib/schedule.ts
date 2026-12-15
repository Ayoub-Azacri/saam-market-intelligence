/** Port de « S2. Find due scheduled slots » : un lancement est dû pendant l'heure qui suit le créneau choisi. */
const WD: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function slotFor(now: Date, tz: string, days: number[], time: string, profileKey: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(now).map((p) => [p.type, p.value]));
  const [h, m] = String(time || '09:00').split(':').map((x) => parseInt(x, 10) || 0);
  const nowMin = parseInt(parts.hour, 10) * 60 + parseInt(parts.minute, 10);
  const slotMin = h * 60 + m;
  const due = days.includes(WD[parts.weekday]) && nowMin >= slotMin && nowMin < slotMin + 60;
  const slotKey = `${profileKey}|${parts.year}-${parts.month}-${parts.day}|${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return { due, slotKey };
}
