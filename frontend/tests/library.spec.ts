import { test, expect, chromium, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first();
const click = (p: Page, name: string) => btn(p, name).click();
const nav = (p: Page, name: string) => p.locator("nav").getByText(name).click();
const file = (p: Page) => p.locator("#root > div > input[type=file]");
const save = async (p: Page) => {
  await click(p, "保存");
  await expect(
    p.getByRole("button", { name: "保存", exact: true }),
  ).toHaveCount(0);
};
const open = async (p: Page) => {
  await p.goto("http://127.0.0.1:4173", { waitUntil: "networkidle" });
  await expect(p.locator("header")).toBeVisible();
};
const add = async (p: Page, title: string, type: string) => {
  await click(p, "添加作品");
  await p.getByLabel("作品名称").fill(title);
  await p.getByLabel("作品类型").selectOption(type);
};
async function snap(p: Page, key: string) {
  if (process.env.SHOTS) {
    await p.waitForTimeout(300);
    await p.screenshot({ path: process.env.SHOTS + "/" + key + ".png" });
  }
}
test("取消封面选图时保留草稿，Esc 仍可关闭表单", async ({ page: p }) => {
  await open(p);
  await add(p, "未保存的作品", "电影");
  const picker = p.locator("dialog input[type=file]");
  await picker.dispatchEvent("cancel", { bubbles: true });
  await expect(p.getByLabel("作品名称")).toHaveValue("未保存的作品");
  await picker.setInputFiles("public/atrium.png");
  const cover = p.getByAltText("更换封面");
  await expect(cover).toBeVisible();
  const original = await cover.getAttribute("src");
  await picker.dispatchEvent("cancel", { bubbles: true });
  await expect(cover).toHaveAttribute("src", original!);
  await picker.setInputFiles({
    name: "损坏.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid"),
  });
  await expect(p.getByText(/无法读取图片/)).toBeVisible();
  await expect(cover).toHaveAttribute("src", original!);
  await p.keyboard.press("Escape");
  await expect(p.locator("dialog")).toHaveCount(0);
  await expect(btn(p, "添加第一部作品")).toBeVisible();
});
test("雪国 · restart, search, repeat, edit, portable ZIP and CSV", async ({
  browser,
}, info) => {
  const launch = () =>
    chromium.launchPersistentContext(info.outputPath("profile"), {
      executablePath: process.env.CHROMIUM,
      viewport: { width: 1366, height: 768 },
      locale: "zh-CN",
    });
  let context = await launch(),
    p = await context.newPage();
  await open(p);
  await expect(btn(p, "添加第一部作品")).toBeVisible();
  await snap(p, "home");
  await p.setViewportSize({ width: 1920, height: 1080 });
  await snap(p, "wide");
  await p.setViewportSize({ width: 1366, height: 768 });
  await click(p, "添加第一部作品");
  await expect(p.getByLabel("作品名称")).toBeFocused();
  await p.getByLabel("作品名称").fill("雪国");
  await p.getByLabel("作品类型").selectOption("书籍");
  await p.getByLabel("作者").fill("川端康成");
  await p.locator("dialog input[type=file]").setInputFiles("public/atrium.png");
  await expect(p.locator("dialog img")).toBeVisible();
  await click(p, "读过");
  await p.getByLabel("个人评分").fill("8.5");
  await p.getByLabel("短评").fill("初读，漫长的雪夜。");
  await p.getByPlaceholder("以逗号", { exact: false }).fill("孤独，冬日");
  await p.locator("summary").click();
  await p.getByLabel("原名", { exact: true }).fill("Yukiguni");
  await p.keyboard.press("Control+s");
  await expect(p.locator("h1")).toHaveText("雪国");
  await context.close();
  context = await launch();
  p = await context.newPage();
  await open(p);
  await p.keyboard.press("Control+k");
  const q = p.getByLabel("搜索作品");
  await expect(q).toBeFocused();
  await q.fill("川端");
  await expect(p.locator(".item")).toHaveCount(1);
  await p.locator(".item").click();
  await click(p, "重读");
  await p.getByLabel("个人评分").fill("9.0");
  await p.getByLabel("短评").fill("重读，记得窗上的倒影。");
  await click(p, "今天");
  await save(p);
  await expect(p.locator("article")).toHaveCount(2);
  await expect(p.locator("article").first()).toContainText("9.0");
  await p.locator("article").last().getByText("编辑体验").click();
  await p.getByLabel("短评").fill("初读，漫长而安静的雪夜。");
  await save(p);
  await expect(p.locator("article").first()).toContainText("重读，记得");
  await click(p, "收藏");
  await expect(btn(p, "已收藏")).toBeVisible();
  await snap(p, "history");
  await p.keyboard.press("Escape");
  for (const s of ["雪", "yuki", "孤独", "川端"]) {
    await q.fill(s);
    await expect(p.locator(".item")).toHaveCount(1);
  }
  await p.getByLabel("按类型筛选").selectOption("书籍");
  await p.getByLabel("按状态筛选").selectOption("2");
  await p.getByLabel("按标签筛选").selectOption("孤独");
  await click(p, "只看收藏");
  await expect(p.locator(".item")).toHaveCount(1);
  for (const [name, selector] of [
    ["艺术画廊", ".canvas"],
    ["虚拟书架", ".volume"],
  ]) {
    await click(p, name);
    const cover = p.locator(selector + " img");
    await expect(cover).toBeVisible();
    await expect
      .poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(1200);
    await snap(p, name === "艺术画廊" ? "single-gallery" : "single-book");
    await cover.click();
    await expect(p.locator("article")).toHaveCount(2);
    await p.keyboard.press("Escape");
  }
  await click(p, "封面网格");
  await q.fill("别的");
  await expect(p.locator(".empty")).toBeVisible();
  await click(p, "清空条件");
  await nav(p, "设置");
  const exportFile = async (name: string) => {
    const job = p.waitForEvent("download");
    await click(p, name);
    const dl = await job;
    return readFileSync(await dl.path());
  };
  const data = await exportFile("完整备份");
  const csv = (await exportFile("导出 CSV")).toString();
  expect(csv.charCodeAt(0)).toBe(65279);
  expect(csv).toContain("川端康成");
  expect(csv).toContain("重读，记得");
  await context.close();
  const other = await browser.newContext();
  p = await other.newPage();
  await open(p);
  await file(p).setInputFiles({
    name: "a.zip",
    mimeType: "application/zip",
    buffer: data,
  });
  await expect(p.locator("dialog")).toContainText(
    "1 部作品（含回收站 0 部）、2 条体验、1 张封面",
  );
  await click(p, "确认替换并恢复");
  await expect(p.locator("h1")).toHaveText("雪国");
  await click(p, "查看详情");
  await expect(p.locator("article")).toHaveCount(2);
  await expect(p.locator("article").last()).toContainText("8.5");
  await expect(p.locator("article").last()).toContainText("漫长而安静");
  await expect(p.locator(".tags")).toContainText("孤独");
  expect(
    await p
      .locator("dialog img")
      .evaluate((i: HTMLImageElement) => i.naturalWidth),
  ).toBe(1200);
  await p.keyboard.press("Escape");
  await nav(p, "设置");
  const corrupt = unzipSync(data);
  corrupt["library.json"][4] ^= 1;
  const future = unzipSync(data);
  future["manifest.json"] = strToU8(
    JSON.stringify({
      ...JSON.parse(strFromU8(future["manifest.json"])),
      version: 9,
    }),
  );
  const unsafe = unzipSync(data);
  unsafe["../bad"] = strToU8("bad");
  for (const archive of [corrupt, future, unsafe]) {
    await file(p).setInputFiles({
      name: "bad.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(zipSync(archive, { level: 0 })),
    });
    await expect(p.getByRole("status")).toContainText("无法恢复");
    await p.reload();
    await expect(p.locator("h1")).toHaveText("雪国");
    await nav(p, "设置");
  }
  // Restoring into a never-written library must also be reversible.
  await click(p, "找回恢复前的副本");
  await expect(p.locator("dialog")).toContainText("0 部作品");
  await click(p, "确认替换并恢复");
  await expect(btn(p, "添加第一部作品")).toBeVisible();
  await p.reload();
  await expect(p.locator(".item")).toHaveCount(0);
  await expect(btn(p, "添加第一部作品")).toBeVisible();
  await other.close();
});
test("six types offline, validation, keyboard, recovery and duplicate", async ({
  page: p,
  context,
}) => {
  await open(p);
  await context.setOffline(true);
  await p.keyboard.press("Control+n");
  await click(p, "保存");
  await expect(p.getByRole("alert")).toContainText("名称");
  await p.keyboard.press("Escape");
  for (const type of ["电影", "剧集", "动漫", "纪录片", "书籍", "游戏"]) {
    await add(p, type + "作品", type);
    await p.locator(".switches button").nth(2).click();
    await p.getByLabel("个人评分").fill("11");
    await click(p, "保存");
    await expect(p.getByRole("alert")).toContainText("0 到 10");
    await p.getByLabel("个人评分").fill("0");
    await save(p);
    await click(p, "查看详情");
    await expect(p.locator("article")).toContainText("0.0");
    await expect(p.locator("article")).toContainText("日期未知");
    await click(p, "编辑资料");
    await p.getByLabel("作品名称").fill("我的" + type);
    await save(p);
    await click(p, "收藏");
    await expect(btn(p, "已收藏")).toBeVisible();
    await p.keyboard.press("Escape");
  }
  await nav(p, "序厅");
  await click(p, "全部作品");
  await expect(p.locator(".item")).toHaveCount(6);
  await add(p, "我的书籍", "书籍");
  await click(p, "保留同名作品");
  await expect(p.locator(".item")).toHaveCount(7);
  await p.locator(".item").last().click();
  await click(p, "移入回收站");
  await click(p, "确认移入");
  await expect(p.locator(".item")).toHaveCount(6);
  await nav(p, "设置");
  await click(p, "恢复作品");
  await nav(p, "序厅");
  await click(p, "全部作品");
  await click(p, "紧凑列表");
  await expect(p.locator(".list .item")).toHaveCount(7);
  await p.locator(".item").last().click();
  await expect(p.locator("article")).toHaveCount(1);
  await p.keyboard.press("Escape");
  await add(p, "写入失败留存", "动漫");
  await p.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new Error("simulated write failure");
    };
  });
  await click(p, "保存");
  await expect(p.getByRole("alert")).toContainText("保存失败");
  await expect(p.getByLabel("作品名称")).toHaveValue("写入失败留存");
});
test("long titles, keyboard and scroll", async ({ page: p }) => {
  await open(p);
  for (const [width, height] of [
    [1920, 1080],
    [1366, 768],
    [1093, 614],
    [720, 540],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await add(p, "很长的标题".repeat(32), "电影");
    await click(p, "看过");
    const box = await btn(p, "保存").boundingBox();
    expect(box!.y + box!.height).toBeLessThan(height);
    await save(p);
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await click(p, "查看详情");
    await p.keyboard.press("Escape");
    await p.keyboard.press("Control+n");
    await expect(p.getByLabel("作品名称")).toBeFocused();
    await p.keyboard.press("Escape");
    await nav(p, "序厅");
    await click(p, "全部作品");
    await p.locator(".item").first().click();
    await click(p, "移入回收站");
    await click(p, "确认移入");
    await nav(p, "序厅");
  }
});
async function sampleCollection(p: Page) {
  await open(p);
  await p.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open("Afterglow-v1");
      req.onsuccess = () => resolve(req.result);
    });
    const titles = [
      "冬日来信",
      "晚风过境",
      "夏天的回声",
      "群山之上",
      "夜航日记",
      "雾中城堡",
    ];
    const types = ["电影", "剧集", "动漫", "纪录片", "书籍", "游戏"];
    const works = Array.from({ length: 30 }, (_, i) => {
      const index = i % 6,
        created = new Date(Date.UTC(2025, 11, 30 - i)).toISOString();
      return {
        title: titles[index] + (i > 5 ? " " + (Math.floor(i / 6) + 1) : ""),
        type: types[index],
        id: crypto.randomUUID(),
        created,
        updated: created,
        tags: ["示例"],
        state: i < 6 ? 1 : i % 4,
        favorite: i % 4 === 0,
        original: "",
        creator: "",
        year: "2025",
        description: "",
        deleted: false,
        cover: "",
      };
    });
    const entries = works
      .filter((w) => w.state === 2)
      .map((w) => ({
        workId: w.id,
        id: crypto.randomUUID(),
        created: w.created,
        date: w.created.slice(0, 10),
        score: 8.5,
        note: "在冬天的尾声，记住了山谷里最后一束光。",
      }));
    const tx = db.transaction("shelves", "readwrite");
    tx.objectStore("shelves").put(
      { works, entries, revision: 1, backup: "" },
      "current",
    );
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
  });
  await p.reload();
  await expect(p.locator(".shelf")).toHaveCount(3);
}
test("gallery, status sorting, scroll and recovery snapshot", async ({
  page: p,
}) => {
  await sampleCollection(p);
  await snap(p, "gallery");
  await nav(p, "序厅");
  await click(p, "全部作品");
  await p.getByLabel("排序").selectOption("3");
  await expect(p.locator(".item").first()).toContainText("8.5");
  await p.evaluate(() => window.scrollTo(0, 500));
  await p.waitForTimeout(300);
  const y = await p.evaluate(() => scrollY);
  expect(y).toBeGreaterThan(0);
  await nav(p, "设置");
  await nav(p, "序厅");
  await click(p, "全部作品");
  await expect.poll(() => p.evaluate(() => scrollY)).toBe(y);
  await nav(p, "设置");
  const job = p.waitForEvent("download");
  await click(p, "完整备份");
  const path = await (await job).path();
  await add(p, "新增一本书", "书籍");
  await p.locator("form").evaluate((f) => {
    f.requestSubmit();
    f.requestSubmit();
  });
  await expect(p.locator(".item")).toHaveCount(31);
  await nav(p, "设置");
  await file(p).setInputFiles(path);
  await click(p, "确认替换并恢复");
  await expect(p.locator("footer")).toContainText("30 部作品");
  await nav(p, "设置");
  await click(p, "找回恢复前的副本");
  await click(p, "确认替换并恢复");
  await expect(p.locator("footer")).toContainText("31 部作品");
});

