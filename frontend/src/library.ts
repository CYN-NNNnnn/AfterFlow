import { z } from "zod";
import { strToU8, strFromU8, zipSync, unzipSync } from "fflate";
export const types = [
  "电影",
  "剧集",
  "动漫",
  "纪录片",
  "书籍",
  "游戏",
] as const;
export const states = (type: string) =>
  type === "书籍"
    ? ["想读", "在读", "读过", "已放弃"]
    : type === "游戏"
      ? ["想玩", "在玩", "玩过", "已放弃"]
      : ["想看", "在看", "看过", "已放弃"];
export const creatorName = (t: string) =>
  t === "书籍" ? "作者" : t === "游戏" ? "开发者" : "导演";
export const now = () => new Date().toISOString();
export function today() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export const id = () => crypto.randomUUID();
const date = z.iso.datetime(),
  uuid = z.uuid(),
  title = z.string().trim().min(1).max(240);
const VaultSchema = z.object({
  active: z.boolean(),
  date: z.iso.date(),
  message: z.string(),
  impact: z.string(),
  rank: z.int().nonnegative(),
  topics: z
    .array(z.string().trim().min(1))
    .refine((xs) => new Set(xs).size === xs.length),
});
export type VaultNote = z.infer<typeof VaultSchema>;
const WorkSchema = z.object({
  id: uuid,
  title,
  wikidata: z
    .string()
    .regex(/^Q[1-9][0-9]{0,11}$/)
    .optional(),
  vault: VaultSchema.optional(),
  original: z.string(),
  type: z.enum(types),
  year: z.string(),
  creator: z.string(),
  description: z.string(),
  tags: z
    .array(z.string().trim().min(1))
    .refine((tags) => new Set(tags).size === tags.length),
  state: z.int().min(0).max(3),
  favorite: z.boolean(),
  cover: z.string().regex(/^(?:data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*)?$/),
  created: date,
  updated: date,
  deleted: z.boolean(),
});
const EntrySchema = z.object({
  id: uuid,
  workId: uuid,
  date: z.union([z.literal(""), z.iso.date()]),
  score: z
    .number()
    .min(0)
    .max(10)
    .refine((n) => Number.isInteger(n * 10))
    .nullable(),
  note: z.string(),
  created: date,
});
const Schema = z
  .object({
    works: z.array(WorkSchema),
    entries: z.array(EntrySchema),
    backup: z.string().datetime().or(z.literal("")),
    revision: z.int().nonnegative(),
  })
  .refine((d) => {
    const keys = new Set(d.works.map((w) => w.id));
    return (
      keys.size === d.works.length &&
      new Set(d.entries.map((e) => e.id)).size === d.entries.length &&
      d.entries.every((e) => keys.has(e.workId))
    );
  });
export type Library = z.infer<typeof Schema>;
export type Work = z.infer<typeof WorkSchema>;
export type Entry = z.infer<typeof EntrySchema>;
export function empty(): Library {
  return { works: [], entries: [], backup: "", revision: 0 };
}
export function newWork(type: Work["type"] = "电影"): Work {
  return {
    id: id(),
    title: "",
    original: "",
    creator: "",
    type,
    description: "",
    year: "",
    cover: "",
    tags: [],
    favorite: false,
    state: 0,
    created: now(),
    updated: now(),
    deleted: false,
  };
}
export function newEntry(workId: string): Entry {
  return { id: id(), workId, date: "", note: "", score: null, created: now() };
}
export const timeKey = (e: Entry) =>
  (e.date || e.created.slice(0, 10)) + " " + e.created;
export function byWork(d: Library) {
  const map = new Map<string, Entry[]>();
  for (const e of [...d.entries].sort((a, b) =>
    timeKey(b).localeCompare(timeKey(a)),
  )) {
    if (!map.has(e.workId)) map.set(e.workId, []);
    map.get(e.workId)!.push(e);
  }
  return map;
}
export async function jpeg(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  )
    throw Error("请选择 20 MB 以内的 JPG、PNG 或 WebP 图片。");
  const img = await createImageBitmap(file);
  const c = document.createElement("canvas"),
    scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  c.width = Math.max(1, img.width * scale);
  c.height = Math.max(1, img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return c.toDataURL("image/jpeg", 0.9);
}
export type Candidate = { id: string; title: string; description: string };
export type LookupResult = Candidate & {
  original: string;
  creator: string;
  year: string;
  tags: string[];
  kind: Work["type"] | "";
};
type Host = {
  SetOnlineEnabled: (enabled: boolean) => Promise<void>;
  CloseLookup: () => Promise<void>;
  SearchOnline: (query: string) => Promise<Candidate[]>;
  OnlineDetails: (id: string) => Promise<LookupResult>;
  Previous: () => Promise<Library>;
  Load: () => Promise<Library>;
  Save: (d: Library, restore: boolean) => Promise<void>;
  Directory: () => Promise<string>;
  PickDirectory: (recovering: boolean) => Promise<string>;
  SwitchDirectory: (dir: string, revision: number) => Promise<void>;
  Export: (kind: string, data: string) => Promise<boolean>;
};
export const host = (window as Window & { go?: { main?: { App: Host } } }).go
  ?.main?.App;
