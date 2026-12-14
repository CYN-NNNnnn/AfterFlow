import { useState, useMemo } from "react";
import {
  History,
  CalendarDays,
  Hourglass,
  Feather,
  Shuffle,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { types, states, type Work, type Entry } from "./library";
import { Rating, Cover } from "./components";
import { useAtmosphere } from "./atmosphere";
import {
  useLocalDate,
  memories,
  excerpt,
  daysSince,
  draw,
  pool,
  scopes,
  type Scope,
} from "./memories";
import "./moments.css";

type Scene = "latest" | "anniversary" | "distant" | "daily" | "random";
type Props = {
  active: Work[];
  latest: Work;
  recent: Work[];
  entries: Map<string, Entry[]>;
  open: (work: Work, entry?: Entry) => void;
  repeat: (work: Work) => void;
};

export function Moments({
  active,
  latest,
  recent,
  entries,
  open,
  repeat,
}: Props) {
  const date = useLocalDate();
  const { anniversary, distant, daily } = useMemo(
    () => memories(active, entries, date),
    [active, entries, date],
  );
  const [choice, choose] = useState<Scene>("latest");
  const [cursor, move] = useState(0);
  const [recentId, setRecentId] = useState("");
  const current = Math.max(
    0,
    recent.findIndex((w) => w.id === recentId),
  );
  const step = (delta: number) =>
    setRecentId(recent[(current + delta + recent.length) % recent.length].id);
  const [drawn, setDrawn] = useState<{
    scope: Scope;
    type: string;
    id: string;
  }>({ scope: scopes[0], type: "", id: "" });
  const options = [
    {
      key: "latest",
      label: recent.length ? "最近体验" : "初入序厅",
      icon: History,
      show: true,
    },
    {
      key: "anniversary",
      label: "那年今日",
      icon: CalendarDays,
      show: !!anniversary.length,
    },
    {
      key: "distant",
      label: "尘封记忆",
      icon: Hourglass,
      show: !!distant.length,
    },
    { key: "daily", label: "每日拾句", icon: Feather, show: !!daily },
    {
      key: "random",
      label: "随机邂逅",
      icon: Shuffle,
      show: active.length > 1,
    },
  ] as const;
  const available = options.filter((o) => o.show);
  const scene = available.some((o) => o.key === choice) ? choice : "latest";
  const scope = pool(active, drawn.scope, "").length ? drawn.scope : scopes[0];
  const type = pool(active, scope, drawn.type).length ? drawn.type : "";
  const candidates = pool(active, scope, type);
  const series =
    scene === "anniversary" ? anniversary : scene === "distant" ? distant : [];
  const position = series.length ? cursor % series.length : 0;
  const moment = scene === "daily" ? daily : series[position];
  const work =
    scene === "random"
      ? (candidates.find((w) => w.id === drawn.id) ?? candidates[0])
      : (moment?.work ?? recent[current] ?? latest);
  const entry = moment?.entry ?? entries.get(work.id)?.[0];
  const atmosphere = useAtmosphere(work.cover);
  const random = scene === "random";
  const quote = scene === "daily";
  const relative =
    scene === "anniversary" && entry
      ? Number(date.slice(0, 4)) -
        Number(entry.date.slice(0, 4)) +
        " 年前的今天"
      : scene === "distant" && entry
        ? "距上次" +
          (work.type === "书籍"
            ? "阅读"
            : work.type === "游戏"
              ? "游玩"
              : "观看") +
          "已过 " +
          daysSince(date, entry.date) +
          " 天"
        : "";
  const show = () => open(work, moment?.entry);
  function pick(nextScope: Scope, nextType: string) {
    const matches = pool(active, nextScope, nextType);
    if (!matches.length) return;
    setDrawn({
      scope: nextScope,
      type: nextType,
      id: draw(matches, work.id).id,
    });
  }
  return (
    <section
      className={"hero filled moments tone" + types.indexOf(work.type)}
      style={atmosphere}
      aria-label="时光与回忆"
    >
      {work.cover && (
        <div
          className="blur"
          style={{ backgroundImage: "url(" + work.cover + ")" }}
        />
      )}
      <div className="wrap heroInner">
        <div className="intro">
          {available.length === 1 ? (
            <div className="eyebrow">
              <i />
              {available[0].label}
            </div>
          ) : (
            <div className="momentTabs" role="group" aria-label="切换序厅内容">
              {available.map(({ key, label, icon: Icon }) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={scene === key}
                  onClick={() => {
                    if (scene === key) return;
                    if (key === "random") pick(scope, type);
                    choose(key);
                    move(0);
                  }}
                >
                  <Icon />
                  {label}
                </button>
              ))}
            </div>
          )}
          <div aria-live="polite" aria-atomic="true">
            <div className="momentText" key={scene + (entry?.id ?? work.id)}>
              {quote && entry ? (
                <>
                  <h1 className="dailyLine" title={excerpt(entry.note)}>
                    {excerpt(entry.note)}
                  </h1>
                  <div className="quoteCredit">
                    《{work.title}》
                    {entry.date && (
                      <time dateTime={entry.date}>{entry.date}</time>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <h1 title={work.title}>{work.title}</h1>
                  <div className="heroMeta">
                    {[
                      work.type,
                      work.creator,
                      work.year,
                      ...(relative ? [] : [states(work.type)[work.state]]),
                      entry?.date,
                    ]
                      .filter(Boolean)
                      .map((s, i) => (
                        <span key={i}>{s}</span>
                      ))}
                    <Rating e={entry} />
                  </div>
                  {!random && (
                    <p>
                      {relative && <strong>{relative}</strong>}
                      {entry?.note || (!relative && work.description)}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
          {random && (
            <div className="heroChooser">
              <select
                aria-label="随机范围"
                value={scope}
                onChange={(e) => {
                  const next = e.target.value as Scope;
                  pick(next, pool(active, next, type).length ? type : "");
                }}
              >
                {scopes.map((s) => (
                  <option key={s} disabled={!pool(active, s, "").length}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                aria-label="随机作品类型"
                value={type}
                onChange={(e) => pick(scope, e.target.value)}
              >
                <option value="">全部类型</option>
                {types.map((t) => (
                  <option key={t} disabled={!pool(active, scope, t).length}>
                    {t}
                  </option>
                ))}
              </select>
              <span>{candidates.length} 部可选</span>
            </div>
          )}
          <div className="row momentActions">
            <button className="primary" onClick={show}>
              {quote ? "查看原文" : "查看详情"}
              <ChevronRight />
            </button>
            {scene === "latest" && recent.length > 1 && (
              <div
                role="group"
                aria-label="翻阅最近体验"
                className="recentPager"
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    e.preventDefault();
                    step(e.key === "ArrowLeft" ? -1 : 1);
                  }
                }}
              >
                <button aria-label="上一部体验" onClick={() => step(-1)}>
                  <ChevronLeft />
                </button>
                {recent.map((candidate, i) => (
                  <button
                    key={candidate.id}
                    className="recentDot"
                    title={candidate.title}
                    aria-label={"第" + (i + 1) + "部 · " + candidate.title}
                    aria-pressed={i === current}
                    onClick={() => setRecentId(candidate.id)}
                  >
                    <i />
                  </button>
                ))}
                <button aria-label="下一部体验" onClick={() => step(1)}>
                  <ChevronRight />
                </button>
              </div>
            )}
            {scene === "distant" && (
              <button className="ghost" onClick={() => repeat(work)}>
                <RotateCcw />
                {work.type === "书籍"
                  ? "重读"
                  : work.type === "游戏"
                    ? "再玩一次"
                    : "再次观看"}
              </button>
            )}
            {series.length > 1 && (
              <button
                className="swap"
                aria-label={scene === "distant" ? "换一部" : "下一条"}
                aria-describedby="momentPosition"
                onClick={() => move((i) => (i + 1) % series.length)}
              >
                <RefreshCw />
                {scene === "distant" ? "换一部" : "下一条"}
                <small id="momentPosition">
                  {position + 1} / {series.length}
                </small>
              </button>
            )}
            {random && candidates.length > 1 && (
              <button className="ghost" onClick={() => pick(scope, type)}>
                <Shuffle />
                换一部
              </button>
            )}
          </div>
        </div>
        <button className="poster" aria-label={work.title} onClick={show}>
          <div className="momentCover" key={work.id}>
            <Cover w={work} />
          </div>
        </button>
      </div>
    </section>
  );
}
