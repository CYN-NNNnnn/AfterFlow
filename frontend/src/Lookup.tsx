import { useEffect, useState } from "react";
import { Earth, ArrowLeft, ChevronRight, Search } from "lucide-react";
import {
  host,
  types,
  type Work,
  type Candidate,
  type LookupResult,
} from "./library";
import "./lookup.css";

// Compose from the six bundled illustrations. No remote image or URL is loaded.
async function jacket(
  title: string,
  kind: Work["type"],
  year: string,
  credit: string,
) {
  const img = new Image();
  img.src = "/shelves.png";
  await img.decode();
  const i = types.indexOf(kind),
    sw = img.width / 3,
    sh = img.height / 2;
  const c = document.createElement("canvas");
  c.width = 480;
  c.height = 720;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(
    img,
    (i % 3) * sw + sw / 6,
    Math.floor(i / 3) * sh,
    (sw * 2) / 3,
    sh,
    0,
    0,
    480,
    720,
  );
  const shade = ctx.createLinearGradient(0, 0, 0, 720);
  shade.addColorStop(0, "#100d125c");
  shade.addColorStop(0.35, "#100d1200");
  shade.addColorStop(0.78, "#0b0a0fed");
  shade.addColorStop(1, "#09090d");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 480, 720);
  ctx.strokeStyle = "#f2cf8c80";
  ctx.strokeRect(20, 20, 440, 680);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe5b7";
  ctx.font = '20px "Microsoft YaHei"';
  ctx.fillText([kind, year].filter(Boolean).join("   /   "), 240, 77, 385);
  ctx.font = "bold 55px SimSun, serif";
  ctx.fillStyle = "#fff7e7";
  const chars = Array.from(title),
    half = chars.length > 7 ? Math.ceil(chars.length / 2) : 0;
  if (half) ctx.fillText(chars.slice(0, half).join(""), 240, 478, 382);
  ctx.fillText(chars.slice(half).join(""), 240, 544, 382);
  ctx.fillStyle = "#e9c489";
  ctx.fillRect(215, 587, 50, 2);
  ctx.font = '23px "Microsoft YaHei"';
  ctx.fillText(credit || "余 映   ·   Afterglow", 240, 646, 374);
  return c.toDataURL("image/jpeg", 0.88);
}

type Fields =
  | "title"
  | "type"
  | "creator"
  | "year"
  | "original"
  | "description"
  | "tags"
  | "cover";
const captions: Record<Fields, string> = {
  title: "名称",
  type: "类型",
  creator: "主创",
  year: "年份",
  original: "原名",
  description: "简介",
  tags: "追加标签",
  cover: "封面",
};
const keys = Object.keys(captions) as Fields[];
type Props = {
  work: Work;
  tags: string;
  adding: boolean;
  back: () => void;
  apply: (patch: Partial<Work>, tags: string) => void;
};

export function Lookup(props: Props) {
  const [query, setQuery] = useState(""),
    [list, results] = useState<Candidate[]>(),
    [item, select] = useState<LookupResult>();
  const [pending, wait] = useState(""),
    [error, warn] = useState("");
  useEffect(
    () => () => {
      void host?.CloseLookup().catch(() => {});
    },
    [],
  );
  async function request(id?: string) {
    if (pending || !host || (!id && !query.trim())) return;
    warn("");
    wait(id ? "正在读取公开资料…" : "正在搜索 Wikidata…");
    try {
      if (id) select(await host.OnlineDetails(id));
      else {
        results(undefined);
        results(await host.SearchOnline(query.trim()));
      }
    } catch {
      warn("暂时无法获取资料。可以重试，或返回手动填写，原有内容会保留。");
    } finally {
      wait("");
    }
  }
  if (item)
    return (
      <Preview {...props} item={item} previous={() => select(undefined)} />
    );
  return (
    <>
      <div className="scroll lookup">
        <h3>
          <Earth />
          拾光 <small>Wikidata</small>
        </h3>
        <div className="lookupQuery">
          <input
            aria-label="联网搜索关键词"
            autoFocus
            maxLength={100}
            placeholder="输入片名、书名或游戏名"
            value={query}
            disabled={!!pending}
            onChange={(e) => {
              setQuery(e.target.value);
              results(undefined);
              warn("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void request();
              }
            }}
          />
          <button
            className="primary"
            type="button"
            disabled={!!pending || !query.trim()}
            onClick={() => request()}
          >
            <Search />
            联网搜索
          </button>
        </div>
        <p>
          仅提交上方关键词。点选结果会按公开编号读取资料，Wikidata 可见你的 IP
          地址。
        </p>
        <p role="status">
          {pending ||
            error ||
            (list?.length === 0
              ? "没有找到条目，试试原名或更短的关键词。"
              : "")}
        </p>
        {!pending &&
          list?.map((v) => (
            <button
              type="button"
              className="lookupHit"
              key={v.id}
              onClick={() => request(v.id)}
            >
              <span>
                <strong>{v.title}</strong>
                <small>{v.description || v.id}</small>
              </span>
              <ChevronRight />
            </button>
          ))}
      </div>
      <div className="actions">
        <button type="button" className="ghost lookupBack" onClick={props.back}>
          <ArrowLeft />
          返回手动填写
        </button>
      </div>
    </>
  );
}