const browserDb = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("Afterglow-v1", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("shelves");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
export async function load(key = "current"): Promise<Library> {
  if (host)
    return Schema.parse(
      await (key === "previous" ? host.Previous() : host.Load()),
    );
  if (location.hostname === "wails.localhost" || location.protocol === "wails:")
    throw Error("桌面连接失败");
  const db = await browserDb();
  const data = await new Promise<unknown>((resolve, reject) => {
    const q = db.transaction("shelves").objectStore("shelves").get(key);
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
  db.close();
  if (data === undefined && key === "previous")
    throw Error("还没有恢复前的副本。");
  return Schema.parse(data ?? empty());
}
export async function save(d: Library, restore = false) {
  const next = Schema.parse({ ...d, revision: d.revision + 1 });
  if (host) await host.Save(next, restore);
  else {
    const db = await browserDb();
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction("shelves", "readwrite"),
        s = t.objectStore("shelves"),
        r = s.get("current");
      r.onsuccess = () => {
        if ((r.result?.revision ?? 0) !== d.revision) {
          t.abort();
          return;
        }
        if (restore) s.put(r.result ?? empty(), "previous");
        s.put(next, "current");
      };
      t.oncomplete = () => resolve();
      t.onabort = () =>
        reject(Error("写入失败，请检查剩余空间或其他窗口是否已修改数据。"));
    });
    db.close();
  }
  return next;
}
const bytes = (b64: string) =>
  Uint8Array.from(atob(b64), (s) => s.charCodeAt(0));
function base64(data: Uint8Array) {
  let s = "";
  for (let i = 0; i < data.length; i += 32768)
    s += String.fromCharCode(...data.subarray(i, i + 32768));
  return btoa(s);
}
const hash = async (data: Uint8Array) =>
  base64(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", data as Uint8Array<ArrayBuffer>),
    ),
  );
