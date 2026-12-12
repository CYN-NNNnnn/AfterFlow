import { memo, useState, useMemo } from "react";
import { ArrowUpRight, BookOpen, CalendarDays, X } from "lucide-react";
import { Cover, Rating, icons } from "./components";
import { types, type Entry, type Work } from "./library";
import { useLocalDate } from "./memories";
import {
  calendar,
  libraryHistory,
  yearData,
  scoreSummary,
  type YearData,
  type HistoryData,
  type YearWork,
} from "./year";
import { AnnualReview } from "./AnnualReview";
import "./year.css";

type Open = (work: Work, entry?: Entry) => void;
const pad = (n: number) => String(n).padStart(2, "0");

const Rings = memo(function Rings() {
  return (
    <svg viewBox="-300 -300 600 600" className="ringArt" aria-hidden="true">
      {Array.from({ length: 35 }, (_, k) => {
        const points = Array.from({ length: 181 }, (_, i) => {
          const t = (i * Math.PI) / 90,
            r =
              12 +
              8 * k +
              Math.sin(3 * t + k * 0.1) * 6 +
              Math.cos(8 * t) * 2 +
              Math.cos(t * 5 + k * 0.09) * k * 0.2;
          return [
            Math.cos(t) * r + Math.sin(k * 0.15) * 6,
            Math.sin(t) * r * 0.95,
          ]
            .map((v) => v.toFixed(1))
            .join(",");
        });
        return (
          <path
            key={k}
            d={"M" + points.join("L") + "Z"}
            opacity={k % 4 === 0 ? 0.82 : 0.46}
          />
        );
      })}
    </svg>
  );
});

