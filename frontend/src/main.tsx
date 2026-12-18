import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef, useMemo } from "react";
import {
  House,
  Gem,
  LibraryBig,
  TreeDeciduous,
  Settings,
  Plus,
  Search,
  History,
  ChevronRight,
  X,
  Heart,
  Trash2,
  HardDrive,
  FolderOpen,
  ArrowUpDown,
  ArchiveRestore,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  Star,
} from "lucide-react";
import {
  now,
  empty,
  types,
  states,
  load,
  save,
  host,
  byWork,
  timeKey,
  newEntry,
  newWork,
  pack,
  unpack,
  csv,
  download,
  type Work,
  type Entry,
  type Library,
} from "./library";
import { icons, Cover, Detail, Editor, Modal, Rating } from "./components";
import "./style.css";
import "./feature.css";
import { Vault, VaultEditor } from "./Vault";
import { Moments } from "./Moments";
import { Yearbook } from "./Yearbook";
import {
  Bookshelf,
  Gallery,
  ViewSwitcher,
  initialView,
  type View,
} from "./collection";

const preview = !host && location.hostname.endsWith(".chatgpt.site");
const pages = ["序厅", "典藏", "年轮", "设置"];
const tabs = [House, Gem, TreeDeciduous, Settings];
const clean = { type: "", state: "", tag: "", favorite: false, q: "" };
type Mode =
  | "vault"
  | "add"
  | "view"
  | "edit"
  | "record"
  | "delete"
  | "restore"
  | "";