test("art gallery and bookshelf share the collection and remember positions", async ({
  page: p,
  context,
}) => {
  await sampleCollection(p);
  await nav(p, "序厅");
  await click(p, "全部作品");
  await click(p, "艺术画廊");
  const title = p.locator(".galleryInfo h2");
  await expect(title).toHaveText("冬日来信");
  await snap(p, "art-gallery");
  await click(p, "上一部");
  await expect(title).toHaveText("雾中城堡 5");
  await p.keyboard.press("ArrowRight");
  await click(p, "浏览《晚风过境》");
  await expect(title).toHaveText("晚风过境");
  await btn(p, "查看详情").focus();
  await p.keyboard.press("ArrowRight");
  await expect(btn(p, "查看详情")).toBeFocused();
  await p.keyboard.press("Enter");
  await expect(p.locator("dialog")).toContainText("夏天的回声");
  await p.keyboard.press("Escape");
  await click(p, "上一部");
  await click(p, "查看详情");
  await p.keyboard.press("ArrowRight");
  await expect(p.locator("dialog")).toContainText("晚风过境");
  await p.keyboard.press("Escape");
  await expect(title).toHaveText("晚风过境");
  await click(p, "虚拟书架");
  await expect(p.locator(".volume")).toHaveCount(30);
  await snap(p, "bookshelf");
  await context.setOffline(true);
  await p.evaluate(() => window.scrollTo(0, 380));
  await p.waitForTimeout(200);
  const y = await p.evaluate(() => scrollY);
  await btn(p, "艺术画廊").evaluate((b) => b.click());
  await expect(title).toHaveText("晚风过境");
  await click(p, "虚拟书架");
  await expect.poll(() => p.evaluate(() => scrollY)).toBe(y);
  await p.getByLabel("按类型筛选").selectOption("书籍");
  await click(p, "只看收藏");
  await expect(p.locator(".volume")).toHaveCount(3);
  await click(p, "艺术画廊");
  await expect(p.getByLabel("浏览进度")).toHaveAttribute("max", "3");
  await p.getByLabel("搜索作品").fill("日记 3");
  await expect(title).toHaveText("夜航日记 3");
  await expect(btn(p, "下一部")).toHaveCount(0);
  await click(p, "虚拟书架");
  await p.locator(".volume").click();
  await expect(p.locator("dialog")).toContainText("夜航日记 3");
  await p.keyboard.press("Escape");
  await click(p, "清空条件");
  for (const width of [720, 390, 1920]) {
    await p.setViewportSize({ width, height: width === 1920 ? 1080 : 620 });
    for (const name of ["虚拟书架", "艺术画廊"]) {
      await click(p, name);
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await snap(
        p,
        (name === "虚拟书架" ? "bookshelf" : "art-gallery") + width,
      );
    }
  }
  await context.setOffline(false);
  await p.reload();
  await nav(p, "序厅");
  await click(p, "全部作品");
  await expect(btn(p, "艺术画廊")).toHaveAttribute("aria-pressed", "true");
  await click(p, "封面网格");
  await expect(p.locator(".grid .item")).toHaveCount(30);
});

