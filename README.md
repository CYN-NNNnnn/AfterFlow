# 余映 Afterglow · 1.0.0-dev.1

面向 Windows 11 x64 的私人作品库。无需注册，首次启动为空库。电影、剧集、动漫、纪录片、书籍与游戏共用检索和备份，每次体验可以独立编辑。

**这是未签名的开发版。** 已在 Linux 交叉构建 Windows 程序和安装包，尚未在 Windows 11 上安装和运行。建议先用测试记录体验，重要资料请另留副本。验收范围见 docs/TESTS.md。

## 在 Windows 11 试用

1. 解压 Afterglow-Windows-x64.zip。可用 PowerShell 的 `Get-FileHash .\Afterglow-Setup-x64.exe` 与下载页核对。仅运行确认来源可信的文件，遵守本机安全策略。
2. 需要 Microsoft Edge WebView2 Evergreen Runtime，标准 Windows 11 通常已经具备。缺少时请先通过微软官方渠道安装，新机离线时请提前准备好运行时。
3. 完全退出已有版本，再运行 Afterglow-Setup-x64.exe。预期按当前用户安装到 `%LOCALAPPDATA%\Programs\Afterglow`，从开始菜单或桌面打开「余映 Afterglow」。界面资源随程序内置，无需运行开发服务器。
4. 从「添加第一部作品」开始。输入名称，选择类型，再选择状态。标记完成时可填实际日期、0 至 10 分的评分和短评。日期留空表示未知。进入详情后用「重读」等入口新增体验，「编辑体验」仅改选中的一条。
5. Ctrl+K 聚焦搜索，Ctrl+N 新增，Ctrl+S 提交表单，Esc 关闭弹窗。浏览器可能保留部分快捷键，可使用界面按钮。
6. 退出后在 Windows「设置 → 应用 → 已安装的应用」卸载。脚本只清理程序和快捷方式，保留数据目录。卸载与重装效果待 Windows 实测。

## 数据与迁移

桌面数据位于 `%LOCALAPPDATA%\Afterglow\Data\library.sqlite`，包含独立封面副本。预览数据保存在当前浏览器、当前站点的 IndexedDB。两者互不自动同步，清除浏览器数据可能丢失预览记录。

在「设置 → 完整备份」选择新文件名。请确认下载完成，再把原始 ZIP 复制到另一台设备，从序厅或设置选择「从备份恢复」。先检查作品、回收站、体验与封面数，再确认替换。不要修改或重新压缩备份。误操作后可在设置选「找回恢复前的副本」。桌面每次恢复保留 before-*.sqlite，浏览器只保留最近一份。CSV 仅供查看。**普通备份、CSV 和本机数据库都没有应用层加密。**

## 构建与测试

使用 Node.js 24、npm 11、Go 1.24.6 或兼容版本、NSIS 3.11 Unicode，确保 PATH 中有 npm、go、makensis。也可用 MAKENSIS 指定可执行文件。第一次构建需要联网获取依赖。仓库不需要密钥或环境配置文件。

在根目录运行 `node build/windows.mjs`。它会安装前端锁定依赖，检查类型、构建界面、执行 Go 测试、生成图标与 DPI 资源、交叉编译 Windows x64 程序并写入 NSIS 安装包。输出在 release/。也适用于有 NSIS 的 Linux 构建机。未在 Windows 主机上验证构建命令。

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
- main_windows.go 连接 Wails 和 Windows 原生对话框。internal/library 实现桌面数据库和事务测试。
- build 包含可复现脚本、图标、应用清单与安装脚本。
- docs/PRODUCT.md 保留原始需求与变更。ARCHITECTURE.md、PROGRESS.md、TESTS.md 分别记录架构、进度和验收。NOTICES.txt 汇集运行依赖的许可文本。

