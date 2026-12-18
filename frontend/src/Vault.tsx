import { useEffect, useRef, useState } from "react";
import {
  Gem,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Maximize2,
  X,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  Search,
  LibraryBig,
  Minus,
  Check,
} from "lucide-react";
import { type Work, type VaultNote, types, today } from "./library";
import { Artwork } from "./collection";
import { useAtmosphere } from "./atmosphere";
import "./vault.css";

const topicsOf = (works: Work[]) =>
  Array.from(new Set(works.flatMap((w) => w.vault?.topics ?? [])));
const split = (text: string) =>
  Array.from(
    new Set(
      text
        .split(/[，,、\n]/)
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  );
const number = (i: number) => String(i + 1).padStart(2, "0");
type Curated = Work & { vault: VaultNote };

export function VaultEditor({
  work,
  works,
  save,
  busy,
  close,
}: {
  work: Work;
  works: Work[];
  save: (v: VaultNote) => void;
  busy: boolean;
  close: () => void;
}) {
  const prev = work.vault;
  const [date, setDate] = useState(prev?.date ?? today());
  const [message, write] = useState(prev?.message ?? "");
  const [impact, reflect] = useState(prev?.impact ?? "");
  const [topics, tag] = useState(prev?.topics.join("，") ?? "");
  const [removing, remove] = useState(false);
  const selected = split(topics);
  const suggestions = topicsOf(
    works.filter((w) => !w.deleted && w.vault?.active),
  );
  const first = !works.some((w) => w.vault);
  if (removing && prev)
    return (
      <>
        <div className="scroll">
          <p>
            将《{work.title}
            》移出展厅？作品、爱心收藏和体验记录都会保留。寄语、影响和专题会在重新加入时带回。
          </p>
        </div>
        <div className="actions">
          <button className="ghost" onClick={() => remove(false)}>
            返回
          </button>
          <button
            className="danger"
            disabled={busy}
            onClick={() => save({ ...prev, active: false })}
          >
            确认移出
          </button>
        </div>
      </>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!date || busy) return;
        const rank = prev?.active
          ? prev.rank
          : works.reduce(
              (next, w) =>
                w.vault?.active ? Math.max(next, w.vault.rank + 1) : next,
              0,
            );
        save({
          active: true,
          date,
          message: message.trim(),
          impact: impact.trim(),
          topics: selected,
          rank,
        });
      }}
    >
      <div className="scroll vaultForm">
        <div className="vaultIdentity">
          <Artwork work={work} />
          <div>
            <strong>{work.title}</strong>
            <small>
              {[work.type, work.creator, work.year].filter(Boolean).join(" · ")}
            </small>
          </div>
        </div>
        <label>
          典藏日期
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          典藏寄语
          <textarea
            data-focus
            rows={2}
            placeholder="为什么想把它长久地留在这里？"
            value={message}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <label>
          对我的影响
          <textarea
            rows={2}
            placeholder="它改变了什么，又留下了什么？"
            value={impact}
            onChange={(e) => reflect(e.target.value)}
          />
        </label>
        <label>
          典藏专题
          <input
            placeholder="输入新专题，多个用逗号分隔"
            value={topics}
            onChange={(e) => tag(e.target.value)}
          />
        </label>
        {suggestions.length > 0 && (
          <div className="vaultSuggest">
            {suggestions.map((t) => (
              <button
                type="button"
                className="ghost"
                key={t}
                aria-pressed={selected.includes(t)}
                onClick={() =>
                  tag(
                    (selected.includes(t)
                      ? selected.filter((v) => v !== t)
                      : [...selected, t]
                    ).join("，"),
                  )
                }
              >
                {t}
              </button>
            ))}
          </div>
        )}
        {first && (
          <p className="vaultHint">
            首次保存典藏时，桌面版会自动备份原库。含典藏的作品库与备份请用 dev.8
            或更新版本打开。
          </p>
        )}
      </div>
      <div className="actions">
        {prev?.active && (
          <button
            type="button"
            className="link unpin"
            disabled={busy}
            onClick={() => remove(true)}
          >
            <Minus />
            移出典藏
          </button>
        )}
        <button className="ghost" type="button" onClick={close}>
          取消
        </button>
        <button className="primary" type="submit" disabled={busy || !date}>
          <Gem />
          {prev?.active ? "保存手记" : "确认加入"}
        </button>
      </div>
    </form>
  );
}