test("offline cover tones, immersion and timeline", async ({ page: p }) => {
  await open(p);
  await p.context().setOffline(true);
  for (const [title, color] of [
    ["薄暮", "#a12a16"],
    ["蓝夜", "#0b205d"],
    ["雪光", "#fafafa"],
    ["墨", "#050505"],
    ["留白", ""],
  ]) {
    await add(p, title, "电影");
    if (color) {
      const encoded = await p.evaluate((c) => {
        const canvas = document.createElement("canvas");
        canvas.width = 480;
        canvas.height = 300;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 480, 300);
        return canvas.toDataURL().split(",")[1];
      }, color);
      await p.locator("dialog input[type=file]").setInputFiles({
        name: "横图.png",
        mimeType: "image/png",
        buffer: Buffer.from(encoded, "base64"),
      });
      await expect(p.locator("dialog img")).toBeVisible();
    }
    await save(p);
    await click(p, "查看详情");
    const feature = p.locator(".feature");
    const tone = () =>
      feature.evaluate((el) =>
        getComputedStyle(el).getPropertyValue("--atmosphere").trim(),
      );
    if (color) {
      await expect.poll(tone).toMatch(/^rgb/);
      const rgb = (await tone()).match(/\d+/g)!.map(Number);
      if (title === "薄暮") expect(rgb[0]).toBeGreaterThan(rgb[2]);
      else if (title === "蓝夜") expect(rgb[2]).toBeGreaterThan(rgb[0]);
      else expect(rgb).toEqual([93, 99, 112]);
      const box = await p.locator(".featureArt img").boundingBox();
      expect(box!.width / box!.height).toBeCloseTo(1.6, 1);
      await expect
        .poll(() =>
          p
            .locator(".hero")
            .evaluate((el) =>
              getComputedStyle(el).getPropertyValue("--atmosphere").trim(),
            ),
        )
        .toBe(await tone());
    } else {
      expect(await tone()).toBe("");
      await expect(feature.locator(".cover")).toBeVisible();
    }
    await p.keyboard.press("Escape");
  }
  await nav(p, "序厅");
  await click(p, "全部作品");
  await click(p, "艺术画廊");
  await click(p, "下一部");
  const title = await p.locator(".galleryInfo h2").innerText();
  await click(p, "查看详情");
  await click(p, "沉浸模式");
  await expect(p.locator("dialog.expanded")).toBeVisible();
  await click(p, "记录完成");
  await p.getByLabel("短评").fill("第一次看");
  await save(p);
  await expect(p.locator("dialog.expanded")).toBeVisible();
  await click(p, "再次观看");
  await p.getByLabel("短评").fill("重温");
  await save(p);
  const events = p.getByLabel("体验时间轴").locator("article");
  await expect(events).toHaveCount(2);
  await expect(events.first()).toContainText("重温");
  for (const [width, height] of [
    [1366, 768],
    [720, 540],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await expect
      .poll(() =>
        p.locator(".feature").evaluate((el) => el.scrollWidth - el.clientWidth),
      )
      .toBe(0);
    await expect
      .poll(() =>
        p
          .locator(".featureBody")
          .evaluate((el) => el.scrollWidth - el.clientWidth),
      )
      .toBe(0);
  }
  await p.keyboard.press("Escape");
  await expect(p.locator("dialog.expanded")).toHaveCount(0);
  await expect(p.locator("dialog")).toBeVisible();
  await p.keyboard.press("Escape");
  await expect(p.locator(".galleryInfo h2")).toHaveText(title);
});

