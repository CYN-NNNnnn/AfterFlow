<p align="center">
  <img src="frontend/public/mark.svg" width="64" height="64" alt="余映的落日标志">
</p>

<h1 align="center">余映 Afterglow</h1>

<p align="center"><strong>给看过的电影、读过的书和玩过的游戏，留一间私人展厅。</strong></p>
<p align="center">Windows 11 x64 · 本地优先 · 无需账号 · 1.5.0-dev.9</p>
<p align="center">
  <strong><a href="https://github.com/CYN-NNNnnn/AfterFlow/releases/download/v1.5.0-dev.9/Afterglow-Setup-x64.exe">下载 Windows x64 安装包</a></strong> ·
  <a href="https://github.com/CYN-NNNnnn/AfterFlow/releases/tag/v1.5.0-dev.9">预发布说明</a> ·
  <a href="#从源码运行">从源码运行</a> ·
  <a href="docs/GUIDE.md">使用指南</a> ·
  <a href="docs/TESTS.md">验收记录</a>
</p>

![余映序厅，最近一次观看的《星际穿越》和当时写下的短评](docs/images/foyer.png)

第一次看《星际穿越》，你记住了星空。几年后重看，最难忘的却是那块手表。

在余映里，同一部作品只需收录一次。每次重看、重读或重玩，都可以留下独立的日期、评分和短评。打开时间轴，当年的感受和今天的想法都还在。

电影、剧集、动漫、纪录片、书籍和游戏共用一个作品库。在「序厅」找到上次看到一半的作品，看看下一部想看什么，或从「拾光印记」回望已经完成的作品。

> 截图均来自 Windows 桌面版，使用含 240 部作品的模拟库。评分、短评和手记为演示内容。首次启动时，作品库为空。

## 逛一逛自己的作品库

想找一部作品时，按 `Ctrl + K` 搜索标题、主创或标签。想慢慢挑时，可以从网格或列表切到艺术画廊或虚拟书架，原来的筛选和排序会保留。

| 艺术画廊 | 虚拟书架 |
| :---: | :---: |
| [![艺术画廊，当前封面居中，两侧排列相邻作品](docs/images/gallery.png)](docs/images/gallery.png) | [![虚拟书架，作品封面陈列在胡桃木层板上](docs/images/bookshelf.png)](docs/images/bookshelf.png) |
| 用左右键翻阅封面，点击中央作品查看详情。 | 沿着一排排封面浏览，点选一本翻开。 |

## 挑几部，办一场私人展览

喜欢的作品可以点亮爱心。哪些作品值得装裱、为什么珍藏、按什么顺序展出，都由你决定。你可以把《星际穿越》和《雪国》放进同一个「时间与记忆」专题，也可以让一本书出现在多个专题中。

| 私人典藏 | 沉浸观赏 |
| :---: | :---: |
| [![私人典藏展厅，八件典藏分属四个专题](docs/images/vault.png)](docs/images/vault.png) | [![《星际穿越》的装裱封面、典藏寄语和对自己的影响](docs/images/exhibition.png)](docs/images/exhibition.png) |
| 选择专题，拖动封面调整展出顺序。 | 逐件翻阅，重温写给自己的寄语。 |

## 翻回某一天，也翻过一整年

「年轮」把有日期的体验标在日历上。点亮的格子可以带你回到那一天，年度回顾则把一整年的记录串成可以翻阅的相册。两者都在本机生成。

| 体验日历 | 年度回顾 |
| :---: | :---: |
| [![年轮中的作品概览和按天排列的体验日历](docs/images/year.png)](docs/images/year.png) | [![2026 年度回顾的序章和作品封面](docs/images/annual.png)](docs/images/annual.png) |

## 数据留在哪里

- **离线使用**　录入、浏览、搜索、典藏和年度回顾都可离线使用。桌面端默认数据库为 `%LOCALAPPDATA%\Afterglow\Data\library.sqlite`。
- **自由迁移**　安装时可选程序目录。作品库可在「设置 → 数据与备份 → 更改目录」单独迁移，复制校验后切换，原库保留。卸载程序也会保留数据。
- **备份与恢复**　完整 ZIP 可用于恢复，CSV 适合查阅。数据库、备份和导出的表格均无应用层加密，可能包含私人手记，请妥善保管。
- **可选的联网查询**　桌面版「拾光」每次启动默认关闭。手动开启并搜索后，Wikidata 会收到查询词和请求 IP，选取结果时还会查询条目编号。你可以核对资料后再填入草稿。评分、短评和手记不会随查询发送。

## 下载安装

**dev.9 修复了选择封面后应用退出的问题。** 取消选图也会保留编辑中的内容和原封面。

[下载 Afterglow-Setup-x64.exe](https://github.com/CYN-NNNnnn/AfterFlow/releases/download/v1.5.0-dev.9/Afterglow-Setup-x64.exe)（Windows 11 x64，10.64 MiB）。安装时可以选择程序目录，无需下载源码或安装开发工具。运行需要 Microsoft Edge WebView2 Runtime。

当前为未签名的开发预览版，Windows 可能提示未知发布者。[发布说明](https://github.com/CYN-NNNnnn/AfterFlow/releases/tag/v1.5.0-dev.9)中提供 SHA-256 校验值。升级前请先在原版中做完整备份并退出程序。

## 从源码运行

在 Windows 11 x64 上准备 Git、Node.js 24、npm 11、Go 1.24.6 或兼容版本、NSIS 3.11 Unicode 和 WebView2 Runtime。确保 `npm`、`go`、`makensis` 可从命令行调用。首次构建需要联网下载依赖。

```powershell
git clone https://github.com/CYN-NNNnnn/AfterFlow.git
cd AfterFlow
node build/windows.mjs
.\release\Afterglow.exe
```

构建脚本会安装锁定的前端依赖、检查类型、构建界面、运行 Go 测试，并生成主程序和安装包。需要开始菜单和桌面快捷方式时，可运行 `release\Afterglow-Setup-x64.exe`。直接运行和安装后运行默认共用同一作品库。

<details>
<summary>只预览界面或运行自动化测试</summary>

在项目根目录打开终端，使用浏览器预览界面。预览数据存储在当前站点的 IndexedDB，与桌面库相互独立，联网查询仅在桌面版提供。

```powershell
cd frontend
npm ci
npm run dev
```

结束预览后，回到项目根目录，运行 Go 和 Playwright 测试。

```powershell
go test -buildvcs=false -v ./internal/...
cd frontend
npm ci
npm run build
npx playwright install chromium
npm test
```

</details>

## 项目导航

桌面端使用 Wails v2、Go 和 SQLite，界面使用 React 19、TypeScript 和 Vite。

| 目录 | 内容 |
| --- | --- |
| [frontend/src](frontend/src) | 界面、交互、浏览器存储和导入导出 |
| [main_windows.go](main_windows.go) · [internal](internal) | 桌面桥接、数据库、迁移和可选的资料查询 |
| [build](build) · [frontend/tests](frontend/tests) | Windows 构建、安装脚本与浏览器测试 |

[使用与迁移指南](docs/GUIDE.md) · [产品设计](docs/PRODUCT.md) · [技术架构](docs/ARCHITECTURE.md) · [开发进度](docs/PROGRESS.md) · [验收记录](docs/TESTS.md) · [第三方许可](docs/NOTICES.txt)