function Calendar({
  data,
  open,
  today,
}: {
  data: YearData;
  open: Open;
  today: string;
}) {
  const [selected, select] = useState("");
  const [hover, preview] = useState("");
  const days = useMemo(() => calendar(data.year), [data.year]);
  const items = data.days.get(selected);
  const hovered = data.days.get(hover);
  return (
    <section className="yearSection">
      <div className="yrHeading">
        <h2>体验日历</h2>
        <span>{data.days.size} 天有记录</span>
        <div className="heatKey">
          少
          {[0, 1, 2, 3, 4].map((v) => (
            <i key={v} data-heat={v} />
          ))}
          多
        </div>
      </div>
      <div className="heatScroll">
        <div
          className="heatmap"
          style={{
            gridTemplateColumns:
              "26px repeat(" + days.at(-1)!.col + ",minmax(0,1fr))",
          }}
          onMouseLeave={() => preview("")}
        >
          {["一", "三", "五", "日"].map((w, i) => (
            <span key={w} style={{ gridColumn: 1, gridRow: 2 * i + 2 }}>
              {w}
            </span>
          ))}
          {days.map(({ date, col, row }) => {
            const position = { gridColumn: col + 1, gridRow: row + 1 };
            const rows = data.days.get(date);
            return (
              <div className="heatSlot" key={date}>
                {date.endsWith("-01") && (
                  <span
                    className="monthMark"
                    style={{ gridRow: 1, gridColumn: col + 1 }}
                  >
                    {Number(date.slice(5, 7))} 月
                  </span>
                )}
                {rows ? (
                  <button
                    style={position}
                    aria-label={date + " · " + rows.length + " 次体验"}
                    aria-pressed={selected === date}
                    data-heat={Math.min(4, rows.length)}
                    onMouseEnter={() => preview(date)}
                    onFocus={() => preview(date)}
                    onBlur={() => preview("")}
                    onClick={() => select(selected === date ? "" : date)}
                  />
                ) : (
                  <i
                    aria-hidden="true"
                    style={position}
                    data-heat="0"
                    className={date > today ? "upcoming" : ""}
                    onMouseEnter={() => preview("")}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="heatHint">
        <CalendarDays />
        {hovered ? (
          <span>
            {hover}　
            {hovered.map((r) => "《" + r.work.title + "》").join(" · ")}
          </span>
        ) : (
          <span>
            {items
              ? selected + "　" + items.length + " 次体验"
              : "选择有颜色的日期，重温当天的作品与感想"}
          </span>
        )}
        {items && (
          <button
            className="icon"
            aria-label="收起当日记录"
            onClick={() => select("")}
          >
            <X />
          </button>
        )}
      </div>
      {items && (
        <div className="dayList" aria-label="当日体验">
          {items.map(({ work, entry }) => (
            <button key={entry.id} onClick={() => open(work, entry)}>
              <Cover w={work} />
              <span>
                <b>{work.title}</b>
                <small>{entry.note || "没有填写短评"}</small>
              </span>
              <Rating e={entry} />
              <ArrowUpRight />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function Trend({ data, history }: { data: YearData; history: HistoryData }) {
  const [annual, setAnnual] = useState(false);
  const [type, setType] = useState("");
  const periods = annual
    ? [...history.years].reverse().map(([label, rows]) => ({ label, rows }))
    : Array.from({ length: 12 }, (_, i) => ({
        label: i + 1 + " 月",
        rows: data.months.get(pad(i + 1)) ?? [],
      }));
  const bins = type
    ? periods.map(({ label, rows }) => ({
        label,
        rows: rows.filter((r) => r.work.type === type),
      }))
    : periods;
  const max = Math.max(1, ...bins.map((b) => b.rows.length));
  return (
    <section className="yearSection">
      <div className="yrHeading">
        <h2>岁月轨迹</h2>
        <span>{annual ? "有记录的年份" : data.year + " 年"}</span>
        <select
          className="trendType"
          aria-label="趋势作品类型"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">全部类型</option>
          {types.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <div className="yrToggle">
          {["按月", "按年"].map((label, i) => (
            <button
              key={label}
              aria-pressed={annual === !!i}
              onClick={() => setAnnual(!!i)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="chartScroll">
        <div className="trendPlot" style={{ minWidth: 74 + bins.length * 46 }}>
          <div className="axisLabels">
            <span>体验次数</span>
            <b>平均分</b>
          </div>
          {bins.map(({ label, rows }) => {
            const { mean } = scoreSummary(rows);
            return (
              <div
                key={label}
                className="trendBar"
                aria-label={
                  label + " · " + rows.length + " 次体验 · 平均分 " + mean
                }
              >
                <div>
                  <span>{rows.length}</span>
                  <i style={{ height: (rows.length / max) * 82 + "%" }} />
                </div>
                <span>{label}</span>
                <b>{mean}</b>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Profile({ data }: { data: YearData }) {
  const groups = [
    { label: "导演", items: data.directors },
    { label: "作者", items: data.authors },
    { label: "标签", items: data.tags },
  ];
  return (
    <section className="yearSection">
      <div className="yrHeading">
        <h2>偏好画像</h2>
        <span>{data.year} 年 · 按不同作品数统计</span>
      </div>
      <div className="profileStats">
        <div>
          <h3>
            作品类型 <small>高分次数 / 有评分次数</small>
          </h3>
          {data.categories.map(({ type, count, high, rated }, i) => {
            const Icon = icons[i];
            return (
              <div className="categoryStat" key={type}>
                <span>
                  <Icon />
                  {type}
                </span>
                <i>
                  <i
                    style={{ width: (count / data.works.length) * 100 + "%" }}
                  />
                </i>
                <b>{count}</b>
                <small>{rated ? high + " / " + rated : "—"}</small>
              </div>
            );
          })}
        </div>
        <div>
          <h3>
            评分分布{" "}
            <small>
              平均 {data.mean}　·　未评分 {data.rows.length - data.rated} 次
            </small>
          </h3>
          {data.ratings.map((count, i) => (
            <div className="categoryStat" key={i}>
              <span>
                {
                  ["0 – 5.9", "6 – 6.9", "7 – 7.9", "8 – 8.9", "9 – 9.9", "10"][
                    i
                  ]
                }
              </span>
              <i>
                <i
                  style={{
                    width: (count / Math.max(data.rated, 1)) * 100 + "%",
                  }}
                />
              </i>
              <b>{count}</b>
              <small>
                {data.rated
                  ? Math.round((count / data.rated) * 100) + "%"
                  : "—"}
              </small>
            </div>
          ))}
        </div>
      </div>
      <p className="yrNote">
        9 分及以上计作高分。评分按每次体验统计，未评分不参与计算。
      </p>
      <div className="yrColumns creators">
        {groups.map(({ label, items }) => (
          <div key={label}>
            <h3>
              {label}
              <small>前五</small>
            </h3>
            {items.length ? (
              items.map(([name, n]) => (
                <div className="nameRow" key={name}>
                  <span>{name}</span>
                  <b>{n}</b>
                </div>
              ))
            ) : (
              <p>暂无{label}记录</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function Ranking({
  data,
  history,
  open,
}: {
  data: YearData;
  history: HistoryData;
  open: Open;
}) {
  function list(label: string, items: YearWork[], repeat = false) {
    return (
      <div>
        <h3>
          {label}
          <small>{repeat ? "全部年份" : data.year + " 年"}</small>
        </h3>
        {items.length ? (
          items.slice(0, 5).map(({ work, count, best, latest }, i) => (
            <button
              key={work.id}
              className="rankRow"
              onClick={() => open(work, repeat ? latest : best)}
            >
              <em>{pad(i + 1)}</em>
              <Cover w={work} />
              <span>
                <b>{work.title}</b>
                <small>
                  {[work.type, work.creator].filter(Boolean).join(" · ")}
                </small>
              </span>
              {repeat ? <strong>{count} 次</strong> : <Rating e={best} />}
            </button>
          ))
        ) : (
          <p>暂无符合条件的作品</p>
        )}
      </div>
    );
  }
  return (
    <section className="yearSection">
      <div className="yrHeading">
        <h2>私人榜单</h2>
        <span>各取前五</span>
      </div>
      <div className="yrColumns">
        {list("最高评分", data.top)}
        {list("最多重温", history.repeats, true)}
        {list("年度挚爱", data.favorites)}
      </div>
      <p className="yrNote">
        最高评分取每部作品当年最高分。重温次数为全部体验减去首次。年度挚爱来自当年体验过、目前仍收藏的作品，按当年最高分排列。
      </p>
    </section>
  );
}

export function Yearbook({
  active,
  entries,
  open,
  selectedYear,
  onYear,
}: {
  active: Work[];
  entries: Map<string, Entry[]>;
  open: Open;
  selectedYear: string;
  onYear: (year: string) => void;
}) {
  const today = useLocalDate();
  const history = useMemo(
    () => libraryHistory(active, entries, today),
    [active, entries, today],
  );
  const year = history.options.includes(selectedYear)
    ? selectedYear
    : history.firstYear;
  const data = useMemo(() => yearData(history, year), [history, year]);
  const [review, setReview] = useState(false);
  const filled = data.rows.length > 0;
  return (
    <div className="yearbook">
      <div className="yrBanner">
        <div className="wrap yrIntro">
          <div className="yrCopy">
            <div className="eyebrow">
              <i />
              私人典藏手记
            </div>
            <div className="yrTitle">
              <h1>年轮</h1>
              <select
                aria-label="选择年份"
                value={year}
                onChange={(e) => onYear(e.target.value)}
              >
                {history.options.map((y) => (
                  <option key={y} value={y}>
                    {y} 年
                  </option>
                ))}
              </select>
            </div>
            {filled ? (
              <>
                <p>
                  这一年，在 <b>{data.days.size}</b> 个日子里，你与{" "}
                  <b>{data.works.length}</b> 部作品相遇，留下了{" "}
                  <b>{data.rows.length}</b> 次体验。
                </p>
                <button className="primary" onClick={() => setReview(true)}>
                  <BookOpen />
                  翻阅年度回顾
                </button>
              </>
            ) : (
              <p>
                这一年还没有注明日期的体验。为作品记录一次体验并填上日期，就能在这里看到它。
              </p>
            )}
          </div>
          <div className="yrStill" aria-hidden="true">
            <Rings />
            {data.covers.map(({ work }, i) => (
              <div key={work.id} className={"yrPrint print" + i}>
                <Cover w={work} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="wrap yrContent">
        <section className="yrTotals" aria-label="典藏概览">
          <h2>
            典藏概览 <small>全部年份</small>
          </h2>
          {[
            [active.length, "部作品"],
            [history.total, "次体验"],
            [history.favorites, "部收藏"],
            [
              active.length
                ? Math.round((history.completed / active.length) * 100) + "%"
                : "—",
              "已完成 " + history.completed + " 部",
            ],
          ].map(([n, label]) => (
            <div key={label}>
              <b>{n}</b>
              <span>{label}</span>
            </div>
          ))}
        </section>
        {(history.unknown > 0 || history.future > 0) && (
          <p className="yrNote">
            累计体验中，
            {[
              history.unknown ? history.unknown + " 次未填日期" : "",
              history.future ? history.future + " 次日期在未来" : "",
            ]
              .filter(Boolean)
              .join("、")}
            ，未计入年度统计。
          </p>
        )}
        {filled && (
          <Calendar key={year} data={data} today={today} open={open} />
        )}
        {history.years.size > 0 && <Trend history={history} data={data} />}
        {filled && <Profile data={data} />}
        {(filled || history.repeats.length > 0) && (
          <Ranking data={data} history={history} open={open} />
        )}
      </div>
      {review && filled && (
        <AnnualReview key={year} data={data} close={() => setReview(false)} />
      )}
    </div>
  );
}
