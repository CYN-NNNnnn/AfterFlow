# 技术与数据设计

## 选择

Wails v2 + Go + modernc SQLite 可以从当前 Linux 工具链生成 Windows x64 独立程序，无需 CGO。WebView2 渲染内嵌的 React、TypeScript 与 CSS。生产程序不启动 HTTP 监听服务。默认离线，桌面端可在本次会话授权手动查询 Wikidata。当前没有账号、遥测、AI 或自动同步。典藏手记和展厅排序均由本机管理。

入口 main_windows.go 通过 Wails 的 main.App 提供 Load、Save、Directory、PickDirectory、SwitchDirectory、Previous 和 Export。原生导出只允许 zip 或 csv，使用系统保存对话框，独占创建文件。重名请另选文件名。预览使用相同的校验、编辑和打包逻辑，通过 IndexedDB 事务代替桌面存储。浏览器的备份时间表示已触发文件下载，无法确认用户最终是否保存文件。

### 桌面目录 · 1.5.0-dev.2

NSIS 从当前用户卸载注册项 InstallLocation 读取程序目录。首次 Load 在没有配置时打开或创建默认 Data 库，记录绝对路径到 `%LOCALAPPDATA%\Afterglow\library.path`。保存过路径后要求主库存在。失联可重试或通过原生对话框选回旧库。

main.App 在切换期间串行处理数据库请求。只接受最近一次系统选择的路径。迁移核对空目录和版本号，用 VACUUM INTO 生成一致副本，独占创建并用 SHA-256 校验 before-*.sqlite 和主库。检查 SQLite 完整性、外键及读回内容后，以临时文件替换路径配置并交换连接。正常失败时尝试清理本次创建的文件，原库不删除。异常断电可能在目标留下未完成的副本。重新定位只打开并检查已有主库，不做合并。数据库和 ZIP 格式保持 v1。

### 视觉与详情 · 1.5.0-dev.3

frontend/src/atmosphere.ts 仅对当前展示的本地 JPEG 在 32×32 Canvas 取样。排除近灰、极暗和近白像素，按色相分为 12 组，对色差和明度加权，选权重最高的一组并限制通道峰值。通过 CSS 变量传给序厅、画廊与详情背景。低彩度使用蓝灰色，缺图或读取失败回退到分类色。颜色只留在当前视图内，不写入 SQLite、导出包或网络。

详情与编辑沿用原生 dialog。沉浸状态由 App 保存，在同一作品编辑或记录体验后保留。时间轴复用 byWork 的时间降序，未填日期参与排序时使用原有录入时间，界面仍标为日期未知。没有新增数据字段。

### 序厅回忆 · 1.5.0-dev.4

Moments.tsx 接收已过滤回收站的作品及按作品分组的体验，复用 Cover、Rating、useAtmosphere 和原编辑流程。memories.ts 通过本地日历日期计算候选，午夜、窗口重新聚焦或页面可见性变化时更新。日间隔使用两个日历日期的 UTC 零点之差，避免夏令时误差。周年回忆保留具体体验 ID，详情页可定位到历史记录。未知日期不从录入时间反推，2 月 29 日只在闰日匹配。

拾句候选排除未来日期和空白短评，按体验 ID 排序，以当天的日序号轮换。截取首行首句或首行原文，不生成新内容。短评候选集变化时当日摘录可能改变。随机抽选和各入口状态只在当前序厅内存中保留，不增加数据库字段、网络请求或持久化副本。

### 年轮与年度回顾 · 1.5.0-dev.5

year.ts 从非回收站作品和 byWork 分组构造全库、年份、月份与日历日索引。日期用 ISO 字符串按本地日历归年，日历排列使用 UTC 计算星期与闰日。年度作品按 ID 去重，评分保留每次体验。每件作品分别保留当年最近体验与最高评分体验，供榜单回到原记录。

Yearbook.tsx 按选择的年份和当前库计算界面，日期详情复用原时间轴定位。年轮纹理由内联 SVG 曲线绘制。AnnualReview.tsx 在原生 dialog 内按现有记录生成章节，复用 Cover、useAtmosphere 与短评摘句。翻页不会更改典藏，退出后仍可查看原页面。未增加网络服务、第三方依赖或表结构，SQLite 与备份格式保持 v1。

## 数据边界

- works 保存 UUID、名称、原名、主创、类型、年份、简介、状态、收藏、软删除、创建与修改时间。状态 0–3 对应计划、进行、完成和放弃。
- entries 使用独立 UUID 和作品外键，保存可空日期（空串代表未知）、可空十分制评分、短评和创建时间。体验按日期降序，同一天按录入时间降序。未知日期以录入的 UTC 日期参与排序，显示为未知。评分只取最近一条，空值不会回填。
- tags 按作品与标签联合去重。covers 保存独立的 JPEG data URL。导入支持 JPG、PNG、WebP，源文件上限 20 MB，最长边缩至 1200 像素。原图由用户保管。回收站保留所有关联。
- meta 保存最近备份时间和 revision。当前版本在内存中处理整个库，写入采用版本检查和单事务替换，失效的并发提交会被拒绝。大图库需要改为增量写入与按需加载。
- SQLite user_version=1。只有新建文件会执行初始事务。未知版本拒绝打开。后续版本迁移应先用 VACUUM INTO 创建独立快照，再按版本依次执行事务迁移及校验。首版没有可供迁移的旧版。

## 备份 v1

ZIP 采用不压缩存储，最大 256 MiB。manifest.json 存储 format=Afterglow、version=1 以及每个数据文件的 SHA-256（Base64）。library.json 保存作品、体验、标签、备份时间和修订号，封面引用是 covers/<作品 UUID>.jpg。恢复时不会信任包内修订号。

