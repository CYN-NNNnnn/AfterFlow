import { test, expect } from "@playwright/test";
test("拾光 · explicit request, fallback, preview, merge and save", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const log: string[] = [];
    const item = {
      id: "Q123",
      title: "三体",
      description: "2006年中文科幻小说",
      creator: "刘慈欣",
      kind: "书籍",
      year: "2008",
      original: "",
      tags: ["科幻", "小说"],
    };
    Object.assign(window, {
      log,
      go: {
        main: {
          App: {
            Directory: async () => "模拟库",
            Load: async () => ({
              works: [],
              entries: [],
              revision: 0,
              backup: "",
            }),
            Save: async (d: any) => {
              log.push(JSON.stringify(d));
            },
            SetOnlineEnabled: async () => {},
            CloseLookup: async () => {},
            SearchOnline: async (q: string) => {
              log.push(q);
              if (q === "失败") throw Error();
              return q === "空" ? [] : [item];
            },
            OnlineDetails: async (id: string) => {
              log.push(id);
              return item;
            },
          },
        },
      },
    });
  });
  const calls = () => p.evaluate(() => (window as any).log as string[]);
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const fill = (name: string, text: string) =>
    p.getByLabel(name, { exact: true }).fill(text);
  await p.goto("/");
  await click("添加作品");
  await expect(p.locator(".lookupBar")).toHaveCount(0);
  await click("取消");
  await p.locator("nav").getByText("设置").click();
  await click("允许联网获取作品资料");
  await click("添加作品");
  await fill("作品名称", "私人标题");
  await fill("导演", "自填主创");
  await fill("标签", "科幻，私藏");
  await click("看过");
  await p.getByPlaceholder("留下此刻的感想…").fill("私人短评");
  await click("拾光 · 联网查资料");
  await expect(p.getByLabel("联网搜索关键词")).toHaveValue("");
  await fill("联网搜索关键词", "未提交");
  await p.keyboard.press("Control+s");
  await p.keyboard.press("Escape");
  await expect(p.getByLabel("作品名称")).toHaveValue("私人标题");
  expect(await calls()).toEqual([]);
  await click("拾光 · 联网查资料");
  await fill("联网搜索关键词", "失败");
  await click("联网搜索");
  await expect(p.getByRole("status")).toContainText("手动填写");
  await fill("联网搜索关键词", "空");
  await click("联网搜索");
  await expect(p.getByRole("status")).toContainText("没有找到");
  await fill("联网搜索关键词", "三体");
  await p.keyboard.press("Enter");
  await p.locator(".lookupHit").click();
  await expect(p.getByAltText("本地插画封面预览")).toBeVisible();
  await expect(p.getByRole("checkbox", { name: /自填主创/ })).not.toBeChecked();
  await expect(p.getByRole("checkbox", { name: /私人标题/ })).not.toBeChecked();
  await p.getByLabel("选择资料年份").selectOption("2006");
  await p.getByRole("checkbox", { name: /简介/ }).uncheck();
  await click("填入草稿");
  await expect(p.getByLabel("作品名称")).toHaveValue("私人标题");
  await expect(p.getByLabel("作者")).toHaveValue("自填主创");
  await expect(p.getByLabel("年份")).toHaveValue("2006");
  await expect(p.getByLabel("简介")).toHaveValue("");
  expect(await calls()).toEqual(["失败", "空", "三体", "Q123"]);
  await click("保存");
  await expect(p.locator("dialog")).toHaveCount(0);
  const d = JSON.parse((await calls())[4]);
  expect(d.works[0]).toMatchObject({
    wikidata: "Q123",
    tags: ["科幻", "私藏", "小说"],
    type: "书籍",
    state: 2,
  });
  expect(d.works[0].cover).toMatch(/^data:image\/jpeg;base64,/);
  expect(d.entries[0].note).toBe("私人短评");
});