test.describe("时光与回忆", () => {
  test.use({ timezoneId: "Asia/Shanghai" });
  async function memoriesFixture(p: Page) {
    await p.clock.setFixedTime(new Date("2026-12-12T04:00:00Z"));
    await open(p);
    await expect(p.locator(".momentTabs")).toHaveCount(0);
    await p.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const r = indexedDB.open("Afterglow-v1");
        r.onsuccess = () => resolve(r.result);
      });
      const works = [
        "星光",
        "冬书",
        "夜航",
        "旧影",
        "游戏一",
        "游戏二",
        "未知",
        "将来",
        "旧书",
        "短夏",
      ].map((title, i) => ({
        id: crypto.randomUUID(),
        title,
        created: new Date(Date.UTC(2022, 2, i + 1)).toISOString(),
        updated: "2026-12-12T00:00:00.000Z",
        creator: "",
        original: "",
        year: "",
        description: "",
        tags: [],
        cover: "",
        type: [
          "电影",
          "书籍",
          "电影",
          "电影",
          "游戏",
          "游戏",
          "动漫",
          "电影",
          "书籍",
          "剧集",
        ][i],
        state: [4, 5, 8].includes(i) ? 0 : 2,
        favorite: [0, 2, 3].includes(i),
        deleted: i === 3,
      }));
      const entry = (
        i: number,
        date: string,
        note = "",
        score: number | null = null,
      ) => ({
        id: crypto.randomUUID(),
        workId: works[i].id,
        date,
        note,
        score,
        created: "2025-01-01T00:00:00.000Z",
      });
      const entries = [
        entry(0, "2026-12-12", "今天。", 9.5),
        entry(0, "2025-12-12", "那年有风。第二句。", 0),
        entry(1, "2026-06-15"),
        entry(2, "2024-12-12"),
        entry(3, "2023-12-12", "回收站。"),
        entry(6, ""),
        entry(7, "2027-12-12", "未来。"),
        entry(9, "2026-06-16"),
      ];
      const tx = db.transaction("shelves", "readwrite");
      tx.objectStore("shelves").put(
        { works, entries, revision: 1, backup: "" },
        "current",
      );
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    });
    await p.reload();
    await expect(p.locator(".momentTabs")).toBeVisible();
  }
  test("anniversary uses the recorded experience, exact 180 days, source and midnight", async ({
    page: p,
  }) => {
    await memoriesFixture(p);
    const hero = p.locator(".moments");
    await click(p, "那年今日");
    await expect(hero).toContainText("1 年前的今天");
    await expect(hero).toContainText("那年有风。第二句。");
    await expect(hero.locator(".rating")).toHaveText("0.0");
    await expect(hero).not.toContainText("今天。");
    await click(p, "查看详情");
    await expect(p.locator("article[data-source]")).toContainText("2025-12-12");
    await click(p, "关闭");
    await click(p, "下一条");
    await expect(hero.locator("h1")).toHaveText("夜航");
    await click(p, "下一条");
    await expect(hero.locator("h1")).toHaveText("星光");
    await click(p, "尘封记忆");
    await expect(hero.locator("h1")).toHaveText("夜航");
    await click(p, "换一部");
    await expect(hero.locator("h1")).toHaveText("冬书");
    await expect(hero).toContainText("180 天");
    await click(p, "重读");
    await click(p, "今天");
    await save(p);
    await click(p, "关闭");
    await expect(hero.locator("h1")).toHaveText("夜航");
    await expect(hero.getByText("换一部")).toHaveCount(0);
    await click(p, "每日拾句");
    const line = await hero.locator("h1").innerText();
    expect(["那年有风。", "今天。"]).toContain(line);
    await click(p, "查看原文");
    await expect(p.locator("article[data-source]")).toContainText(line);
    await click(p, "关闭");
    await p.reload();
    await click(p, "每日拾句");
    await expect(hero.locator("h1")).toHaveText(line);
    await p.clock.setFixedTime(new Date("2026-12-12T16:00:01Z"));
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(hero.getByText("那年今日")).toHaveCount(0);
    await expect(hero.locator("h1")).not.toHaveText(line);
  });
  test("filtered draws, no repeat, responsive layout, missing history", async ({
    page: p,
  }) => {
    await open(p);
    await add(p, "唯一作品", "电影");
    await save(p);
    await expect(p.locator(".momentTabs")).toHaveCount(0);
    await expect(p.locator("h1")).toHaveText("唯一作品");
    await memoriesFixture(p);
    await p.context().setOffline(true);
    await click(p, "随机邂逅");
    const range = p.getByLabel("随机范围"),
      type = p.getByLabel("随机作品类型"),
      hero = p.locator(".hero");
    await range.selectOption("想看 · 想读 · 想玩");
    await type.selectOption("游戏");
    const first = await hero.locator("h1").innerText();
    expect(["游戏一", "游戏二"]).toContain(first);
    await click(p, "换一部");
    await expect(hero.locator("h1")).not.toHaveText(first);
    await type.selectOption("书籍");
    await expect(hero.locator("h1")).toHaveText("旧书");
    await expect(hero.getByText("换一部")).toHaveCount(0);
    await range.selectOption("我的收藏");
    await expect(type).toHaveValue("");
    await expect(hero).toContainText("2 部可选");
    await expect(type.getByRole("option", { name: "游戏" })).toBeDisabled();
    await range.selectOption("全部作品");
    await expect(hero).toContainText("9 部可选");
    for (const [width, height] of [
      [1366, 768],
      [720, 540],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      for (const name of ["那年今日", "尘封记忆", "每日拾句", "随机邂逅"]) {
        await click(p, name);
        await expect(
          hero.getByRole("button", { name, exact: true }),
        ).toHaveAttribute("aria-pressed", "true");
        expect(
          await hero.evaluate((el) =>
            [...el.querySelectorAll("button, select")].every(
              (e) => e.getBoundingClientRect().right <= innerWidth + 1,
            ),
          ),
        ).toBe(true);
      }
      await snap(p, "memories-" + width);
    }
  });
});

