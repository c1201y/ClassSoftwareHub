# 更新日志 (Changelog)

## v2.4.1 - Aurora（20270101PR01）发布！

本次更新把内置工具页逐页对齐桌面版布局并修复一批页面错位，AI 导航并入内置工具，鸣谢区改用 GitHub 头像与用户名并补全贡献者名单，同时新增 11 款电教委员常用软件，软件库增至 161 款。

### 更新日志

- 【新增】 **新增 11 款电教委员常用软件**，软件库增至 161 款：**Archipelago 群岛集控 Lite（ClassIsland 集控轻量版）、ClassIsland .Net6、Ghost download、凌云班级组件 2、Mica、MornheIsland 莫宁岛、NeriPlayer / NeriPlayer-Desktop、新境盒 NexBox、RustDesk、SevenEndpointSecurity**，并更新 FluentView 等软件至上游最新版。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **内置工具页逐页对齐桌面版布局**：抽号、分组、计时、时钟、词典改为左右双列，取色、二维码、配平、哈希、喊话改为居中单列，控件顺序、按钮尺寸与卡片样式逐页对照桌面版修正，不再出现错位。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **AI 导航并入内置工具**：AI 导航不再作为独立页面，改在内置工具中打开，旧链接自动跳转。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **鸣谢区改版**：贡献者展示 GitHub 头像与用户名，主页一键直达；新增 kkt446、Xr080606 与形象设计师林竹海寒，更新各成员简介，分组标题改为「贡献者」并去除跨组重复。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **元旦节日皮肤深色主题色调整为雾蓝色**，并修正强调色前景在深浅模式下的配色规则。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **首页节日横幅整图显示**：横幅不再裁切、底部渐隐加高，节日氛围更完整。（by[@凭舟吟](https://github.com/pang-zhengyang)）
- 【优化】 **页面标题与内容列对齐**：设置、反馈、投稿、管理等页面的标题与卡片共用同一内容列，宽屏下整体居中，移除工具页内重复的返回按钮。（by[@椰汁](https://github.com/c1201y/)）
- 【优化】 **图标字体改为 woff2 分发**：体积由 454K 降至 141K，首次加载更快。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **部署后页面自动恢复**：新版本发布后旧页面引用的模块缓存失效时，自动刷新一次完成恢复，不再需要手动刷新。（by[@凭舟吟](https://github.com/pang-zhengyang)）

### 其他内容

- 网站链接1：[电教委员常用软件下载站](https://classsoftwarehub.cn/#/home)
- 网站链接2：[备用站](https://classsoftwarehub.132614.xyz/#/home)
  > 【提示】福建闽北，闽西地区的用户可能会遇上打不开的问题。
- 夸克网盘：[夸克网盘分享](https://pan.quark.cn/s/7cbf21203ad9)
- 投喂作者：[爱发电 · 连接创作者与粉丝的会员制平台](https://ifdian.net/a/TinyNickCSHub)
- Github 主页：[c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub)
- Github 更新文章：[Releases · c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub/releases)
- 智教论坛：[Programmer\_Nick - 智教联盟论坛](https://forum.smart-teach.cn/u/Programmer_Nick)
- 此项目由人类构建。

---

## v2.3.5 - Tangram（20261007PR01）发布！

本次更新将 GitHub 加速下载升级为自建节点并接入限时签名直链，新增法律条款页，投稿改为 OSS 直传并加固下载链路，反馈中心改为经 Worker 提交，并逐条处置安全审计报告的问题。同时新增 7 款电教委员常用软件。

### 更新日志

- 【变更】 **GitHub 加速下载升级为自建节点并接入限时签名直链**：加速下载默认强制走本站自建节点 `download.classsoftwarehub.cn`（不再被旧的 localStorage 选择覆盖）；接入 gh-stream 限时签名，点击加速后生成带时效的直链，下载更稳定、更省中转流量。（by[@椰汁](https://github.com/c1201y/)）
- 【优化】 加速下载改为**本页触发并可一键切换镜像**，不再跳转外部页；修复此前默认误走公益 ghproxy 镜像的问题。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **修复控制台报错**：修正 manifest 的 CSP 限制（补充 `manifest-src`）；将 Chrome 图标本地化，去除对外部域名的请求，避免被浏览器追踪防护拦截。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 **法律条款页**（`#/agreement`）：用户协议、隐私政策、免责声明三份文档独立成页，设置页「关于」与首页欢迎弹窗均提供入口；条款页内容支持滚动浏览。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **投稿改走 OSS 直传**：软件投稿的图标等内容改为浏览器直传对象存储，不再经 Worker 中转，突破旧链路 100 MB 内存上限；上传前本地压缩图标，配合服务端边缘缓存。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 **站内下载票据闸门**：下载需经服务端签发的限时票据校验，提升下载链路安全性。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **反馈中心改走 Worker 提交**：反馈经 Worker 落草稿 → 自动开 Issue → 回收草稿，无需跳转 GitHub；无 GitHub 账号也可复制反馈内容自行提交。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **回声洞批量过审丢稿**：一次性勾选多条字条过审时，先同步最新 main 再分配编号，避免编号撞车导致投稿丢失；补齐此前遗漏的回声洞字条。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **安全审计逐条处置**：对照安全审计报告逐项修复，并新增 `oss-audit.yml` 加固 OSS 投稿链路。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **CI 改用 Cloudflare Pages 自动构建**：移除旧 `deploy.yml` 的派发步骤，推送到 main 即自动重建。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 新增 7 款电教委员常用软件：**微信输入法、QQ 音乐、Python、Wise Disk Cleaner、WPS 教育考试专用版、Microsoft .NET 运行库合集、BongoCat**。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 更新 9 款软件至上游最新版（WinRAR、希沃白板、运行库、bilibili 下载器、BongoCat、SpaceSniffer、NanaZip 等），移除长期失效的 **Luanti（原 Minetest）**。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 鸣谢新增「凭舟吟」（提供 GitHub 加速节点与落盘缓存支持）。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **站点主域名改为 `classsoftwarehub.cn`**：搜索收录、分享卡片、站点地图、robots 与反馈回链中的主域名从 `classsoftwarehub.us.ci` 统一切换为 `classsoftwarehub.cn`；`132614.xyz` 与 `xfane.com` 镜像照常可用。（by[@椰汁](https://github.com/c1201y/)）

### 其他内容

- 网站链接1：[电教委员常用软件下载站](https://classsoftwarehub.cn/#/home)
- 网站链接2：[备用站](https://classsoftwarehub.132614.xyz/#/home)
  > 【提示】福建闽北，闽西地区的用户可能会遇上打不开的问题。
- 夸克网盘：[夸克网盘分享](https://pan.quark.cn/s/7cbf21203ad9)
- 投喂作者：[爱发电 · 连接创作者与粉丝的会员制平台](https://ifdian.net/a/TinyNickCSHub)
- Github 主页：[c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub)
- Github 更新文章：[Releases · c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub/releases)
- 智教论坛：[Programmer\_Nick - 智教联盟论坛](https://forum.smart-teach.cn/u/Programmer_Nick)
- 此项目由人类构建。

---

## v2.3.4 - Tangram（20260927PR01）发布！

本次更新把「软件信息自动更新」从一条腿扩成两条：除 GitHub Releases 外，新增对**没有 GitHub 仓库**的软件按厂商官方源自动跟踪直链与版本号（微信、QQ、WPS、腾讯会议、Chrome、火绒、VLC、希沃系列等 21 款）。同时改版体检议题，并修正一批已失效的下载直链。

设置页方面新增「回声洞」，并把「提交软件」与「反馈中心」的联系方式改为在本机加密后提交。

### 更新日志

- 【新增】 **非 GitHub 软件纳入自动跟踪**：新增解析脚本 `scripts/resolve-direct-links.mjs`，在 CI 上按厂商产品码（如希沃 `e.seewo.com/download/file?code=…`）或 winget 官方清单解析安装包直链，并从中读出真实版本号，每周自动刷新。本次覆盖 **21 款**：微信、QQ、WPS Office、腾讯会议、Google Chrome、火绒安全软件、VLC、PotPlayer、GeoGebra、DiskGenius、360 系统急救箱、360 极速浏览器、班级优化大师、希沃白板 / 课堂助手 / 视频展台 / 品课、Geek Uninstaller、UU 远程、RAMMap、Firefox。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 上述软件的「跟随官网」占位版本号（如 `version: "官网"`）已全部替换为可比较的真实版本号；详情页除「官网下载页」入口外，多了一条**本页直接下载**的直链。（by[@椰汁](https://github.com/c1201y/)）
- 【优化】 解析遵循两条硬规则：**版本只许前进**（上游版本更旧时整项跳过，绝不把用户带回旧版）、**不读取安装包正文**（仅在响应为 HTML / 文本 / JSON 时才读取内容，避免为了取文件名而下载数百兆）。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **体检报告数字口径**：21 款已由官方源自动跟踪的软件，原先被计入「没得跟」一栏，于是报告写着「大量软件无人跟踪」、而实际直链早已自动更新。现拆分为「自动跟踪 · GitHub Releases」与「自动跟踪 · 官方下载源」两行，`没得跟` 由 38 降至 17。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **微信安装包长期停留在旧版**：站内直链指向的 `WeChatSetup.exe` 自 2025 年 9 月起不再更新（仍为 3.x），已改用官方新版地址（4.1.15.13）。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **VLC 下载链接已失效**：3.0.23 的两条链接在新版发布后返回 500，用户点击即下载失败；现改为按版本号模板重建链接（3.0.24）。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **微信老版本（3.2.1）下载链接已失效**：原地址是腾讯 CDN 的带签名地址，签名到期后返回 403；现改用官方 CDN 的免签名同文件地址。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **360 系统急救箱的直链被漏判**：其下载页使用协议相对写法（`//dl.360safe.com/…`），原先仅匹配 `https://`，一直被误判为「没有直链」。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **Geek Uninstaller 的 `github` 字段误填**：原值是一个 Bilibili 视频链接，导致体检将其当作仓库地址反复报错，已删除该字段。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **体检议题改版为固定骨架的报告**：正文重排为「结论 → 一、待人工处理 → 二、本次已自动修复 → 三、不纳入自动跟踪 → 四、本次检查的例外情况 → 附录、本次账目」，四节无论是否为空都会出现；「待人工处理」下新增「处理方式」表与「分档概览」表，措辞统一。议题标题由「软件信息体检 · 待人工确认」改为「软件信息体检报告 · 待人工处理」。（by[@椰汁](https://github.com/c1201y/)）
- 【优化】 希沃品课改用官方产品码入口（`e.seewo.com/download/file?code=seewoPincoTeacher`），替代原先带版本号、随发版即失效的 CDN 地址。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 **回声洞**：设置页新增可展开的「回声洞」，逐条显示群友提交的发言 —— 点一下换下一条，并以逐字方式打出来（交互照 ClassIsland）。字条不进代码：仓库根目录 `回声洞/messages/` 下一条一个 JSON 文件，新增字条只需放文件，页面在构建期自动收集；投稿可在页面内直接提交，无需跳转浏览器。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 **联系方式本地加密**：「提交软件」与「反馈中心」的联系方式改为在本机用 age 公钥加密后再提交，公开的提交记录与复制出的文本中均为密文，仅维护者可用私钥解密查看。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 **回声洞投稿面板被屏幕下沿切掉**：原先面板用绝对定位挂在按钮正下方，页面滚到底时整个面板落到视口之外、只露出一角；现改用主题自带的浮出控件，空间不足时自动翻到按钮上方并按视口夹取，点面板外或按 Esc 收起。（by[@椰汁](https://github.com/c1201y/)）

### 其他内容

- 网站链接1：[电教委员常用软件下载站](https://classsoftwarehub.cn/#/home)
- 网站链接2：[备用站](https://classsoftwarehub.132614.xyz/#/home)
  > 【提示】福建闽北，闽西地区的用户可能会遇上打不开的问题。
- 夸克网盘：[夸克网盘分享](https://pan.quark.cn/s/7cbf21203ad9)
- 投喂作者：[爱发电 · 连接创作者与粉丝的会员制平台](https://ifdian.net/a/TinyNickCSHub)
- Github 主页：[c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub)
- Github 更新文章：[Releases · c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub/releases)
- 智教论坛：[Programmer\_Nick - 智教联盟论坛](https://forum.smart-teach.cn/u/Programmer_Nick)
- 此项目由人类构建。

---

## v2.3.3 - Tangram（20260924PR01）发布！

本次更新新增「反馈中心」页面，收敛「软件信息自动更新」与「提交审核」两条后台通道，首页新增桌面应用版入口，并新增 6 款电教委员常用软件。

### 更新日志

- 【新增】 **反馈中心**（`#/feedback`）：整页仿微软反馈中心，先选类型再填表。类型分「报告问题」「提出建议」两层，「报告问题」下再分「逻辑交互 / 链接失效 / 其他问题」三类。提交时自动拼好 GitHub 议题的标题、正文与标签，登录后可直接发布；入口在底部导航栏，排在「提交软件」之后。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 **无 GitHub 账号也能反馈**：点「复制反馈内容」可取走整理好的文本，自行提交或经 QQ 群反馈。整页不发起任何网络请求，本站无后端，内容不经中转。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 **草稿自动保存**：填写内容实时存在浏览器本地，关闭页面后重新进入仍可恢复。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 **「提交后的处理流程」与「请先查阅已有反馈」**：前者说明提交后的处理环节，后者直接链到公开议题列表，便于先查重。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 反馈中心**已接入全站搜索**：搜「反馈」「报错」「bug」「建议」「链接失效」等词均可命中。（by[@椰汁](https://github.com/c1201y/)）
- 【优化】 反馈类型图标改用**站点自带图片**：原先用系统图标字体，缺少该字体的设备（手机、macOS、Linux）会显示不出来；现图片随包内联，离线单文件版亦可正常呈现。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 **软件信息自动更新收敛为仅跟随 GitHub Releases**：原先并存的第二条通道负责抓取希沃 / 360 / VLC / DiskGenius / GeoGebra 的厂商页面，厂商改版即需调整解析规则，已整体移除。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 **无法跟踪的软件改为逐项登记**：新增登记表，逐一说明各软件无法跟踪的原因（微软商店分发 / 官方固定最新版直链 / 有意归档 / 仅有官网入口 / 网盘分发），由体检议题列出，不再静默消失。（by[@椰汁](https://github.com/c1201y/)）
- 【优化】 **体检议题重排**：待办条目按「人要做哪一件事」分五档，标题改为动词短语，顶部增加导航表；移除旧版残留的「体检状态细分」段落。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 **「本次跳过」**：确认某软件的更新无需跟进时可携带问题指纹标记跳过，上游版本变化后自动重新出现。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 局部体检（`--only`）会**静默清空整份跳过记录**，已复现并修复。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 网络异常不再被误判为「软件有问题」：连接失败与真实 404 原先合并处理，一次断网即会把全部 GitHub 软件报为有误；现单独汇总于「本次未能检查」，并支持改用镜像访问 GitHub API。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 **审核通道新增「覆盖已存在」**：站内已有同名软件时可整份替换，并自动在议题中输出字段差异表与旧版完整 JSON，「批准」行为不变。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 审核议题**重复触发导致的误报**：同一议题连续打两个标签会各派发一次运行，第二次返回「提交文件不存在」，现此情形静默收工。（by[@椰汁](https://github.com/c1201y/)）
- 【修复】 审核议题**翻页漏读**：原先仅读取第一页 100 条，仓库议题累积超过百条后会重复建票，已改为翻取全部。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 工作流显示名改为中文（创建审核议题 / 部署站点 / 审核软件提交）。（by[@椰汁](https://github.com/c1201y/)）
- 【新增】 首页新增**「体验桌面应用版」推广卡**：位于「内置工具 / AI 导航」入口卡片上方，链接至桌面应用版独立仓库的 Release 页面。（by[@TinyNick](https://github.com/Tiny-Nick)）
- 【变更】 **桌面端改由独立仓库维护**（`c1201y/ClassSoftwareHub-Desktop`，WinUI 3 原生应用），本站不再包含其源码与构建流程。（by[@TinyNick](https://github.com/Tiny-Nick)）
- 【新增】 新增 ImageGlass、TranslucentTB、WPS2019、微信老版本、希沃视频展台、海康易教学助手 6 款电教委员常用软件。（by[@椰汁](https://github.com/c1201y/)）
- 【变更】 开源协议由 MIT 变更为 **GPL-3.0**：`LICENSE` 全文替换，`package.json` 与 `package-lock.json` 同步声明 `GPL-3.0-only`。（by[@椰汁](https://github.com/c1201y/)）

### 其他内容

- 网站链接1：[电教委员常用软件下载站](https://classsoftwarehub.cn/#/home)
- 网站链接2：[备用站](https://classsoftwarehub.132614.xyz/#/home)
  > 【提示】福建闽北，闽西地区的用户可能会遇上打不开的问题。
- 夸克网盘：[夸克网盘分享](https://pan.quark.cn/s/7cbf21203ad9)
- 投喂作者：[爱发电 · 连接创作者与粉丝的会员制平台](https://ifdian.net/a/TinyNickCSHub)
- Github 主页：[c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub)
- Github 更新文章：[Releases · c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub/releases)
- 智教论坛：[Programmer\_Nick - 智教联盟论坛](https://forum.smart-teach.cn/u/Programmer_Nick)
- 此项目由人类构建。

---

## v2.3.2 - Tangram（20260919PR01）发布！

本次更新重点打磨「提交软件」「搜索功能」「内置工具」，并新增多款电教委员常用软件

### 更新日志

- 【新增】 全站搜索面板：按 Ctrl + K / Ctrl + F，或直接点标题栏的搜索框即可唤出。输入关键词后结果按类别分组（软件 / 内置工具 / AI 导航 / 页面），软件名、一句话简介、详细介绍、工具说明、站点域名都能匹配。↑ ↓ 选择、Enter 打开、Esc 关闭；AI 导航的站点在新标签页打开，其余站内跳转。关键词留空时列出五个快捷入口。
- 【变更】 「内置工具」页的页内搜索框撤掉，搜索统一到全站搜索。
- 【新增】 GitHub 下载加速：在下载页面点击加速下载可以获得更快速的下载体验。
- 【优化】 面板里写清注意事项：镜像由第三方公益提供，本站只跳转、不中转、不改文件。
- 【优化】 镜像清单逐个实测：完整下载并核对官方哈希值，去掉一个域名失效、会被劫持到广告页的镜像。
- 【优化】 下载项的校验值单独立出来：部分软件原先把 128 位 SHA512 整串写在下载说明后面，先使用单独的卡片呈现，并可以快速复制粘贴。
- 【变更】 提交软件页把「系统限制」列为必填项。
- 【新增】 提交软件页的下载项新增「校验值」输入框（选填）：官方公布的 MD5 / SHA 值可直接粘，带 MD5: 前缀或按字节用冒号 / 空格分隔都能识别，提交前统一成纯十六进制；位数对不上任何一种算法（32 / 40 / 56 / 64 / 96 / 128）会被拦下并提示。
- 【变更】取消网盘下载通道。

### 其他内容

- 网站链接1：[电教委员常用软件下载站](https://classsoftwarehub.132614.xyz/#/home)
- 网站链接2：[classsoftwarehub.xfane.com](https://classsoftwarehub.xfane.com/#/home)
  > 【提示】福建闽北，闽西地区的用户可能会遇上打不开的问题。
- 夸克网盘：[夸克网盘分享](https://pan.quark.cn/s/7cbf21203ad9)
- 投喂作者：[爱发电 · 连接创作者与粉丝的会员制平台](https://ifdian.net/a/TinyNickCSHub)
- Github 主页：[c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub)
- Github 更新文章：[Releases · c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub/releases)
- 智教论坛：[Programmer\_Nick - 智教联盟论坛](https://forum.smart-teach.cn/u/Programmer_Nick)
- 此项目由人类构建。

---

## v2.3.1 - September 18 Incident（20260917PR05）发布！

本次更新新增「系统镜像下载」小工具与「内置工具」页搜索框，首页新增「加入 QQ 群」入口，把「内置工具」全面接入站点的 WinUI 界面组件（观感统一），并移除了首页那个早年用来应对服务器不稳的「下载 HTML」按钮；软件图标的加载也稳了，个别加载不出来的图标不再开天窗；另外补全了**分享卡片与搜索引擎收录** —— 把本站链接发到 QQ 里，终于有标题、简介和缩略图了；同时把网站的**打包方式从「一整个 HTML」改成了「多文件」**，第一次打开只加载当前页面需要的部分，之后再来几乎不用重新下载。

### 更新日志

- **【新增】** 「内置工具 · 实用工具」新增 **系统镜像下载**：收录 Windows 等系统镜像的官方 / 可信第三方下载入口，点一行直接在新标签页打开。（**本站不存储、不中转任何镜像文件，只做跳转**；站点清单在 `src/gallery/tools/系统镜像网站.ts`，可自行增删）
- **【新增】** 首页「下载软件添加模板」按钮**右侧新增「加入 QQ 群」按钮**，和模板按钮排在同一行、靠右，点一下直接跳到 QQ 群。链接与设置页「关于」的 QQ 群入口**共用同一处文字**，改一个地方两处一起变。
- **【新增】** 「内置工具」页新增**搜索框**：输入关键词即时筛选，工具名、说明、分组都能匹配；右侧显示「共 11 个工具 / 找到 N 个工具」，搜不到时会提示换个词。整个筛选在浏览器本地完成，不发任何请求。
- **【新增】** 补全网站的**搜索收录与分享卡片**：现在把本站链接发到 QQ、微信等聊天工具里，会显示站点标题、简介和一张缩略图（不再只显示一个光秃秃的网址）；同时补上了搜索引擎收录所需的站点描述、关键词、站点地图（`sitemap.xml`）与抓取说明（`robots.txt`），并在无 JavaScript 环境下给出可读的站点简介。
- **【新增】** 开通**必应（Bing）搜索引擎收录**：在站点根目录放入必应站长工具的所有权验证文件（`BingSiteAuth.xml`），配合已有的站点地图，让必应也能搜到本站。
- **【变更】** 站点**主域名改为 `classsoftwarehub.us.ci`**：搜索收录、分享卡片、站点地图里写的网址全部统一到它；原来的 `132614.xyz` 与 `xfane.com` **照常能打开**，只是不再当主域名（搜索引擎会把它们的权重归到主域名上）。换域名的原因是必应提交的站点地图要求「网址必须属于本站」，而站点地图里原先写的是旧域名。
- **【变更】** 网站**打包方式从「一整个 HTML」改为「多文件」**：页面不再是一份约 2 MB 的大文件，而是 `index.html` 加一个 `assets/` 文件夹（按页面拆成几十个小文件，文件名带内容指纹）。**第一次打开只下载当前页面真正用到的部分，之后再访问基本不用重新下载**，改某个页面也不会让整站缓存一起失效；顺带把资源引用改成相对路径，于是同一份产物既能挂在网站根目录，也能放进网盘的子文件夹里正常打开。上传到 FTP 与网盘时按原样整目录上传，不做打包压缩。
- **【变更】** 移除首页「⬇ 下载HTML」按钮。这个按钮是最早期为应对服务器不稳定、让用户先把整站另存成离线单文件用的；现在服务器已经稳定，不再需要这个入口。（打包单文件版的能力仍然保留，只用于离线场景：打出来的是一个能双击直接打开的 HTML）
- **【优化】** 「内置工具」里的 10 个工具全面 WinUI 化：文本框 / 数字框 / 下拉框 / 勾选框 / 按钮统一换成站点正在使用的 WinUI 组件，不再出现原生控件「格格不入」的情况。
- **【优化】** 「全屏时钟」：预览区的说明改成更醒目的提示条（「放背景图」和「全屏 / 退出」分开讲），默认字体改为工业风 Bahnschrift。
- **【优化】** 软件图标加载更稳：**13 个原先存放在 GitHub（及其加速服务）上的图标改为网站自带**（下载后压到 64×64，13 个合计仅 19 KB，离线单文件版同样有效），其余图标补上懒加载与防盗链设置；**万一某个图标加载失败，会显示软件名的首字色块**，不再留一个空白框。
- **【修复】** 修复「时间戳转换」的日期 / 时间选择器直接显示 `control.datepicker.month` 这类原始键名的问题（补齐了组件语言包缺失的中英文字条）。

### 其他内容

- 网站链接1：[电教委员常用软件下载站](https://classsoftwarehub.us.ci/#/home)
- 网站链接2：[classsoftwarehub.xfane.com](https://classsoftwarehub.xfane.com/#/home)
  > 【提示】福建闽北，闽西地区的用户可能会遇上打不开的问题。
- 夸克网盘：[夸克网盘分享](https://pan.quark.cn/s/7cbf21203ad9)
- 投喂作者：[爱发电 · 连接创作者与粉丝的会员制平台](https://ifdian.net/a/TinyNickCSHub)
- Github 主页：[c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub)
- Github 更新文章：[Releases · c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub/releases)
- 智教论坛：[Programmer\_Nick - 智教联盟论坛](https://forum.smart-teach.cn/u/Programmer_Nick)
- 此项目由人类构建。

---

## v2.3.0 - September 18 Incident（20260916PR03）发布！

本次更新新增「内置工具」与「AI 导航」两个板块，首页更好逛；重点是**所有新功能都在浏览器本地运行**，不额外占用服务器流量。同时给收录的软件装上了**每周自动体检**（版本、直链、体积自动核对），并新增 3 款电教委员常用软件。

### 更新日志

- **【新增】** 新增「内置工具」板块（导航栏 → 内置工具），收录 10 个开箱即用的小工具：**图片取色 / 颜色转换 · 配色 / 随机抽号 / 课堂计时器 / 全屏时钟 / 文本处理 / 编码 · 哈希 / Markdown 预览 / 二维码生成 / 时间戳转换**。全部在浏览器本地运行，不上传、不联网，服务器只发一个网页。
- **【新增】** 新增「AI 导航」页面：整行式收录 21 个常用国产 AI 网站（DeepSeek、豆包、通义千问、文心一言、Kimi、智谱清言、腾讯元宝、讯飞星火……），点一下直达。站点图标已内联进网页，不依赖第三方图标服务，页面不发出外部请求。
- **【新增】** 首页新增「内置工具」「AI 导航」两个入口卡片（并排各占一半），从首页一键进入。
- **【新增】** 「教学辅助」分类顶部新增 **Awesome IWB** 推荐卡：一键跳转 [Awesome IWB · 交互式白板软件合集](https://aiwb.smart-teach.cn/)，帮老师发现更多一体机 / 白板软件。（文案与网址写在根目录 `文字设置.ts` 的 `home.iwb-card-*`，可自行修改，留空即关闭这张卡）
- **【新增】** 设置页「关于」新增「UI 内核（WinUIonWeb）」链接，向本站所用界面组件库的作者致敬。
- **【新增】** 设置页「关于」与首页欢迎弹窗新增 **QQ 群入口**（点击链接加入群聊【ClassSoftwareHub】）：用着有问题、想推荐软件，直接进群说。
- **【新增】** 提交软件页新增**必填项「联系方式」**（QQ / 微信 / 邮箱都可以）：填好之后，管理员审核时如果需要补充或核对信息，可以直接联系到你，不用在评论区来回问。这个字段**只会出现在审核工单里，不会连同软件信息发布到网站上**。
- **【新增】** 新增 3 款电教委员常用软件：**ClassTools**（班级电脑动态壁纸，显示高考倒计时 / 作业 / 课程表 / 值日生）、**CountBoard**（桌面日程倒计时）、**LingYun-Class-Widgets**（电子桌面课程表）。
- **【新增】** 网站给收录的软件装上了「**自动体检**」：**每周五**自动去 GitHub 核对每个软件的版本号、下载直链和体积，**它能确定的更新会自己改好并直接上线**，不用再人工一个个盯着。
- **【新增】** 体检拿不准的（跨大版本、下载说明里带 SHA512 / SHA256 校验值、上游改了附件文件名、仓库地址有问题、直链失效）会汇总到一个「📦 软件信息体检 · 待人工确认」工单，**每条只有标题、一行「为什么没自动改」和两个勾选框**：改完点一下「已改好 → 重新检测」立刻重跑确认，不想管就点「不用跟进」永久忽略 —— 全程不用打字，全部处理完工单自动关闭。
- **【变更】** 首页「本站目前已收录软件数量」小字由筛选条右侧移到**筛选条正下方**居中显示。
- **【变更】** 3 款软件已更新到上游最新版（由上面的自动体检完成）：**7-Zip 26.03**、**Class Widgets 2 2.0.1.0**、**ICC-CE 1.8.0.6**。
- **【优化】** 「随机抽号」新增**公平性自检**：一键在本机实抽 2 万次并画出分布直方图（附卡方判读），抽号公不公平一眼可辨；同时显示「范围内还剩多少个号没抽过」，并新增一行「本次设置」白话总结（范围 / 抽几个 / 是否不重复），范围填错一眼可见。
- **【优化】** 「全屏时钟」重做：默认黑白并跟随站点深浅色、**双击屏幕退出全屏**、适配触屏（一键全屏 + 防息屏），课堂上直接当大钟用。
- **【优化】** 内置工具页交互细节打磨：下拉选项框在深色模式下不再是白底、哈希值过长时按钮不再被挤成竖排、全屏时钟不再被标题栏压住。


### 其他内容

- 网站链接1：[电教委员常用软件下载站](https://classsoftwarehub.132614.xyz/#/home)
- 网站链接2：[classsoftwarehub.xfane.com](https://classsoftwarehub.xfane.com/#/home)
  > 【提示】福建闽北，闽西地区的用户可能会遇上打不开的问题。
- 夸克网盘：[夸克网盘分享](https://pan.quark.cn/s/7cbf21203ad9)
- 投喂作者：[爱发电 · 连接创作者与粉丝的会员制平台](https://ifdian.net/a/TinyNickCSHub)
- Github 主页：[c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub)
- Github 更新文章：[Releases · c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub/releases)
- 智教论坛：[Programmer_Nick - 智教联盟论坛](https://forum.smart-teach.cn/u/Programmer_Nick)
- 此项目由人类构建。

---

## v2.2.0 - Autumn（20260915PR01）发布！

本次更新重点打磨「提交软件」这条链路，并新增 3 款电教委员常用软件

### 更新日志

- **【新增】** 提交软件页新增「从 GitHub 一键读取」：粘贴仓库地址后点一下，自动读取软件名称、简介、版本号、支持系统、官网，以及 Release 里各平台的安装包，直接填进表单；默认取最新正式版，也可以勾选包含 Beta / Alpha 预发布版本。（by[@椰汁](https://github.com/c1201y/)）
- **【新增】** 提交失败不再白填：部分地区提交时无法访问时提供「重试 / 下载提交文件 / 复制内容 / 去 GitHub 提交」四种兜底方式；已填内容会自动暂存，下次打开页面可以「恢复上次填写」。（by[@椰汁](https://github.com/c1201y/)）
- **【新增】** 接入百度统计（by[@椰汁](https://github.com/c1201y/)）
- **【新增】** 新增 3 款软件：**SecRandom**（公平随机点名 / 抽签）、**SecScore**（班级个人积分管理）、**CheeseSchedule**（奶酪课程表）。（by[@椰汁](https://github.com/c1201y/)）
- **【变更】** 提交接口改为双入口自动降级（加速域名优先、直连兜底），并记住上次可用的入口，提交成功率更高、等待更短。（by[@椰汁](https://github.com/c1201y/)）
- **【修复】** 修复国内部分网络下，提交页「一键读取」与「提交」报 `Failed to fetch` 的问题：GitHub 读取改走本站代理并支持多镜像回退，提交接口换用国内可达的域名。（by[@椰汁](https://github.com/c1201y/)）
- **【修复】** 修复访问量统计偶发不计数、重复计数，以及「来源 / 热门页面」统计不准确的问题；统计接口换用国内可达的域名。（by[@椰汁](https://github.com/c1201y/)）
- **【优化】** 审核通过后自动重新构建并部署——此前会出现「提交已审核通过，但线上页面没有更新」的情况，需要人工手动触发。（by[@椰汁](https://github.com/c1201y/)）
- **【优化】** 支持批量审核：一次勾选多个提交依次处理，不会再因为并发冲突而丢失审核结果。（by[@椰汁](https://github.com/c1201y/)）
- **【优化】** 部署流程改为只构建一次，构建更快（by[@椰汁](https://github.com/c1201y/)）
- 认真学习了宾语从句awa

### 其他内容

- 网站链接1：[电教委员常用软件下载站](https://classsoftwarehub.132614.xyz/#/home)
- 网站链接2：[classsoftwarehub.xfane.com](https://classsoftwarehub.xfane.com/#/home)
  > 【提示】福建闽北，闽西地区的用户可能会遇上打不开的问题。
- 夸克网盘：[夸克网盘分享](https://pan.quark.cn/s/7cbf21203ad9)
- 投喂作者：[爱发电 · 连接创作者与粉丝的会员制平台](https://ifdian.net/a/TinyNickCSHub)
- Github 主页：[c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub)
- Github 更新文章：[Releases · c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub/releases)
- 智教论坛：[Programmer_Nick - 智教联盟论坛](https://forum.smart-teach.cn/u/Programmer_Nick)
- 此项目由人类构建。

---

## v2.1.0 - Autumn（20260913PR01）发布！

在此版本我们优化了 v2.0.0 中的一些内容，增加更多的内容，请及时更新。

### 更新日志

- **【新增】** 添加快捷添加软件页面。现在用户可以打开添加软件页面，快速填写相关配置信息，点击提交。提交后相关信息会发送至 Github 后台，开发者会进行相关的整理审核，或许会在较快的时间内通过添加请求。此举大大优化了用户添加软件的流程，使软件添加变得更加透明便捷，普通用户也可以添加自己喜欢的软件！
- **【新增】** 设置页「关于 → 鸣谢」下方新增独立板块：接入不蒜子（busuanzi）统计站点总访问量（PV）与访客数（UV），文字跟随主题（深白/浅黑）。
- **【新增】** 同板块新增「站点稳定运行时长」：自 2026-08-29 起算，精确到秒，纯前端无外部依赖。
- **【变更】** 优化了首页下载本网站的按钮定位，过去下载需要自己手动构建，现在可以直接下载 Html 文件，大大降低了普通用户上手门槛，现在可以在网络通畅的时候下载，方便在网站服务器连接不稳定时使用。
- **【修复】** 本次更新修复了在导航栏压缩的情况下，二级菜单乱码的问题。
- **【修复】** 本次更新修复了软件详情页卡片排版凸出问题。

### 其他内容

- 从此版本开始，网站的功能开发交由 **Bilibili @椰汁cyan（c1201y）** 继续
- 网站链接1：[电教委员常用软件下载站](https://classsoftwarehub.132614.xyz/#/home)
- 网站链接2：[classsoftwarehub.xfane.com](https://classsoftwarehub.xfane.com/#/home)
- 百度网盘：[ClassSoftwareHub_免费高速下载|百度网盘-分享无限制](https://pan.baidu.com/s/5VtRdP-qapQgDM-72ESEKpw)
  > 【提示】福建闽北，闽西地区的用户可能会遇上打不开的问题。
- 夸克网盘：[夸克网盘分享](https://pan.quark.cn/s/7cbf21203ad9)
  > (夸克网盘使用手机浏览器可以免登录下载，电脑端用户可以使用浏览器的开发者功能 F12，然后 Ctrl + Shift + M 切换设备仿真，在“维度”区域任选一款手机机型，刷新网页后便可访问夸手机版下载页面，免登录下载。)
- 投喂作者：[爱发电 · 连接创作者与粉丝的会员制平台](https://ifdian.net/a/TinyNickCSHub)
- Github 主页：[c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub)
- Github 更新文章：[Releases · c1201y/ClassSoftwareHub](https://github.com/c1201y/ClassSoftwareHub/releases)
- 智教论坛：[Programmer_Nick - 智教联盟论坛](https://forum.smart-teach.cn/u/Programmer_Nick)
- 此项目由人类构建。

---

## v2.0.0 - Autumn（2026-09-11）

- 站点基础框架与软件数据上线（详见 `文字设置.ts` 中的版本说明）。
