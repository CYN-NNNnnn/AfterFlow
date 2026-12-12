# 余映 Afterglow · 1.5.0-dev.6

面向 Windows 11 x64 的私人作品库。无需注册，首次启动为空库。电影、剧集、动漫、纪录片、书籍与游戏共用检索和备份，每次体验可以独立编辑。

**这是未签名的开发版。** 本版增加可选的「拾光」资料搜索。Windows 11 验证范围见 [验收记录](docs/TESTS.md)。重要资料请另留副本。

**试用拾光**　在桌面版的「设置」打开「拾光 · 联网获取作品资料」。点「添加作品」或「编辑资料」→「拾光 · 联网查资料」，输入《三体》的书名，点「联网搜索」，选择刘慈欣的小说条目。核对年份、勾选字段，点「填入草稿」，确认后保存。封面由本地插画排版，可取消勾选或自行上传。资料来自 [Wikidata](https://www.wikidata.org/wiki/Help:Data_access)，可能缺失或有误。

每次启动默认关闭。手动搜索时 Wikidata 可看到关键词和 IP 地址，点选结果时会查询公开条目编号。余映不会自动发送你库中的资料、评分或短评。浏览器预览只提供离线录入。旧版本可读原有字段，但通过旧版重新保存可能丢失新增的来源编号。

打开「年轮」选择年份。悬停在日历的金色方格上查看作品，点击查看当天的记录。岁月轨迹可按月份、年份和作品类型查看次数与均分。榜单可直接进入作品详情。点击「翻阅年度回顾」，用左右方向键或底部按钮翻页，按 Esc 返回。回顾只使用本机数据。

典藏概览统计回收站以外的全部作品。年度统计按体验日期归年，不含日期未知或尚未到来的体验。未评分不参与均分，0 分计入。年度挚爱取当年体验过且当前仍收藏的作品。详细口径见 [产品说明](docs/PRODUCT.md)。

在序厅作品标题上方手动切换内容。默认打开最近体验或最近添加。「那年今日」展示往年同一天的体验，「尘封记忆」可重新记录至少 180 天前完成的作品。「每日拾句」从本机短评摘取原句，点「查看原文」可定位对应记录。「随机邂逅」支持按范围和作品类型抽选。没有符合条件的作品时，对应入口会隐藏。

点开作品，使用详情右上角的双箭头进入沉浸模式。按 Esc 回到普通详情，再按一次关闭。时间轴显示各次体验的日期、评分和短评。用「编辑体验」修改对应记录，用「重读」「再次观看」或「再玩一次」另记一次体验。

打开「典藏」，在排序右侧切换网格、列表、画廊或书架。窄窗口显示四个图标，悬停可查看名称。画廊可用左右键、相邻封面、箭头或进度条切换作品，点击中央封面或标题打开详情。书架点击任一本作品即可查看。同一组搜索、筛选与排序适用于四种视图，本机会记住上次选择的视图。

## 在 Windows 11 试用

1. 使用本地构建的 `release\Afterglow-Setup-x64.exe`。已有典藏时，先在原版设置中做完整备份。安装包与直接运行的 `release\Afterglow.exe` 默认共用当前用户的典藏。
2. 需要 Microsoft Edge WebView2 Evergreen Runtime，标准 Windows 11 通常已经具备。缺少时请先通过微软官方渠道安装，新机离线时请提前准备好运行时。
3. 完全退出已有版本，再运行 Afterglow-Setup-x64.exe。首次默认安装到 `%LOCALAPPDATA%\Programs\Afterglow`，可以输入或浏览选择独立、可写的程序文件夹。新版重装会记住目录。升级建议沿用原位置，改选其他位置会保留旧程序文件。通过开始菜单或桌面打开「余映 Afterglow」。
4. 从「添加第一部作品」开始。输入名称，选择类型，再选择状态。标记完成时可填实际日期、0 至 10 分的评分和短评。日期留空表示未知。进入详情后用「重读」等入口新增体验，「编辑体验」仅改选中的一条。
5. Ctrl+K 聚焦搜索，Ctrl+N 新增，Ctrl+S 提交表单，Esc 关闭弹窗。浏览器可能保留部分快捷键，可使用界面按钮。
6. 退出后在 Windows「设置 → 应用 → 已安装的应用」卸载。卸载时清理程序、快捷方式和卸载注册项，保留数据目录。

## 数据与迁移

桌面默认打开 `%LOCALAPPDATA%\Afterglow\Data\library.sqlite`。首次使用时可以在添加作品前打开「设置 → 数据与备份 → 更改目录」，选择一个本机空文件夹，核对位置后点「确认复制并切换」。已有典藏会连同封面、标签、体验、回收站和恢复前副本一起复制。请留出约两倍主库大小加全部副本所需的空间。校验后立即生效，原库保留，后续更改只写入新库。导出的 ZIP、CSV 留在原处。

程序用 `%LOCALAPPDATA%\Afterglow\library.path` 记住当前目录。磁盘断开时请接回后点「重试」，如果已手动移动典藏，点「重新定位」并选择包含 library.sqlite 的文件夹。旧版本不会读取新位置，请避免交替使用。独立体验版沿用自己的样例库。浏览器预览使用当前站点的 IndexedDB，与桌面库互不自动同步。清除浏览器数据可能丢失预览记录。

在「设置 → 完整备份」选择新文件名。请确认下载完成，再把原始 ZIP 复制到另一台设备，从序厅或设置选择「从备份恢复」。先检查作品、回收站、体验与封面数，再确认替换。不要修改或重新压缩备份。误操作后可在设置选「找回恢复前的副本」。桌面每次恢复保留 before-*.sqlite，浏览器只保留最近一份。CSV 仅供查看。**普通备份、CSV 和本机数据库都没有应用层加密。**

## 构建与测试

使用 Node.js 24、npm 11、Go 1.24.6 或兼容版本、NSIS 3.11 Unicode，确保 PATH 中有 npm、go、makensis。也可用 MAKENSIS 指定可执行文件。第一次构建需要联网获取依赖。仓库不需要密钥或环境配置文件。

在根目录运行 `node build/windows.mjs`。它会安装前端锁定依赖，检查类型、构建界面、执行 Go 测试、生成图标与 DPI 资源、编译 Windows x64 程序并写入 NSIS 安装包。输出在 release/。也适用于有 NSIS 的 Linux 构建机。

本次接续的 Windows 工作区已在 `.local\tools` 下准备 Go 和 NSIS。打开 PowerShell，在项目根目录执行以下命令。新检出的源码使用系统 PATH 中的工具，可跳过前两行。浏览器路径按本机 Chrome 设置。

```powershell
$toolsDir = (Resolve-Path .local\tools).Path
$env:Path = "$toolsDir\go\bin;$toolsDir\nsis;$env:Path"
$env:CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node build/windows.mjs
go test -count=1 -buildvcs=false -v ./internal/...
npm.cmd --prefix frontend test
```

单独开发界面时执行以下命令。浏览器开发模式使用 IndexedDB。

```sh
cd frontend
npm ci
npm run dev
```

自动测试从项目根目录开始。若本机已有 Chromium，可把环境变量 CHROMIUM 设为其可执行文件路径并跳过浏览器下载。测试会临时启动 4173 端口。

```sh
go test -buildvcs=false -v ./internal/...
cd frontend
npm ci
npm run build
npx playwright install chromium
npm test
```

## 工程

- frontend/src 包含 React 界面、校验、数据适配和导入导出。frontend/tests 是独立的浏览器测试。
- main_windows.go 连接 Wails 和 Windows 原生对话框。internal/library 实现桌面数据库和事务测试。internal/lookup 只处理手动发起的 Wikidata 查询。
- build 包含可复现脚本、图标、应用清单与安装脚本。
- docs/PRODUCT.md 保留原始需求与变更。ARCHITECTURE.md、PROGRESS.md、TESTS.md 分别记录架构、进度和验收。NOTICES.txt 汇集运行依赖的许可文本。