const path = (w: Work) => "covers/" + w.id + ".jpg";
const limit = 256 * 1024 * 1024;
export async function pack(d: Library) {
  const files: Record<string, Uint8Array> = {};
  const works = d.works.map((w) => {
    if (!w.cover) return w;
    files[path(w)] = bytes(w.cover.split(",")[1]);
    return { ...w, cover: path(w) };
  });
  files["library.json"] = strToU8(JSON.stringify({ ...d, works }));
  const hashes: Record<string, string> = {};
  for (const [name, data] of Object.entries(files))
    hashes[name] = await hash(data);
  files["manifest.json"] = strToU8(
    JSON.stringify({
      format: "Afterglow",
      version: works.some((w) => w.vault) ? 2 : 1,
      hashes,
    }),
  );
  const zip = zipSync(files, { level: 0 });
  if (Object.keys(files).length >= 65535 || zip.length > limit)
    throw Error("备份超过开发版的 256 MB 上限，请勿删除原库。");
  return zip;
}
export async function unpack(file: File) {
  if (file.size > limit) throw Error("备份超过 256 MB。");
  const raw = new Uint8Array(await file.arrayBuffer()),
    seen = new Set<string>();
  let size = 0;
  validateContainer(raw);
  // Only accept our stored ZIP format. Never extract user paths to disk.
  const files = unzipSync(raw, {
    filter: (f) => {
      if (
        f.compression !== 0 ||
        f.originalSize !== f.size ||
        (size += f.size) > limit ||
        seen.has(f.name) ||
        !/^(manifest\.json|library\.json|covers\/[a-f0-9-]{36}\.jpg)$/.test(
          f.name,
        )
      )
        throw Error("备份路径、压缩方法或大小异常。");
      seen.add(f.name);
      return true;
    },
  });
  const meta = JSON.parse(strFromU8(files["manifest.json"]));
  if (meta.format !== "Afterglow" || ![1, 2].includes(meta.version))
    throw Error("格式或版本不兼容。");
  const check = async (name: string) => {
    if (!files[name] || (await hash(files[name])) !== meta.hashes[name])
      throw Error("文件缺失或校验失败。");
  };
  await check("library.json");
  const d = JSON.parse(strFromU8(files["library.json"]));
  let count = 0;
  for (const w of d.works)
    if (w.cover) {
      if (w.cover !== path(w)) throw Error("附件路径无效。");
      await check(w.cover);
      const b = files[w.cover];
      if (b[0] !== 255 || b[1] !== 216 || b.length > 5 * 1024 * 1024)
        throw Error("无效的封面。");
      const img = await createImageBitmap(new Blob([b.slice()]));
      img.close();
      count++;
      w.cover = "data:image/jpeg;base64," + base64(b);
    }
  if (seen.size !== count + 2 || Object.keys(meta.hashes).length !== count + 1)
    throw Error("附件数量不符。");
  return Schema.parse(d);
}
export function csv(d: Library) {
  const rows: unknown[][] = [
    [
      "作品 ID",
      "名称",
      "原名",
      "类型",
      "主创",
      "年份",
      "状态",
      "收藏",
      "标签",
      "体验日期",
      "评分",
      "短评",
      "体验 ID",
      "简介",
      "录入时间",
      "Wikidata 来源",
      "典藏中",
      "典藏日期",
      "典藏寄语",
      "作品影响",
      "典藏专题",
      "展出顺序",
    ],
  ];
  const groups = byWork(d);
  for (const w of d.works.filter((w) => !w.deleted))
    for (const e of groups.get(w.id) ?? [null]) {
      rows.push([
        w.id,
        w.title,
        w.original,
        w.type,
        w.creator,
        w.year,
        states(w.type)[w.state],
        w.favorite ? "是" : "否",
        w.tags.join("、"),
        e?.date,
        e?.score,
        e?.note,
        e?.id,
        w.description,
        w.created,
        w.wikidata,
        w.vault?.active ? "是" : "否",
        w.vault?.date,
        w.vault?.message,
        w.vault?.impact,
        w.vault?.topics.join("、"),
        w.vault ? w.vault.rank + 1 : undefined,
      ]);
    }
  const cell = (v: unknown) =>
    '"' +
    String(v ?? "")
      .replace(/^([\s]*[=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  return strToU8(
    "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n"),
  );
}
export async function download(ext: "zip" | "csv", data: Uint8Array) {
  if (host) return host.Export(ext, base64(data));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data.slice()]));
  a.download = "余映-" + today() + "." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  return true;
}

// v1 produces a single-disk, store-only ZIP without extra fields or comments.
// Cross-check local headers against the directory before the ZIP reader sees it.
function validateContainer(raw: Uint8Array) {
  const view = new DataView(raw.buffer, raw.byteOffset, raw.length);
  const word = (p: number) => view.getUint16(p, true),
    long = (p: number) => view.getUint32(p, true);
  const end = raw.length - 22;
  function requireValid(ok: boolean) {
    if (!ok) throw Error("ZIP 结构或校验码无效。");
  }
  requireValid(
    end >= 0 &&
      long(end) === 0x06054b50 &&
      long(end + 4) === 0 &&
      word(end + 20) === 0,
  );
  const count = word(end + 8),
    directory = long(end + 16);
  requireValid(
    count >= 2 &&
      count < 65535 &&
      count === word(end + 10) &&
      directory + long(end + 12) === end,
  );
  const table = Uint32Array.from({ length: 256 }, (_, i) => {
    for (let j = 0; j < 8; j++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
    return i;
  });
  let local = 0,
    central = directory;
  for (let i = 0; i < count; i++) {
    requireValid(
      long(local) === 0x04034b50 &&
        long(central) === 0x02014b50 &&
        long(central + 42) === local,
    );
    const len = word(local + 26),
      size = long(local + 18);
    requireValid(
      len === word(central + 28) &&
        word(local + 28) === 0 &&
        long(central + 30) === 0 &&
        word(local + 6) === 0 &&
        word(local + 8) === 0,
    );
    const start = local + 30 + len;
    requireValid(start + size <= directory && central + 46 + len <= end);
    for (let j = 0; j < 26; j++)
      requireValid(raw[local + 4 + j] === raw[central + 6 + j]);
    for (let j = 0; j < len; j++)
      requireValid(raw[local + 30 + j] === raw[central + 46 + j]);
    let crc = -1;
    for (let j = start; j < start + size; j++)
      crc = (crc >>> 8) ^ table[(crc ^ raw[j]) & 255];
    requireValid(~crc >>> 0 === long(local + 14));
    local = start + size;
    central += 46 + len;
  }
  requireValid(local === directory && central === end);
}
