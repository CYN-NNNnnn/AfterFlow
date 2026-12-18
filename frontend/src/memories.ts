import { today, type Work, type Entry } from "./library";
import { useEffect, useState } from "react";

export function useLocalDate() {
  const [date, setDate] = useState(today);
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      setDate(today());
      window.clearTimeout(timer);
      const next = new Date();
      next.setHours(24, 0, 0, 0);
      timer = window.setTimeout(
        refresh,
        Math.max(100, next.getTime() - Date.now() + 50),
      );
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return date;
}

// Treat ISO calendar dates as day numbers, independent of daylight saving time.
const dayNumber = (date: string) => Date.parse(date + "T00:00:00Z") / 86400000;
export const daysSince = (date: string, then: string) =>
  dayNumber(date) - dayNumber(then);

type Moment = { work: Work; entry: Entry };
export function memories(
  active: Work[],
  entries: Map<string, Entry[]>,
  date: string,
) {
  const anniversary: Moment[] = [],
    distant: Moment[] = [],
    notes: Moment[] = [];
  for (const work of active) {
    const history = entries.get(work.id);
    if (!history?.length) continue;
    for (const entry of history) {
      if (entry.date > date) continue;
      if (entry.date < date && entry.date.slice(5) === date.slice(5)) {
        anniversary.push({ work, entry });
      }
      if (entry.note.trim()) notes.push({ work, entry });
    }
    const latest = history[0];
    if (
      work.state === 2 &&
      history.every((e) => e.date) &&
      daysSince(date, latest.date) >= 180
    ) {
      distant.push({ work, entry: latest });
    }
  }
  anniversary.sort((a, b) => b.entry.date.localeCompare(a.entry.date));
  distant.sort((a, b) => a.entry.date.localeCompare(b.entry.date));
  notes.sort((a, b) => a.entry.id.localeCompare(b.entry.id));
  const day = dayNumber(date);
  const daily = notes.length ? notes[day % notes.length] : undefined;
  return { anniversary, distant, daily };
}

export function excerpt(note: string) {
  const line = note.trim().split(/\r?\n/, 1)[0];
  return line.match(/^.*?[。！？!?…]+[”’」』"]*/u)?.[0] || line;
}

export const scopes = ["全部作品", "想看 · 想读 · 想玩", "我的收藏"] as const;
export type Scope = (typeof scopes)[number];
export function pool(works: Work[], scope: Scope, type: string) {
  return works.filter(
    (w) =>
      (!type || w.type === type) &&
      (scope === scopes[0] ||
        (scope === scopes[1] ? w.state === 0 : w.favorite)),
  );
}
export function draw(works: Work[], current?: string) {
  const choices =
    works.length > 1 ? works.filter((w) => w.id !== current) : works;
  return choices[Math.floor(Math.random() * choices.length)];
}