test.describe("年轮", () => {
  test.use({ timezoneId: "Asia/Shanghai" });
  async function fixture(p: Page) {
    await p.clock.setFixedTime(new Date("2026-12-12T04:00:00Z"));
    await open(p);
    await p.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const r = indexedDB.open("Afterglow-v1");
        r.onsuccess = () => resolve(r.result);
      });
      const works = ["冬日", "雪国", "旧片", "明天", "未知"].map(
        (title, i) => ({
          id: crypto.randomUUID(),
          title,
          created: "2023-02-02T00:00:00.000Z",
          updated: "2026-12-12T00:00:00.000Z",
          creator: i === 1 ? "川端康成" : "导演甲",
          original: "",
          year: "",
          description: "",
          tags: ["冬天"],
          cover: "",
          type: i === 1 ? "书籍" : "电影",
          state: i === 3 ? 0 : 2,
          favorite: i === 0 || i === 2,
          deleted: i === 2,
        }),
      );
      const row = (
        i: number,
        date: string,
        note: string,
        score: number | null = null,
      ) => ({
        id: crypto.randomUUID(),
        workId: works[i].id,
        date,
        note,
        score,
        created: "2024-02-02T00:00:00.000Z",
      });
      const entries = [
        row(0, "2024-02-29", "闰日初看。", 0),
        row(0, "2024-04-30", "再看。", 9),
        row(1, "2024-02-29", "雪夜读完。"),
        row(1, "2025-01-01", "", 10),
        row(2, "2024-02-29", "已删除。", 10),
        row(3, "2027-04-01", "未发生。", 10),
        row(4, "", "没有日期。", 10),
      ];
      const tx = db.transaction("shelves", "readwrite");
      tx.objectStore("shelves").put(
        { works, entries, revision: 1, backup: "" },
        "current",
      );
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    });
    await p.reload();
    await nav(p, "年轮");
    await expect(p.getByLabel("选择年份")).toHaveValue("2025");
    await p.context().setOffline(true);
  }
  test("库与年度分离，闰日、重温、零分及记录定位", async ({ page: p }) => {
    await fixture(p);
    await expect(p.locator(".yrTotals b")).toHaveText(["4", "6", "1", "75%"]);
    await expect(p.locator(".yrTotals + p")).toContainText(
      "1 次未填日期、1 次日期在未来",
    );
    await p.getByLabel("选择年份").selectOption("2024");
    await expect(p.locator(".yrCopy p")).toContainText(
      "2 个日子里，你与 2 部作品相遇，留下了 3 次体验",
    );
    await expect(p.locator(".heatSlot")).toHaveCount(366);
    const day = btn(p, "2024-02-29 · 2 次体验");
    await day.hover();
    await expect(p.locator(".heatHint")).toContainText("雪国");
    await day.click();
    await expect(p.locator(".dayList button")).toHaveCount(2);
    await p.locator(".dayList button").filter({ hasText: "闰日初看" }).click();
    await expect(p.locator("article[data-source]")).toContainText("0.0");
    await click(p, "关闭");
    await expect(p.locator(".profileStats")).toContainText("平均 4.5");
    await expect(p.locator(".creators")).toContainText("川端康成");
    await expect(p.locator(".yearbook")).not.toContainText("已删除");
    await expect(p.locator(".trendBar")).toHaveCount(12);
    await click(p, "按年");
    await expect(p.locator(".trendBar")).toHaveCount(2);
    await expect(p.locator(".trendBar b")).toHaveText(["4.5", "10.0"]);
    await p.getByLabel("趋势作品类型").selectOption("书籍");
    await expect(p.locator(".trendBar b")).toHaveText(["—", "10.0"]);
    await click(p, "按月");
    await expect(
      p.locator(".trendBar").nth(1).locator("span").first(),
    ).toHaveText("1");
    await p.locator(".rankRow").first().click();
    await expect(p.locator("article[data-source]")).toContainText("再看。");
    await click(p, "关闭");
    await p.getByLabel("选择年份").selectOption("2026");
    await expect(p.locator(".yrCopy")).toContainText("还没有");
    await expect(btn(p, "翻阅年度回顾")).toHaveCount(0);
    await nav(p, "序厅");
    await click(p, "数据与备份");
    await expect(p.locator(".settings")).toBeVisible();
  });
  test("空库、年度回顾翻页、条件章节及窄窗口", async ({ page: p }) => {
    await open(p);
    await nav(p, "年轮");
    await expect(p.locator(".yrTotals b")).toHaveText(["0", "0", "0", "—"]);
    await expect(btn(p, "翻阅年度回顾")).toHaveCount(0);
    await fixture(p);
    await click(p, "翻阅年度回顾");
    await expect(
      p.getByRole("dialog", { name: "2025 年度回顾" }),
    ).toBeVisible();
    await expect(btn(p, "翻到拾句")).toHaveCount(0);
    await expect(btn(p, "翻到珍藏")).toHaveCount(0);
    await click(p, "翻到重逢");
    await expect(p.locator(".chapterText")).toContainText("雪国");
    await p.keyboard.press("ArrowRight");
    await expect(p.locator(".chapterText")).toContainText("10.0 分");
    await p.keyboard.press("Control+n");
    await expect(p.locator("dialog")).toHaveCount(1);
    await p.keyboard.press("Escape");
    await p.getByLabel("选择年份").selectOption("2024");
    for (const [width, height] of [
      [1366, 768],
      [1024, 720],
      [720, 540],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await snap(p, "year-" + width);
      await click(p, "翻阅年度回顾");
      await click(p, "翻到拾句");
      await expect(p.locator(".reviewQuote")).toHaveText("再看。");
      await expect(p.locator(".reviewCanvas")).not.toContainText("已删除");
      expect(
        await p
          .locator(".reviewCanvas")
          .evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBe(0);
      await click(p, "下一页");
      await click(p, "重新翻阅");
      await expect(p.locator(".yearNumber")).toHaveText("2024");
      await click(p, "关闭年度回顾");
    }
  });
});