function App() {
  const [d, update] = useState(empty),
    [ready, start] = useState(false),
    [fatal, fail] = useState(false);
  const [page, go] = useState(0),
    [filters, filter] = useState(clean),
    [view, setView] = useState(initialView),
    [galleryId, focusWork] = useState(""),
    [sort, order] = useState(0);
  const [fromDetail, returnToDetail] = useState(false);
  const [mode, setMode] = useState<Mode>(""),
    [selection, select] = useState<Work>(),
    [entry, focusEntry] = useState<Entry>();
  const [busy, lock] = useState(false),
    [message, tell] = useState(""),
    [error, report] = useState("");
  const [pending, stage] = useState<Library>(),
    [destination, setDestination] = useState(""),
    [directory, locate] = useState(
      host ? "" : "当前浏览器 · IndexedDB（与桌面库分开）",
    );
  const file = useRef<HTMLInputElement>(null),
    search = useRef<HTMLInputElement>(null),
    saving = useRef(false);
  const [reduced, reduce] = useState(localStorage.getItem("motion") === "off");
  const [online, setOnline] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [expanded, expand] = useState(false);
  const [selectedYear, onYear] = useState("");
  const scroll = useRef([0, 0, 0, 0, 0]);
  const active = useMemo(
    () =>
      d.works
        .filter((w) => !w.deleted)
        .sort((a, b) => b.created.localeCompare(a.created)),
    [d],
  );
  const trash = d.works.filter((w) => w.deleted);
  const entries = useMemo(() => byWork(d), [d]);
  const selected = active.find((w) => w.id === selection?.id) ?? selection;
  const last = (w: Work) => entries.get(w.id)?.[0];
  const dateKey = (w: Work) => (last(w) ? timeKey(last(w)!) : "");
  const recent = [...active]
    .filter((w) => last(w))
    .sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
  const completed = active
    .filter((w) => w.state === 2)
    .sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
  const hero = recent[0] || active[0];

  const advanced = Object.values(filters).some(Boolean);
  const visible = active.filter(
    (w) =>
      (!filters.type || w.type === filters.type) &&
      (!filters.favorite || w.favorite) &&
      (!filters.tag || w.tags.includes(filters.tag)) &&
      (!filters.state || String(w.state) === filters.state) &&
      [w.title, w.original, w.creator, ...w.tags].some((s) =>
        s.toLowerCase().includes(filters.q.trim().toLowerCase()),
      ),
  );
  if (sort === 1) visible.sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
  if (sort === 2)
    visible.sort((a, b) => a.title.localeCompare(b.title, "zh-CN"));
  if (sort === 3)
    visible.sort((a, b) => (last(b)?.score ?? -1) - (last(a)?.score ?? -1));
  const galleryIndex = Math.max(
    0,
    visible.findIndex((w) => w.id === galleryId),
  );
  const positions = useRef<Partial<Record<View, number>>>({});
  function switchView(next: View) {
    if (view === next) return;
    positions.current[view] = window.scrollY;
    setView(next);
    localStorage.setItem("collection-view", next);
    requestAnimationFrame(() =>
      window.scrollTo(0, positions.current[next] ?? 0),
    );
  }
  useEffect(() => {
    positions.current = {};
    focusWork("");
  }, [filters, sort]);
  useEffect(() => {
    host?.SetOnlineEnabled?.(false).catch(() => {});
    load()
      .then((v) => {
        update(v);
        start(true);
      })
      .catch(() => fail(true))
      .finally(() =>
        host
          ?.Directory()
          .then(locate)
          .catch(() => locate("")),
      );
  }, []);
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => tell(""), 4200);
    return () => clearTimeout(timeout);
  }, [message]);
  function modal(m: Mode, w?: Work, e?: Entry) {
    if (!m) expand(false);
    report("");
    setMode(m);
    if (w) select(w);
    focusEntry(e);
  }
  function close() {
    if (!saving.current)
      modal(
        ["edit", "record", "delete"].includes(mode) ||
          (mode === "vault" && fromDetail)
          ? "view"
          : "",
      );
  }
  function add() {
    const w = newWork(
      page === 1 && filters.type ? (filters.type as Work["type"]) : undefined,
    );
    if (page === 1) w.title = filters.q.trim().slice(0, 240);
    modal("add", w);
  }
  function navigate(i: number, reset = false) {
    scroll.current[page] = window.scrollY;
    if (reset) scroll.current[i] = 0;
    go(i);
    requestAnimationFrame(() => window.scrollTo(0, scroll.current[i]));
  }
  function browse(type = "") {
    if (!type && !advanced) return navigate(1);
    filter({ ...clean, type });
    order(0);
    navigate(1, true);
  }
  function change(p: Partial<typeof clean>) {
    filter({ ...(page !== 1 || (p.q && !filters.q) ? clean : filters), ...p });
    if (page !== 1) navigate(1, true);
    else window.scrollTo(0, 0);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.isComposing ||
        busy ||
        destination ||
        !ready ||
        document.querySelector(".review[open],.exhibit[open]")
      )
        return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (k === "s" && mode) {
          e.preventDefault();
          document
            .querySelector("dialog form")
            ?.dispatchEvent(
              new Event("submit", { bubbles: true, cancelable: true }),
            );
        }
        if (!mode && k === "k") {
          e.preventDefault();
          search.current?.focus();
          search.current?.select();
        }
        if (!mode && k === "n") {
          e.preventDefault();
          add();
        }
      } else if (!mode && e.key === "Escape") {
        if (filters.q) change({ q: "" });
        search.current?.blur();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  async function task(fn: () => Promise<void>, msg: string) {
    if (saving.current) return;
    saving.current = true;
    lock(true);
    report("");
    tell("");
    try {
      await fn();
    } catch {
      if (mode || destination || fatal) report(msg);
      else tell(msg);
    } finally {
      saving.current = false;
      lock(false);
    }
  }
  function commit(
    next: Library,
    success: string,
    after?: () => void,
    restore = false,
  ) {
    return task(async () => {
      update(await save(next, restore));
      after?.();
      tell(success);
    }, "保存失败，请检查空间和写入权限，或确认其他窗口没有修改作品库。原库未被替换。");
  }
  function put(w: Work, e?: Entry) {
    const next = {
      ...d,
      works: [...d.works.filter((o) => o.id !== w.id), w],
      entries: e ? [...d.entries.filter((o) => o.id !== e.id), e] : d.entries,
    };
    commit(
      next,
      mode === "add"
        ? "作品已添加"
        : mode === "record"
          ? "体验已保存"
          : "已保存",
      () => {
        if (mode === "add") {
          filter(clean);
          order(0);
          navigate(page >= 2 ? 1 : page, true);
          modal("");
        } else modal("view", w);
      },
    );
  }
  function changeWork(w: Work, p: Partial<Work>, msg: string) {
    commit(
      {
        ...d,
        works: d.works.map((o) =>
          o.id === w.id ? { ...w, ...p, updated: now() } : o,
        ),
      },
      msg,
      () => {
        if (mode === "delete") modal("");
        if (mode === "vault") modal(fromDetail ? "view" : "");
      },
    );
  }
  function backup(ext: "zip" | "csv") {
    task(async () => {
      const next = { ...d, backup: now() };
      if (await download(ext, ext === "zip" ? await pack(next) : csv(d))) {
        if (ext === "zip") update(await save(next));
        tell(
          host ? "已保存到本机。" : "已生成文件，请在浏览器下载中确认保存。",
        );
      }
    }, "导出失败，请检查空间、使用新文件名并重试。完整备份上限为 256 MB。");
  }
  function prepare(f?: File) {
    task(
      async () => {
        stage(f ? await unpack(f) : await load("previous"));
        modal("restore");
      },
      f
        ? "无法恢复。请检查 ZIP 的格式、版本、数据关联和图片是否完整。原库未改动。"
        : "未找到可用的恢复前副本。",
    );
  }
  const restoreButton = (
    <button
      className="ghost"
      disabled={busy}
      onClick={() => file.current?.click()}
    >
      <History />
      从备份恢复
    </button>
  );
  const browseButton = (
    <button className="link more" onClick={() => browse()}>
      全部作品
      <ChevronRight />
    </button>
  );
  function cards(items: Work[], compact = false) {
    return (
      <div className={compact ? "list" : "grid"}>
        {items.map((w) => (
          <button
            key={w.id}
            className="item"
            title={w.title}
            onClick={() => modal("view", w)}
          >
            <Cover w={w} />
            <div className="caption">
              <strong>{w.title}</strong>
              <small>
                {[w.type, w.creator, w.year].filter(Boolean).join(" · ")}
              </small>
            </div>
            <div className="meta">
              <span>{states(w.type)[w.state]}</span>
              {w.favorite && <Heart fill="currentColor" size={14} />}
              <Rating e={last(w)} />
            </div>
          </button>
        ))}
      </div>
    );
  }
  function shelf(title: string, items: Work[], state: string) {
    return (
      items.length > 0 && (
        <section className="shelf">
          <div className="sectionHead">
            <h2>{title}</h2>
            <button
              className="link more"
              onClick={() => {
                filter({ ...clean, state });
                order(state === "2" ? 1 : 0);
                navigate(1, true);
              }}
            >
              查看全部
              <ChevronRight />
            </button>
          </div>
          {state === "2" && (
            <div className="imprint" aria-label="已完成作品统计" role="group">
              <div className="imprintTotal">
                <span>已走过</span>
                <strong>{items.length}</strong>
                <span>部作品</span>
              </div>
              <div className="imprintTypes">
                {types.map((type, i) => {
                  const Icon = icons[i],
                    count = items.filter((w) => w.type === type).length;
                  return (
                    <button
                      key={type}
                      disabled={!count}
                      onClick={() => {
                        filter({ ...clean, type, state });
                        order(1);
                        navigate(1, true);
                      }}
                    >
                      <Icon />
                      <span>{type}</span>
                      <b>{count}</b>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {cards(items.slice(0, 6))}
        </section>
      )
    );
  }
  function chooseDirectory() {
    const desktop = host;
    if (!desktop) return;
    task(async () => {
      const picked = await desktop.PickDirectory(fatal);
      if (picked) setDestination(picked);
    }, "无法打开文件夹选择窗口，请重试。");
  }
  function cancelDirectory() {
    if (saving.current) return;
    report("");
    setDestination("");
  }
  function switchDirectory() {
    const desktop = host;
    if (!desktop) return;
    task(
      async () => {
        await desktop.SwitchDirectory(destination, fatal ? -1 : d.revision);
        if (fatal) return location.reload();
        locate(destination);
        setDestination("");
        tell("已切换数据目录，原库已保留");
      },
      fatal
        ? "无法打开该作品库，请选择包含有效 library.sqlite 的文件夹。"
        : "未切换，仍在使用原库。请选择空文件夹，并检查可用空间和写入权限。",
    );
  }
  const directoryDialog = destination && (
    <Modal
      title={fatal ? "重新定位作品库" : "更改数据目录"}
      close={cancelDirectory}
      error={error}
    >
      <div className="scroll paths">
        {directory && (
          <p>
            原目录<strong>{directory}</strong>
          </p>
        )}
        <p>
          新目录<strong>{destination}</strong>
        </p>
        {fatal ? (
          <p>
            校验后将打开这里的作品库，并记住新位置。两个目录的内容不会合并。
          </p>
        ) : (
          <>
            <p>
              将复制 {active.length} 部作品、回收站中的 {trash.length}{" "}
              部作品及共 {d.entries.length} 次体验，包括标签、封面和恢复前副本。
            </p>
            <p>
              校验通过后，新记录只写入新目录。原库会保留，已导出的 ZIP 和 CSV
              留在原处。
            </p>
          </>
        )}
      </div>
      <div className="actions">
        <button className="ghost" disabled={busy} onClick={cancelDirectory}>
          取消
        </button>
        <button className="primary" disabled={busy} onClick={switchDirectory}>
          {busy
            ? fatal
              ? "正在校验…"
              : "正在复制并校验…"
            : fatal
              ? "打开此作品库"
              : "确认复制并切换"}
        </button>
      </div>
    </Modal>
  );
  if (!ready)
    return (
      <center>
        {fatal
          ? "无法打开本地作品库，请检查目录权限或数据库版本。为保护原库，已停止写入。"
          : "正在打开余映…"}
        {fatal && (
          <>
            {directory && <p className="location">{directory}</p>}
            {host && (
              <p>
                如果磁盘已断开，请重新连接后重试。若已移动作品库，请重新定位。
              </p>
            )}
            {error && !destination && <p role="alert">{error}</p>}
            <div className="row">
              <button
                className="primary"
                disabled={busy}
                onClick={() => location.reload()}
              >
                重试
              </button>
              {host && (
                <button
                  className="ghost"
                  disabled={busy}
                  onClick={chooseDirectory}
                >
                  重新定位
                </button>
              )}
            </div>
            {directoryDialog}
          </>
        )}
      </center>
    );
  return (
    <div className={reduced ? "reduced" : ""}>
      <input
        hidden
        ref={file}
        type="file"
        accept=".zip"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) prepare(f);
        }}
      />
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => navigate(0, true)}>
            <img src="/mark.svg" alt="" />
            余映<span>Afterglow</span>
          </button>
          <nav>
            {pages.map((name, i) => {
              const Icon = tabs[i];
              const target = i === 1 ? 4 : i;
              return (
                <button
                  key={name}
                  aria-current={page === target ? "page" : undefined}
                  onClick={() => navigate(target)}
                >
                  <Icon />
                  {name}
                </button>
              );
            })}
          </nav>
          <div className="right">
            <div className="search">
              <Search />
              <input
                aria-label="搜索作品"
                ref={search}
                placeholder="搜索作品、主创、标签"
                value={page === 1 ? filters.q : ""}
                onChange={(e) => change({ q: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    if (page !== 1) filter(clean);
                    navigate(1, true);
                  }
                }}
              />
              {page === 1 && filters.q ? (
                <button
                  className="icon"
                  onClick={() => change({ q: "" })}
                  aria-label="清除搜索"
                >
                  <X />
                </button>
              ) : (
                <kbd>Ctrl K</kbd>
              )}
            </div>
            <button
              className="primary"
              aria-label="添加作品"
              title="添加作品 (Ctrl+N)"
              onClick={add}
            >
              <Plus />
              <span>添加作品</span>
            </button>
          </div>
        </div>
      </header>
      <main key={page}>
        {page === 0 && (
          <>
            {hero ? (
              <Moments
                active={active}
                latest={hero}
                recent={recent.slice(0, 5)}
                entries={entries}
                open={(w, e) => modal("view", w, e)}
                repeat={(w) =>
                  modal("record", w, { ...newEntry(w.id), created: "" })
                }
              />
            ) : (
              <section className="hero welcome">
                <div className="wrap heroInner">
                  <div className="intro">
                    <div className="eyebrow">
                      <i />
                      私人数字图书馆
                    </div>
                    <h1>
                      欢迎来到<span>余映</span>
                    </h1>
                    <p>有些故事结束了，却依然在我们身上继续。</p>
                    <div className="row">
                      <button className="primary" onClick={add}>
                        <Plus />
                        添加第一部作品
                      </button>
                      {restoreButton}
                    </div>
                  </div>
                </div>
              </section>
            )}
            <div className="wrap home">
              {shelf(
                "继续体验",
                active.filter((w) => w.state === 1),
                "1",
              )}
              {shelf(
                "想看 · 想读 · 想玩",
                active.filter((w) => w.state === 0),
                "0",
              )}
              {shelf("拾光印记", completed, "2")}
              <section>
                <div className="sectionHead">
                  <h2>分类浏览</h2>
                  {browseButton}
                </div>
                <div className="categories">
                  {types.map((t, i) => {
                    const Icon = icons[i];
                    return (
                      <button
                        key={t}
                        className="category"
                        onClick={() => browse(t)}
                      >
                        <span
                          className="scene"
                          style={{
                            backgroundPosition:
                              (i % 3) * 50 + "% " + (i < 3 ? 0 : 100) + "%",
                          }}
                        />
                        <span className="shade" />
                        <Icon />
                        <strong>{t}</strong>
                        <small>
                          {active.filter((w) => w.type === t).length}{" "}
                          {i === 4 ? "本" : i === 5 ? "款" : "部"}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </section>
              <footer>
                <span>
                  <HardDrive />
                  本地存储
                </span>
                <i />
                {active.length} 部作品
                <i />
                {active.reduce(
                  (n, w) => n + (entries.get(w.id)?.length ?? 0),
                  0,
                )}{" "}
                次体验
                {preview && (
                  <a className="link" href="/downloads/">
                    <Download />
                    下载开发版
                  </a>
                )}
                <button className="link" onClick={() => navigate(3, true)}>
                  <ShieldCheck />
                  数据与备份
                  <ChevronRight />
                </button>
              </footer>
            </div>
          </>
        )}
        {page === 1 && (
          <div className="wrap page">
            <div className="sectionHead">
              <h1>
                {filters.q
                  ? "搜索结果"
                  : filters.state === "2"
                    ? "拾光印记"
                    : filters.state === "1"
                      ? "继续体验"
                      : filters.state === "0"
                        ? "心愿清单"
                        : filters.state === "3"
                          ? "已放弃"
                          : filters.type || "全部作品"}{" "}
                <small>{visible.length} 部作品</small>
              </h1>
              <div className="tools">
                <label className="sort">
                  <ArrowUpDown />
                  <select
                    aria-label="排序"
                    value={sort}
                    onChange={(e) => order(+e.target.value)}
                  >
                    {["最近添加", "最近体验", "名称", "评分"].map((s, i) => (
                      <option key={s} value={i}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <ViewSwitcher view={view} change={switchView} />
              </div>
            </div>
            <div className="filters">
              <select
                aria-label="按类型筛选"
                value={filters.type}
                onChange={(e) => change({ type: e.target.value })}
              >
                <option value="">全部类型</option>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <select
                aria-label="按状态筛选"
                value={filters.state}
                onChange={(e) => change({ state: e.target.value })}
              >
                <option value="">全部状态</option>
                {(filters.type
                  ? states(filters.type)
                  : ["计划中", "进行中", "已完成", "已放弃"]
                ).map((s, i) => (
                  <option value={i} key={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                aria-label="按标签筛选"
                value={filters.tag}
                onChange={(e) => change({ tag: e.target.value })}
              >
                <option value="">全部标签</option>
                {[...new Set(active.flatMap((w) => w.tags))].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <button
                aria-pressed={filters.favorite}
                onClick={() => change({ favorite: !filters.favorite })}
              >
                <Heart />
                只看收藏
              </button>
              {advanced && (
                <button className="link" onClick={() => filter(clean)}>
                  <X />
                  清空条件
                </button>
              )}
            </div>
            {visible.length === 0 ? (
              <div className="empty">
                <LibraryBig />
                <h2>{advanced ? "没有匹配的作品" : "作品库还是空的"}</h2>
                <p>
                  {advanced
                    ? "试试其他关键词，或调整筛选条件。"
                    : "从一部想记住的作品开始。"}
                </p>
                <button className="primary" onClick={add}>
                  <Plus />
                  添加作品
                </button>
              </div>
            ) : view === "gallery" ? (
              <Gallery
                works={visible}
                index={galleryIndex}
                entry={last(visible[galleryIndex])}
                focusWork={focusWork}
                open={(w) => modal("view", w)}
              />
            ) : view === "bookshelf" ? (
              <Bookshelf works={visible} open={(w) => modal("view", w)} />
            ) : (
              cards(visible, view === "list")
            )}
          </div>
        )}
        {page === 4 && (
          <Vault
            active={active}
            busy={busy}
            browse={() => browse()}
            open={(w) => modal("view", w)}
            edit={(w) => {
              returnToDetail(false);
              modal("vault", w);
            }}
            reorder={(ids) => {
              const ranks = new Map(ids.map((id, i) => [id, i]));
              commit(
                {
                  ...d,
                  works: d.works.map((w) =>
                    w.vault && ranks.has(w.id)
                      ? { ...w, vault: { ...w.vault, rank: ranks.get(w.id)! } }
                      : w,
                  ),
                },
                "已更新展出顺序",
              );
            }}
          />
        )}
        {page === 2 && (
          <Yearbook
            active={active}
            entries={entries}
            selectedYear={selectedYear}
            onYear={onYear}
            open={(w, e) => modal("view", w, e)}
          />
        )}
        {page === 3 && (
          <div className="wrap page settings">
            <h1>设置</h1>
            {preview && (
              <section>
                <h2>Windows 开发版与源码</h2>
                <p>
                  适用于 Windows 11 x64，需 WebView2。安装包尚未签名，未完成
                  Windows
                  实机验证。此预览的数据仅保存在当前浏览器，可通过完整备份迁移。
                </p>
                <div className="tools">
                  <a
                    download
                    className="primary"
                    href="/downloads/Afterglow-Windows-x64.zip"
                  >
                    <Download />
                    下载安装包
                  </a>
                  <a
                    download
                    className="ghost"
                    href="/downloads/Afterglow-Source.zip"
                  >
                    完整源码
                  </a>
                  <a className="link" href="/downloads/">
                    截图与校验值 <ChevronRight />
                  </a>
                </div>
              </section>
            )}
            <section>
              <h2>数据与备份</h2>
              <div className="row">
                <span className="location">数据目录　{directory}</span>
                {host && (
                  <button
                    className="link"
                    disabled={busy}
                    onClick={chooseDirectory}
                  >
                    <FolderOpen />
                    更改目录
                  </button>
                )}
              </div>
              {host && (
                <p>
                  请选择本机的空文件夹。切换前会复制并校验作品库，原库会保留。
                </p>
              )}
              <p>
                最近备份{"　"}
                {d.backup
                  ? new Date(d.backup).toLocaleString("zh-CN")
                  : "尚未备份"}
              </p>
              <p>
                完整备份包含封面、所有体验、典藏手记和回收站。CSV
                也含手记，仅供表格查看。导出文件均未加密，请妥善保管。
              </p>
              {!host && (
                <p>
                  当前为浏览器预览，清除网站数据可能会丢失记录。请及时导出完整备份。
                </p>
              )}
              <div className="tools">
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() => backup("zip")}
                >
                  <Download />
                  完整备份
                </button>
                {restoreButton}
                <button
                  className="ghost"
                  disabled={busy}
                  onClick={() => backup("csv")}
                >
                  <FileSpreadsheet />
                  导出 CSV
                </button>
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => prepare()}
                >
                  找回恢复前的副本
                </button>
              </div>
            </section>
            <section>
              <h2>回收站 · {trash.length}</h2>
              {!trash.length && <p>移入回收站的作品和关联体验会保留在这里。</p>}
              {trash.map((w) => (
                <div className="row" key={w.id}>
                  {w.title} · {w.type}　{entries.get(w.id)?.length ?? 0} 次体验
                  {preview && (
                    <a className="link" href="/downloads/">
                      <Download />
                      下载开发版
                    </a>
                  )}
                  <button
                    className="link"
                    onClick={() =>
                      changeWork(w, { deleted: false }, "作品和体验已恢复")
                    }
                  >
                    <ArchiveRestore />
                    恢复作品
                  </button>
                </div>
              ))}
            </section>
            {host?.SetOnlineEnabled && (
              <section>
                <div className="row">
                  <h2>拾光 · 联网获取作品资料</h2>
                  <button
                    className="ghost"
                    aria-label="允许联网获取作品资料"
                    aria-pressed={online}
                    disabled={switching}
                    onClick={async () => {
                      setSwitching(true);
                      try {
                        await host!.SetOnlineEnabled(!online);
                        setOnline(!online);
                      } catch {
                        tell("未能切换联网设置，请重试。");
                      } finally {
                        setSwitching(false);
                      }
                    }}
                  >
                    {online ? "本次已开启" : "已关闭"}
                  </button>
                </div>
                <p>
                  每次启动默认关闭。开启后，在添加作品或编辑资料时点「拾光」查询。
                </p>
                <p>
                  手动搜索时，Wikidata 可见你输入的关键词和 IP
                  地址。选择结果后会查询公开条目编号。不会上传作品库、评分或短评。
                </p>
              </section>
            )}
            <section>
              <div className="row">
                <h2>减少动效</h2>
                <button
                  className="ghost"
                  aria-pressed={reduced}
                  onClick={() => {
                    localStorage.setItem("motion", reduced ? "on" : "off");
                    reduce(!reduced);
                  }}
                >
                  {reduced ? "已开启" : "已关闭"}
                </button>
              </div>
            </section>
            <p>
              余映 Afterglow　1.5.0-dev.9　·　支持离线使用，记录仅保存在本地
            </p>
          </div>
        )}
      </main>
      {directoryDialog}
      {mode && (
        <Modal
          key={mode}
          cinema={
            mode === "view"
              ? { expanded, toggle: () => expand(!expanded) }
              : undefined
          }
          close={close}
          error={error}
          title={
            {
              vault: selected?.vault?.active ? "编辑典藏" : "加入典藏",
              add: "添加作品",
              edit: "编辑资料",
              view: "作品详情",
              delete: "移入回收站",
              record: entry?.created ? "编辑体验" : "新增体验",
              restore: "确认恢复",
            }[mode]
          }
        >
          {selected && mode === "vault" && (
            <VaultEditor
              work={selected}
              works={d.works}
              busy={busy}
              close={close}
              save={(vault) =>
                changeWork(
                  selected,
                  { vault },
                  vault.active
                    ? selected.vault?.active
                      ? "典藏手记已保存"
                      : "已加入私人典藏"
                    : "已移出典藏，手记已保留",
                )
              }
            />
          )}
          {selected && mode === "view" && (
            <Detail
              w={selected}
              highlight={entry?.id}
              entries={entries.get(selected.id) ?? []}
              busy={busy}
              curate={() => {
                returnToDetail(true);
                modal("vault", selected);
              }}
              edit={() => modal("edit")}
              record={(e) =>
                modal(
                  "record",
                  selected,
                  e ?? { ...newEntry(selected.id), created: "" },
                )
              }
              favorite={() =>
                changeWork(
                  selected,
                  { favorite: !selected.favorite },
                  selected.favorite ? "已取消收藏" : "已收藏",
                )
              }
              remove={() => modal("delete")}
            />
          )}
          {selected && ["edit", "add", "record"].includes(mode) && (
            <Editor
              online={online}
              initial={selected}
              entry={entry}
              adding={mode === "add"}
              busy={busy}
              others={active}
              inspect={(w) => modal("view", w)}
              onSave={(w, e) =>
                put(
                  mode === "record" && !entry?.created ? { ...w, state: 2 } : w,
                  e,
                )
              }
              close={close}
            />
          )}
          {mode === "delete" && selected && (
            <>
              <div className="scroll">
                《{selected.title}》及关联的{" "}
                {entries.get(selected.id)?.length ?? 0}{" "}
                条体验会一起移入回收站。可以从设置中恢复。
              </div>
              <div className="actions">
                <button className="ghost" onClick={close}>
                  取消
                </button>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() =>
                    changeWork(
                      selected,
                      { deleted: true },
                      "已移入回收站，可从设置恢复",
                    )
                  }
                >
                  <Trash2 />
                  确认移入
                </button>
              </div>
            </>
          )}
          {mode === "restore" && pending && (
            <>
              <div className="scroll">
                已校验 {pending.works.length} 部作品（含回收站{" "}
                {pending.works.filter((w) => w.deleted).length} 部）、
                {pending.entries.length} 条体验、
                {pending.works.filter((w) => w.cover).length} 张封面，
                {
                  pending.works.filter((w) => w.vault?.active && !w.deleted)
                    .length
                }{" "}
                部典藏。
                <p>将替换当前作品库，恢复前会自动保留原库副本。</p>
              </div>
              <div className="actions">
                <button onClick={close} className="ghost">
                  取消
                </button>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    commit(
                      { ...pending, revision: d.revision },
                      "已恢复作品库",
                      () => {
                        modal("");
                        stage(undefined);
                        filter(clean);
                        navigate(0, true);
                      },
                      true,
                    )
                  }
                >
                  确认替换并恢复
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
      {message && !mode && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
