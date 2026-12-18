import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
const by = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first();
const click = (p: Page, name: string) => by(p, name).click();
const nav = (p: Page, name: string) => p.locator("nav").getByText(name).click();
async function add(p: Page, title: string) {
  await click(p, "添加作品");
  await p.getByLabel("作品名称").fill(title);
  await click(p, "保存");
  await expect(p.locator("dialog")).toHaveCount(0);
}
async function choose(p: Page, title: string, topic: string) {
  await click(p, "挑选作品");
  await p.getByLabel("搜索待选作品").fill(title);
  await p.locator(".vaultResults button").first().click();
  await p.getByLabel("典藏寄语").fill("记得" + title);
  await p.getByLabel("对我的影响").fill("明天仍想重温");
  await p.locator("dialog").getByLabel("典藏专题").fill(topic);
  await click(p, "确认加入");
  await expect(p.locator("dialog")).toHaveCount(0);
}
test("私人典藏 · 收藏独立、布展、专题、沉浸键盘、保留手记和 ZIP 恢复", async ({
  page: p,
}) => {
  await p.goto("/");
  await add(p, "月光");
  await click(p, "查看详情");
  await click(p, "收藏");
  await click(p, "关闭");
  await add(p, "海岸");
  await add(p, "天空");
  await nav(p, "典藏");
  await expect(p.locator(".piece")).toHaveCount(0);
  await choose(p, "月光", "夜晚，夜晚，重温");
  await choose(p, "海岸", "重温");
  await choose(p, "天空", "晴天");
  const names = p.locator(".piecePlaque button");
  await expect(names).toHaveText(["月光", "海岸", "天空"]);
  await click(p, "调整顺序");
  await click(p, "前移《海岸》");
  await expect(names).toHaveText(["海岸", "月光", "天空"]);
  await p.locator(".pieceArt").last().dragTo(p.locator(".pieceArt").first());
  await expect(names).toHaveText(["天空", "海岸", "月光"]);
  await click(p, "完成布展");
  await p.reload();
  await nav(p, "典藏");
  await expect(names).toHaveText(["天空", "海岸", "月光"]);
  await p.locator(".vaultTopics button").filter({ hasText: "重温" }).click();
  await expect(names).toHaveText(["海岸", "月光"]);
  await click(p, "沉浸观赏");
  await expect(p.locator(".exhibit")).toContainText("记得海岸");
  await p.keyboard.press("ArrowLeft");
  await expect(p.locator(".exhibit")).toContainText("记得月光");
  await expect(p.locator(".exhibit")).toContainText("明天仍想重温");
  await p.keyboard.press("Escape");
  await expect(p.locator("dialog")).toHaveCount(0);
  await nav(p, "设置");
  const job = p.waitForEvent("download");
  await click(p, "完整备份");
  const path = await (await job).path();
  const files = unzipSync(readFileSync(path));
  expect(JSON.parse(strFromU8(files["manifest.json"])).version).toBe(2);
  const data = JSON.parse(strFromU8(files["library.json"]));
  expect(data.works).toHaveLength(3);
  expect(data.works.find((w: any) => w.title === "月光").vault.topics).toEqual([
    "夜晚",
    "重温",
  ]);
  await nav(p, "典藏");
  await click(p, "月光");
  await expect(by(p, "已收藏")).toBeVisible();
  await click(p, "编辑典藏");
  await click(p, "移出典藏");
  await click(p, "确认移出");
  await expect(by(p, "已收藏")).toBeVisible();
  await click(p, "关闭");
  await expect(names).toHaveCount(2);
  await click(p, "挑选作品");
  await p.locator(".vaultResults button").first().click();
  await expect(p.getByLabel("典藏寄语")).toHaveValue("记得月光");
  await click(p, "取消");
  await nav(p, "设置");
  await p.locator("#root > div > input[type=file]").setInputFiles(path);
  await expect(p.locator("dialog")).toContainText("3 部典藏");
  await click(p, "确认替换并恢复");
  await expect(p.locator("dialog")).toHaveCount(0);
  await nav(p, "典藏");
  await expect(names).toHaveText(["天空", "海岸", "月光"]);
  await click(p, "海岸");
  await click(p, "移入回收站");
  await click(p, "确认移入");
  await expect(names).toHaveCount(2);
  await nav(p, "设置");
  await click(p, "恢复作品");
  await nav(p, "典藏");
  await expect(names).toHaveCount(3);
});
test("典藏 · 详情加入与编辑手记、长文和窄窗口", async ({ page: p }) => {
  await p.goto("/");
  await add(p, "远".repeat(120));
  await click(p, "查看详情");
  await click(p, "加入典藏");
  await p.getByLabel("典藏寄语").fill("一个冬天。".repeat(200));
  await p.getByLabel("典藏专题").fill("很长的专题".repeat(25));
  await p.keyboard.press("Control+s");
  await expect(by(p, "编辑典藏")).toBeVisible();
  await click(p, "关闭");
  await nav(p, "典藏");
  await click(p, "手记");
  await p.getByLabel("对我的影响").fill("想去北方");
  await click(p, "保存手记");
  for (const width of [1366, 720, 390]) {
    await p.setViewportSize({ width, height: 590 });
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await click(p, "沉浸观赏");
    await expect(p.locator(".exhibit")).toContainText("想去北方");
    await expect(by(p, "下一件典藏")).toHaveCount(0);
    expect(
      await p
        .locator(".exhibitScene")
        .evaluate((e) => e.scrollWidth - e.clientWidth),
    ).toBeLessThanOrEqual(2);
    await click(p, "退出观赏");
  }
});