test("序厅 · 最近五部、短评与印记分类、全局检索", async ({ page: p }) => {
  await sampleCollection(p);
  const hero = p.locator(".moments"),
    pager = hero.locator(".recentPager");
  await expect(p.locator(".shelf h2")).toHaveText([
    "继续体验",
    "想看 · 想读 · 想玩",
    "拾光印记",
  ]);
  await expect(pager.locator(".recentDot")).toHaveCount(5);
  const start = await hero.locator("h1").innerText();
  await click(p, "上一部体验");
  await expect(pager.locator(".recentDot").last()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(hero.locator("h1")).not.toHaveText(start);
  await expect(hero.locator(".momentText")).toContainText("山谷");
  await p.keyboard.press("ArrowRight");
  await expect(hero.locator("h1")).toHaveText(start);
  await expect(p.locator(".imprintTotal strong")).toHaveText("6");
  await expect(p.locator(".imprintTypes b")).toHaveText([
    "2",
    "0",
    "2",
    "0",
    "2",
    "0",
  ]);
  await p.locator(".imprintTypes button").first().click();
  await expect(p.locator(".item")).toHaveCount(2);
  await expect(p.getByLabel("按状态筛选")).toHaveValue("2");
  await p.getByLabel("搜索作品").fill("城堡");
  await expect(p.locator(".item")).toHaveCount(5);
  await nav(p, "序厅");
  await click(p, "全部作品");
  await expect(p.locator(".item")).toHaveCount(30);
  for (const width of [720, 390, 1366]) {
    await p.setViewportSize({ width, height: 640 });
    await nav(p, "序厅");
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