function Framed({ work }: { work: Work }) {
  return (
    <span className="vaultFrame">
      <span>
        <Artwork work={work} />
      </span>
    </span>
  );
}

function Exhibition({
  works,
  start,
  exit,
}: {
  works: Curated[];
  start: number;
  exit: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, set] = useState(start);
  const work = works[index],
    note = work.vault;
  const tone = useAtmosphere(work.cover);
  function step(delta: number) {
    set((i) => (i + delta + works.length) % works.length);
  }
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className={"exhibit tone" + types.indexOf(work.type)}
      style={tone}
      ref={ref}
      aria-label="沉浸观赏"
      onCancel={(e) => {
        e.preventDefault();
        exit();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          step(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <button className="icon exitExhibit" aria-label="退出观赏" onClick={exit}>
        <X />
      </button>
      <div key={work.id} className="exhibitScene" aria-live="polite">
        <div className="exhibitArt">
          <Framed work={work} />
        </div>
        <div className="exhibitNotes" tabIndex={0}>
          <div className="vaultKicker">
            <Gem />
            典藏于 {note.date.replaceAll("-", " · ")}
          </div>
          <h2>{work.title}</h2>
          <p>
            {[work.original, work.type, work.creator, work.year]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {note.message && <blockquote>{note.message}</blockquote>}
          {note.impact && (
            <div className="exhibitImpact">
              <strong>对我的影响</strong>
              <p>{note.impact}</p>
            </div>
          )}
          {note.topics.length > 0 && (
            <div className="exhibitTopics">
              {note.topics.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="exhibitSteps">
        {works.length > 1 && (
          <button
            className="icon"
            aria-label="上一件典藏"
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </button>
        )}
        <span>
          {number(index)}　/　{number(works.length - 1)}
        </span>
        {works.length > 1 && (
          <button
            className="icon"
            aria-label="下一件典藏"
            onClick={() => step(1)}
          >
            <ChevronRight />
          </button>
        )}
      </div>
    </dialog>
  );
}

type Props = {
  active: Work[];
  busy: boolean;
  open: (w: Work) => void;
  edit: (w: Work) => void;
  browse: () => void;
  reorder: (ids: string[]) => void;
};
export function Vault({ active, busy, open, edit, browse, reorder }: Props) {
  const [topic, select] = useState(""),
    [picking, pick] = useState(false),
    [query, search] = useState("");
  const [sorting, arrange] = useState(false),
    [current, show] = useState<number | null>(null);
  const [drag, grab] = useState("");
  const all = active
    .filter((w): w is Curated => !!w.vault?.active)
    .sort(
      (a, b) =>
        a.vault.rank - b.vault.rank || a.vault.date.localeCompare(b.vault.date),
    );
  const topics = topicsOf(all);
  const selected = topics.includes(topic) ? topic : "";
  const visible = selected
    ? all.filter((w) => w.vault.topics.includes(selected))
    : all;
  const options = active.filter(
    (w) =>
      !w.vault?.active &&
      [w.title, w.creator, w.original].some((t) =>
        t.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  function move(id: string, target: number) {
    if (busy || !sorting || target < 0 || target >= all.length) return;
    const ids = all.map((w) => w.id),
      i = ids.indexOf(id);
    if (i < 0 || target === i) return;
    ids.splice(i, 1);
    ids.splice(target, 0, id);
    reorder(ids);
  }
  return (
    <div className="vaultHall">
      <div className="wrap vaultWrap">
        <div className="vaultMast">
          <div className="vaultKicker">
            <Gem />
            AFTERGLOW
          </div>
          <h1>私人典藏</h1>
          <p>
            {all.length
              ? `珍藏 ${all.length} 部作品${topics.length ? "　·　" + topics.length + " 个专题" : ""}`
              : "留一席给那些改变过你的作品"}
          </p>
        </div>
        <div className="vaultBar">
          <button className="link" onClick={browse}>
            <LibraryBig />
            全部作品
          </button>
          <div className="tools">
            {(sorting || all.length > 1) && !picking && (
              <button
                className="ghost"
                disabled={busy}
                aria-pressed={sorting}
                onClick={() => {
                  select("");
                  arrange(!sorting);
                }}
              >
                {sorting ? <Check /> : <GripVertical />}
                {sorting ? "完成布展" : "调整顺序"}
              </button>
            )}
            {visible.length > 0 && !picking && !sorting && (
              <button className="ghost" onClick={() => show(0)}>
                <Maximize2 />
                沉浸观赏
              </button>
            )}
            {!sorting && (
              <button
                className={picking ? "ghost" : "primary"}
                onClick={() => {
                  pick(!picking);
                  search("");
                }}
              >
                {picking ? <X /> : <Plus />}
                {picking ? "收起选择" : "挑选作品"}
              </button>
            )}
          </div>
        </div>
        {picking && (
          <section className="vaultPicker">
            <div className="search">
              <Search />
              <input
                aria-label="搜索待选作品"
                autoFocus
                placeholder="在已有作品中搜索名称、原名或主创"
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    pick(false);
                  }
                }}
              />
            </div>
            <div className="vaultResults">
              {options.map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    select("");
                    pick(false);
                    edit(w);
                  }}
                >
                  <Artwork work={w} />
                  <span>
                    <strong>{w.title}</strong>
                    <small>
                      {[w.type, w.creator, w.year].filter(Boolean).join(" · ")}
                    </small>
                  </span>
                  <Plus />
                </button>
              ))}
              {!options.length && (
                <p>
                  {active.length
                    ? "没有匹配的待选作品。已典藏的作品不会重复列出。"
                    : "请先从右上角添加作品，再来挑选。"}
                </p>
              )}
            </div>
          </section>
        )}
        {!picking && !all.length && (
          <div className="vaultEmpty">
            <span className="emptyArch">
              <Gem />
            </span>
            <h2>第一件典藏，会是哪一部？</h2>
            <p>从已有作品中挑选，写下珍藏它的理由。爱心收藏由你另外管理。</p>
          </div>
        )}
        {sorting ? (
          <p className="arrangeHint">
            拖动封面到目标位置，或用左右箭头移动。顺序自动保存，所有专题跟随展厅顺序。
          </p>
        ) : (
          topics.length > 0 && (
            <div className="vaultTopics" role="group" aria-label="典藏专题">
              {["", ...topics].map((t) => (
                <button
                  key={t}
                  aria-pressed={selected === t}
                  onClick={() => select(t)}
                >
                  {t || "全部典藏"}
                  <small>
                    {t
                      ? all.filter((w) => w.vault.topics.includes(t)).length
                      : all.length}
                  </small>
                </button>
              ))}
            </div>
          )
        )}
        <div className="vaultGrid">
          {visible.map((w, i) => (
            <div
              className={"piece" + (drag === w.id ? " dragging" : "")}
              key={w.id}
              onDragOver={(e) => {
                if (sorting && drag) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                move(drag, i);
                grab("");
              }}
            >
              <button
                className="pieceArt"
                aria-label={(sorting ? "移动" : "观赏") + "《" + w.title + "》"}
                draggable={sorting}
                onDragStart={(e) => {
                  if (!sorting) {
                    e.preventDefault();
                    return;
                  }
                  grab(w.id);
                  e.dataTransfer.setData("text/plain", w.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={() => grab("")}
                onClick={() => {
                  if (!sorting) show(i);
                }}
                onKeyDown={(e) => {
                  if (
                    sorting &&
                    (e.key === "ArrowLeft" || e.key === "ArrowRight")
                  ) {
                    e.preventDefault();
                    move(w.id, i + (e.key === "ArrowLeft" ? -1 : 1));
                  }
                }}
              >
                <Framed work={w} />
              </button>
              <div className="piecePlaque">
                <span>{number(i)}</span>
                <button onClick={() => open(w)} title={w.title}>
                  {w.title}
                </button>
              </div>
              <small>{w.vault.date.replaceAll("-", " · ")}</small>
              {sorting ? (
                <div className="pieceTools">
                  <button
                    disabled={busy || !i}
                    aria-label={"前移《" + w.title + "》"}
                    onClick={() => move(w.id, i - 1)}
                  >
                    <ArrowLeft />
                  </button>
                  <button
                    disabled={busy || i === all.length - 1}
                    aria-label={"后移《" + w.title + "》"}
                    onClick={() => move(w.id, i + 1)}
                  >
                    <ArrowRight />
                  </button>
                </div>
              ) : (
                <div className="pieceTools">
                  <button onClick={() => open(w)}>作品详情</button>
                  <button onClick={() => edit(w)}>
                    <Pencil />
                    手记
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        {current !== null && visible[current] && (
          <Exhibition works={visible} start={current} exit={() => show(null)} />
        )}
      </div>
    </div>
  );
}
