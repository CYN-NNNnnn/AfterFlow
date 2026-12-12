import { types, type Work, type Entry } from "./library";

export type EventRow = { work: Work; entry: Entry };
export type YearWork = {
  work: Work;
  latest: Entry;
  best: Entry;
  count: number;
};

function group<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = groups.get(k);
    if (list) list.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}

export function libraryHistory(
  active: Work[],
  entries: Map<string, Entry[]>,
  today: string,
) {
  const all: EventRow[] = [];
  const repeats: YearWork[] = [];
  let unknown = 0,
    future = 0;
  for (const work of active) {
    const history = entries.get(work.id) ?? [];
    if (history.length > 1)
      repeats.push({
        work,
        latest: history[0],
        best: history[0],
        count: history.length - 1,
      });
    for (const entry of history) {
      if (!entry.date) unknown++;
      else if (entry.date > today) future++;
      else all.push({ work, entry });
    }
  }
  all.sort(
    (a, b) =>
      b.entry.date.localeCompare(a.entry.date) ||
      b.entry.created.localeCompare(a.entry.created),
  );
  const years = group(all, (r) => r.entry.date.slice(0, 4));
  const current = today.slice(0, 4);
  const options = [...new Set([current, ...years.keys()])];
  repeats.sort(
    (a, b) => b.count - a.count || b.latest.date.localeCompare(a.latest.date),
  );
  return {
    years,
    options,
    unknown,
    future,
    repeats,
    total: all.length + unknown + future,
    firstYear: years.keys().next().value ?? current,
    favorites: active.filter((w) => w.favorite).length,
    completed: active.filter((w) => w.state === 2).length,
  };
}
export type HistoryData = ReturnType<typeof libraryHistory>;

function frequent(names: string[]) {
  const counts = new Map<string, number>();
  for (const name of names)
    if (name.trim())
      counts.set(name.trim(), (counts.get(name.trim()) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5);
}

export function scoreSummary(rows: EventRow[]) {
  const scores = rows.flatMap((r) =>
    r.entry.score === null ? [] : [r.entry.score],
  );
  return {
    rated: scores.length,
    high: scores.filter((n) => n >= 9).length,
    mean: scores.length
      ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
      : "—",
  };
}

export function yearData(history: HistoryData, year: string) {
  const rows = history.years.get(year) ?? [];
  const days = group(rows, (r) => r.entry.date);
  const months = group(rows, (r) => r.entry.date.slice(5, 7));
  const works: YearWork[] = [];
  const ratings = [0, 0, 0, 0, 0, 0];
  for (const { entry } of rows) {
    if (entry.score !== null)
      ratings[Math.max(0, Math.floor(entry.score) - 5)]++;
  }
  for (const events of group(rows, (r) => r.work.id).values()) {
    const { work, entry } = events[0];
    const best = events.reduce(
      (top, r) => ((r.entry.score ?? -1) > (top.score ?? -1) ? r.entry : top),
      entry,
    );
    works.push({ work, latest: entry, best, count: events.length });
  }
  const ranked = [...works].sort(
    (a, b) => (b.best.score ?? -1) - (a.best.score ?? -1) || b.count - a.count,
  );
  const favorites = ranked.filter((w) => w.work.favorite);
  const top = ranked.filter((w) => w.best.score !== null);
  const past = new Set<string>();
  for (const [y, list] of history.years)
    if (y < year) for (const r of list) past.add(r.work.id);
  const returns = works.filter((w) => w.count > 1 || past.has(w.work.id));
  const categories = types.map((type) => {
    const events = rows.filter((r) => r.work.type === type);
    return {
      type,
      count: works.filter((w) => w.work.type === type).length,
      ...scoreSummary(events),
    };
  });
  const directors = frequent(
    works
      .filter(({ work }) => work.type !== "游戏" && work.type !== "书籍")
      .map(({ work }) => work.creator),
  );
  const authors = frequent(
    works
      .filter(({ work }) => work.type === "书籍")
      .map(({ work }) => work.creator),
  );
  const tags = frequent(works.flatMap(({ work }) => work.tags));
  const covers = [...new Set([...favorites, ...top, ...works])]
    .sort((a, b) => Number(!!b.work.cover) - Number(!!a.work.cover))
    .slice(0, 3);
  return {
    year,
    rows,
    days,
    months,
    works,
    top,
    favorites,
    ratings,
    returns,
    categories,
    directors,
    authors,
    tags,
    covers,
    ...scoreSummary(rows),
  };
}

export type YearData = ReturnType<typeof yearData>;

export function calendar(year: string) {
  const first = Date.parse(year + "-01-01T00:00:00Z");
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const n = Number(year);
  const leap = n % 4 === 0 && (n % 100 !== 0 || n % 400 === 0);
  const cells = Array.from({ length: leap ? 366 : 365 }, (_, i) => {
    const date = new Date(first + i * 86400000).toISOString().slice(0, 10);
    return {
      date,
      col: Math.floor((i + offset) / 7) + 1,
      row: ((i + offset) % 7) + 1,
    };
  });
  return cells;
}
