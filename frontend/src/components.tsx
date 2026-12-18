import { Lookup } from "./Lookup";
import { useRef, useState, useEffect, type ReactNode } from "react";
import {
  Gem,
  BookOpen,
  Clapperboard,
  Tv,
  Gamepad2,
  Earth,
  Orbit,
  Heart,
  ImagePlus,
  X,
  Pencil,
  Trash2,
  Plus,
  Star,
  RotateCcw,
  Maximize2,
  Minimize2,
  Check,
} from "lucide-react";
import {
  types,
  states,
  creatorName,
  today,
  jpeg,
  newEntry,
  now,
  type Work,
  type Entry,
} from "./library";
import { useAtmosphere } from "./atmosphere";
export const icons = [Clapperboard, Tv, Orbit, Earth, BookOpen, Gamepad2];
export function Modal({
  title,
  cinema,
  close,
  children,
  error,
}: {
  title: string;
  cinema?: { expanded: boolean; toggle: () => void };
  close: () => void;
  children: ReactNode;
  error: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLInputElement>("[data-focus]")?.focus();
    return () => d.close();
  }, []);
  function dismiss() {
    const back = ref.current?.querySelector<HTMLButtonElement>(".lookupBack");
    if (back) back.click();
    else close();
  }
  return (
    <dialog
      ref={ref}
      className={
        cinema ? "cinema" + (cinema.expanded ? " expanded" : "") : undefined
      }
      aria-label={title}
      onCancel={(e) => {
        // The file picker's cancel event also bubbles through this dialog.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (cinema?.expanded) cinema.toggle();
        else dismiss();
      }}
    >
      <div className="dialogHead">
        {cinema ? (
          <button
            className="icon"
            aria-label={cinema.expanded ? "退出沉浸模式" : "沉浸模式"}
            title={cinema.expanded ? "退出沉浸模式" : "沉浸模式"}
            onClick={cinema.toggle}
          >
            {cinema.expanded ? <Minimize2 /> : <Maximize2 />}
          </button>
        ) : (
          <h2>{title}</h2>
        )}
        <button className="icon" aria-label="关闭" onClick={dismiss}>
          <X />
        </button>
      </div>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      {children}
    </dialog>
  );
}
export function Cover({ w }: { w: Work }) {
  const index = types.indexOf(w.type),
    Icon = icons[index];
  return (
    <div className={"cover tone" + index}>
      {w.cover ? (
        <img src={w.cover} alt={w.title + "封面"} />
      ) : (
        <>
          <Icon />
          <b title={w.title}>{w.title}</b>
          <small>{w.creator || w.type}</small>
        </>
      )}
    </div>
  );
}
export function Rating({ e }: { e?: Entry }) {
  return e?.score != null ? (
    <span className="rating">
      <Star size={15} fill="currentColor" />
      {e.score.toFixed(1)}
    </span>
  ) : (
    <span className="muted">未评分</span>
  );
}
export function Editor({
  online,
  initial,
  entry,
  adding,
  others,
  onSave,
  inspect,
  busy,
  close,
}: {
  online: boolean;
  initial: Work;
  entry?: Entry;
  adding: boolean;
  others: Work[];
  onSave: (w: Work, e?: Entry) => void;
  inspect: (w: Work) => void;
  busy: boolean;
  close: () => void;
}) {
  const [w, setW] = useState(initial),
    [tags, setTags] = useState(w.tags.join("，"));
  const [e, setE] = useState(() => entry ?? newEntry(w.id));
  const [score, scoreSet] = useState(e.score?.toString() ?? "");
  const [reading, read] = useState(false),
    [warning, warn] = useState("");
  const including =
    !!entry || (w.state === 2 && (adding || initial.state !== 2));
  const patch = (p: Partial<Work>) => setW((prev) => ({ ...prev, ...p }));
  const dupes = others.filter(
    (o) =>
      o.id !== w.id && o.title.toLowerCase() === w.title.trim().toLowerCase(),
  );
  const invalid =
    score !== "" && (!/^\d+(\.\d)?$/.test(score) || Number(score) > 10);
  const fileInput = useRef<HTMLInputElement>(null);
  const [finding, find] = useState(false);
  if (finding && online && !entry)
    return (
      <Lookup
        work={w}
        tags={tags}
        adding={adding}
        back={() => find(false)}
        apply={(p, nextTags) => {
          patch(p);
          setTags(nextTags);
          find(false);
          warn("");
        }}
      />
    );
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        if (reading || busy) return;
        if (!w.title.trim()) return warn("请先填写作品名称。");
        if (including && invalid)
          return warn("评分请填写 0 到 10 的数字，最多一位小数。");
        const time = now();
        onSave(
          {
            ...w,
            title: w.title.trim(),
            created: adding ? time : w.created,
            updated: time,
            tags: [
              ...new Set(
                tags
                  .split(/[,，、\n]/)
                  .map((t) => t.trim())
                  .filter(Boolean),
              ),
            ],
          },
          including
            ? {
                ...e,
                created: entry && entry.created ? entry.created : time,
                score: score === "" ? null : Number(score),
              }
            : undefined,
        );
      }}
    >
      <div className="scroll">
        {!entry ? (
          <>
            {online && (
              <div className="lookupBar">
                <button
                  type="button"
                  className="link"
                  disabled={reading || busy}
                  onClick={() => find(true)}
                >
                  <Earth />
                  拾光 · 联网查资料
                </button>
                <small>
                  {w.wikidata ? "上次选用 " + w.wikidata : "Wikidata"}
                </small>
              </div>
            )}
            <div className="fields">
              <div className="imageField">
                <button
                  type="button"
                  className="upload"
                  onClick={() => fileInput.current?.click()}
                >
                  {w.cover ? (
                    <img src={w.cover} alt="更换封面" />
                  ) : (
                    <>
                      <ImagePlus />
                      添加封面
                    </>
                  )}
                </button>
                <input
                  hidden
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  ref={fileInput}
                  onChange={async (ev) => {
                    const f = ev.target.files?.[0];
                    ev.target.value = "";
                    if (!f) return;
                    read(true);
                    warn("");
                    try {
                      patch({ cover: await jpeg(f) });
                    } catch {
                      warn(
                        "无法读取图片，请选择 20 MB 以内的 JPG、PNG 或 WebP。",
                      );
                    } finally {
                      read(false);
                    }
                  }}
                />
                {w.cover && (
                  <button
                    className="link"
                    type="button"
                    onClick={() => patch({ cover: "" })}
                  >
                    移除封面
                  </button>
                )}
              </div>
              <div className="col">
                <label>
                  作品名称
                  <input
                    data-focus
                    maxLength={240}
                    placeholder="输入名称"
                    value={w.title}
                    onChange={(a) => {
                      patch({ title: a.target.value });
                      warn("");
                    }}
                  />
                </label>
                <div className="pair">
                  <label>
                    作品类型
                    <select
                      value={w.type}
                      onChange={(a) =>
                        patch({ type: a.target.value as Work["type"] })
                      }
                    >
                      {types.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {creatorName(w.type)}
                    <input
                      value={w.creator}
                      placeholder="选填"
                      onChange={(a) => patch({ creator: a.target.value })}
                    />
                  </label>
                </div>
              </div>
            </div>
            {dupes.length > 0 && (
              <div className="notice">
                已有同名作品，可以查看或继续保存。
                {dupes.map((o) => (
                  <button
                    type="button"
                    className="link"
                    key={o.id}
                    onClick={() => inspect(o)}
                  >
                    查看《{o.title}》 · {o.type} {o.creator} {o.year}
                  </button>
                ))}
              </div>
            )}
            <div className="label">个人状态</div>
            <div className="switches">
              {states(w.type).map((s, i) => (
                <button
                  type="button"
                  key={s}
                  aria-pressed={w.state === i}
                  onClick={() => patch({ state: i })}
                >
                  {s}
                </button>
              ))}
            </div>
          </>
        ) : (
          <h3>《{w.title}》</h3>
        )}
        {including && (
          <>
            <div className="pair">
              <label>
                体验日期
                <span className="date">
                  <input
                    type="date"
                    aria-label="体验日期"
                    value={e.date}
                    onChange={(a) => setE({ ...e, date: a.target.value })}
                  />
                  <button
                    className="link"
                    type="button"
                    onClick={() => setE({ ...e, date: today() })}
                  >
                    今天
                  </button>
                </span>
              </label>
              <label>
                个人评分
                <input
                  data-focus={entry ? "yes" : undefined}
                  placeholder="0 – 10，可留空"
                  inputMode="decimal"
                  value={score}
                  onChange={(a) => {
                    scoreSet(a.target.value);
                    warn("");
                  }}
                />
              </label>
            </div>
            <label>
              短评
              <textarea
                rows={3}
                value={e.note}
                placeholder="留下此刻的感想…"
                onChange={(a) => setE({ ...e, note: a.target.value })}
              />
            </label>
          </>
        )}
        {!entry && (
          <>
            <label>
              标签
              <input
                value={tags}
                placeholder="以逗号分隔，如 孤独，冬日"
                onChange={(a) => setTags(a.target.value)}
              />
            </label>
            <details open={!!(w.original || w.year || w.description)}>
              <summary>更多资料</summary>
              <div className="pair">
                <label>
                  原名
                  <input
                    value={w.original}
                    onChange={(a) => patch({ original: a.target.value })}
                  />
                </label>
                <label>
                  年份
                  <input
                    value={w.year}
                    maxLength={10}
                    onChange={(a) => patch({ year: a.target.value })}
                  />
                </label>
              </div>
              <label>
                简介
                <textarea
                  value={w.description}
                  onChange={(a) => patch({ description: a.target.value })}
                />
              </label>
            </details>
          </>
        )}
      </div>
      {warning && (
        <div role="alert" className="alert">
          {warning}
        </div>
      )}
      <div className="actions">
        <button type="button" className="ghost" onClick={close}>
          取消
        </button>
        <button type="submit" className="primary" disabled={busy || reading}>
          <Check />
          {reading
            ? "读取中…"
            : dupes.length && !entry
              ? "保留同名作品"
              : "保存"}
        </button>
      </div>
    </form>
  );
}
export function Detail({
  w,
  highlight,
  entries,
  edit,
  record,
  curate,
  favorite,
  remove,
  busy,
}: {
  w: Work;
  highlight?: string;
  entries: Entry[];
  edit: () => void;
  record: (e?: Entry) => void;
  curate: () => void;
  favorite: () => void;
  remove: () => void;
  busy: boolean;
}) {
  const index = types.indexOf(w.type);
  const Icon = icons[index];
  const atmosphere = useAtmosphere(w.cover);
  const source = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!highlight) return;
    const frame = requestAnimationFrame(() =>
      source.current?.scrollIntoView({ block: "nearest" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [highlight]);
  return (
    <div className={"feature tone" + index} style={atmosphere}>
      <div className="featureArt">
        {w.cover ? (
          <img src={w.cover} alt={w.title + "封面"} />
        ) : (
          <Cover w={w} />
        )}
        <div className="accession">
          收录于{" "}
          {new Date(w.created).toLocaleDateString("zh-CN", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          })}
        </div>
      </div>
      <div
        className="featureBody"
        tabIndex={0}
        aria-label="作品资料与体验"
        role="region"
      >
        <div className="workInfo">
          <div className="workKind">
            <Icon />
            {w.type}
            {w.year && <span>{w.year}</span>}
          </div>
          <h2>{w.title}</h2>
          {w.original && <p className="originalTitle">{w.original}</p>}
          <div className="credits">
            {w.creator && <span>{w.creator}</span>}
            <span>{states(w.type)[w.state]}</span>
            <Rating e={entries[0]} />
          </div>
          {w.tags.length > 0 && (
            <div className="tags">
              {w.tags.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          )}
          <div className="tools">
            <button
              className="primary"
              disabled={busy}
              onClick={() => record()}
            >
              {entries.length ? <RotateCcw /> : <Plus />}
              {entries.length
                ? w.type === "书籍"
                  ? "重读"
                  : w.type === "游戏"
                    ? "再玩一次"
                    : "再次观看"
                : "记录完成"}
            </button>
            <button
              disabled={busy}
              aria-pressed={w.favorite}
              onClick={favorite}
            >
              <Heart fill={w.favorite ? "currentColor" : "none"} />
              {w.favorite ? "已收藏" : "收藏"}
            </button>
            <button
              disabled={busy}
              onClick={curate}
              aria-pressed={!!w.vault?.active}
            >
              <Gem />
              {w.vault?.active ? "编辑典藏" : "加入典藏"}
            </button>
            <button disabled={busy} onClick={edit}>
              <Pencil />
              编辑资料
            </button>
            <button
              disabled={busy}
              className="icon"
              onClick={remove}
              aria-label="移入回收站"
              title="移入回收站"
            >
              <Trash2 />
            </button>
          </div>
          {w.description && <p className="prose synopsis">{w.description}</p>}
          {w.wikidata && (
            <p className="lookupSource">资料参考 · Wikidata {w.wikidata}</p>
          )}
          <section className="chronicle" aria-label="体验时间轴">
            <h3>
              体验记录 <span>{entries.length}</span>
            </h3>
            {entries.map((e) => (
              <article
                key={e.id}
                ref={e.id === highlight ? source : null}
                data-source={e.id === highlight ? true : undefined}
              >
                <div className="eventHead">
                  {e.date ? (
                    <time dateTime={e.date}>{e.date}</time>
                  ) : (
                    <span>日期未知</span>
                  )}
                  <Rating e={e} />
                  <button
                    disabled={busy}
                    className="link"
                    onClick={() => record(e)}
                  >
                    <Pencil />
                    编辑体验
                  </button>
                </div>
                <p className="prose">{e.note || "没有填写短评"}</p>
              </article>
            ))}
            {!entries.length && (
              <p>还没有体验记录。完成后，来写下第一条感想吧。</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