function Preview({
  work,
  tags,
  back,
  apply,
  item,
  previous,
  adding,
}: Props & { item: LookupResult; previous: () => void }) {
  const existing = new Set(tags.split(/[,，、\n]/).map((t) => t.trim()));
  const hint = item.description.match(/^([12]\d{3})年/)?.[1];
  const conflict = !!(hint && item.year && hint !== item.year);
  const [publication, changeYear] = useState(item.year);
  const values = {
    title: item.title,
    type: item.kind,
    creator: item.creator,
    year: publication,
    original: item.original,
    description: item.description,
    tags: item.tags.filter((t) => !existing.has(t)).join("，"),
    cover: "",
  };
  const [chosen, choose] = useState(
    () =>
      new Set(
        keys.filter(
          (k) =>
            k === "tags" ||
            !work[k] ||
            (k === "type" && adding && work.type === "电影"),
        ),
      ),
  );
  const [cover, setCover] = useState("");
  const selected = (k: Fields) => chosen.has(k) && !!values[k];
  const title = selected("title") ? values.title : work.title,
    kind = (selected("type") && values.type) || work.type;
  const year = selected("year") ? values.year : work.year,
    credit = selected("creator") ? values.creator : work.creator;
  useEffect(() => {
    let cancelled = false;
    setCover("");
    if (title.trim())
      jacket(title, kind, year, credit)
        .then((v) => {
          if (!cancelled) setCover(v);
        })
        .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [title, kind, year, credit]);
  values.cover = cover;
  const visible = keys.filter(
    (k) =>
      values[k] &&
      (k === "tags" || (k === "year" && conflict) || values[k] !== work[k]),
  );
  function fill() {
    const patch: Partial<Work> = {};
    for (const k of visible)
      if (selected(k) && k !== "tags") Object.assign(patch, { [k]: values[k] });
    if (visible.some((k) => selected(k) && k !== "cover"))
      patch.wikidata = item.id;
    apply(
      patch,
      selected("tags") ? [tags, values.tags].filter(Boolean).join("，") : tags,
    );
  }
  return (
    <>
      <div className="scroll lookup">
        <h3>
          选择要填入的资料<small>Wikidata · {item.id}</small>
        </h3>
        <p>勾选后填入草稿，可继续修改。点「保存」才会写入作品库。</p>
        <div className="lookupPreview">
          <div>
            {cover && <img src={cover} alt="本地插画封面预览" />}
            <small>余映本地排版</small>
          </div>
          <div>
            {conflict && (
              <div className="lookupYears">
                <label>
                  年份有两种记录
                  <select
                    aria-label="选择资料年份"
                    value={publication}
                    onChange={(e) => changeYear(e.target.value)}
                  >
                    <option value={item.year}>{item.year} · 发布日期</option>
                    <option value={hint}>{hint} · 条目简介</option>
                  </select>
                </label>
              </div>
            )}
            {visible.length === 0 && <p>没有可补充的字段。</p>}
            {visible.map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={chosen.has(k)}
                  onChange={() => {
                    const next = new Set(chosen);
                    if (next.has(k)) next.delete(k);
                    else next.add(k);
                    choose(next);
                  }}
                />
                <span>{captions[k]}</span>
                <div>
                  {k === "cover" ? "使用左侧插画" : values[k]}
                  {k !== "tags" && work[k] && (
                    <small>
                      {k === "cover" ? "会替换已有封面" : "当前为 " + work[k]}
                    </small>
                  )}
                </div>
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="actions">
        <button className="link" type="button" onClick={previous}>
          重选
        </button>
        <button className="ghost lookupBack" type="button" onClick={back}>
          取消
        </button>
        <button
          className="primary"
          type="button"
          disabled={!visible.some(selected)}
          onClick={fill}
        >
          填入草稿
        </button>
      </div>
    </>
  );
}