导入先在隔离的内存中验证 ZIP 目录与本地头、CRC32、路径白名单、重复名、大小、版本、SHA-256、图像解码、字段类型、主外键与关联，再让用户确认。不会按包内路径写磁盘。校验能发现损坏，无法认证制作者，请只打开可信来源的备份。确认替换时，桌面用 VACUUM INTO 创建时间戳副本，浏览器在同一写事务保留上一个库。失败后回滚。CSV 使用带 BOM 的 UTF-8，每次体验一行，无体验作品也保留一行，跳过回收站和封面，对公式前缀加保护。

## 视觉素材

atrium.png 和 shelves.png 为本项目通过 OpenAI 图像生成工具创作的放映机书房及六幅分类场景，无外部电影海报。mark.svg 是自绘日落标志，afterglow.ico 由它转换。界面使用系统字体及 Lucide 图标。测试用例只写入临时数据库，测试截图中的作品、文字和封面不会预置到用户库。

## 典藏视图 · 1.5.0-dev.1

frontend/src/collection.tsx 使用主页面已筛选排序的作品数组。画廊最多挂载五幅作品，书架按窗口宽度自动排架。没有封面时复用 shelves.png 的六张分类场景排版，界面效果不会写入作品或备份。浏览方式保存在本地 WebView2 或浏览器的 localStorage，键为 collection-view。各视图滚动位置及画廊当前作品仅在会话期间保留，筛选或排序变化时重置。

frontend/public/walnut.png 由内置 image_gen 工具为本项目生成。生成提示词如下。

> Photorealistic seamless walnut wood texture for a virtual bookshelf. One uninterrupted surface, fine flowing horizontal grain, warm smoked brown, matte satin finish, flat even diffuse lighting, orthographic front view, edge to edge, landscape 3:2. No seams, objects, lettering or borders.

## 1.0.0-dev.2 的兼容性

dev.1 与 dev.2 共用 SQLite user_version=1 和备份格式 v1。浏览器在首次恢复前若尚无 current 键，会在同一事务把空库写入 previous。用户选择“找回恢复前的副本”后可以回到首次启动状态。桌面仍使用 SQLite 快照。

### 拾光 · 1.5.0-dev.6

main.App 暴露 SetOnlineEnabled、SearchOnline、OnlineDetails、CloseLookup。internal/lookup.Session 在内存保存开关和最近的候选，不持有数据库对象。Go 只向 https://www.wikidata.org/w/api.php 发送 GET，禁用跳转，不使用 Cookie，不记录关键词。不把远程地址或 HTML 交给 WebView。最多 100 个字符、8 条候选、每个操作 14 秒、单次响应 4 MiB。关闭查询窗口后丢弃候选并取消请求。

[Wikibase API](https://www.mediawiki.org/wiki/Wikibase/API) 的 wbsearchentities 查询关键词。wbgetentities 只允许选中本次返回的 Q 编号，再按需合并请求主创与流派的公开标签。采用 P31、P1476、P577、P57/P50/P178/P170 和 P136。最早有效发布年份为默认值，若中文简介起始年份不同，可在预览中切换。主创和标签去重，优先中文。封面在 Canvas 排版自带 shelves.png，选用时存为 JPEG。

首次保存含来源的作品时，在同一事务中创建可选表 work_sources，以外键级联关联作品。读取旧库和历史快照不建表。ZIP v1 可选字段 wikidata，CSV 末尾增加一列。来源为作品级最近一次选用的编号，未记录逐字段历史。旧版全库重写会丢失新增来源标记。

### 序厅 · 1.5.0-dev.7

沿用 active 排除回收站，按 workId 分组取最新体验，timeKey 按日期比较，日期未知时沿用录入时间。Moments 接收至多五部不同作品，按 ID 记住手动选中的作品。印记与年轮都以 state=2 计完成数。分类和栏目按钮复用已有浏览页，显式指定筛选与排序。无存储结构变化。

### 私人典藏 · 1.5.0-dev.8

作品的可选 vault 字段保存 active、date、message、impact、topics 和 rank。主库和前端均按作品 ID 复用原封面。专题由展出作品的专题名生成，没有独立的空专题对象。顺序在所有专题之间共享。移出只更新 active，回收站单独遵循作品的 deleted 标志。

SQLite 读取 v1、v2。首次写入手记前使用 VACUUM INTO 建立 before-*.sqlite，随后在带修订号校验的写事务中创建 vault_notes 表并设置 user_version=2。该表以 work_id 关联作品，data 保存结构化 JSON。事务出错可回滚，旧版拒绝打开升级后的主库，避免重写时遗失手记。打开旧库和普通无手记保存不触发升级。恢复 v1 备份到 v2 后主库仍为 v2。

ZIP 在含手记时使用 manifest v2，否则使用 v1。沿用哈希与附件校验。CSV 增加典藏状态、日期、寄语、影响、专题和顺序列。典藏数据不会传给拾光。

## Windows 文件对话框与焦点（dev.9）

在 Windows 11 上，WebView2 关闭选图窗口后触发 Wails 的 onFocus。go-webview2 v1.0.22 的 Chromium.Focus 会把 MoveFocus 的错误交给直接退出进程的 errorCallback。本机实测返回 E_INVALIDARG（0x80070057），随后文件选择结果本应正常到达页面。

请用 `node build/windows.mjs` 构建。脚本调用 [webview-focus.mjs](../build/webview-focus.mjs)，用 Go 的 `-overlay` 在编译时仅处理该调用的这一错误码，不改变其他错误处理、共享模块缓存或 WebView2 安装。直接运行 `go build` 不会应用这项兼容修复。升级依赖时须复查此处，使用 [桌面回归测试](../build/test-cover.ps1) 验证后再移除或调整。
