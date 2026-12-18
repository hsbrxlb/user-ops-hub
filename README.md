# 海外用户运营 Hub

线上：<https://hsbrxlb.github.io/user-ops-hub/>

## 推送前的本机检查 · Local release checks

```sh
git config --local core.hooksPath .githooks
scripts/qa-local.sh
```

推送前在本机跑这个入口，全过才推；没过就改了再跑。The pre-push hook tests the outgoing commit. For an API release, run `scripts/qa-local.sh BASE TIP` against the actual remote parent and the exact commit to publish. After a rebase, test the new commit.

The copy checker and its adjacent allowlist come from the local QA installation. If the checkout lacks `scripts/check-artifact-copy.py`, set `git config --local hub.copyGate /absolute/path/to/check-artifact-copy.py`. Stage reader-facing edits before checking their copy. Run `node scripts/build-nav.js` after navigation edits and `node scripts/build-mascot-page.js` after changing its inputs. Commit the generated HTML. Pages packages the committed files with `scripts/build-public.sh`, uploads the artifact and deploys it.

Hub 按部门任务线汇集项目进展、上下文与下载资产，通过 GitHub Pages 公开访问。

研究、分析、内容生成、方案和文件制作继续由本地 Codex 与现有本地工具完成。Hub页面不调用AI、不提供在线编辑，也不保存完整私有工作数据。OEDRO公开问题由本机Codex自动任务每天检查，GitHub Actions只在收到代码推送后发布网页。

## 当前发布入口

- `context.html` 保留旧链接并跳转首页。品牌、产品、权限申请、画风和工作流程按主题并入相应页面；首页提供首次阅读入口。
- `content-guides.html` 连接两个 Content Guide、两份排期表与品牌资料 Drive 文件夹。总文件夹按 OEDRO、Cozeware 分组，页面品牌资料入口使用文件夹链接。
- `content-review.html` 提供现行内容过审标准，`skills.html` 收录 10 份公开版 Markdown 技能，支持阅读、复制和下载。多种绘画风格 `comics-gallery.html` 按品牌展示成品，可筛选并打开大图。
- `freshflow.html`、`loyalty.html`、`repurchase.html` 分别展示新风机、积分方案与复购办法。
- `customer-analytics.html` 只加载聚合统计，`#outreach` 直接选择首批触达样本。`first-outreach-users.html` 是转到聚合统计的兼容入口。
- 逐客户原数据保留在公开工作区以外。重新聚合时给 `scripts/build-customer-analytics.py --input` 传入私有原件；本地用 `HUB_PRIVATE_OUTREACH_SOURCE` 执行源数据对账，本机核公开聚合一致性与明细排除。
- 页面均设 `noindex,nofollow,noarchive`；构建同时发布项目内 `robots.txt`。GitHub Pages 子路径的 robots 文件受源站根规则约束。

## 当前页面

- 侧栏「调研」分组：`survey-index.html`（调研总览）加每份调研一页（`survey-tonneau.html` 皮卡后高盖需求问卷、`survey-order.html` 下单全流程体验问卷、`survey-lamp.html` OEDRO Discord 小范围投票），样式 `survey-report.css`。以后每做一份用户调研，都在这个分组加一页，写清先说结论、怎么设计的、做了哪些功课、结果、现状和下一步，并更新总览页的三份对照表。新增页面要同时改 `data/content.json`、首页目录、`scripts/test-hub-navigation.js` 的顺序、`app.js` 的 `staticContentPage`，再跑 `node scripts/build-nav.js`。页面里不写同事名字、内部备注和本机路径。

- `competitor-experience.html`：汽配竞品体验报告；2026-10-27实测及10-30补测、邮件观察至11-02；六封营销或弃购邮件全文及验证码元数据按北京时间整理，五个品牌按实际覆盖区分，27张安全网页截图含35个面板。原始报告保持私有，网页不包含内部KPI、排期或私密邮件链接。

- `newsletter.html`：The Glovebox Newsletter，完整首期邮件、桌面／手机预览及逐段中英对照。沿用已选浅色刊物与摄影，正文涵盖冷天胎压变化、车辆标签、检查步骤及系统故障判断。Hub 默认不展示准备中、待发送、已发送或归档等流程状态，只有用户明确要求时才添加。
- `ugc-activity.html`：Garage Stories 投稿条件、独立奖励规则、活动与帮助入口、完整英文邮件桌面／手机预览及中文对照。

- `customer-analytics.html`：切换全体客户与首批触达样本，查看购买次数、历史累计订单金额分布和邮件订阅状态；首批另有订阅与购买交叉、名单来源重叠。图表可点选查看人数和占比，分母随范围切换。新增 JSON 只含聚合人数，不含客户明细或财务总额；样本不能外推全体，无日期字段不展示趋势。

- `first-outreach.html` / `first-outreach-users.html`：近期访问与累计高消费客户的筛选说明、合并去重名单和分类分页；首批触达页保留筛选与聚合人数；旧名单页转到聚合统计。发布前运行 `node scripts/check-outreach-users.js` 核对公开目录不含逐客户数据。

- `products.html`、`products-cozeware.html`：两品牌产品知识库，按分类浏览商品，带「更新于」日期、和上一版的变化清单、售后政策官网原文与各页原句对照，可下载品牌总稿（MD）。`data/products/`、`data/cozeware-products/`、`data/product-library/` 由本机脚本每天核对两个官网、有变化时生成并推送，不手改。
- `ai-dev*.html`：侧栏「AI 开发成果」，成果一览（`ai-dev.html`，可投屏：运转方式、各项成果的做法、结果和复用，数字标日期；样式 `ai-dev-overview.css`，配图 `assets/ai-dev/ov-*.webp`）加演示页（访谈问卷回放、Discord 机器人对话回放、内容站样站、官网 Blog、翻页书、工作灯问卷、全网讨论、推送检查回放）；演示页样式 `ai-dev.css`，交互 `ai-dev.js`。页面加 `?embed=1` 时隐藏侧栏，供演示框嵌入。
- `fakesite/`：独立品牌内容站样站，通过独立网址打开；包含 Blog、12篇有来源的完整指南及34条可搜索FAQ。采用独立的阅读版式，不套Hub外壳。公开演示禁止索引，不接购物或公司正式发布。
- `fakesite/admin/index.html`：与顾客页面分开的员工内容演示；富文本、图片、文章与FAQ、草稿审核、发布快照、撤回、版本记录及备份导入导出均在浏览器内操作。角色切换仅为演示，不是登录或生产权限。公司身份、共享数据/图片存储及发布接口尚未连接。旧`fakesite/editor.html`转入该独立工作台，顾客导航不提供后台入口。
- 样站检查：`node scripts/check-fakesite.js`；本机同时检查源码和最终 Pages 文件。公开目录只包含运行所需网页、脚本、字体和图片，没有研究原件或本地运行记录。

- `index.html`：首页介绍品牌、日常工作与首次阅读顺序，按社媒内容、品牌与产品、社区与邮件、会员与复购、活动系列、用户与市场研究进入各页。
- `campaigns.html`：年末活动系列总览，包含两品牌各四轮草案、排期和预算；旧草稿网址重定向至对应的新入口。
- `research.html`：统一的“AI问卷”，完整界面预览与“开始AI调研问卷”入口。`light-research.html` 保留为同内容兼容入口；独立应用源码位于 `apps/light-research`。
- `user-voice.html`：全网讨论，加载 `data/fullweb/` 分块数据，可按品牌、来源、话题、内容类型和日期筛选，支持全文搜索，每条链接回原网址。“我们怎么接的”读 `data/fullweb/actions.json`（本机 `~/AI/scripts/fullweb_mentions.py export-hub` 从处理账本导出，每日合并不会覆盖）：账本里的 zh（对方说了什么）、q 和 qz（一小句原话和中文意思）、pub（我们怎么接的）、hl（这周值得看的短句）都是人话，页面原样显示；顶部先讲这一周最值得看的几件事。
- `first-outreach.html`：首批触达用户，展示筛选区间、分层与试发建议；人数链接进入 `first-outreach-users.html`，查看合并后 5,232 人的聚合统计。
- 历史上本批打码名单曾获准发布。2026-11-17 改版按最新隐私要求撤下逐客户记录，当前站点展示聚合统计。
- `discord-invite-plan.html`：邀请加入Discord活动方案，展示待审批的优惠、申领流程、额度与发送批次；未启动，不代表已经发券或发信。两页检查为 `node scripts/check-outreach-pages.js`，已接入源码及最终发布目录的校验。
- `content-studio.html`：图文制作、过审、排期及提交开发需求的实用步骤。
- `social-brand.html`：社媒品牌升级讨论方案，产品与购买信息、车主交流内容与平台分工。
- `merch-plan.html`：OEDRO 周边，含四张概念图和产品优先级；周边覆盖日常使用、赠送、购买和活动参与。
- 两页使用 `brand-plan.css`，正文为静态 HTML，共用 `data/content.json` 导航；验证：`node scripts/check-brand-plans.js`。更新不能把企划改写成已经执行的运营结果。

- `flipbooks.html`：Flip Book Demo（翻页书），进入 Brand Story 与 Car Owner Survey
- `mascot.html`：展示公牛布诺与随行的救援板小伙伴，包含五张角色图与两张社媒、周边场景图；六类应用示意、角色表达与数字素材下载分别有锚点。`data/mascot-kit.json`只收公开安全内容，素材路径和哈希由`check-mascot-page.js`核对；内部确认与厂家材料不进入公开包。
- `mascot-workflow.html` 跳转 `mascot.html#design-workflow`；Bruno 页合并角色迭代、应用与素材、设计技能，设计说明可从可复用Skills打开。
- [Discord 活跃度](discord-activity.html) 比较两品牌近两周的发言人数、成员互回、提问和回复。数据来自本机定时更新的 discord-activity.json，仅发布合计数，账号归属在本机维护。
- 侧栏包含 Discord 频道设计和品牌口吻，沿用对应的 `topic.html?slug=...` 网址。邀请活动归社区与邮件，首批触达归用户与市场研究。
- Discord 配置位于频道结构下方；没有实际用途证据的机器人与空配置区不显示。品牌表达页包含品牌名大小写建议和六个双语场景示例，示例不代表已发送消息。
- 原“公开信号与用户关系”网址兼容跳转至讨论卡片；页面已移除通用处理流程说明，旧 `#feedback-method` 链接仍可打开。
- `research-library.html`、`sites-systems.html`、`playbook.html` 已退出导航，只保留旧网址的定向跳转。
- 侧栏只在 `data/content.json` 定义一次：子页写 `parent`，紧跟在父页之后，只分一级。改完运行 `node scripts/build-nav.js`，把同一份侧栏写进每个页面（无脚本也能导航），本机用 `--check` 核对。侧栏记住滚动位置（本标签页）和展开的分组（本浏览器），当前页所在分组自动展开。

`content-studio.html` 为只读流程介绍页，与独立样稿页复用 `data/content-pipeline-tests.json` 的当前作品数据，分别渲染概览与完整样稿；页面不触发生成或发布，不提供表单、登录或数据库。

维护记录：2026年9月9日创意样稿由现有 Skills 与总控整合完成；完整自动内容包校验尚未通过，Hub 展示验收不代表整套工作流通过。

`flipbooks.html` 是两本书的统一入口。书内左上角返回该页面；Car Owner Survey 的回答保存在访问者当前浏览器。

两本书使用已修复的软页引擎：末页保持柔软且不自动退出，拖回起点可取消，保存回答立即更新。独立翻页源项目的重建顺序：核对 `scripts/flipbook-baseline-sha256.json`，依次应用 `scripts/flipbook-source.patch` 与 `scripts/flipbook-integration.patch`，运行 `npm run build`；只把构建产物同步到 `experiences/flipbooks`。这些补丁不作为网页资源发布。不要从未打补丁的旧源项目覆盖当前构建。

“问题与反馈”同时读取两份用途不同的数据：

- `data/demand-radar.json`：本机Codex每天生成的公开问题线索，保存受控分类、来源链接、处理原因和下一步。作者、完整原话、内部草稿和产品Fact ID不会进入公开文件。
- `data/user-voice.json`：人工确认后的重复问题、FAQ、研究、内容和产品行动汇总。

## 吉祥物页加载

`mascot.html` 的导航、完整正文及首屏样式在本机从现有 JSON、渲染器和三份 CSS 生成，打开页面无需等待数据请求，关闭 JavaScript 也能阅读。修改导航或吉祥物数据后，运行 `node scripts/build-mascot-page.js` 并提交生成的 HTML。`node scripts/build-mascot-page.js --check` 检查同步情况。

未预生成的页面仍有 12 秒请求超时与局部重试。首屏优先加载两张角色图，其他图片按需加载。七张展示图提供 768px 与原尺寸 AVIF 预览，WebP 与原图链接保留；固定背景使用同画面 AVIF 并保留 PNG 回退。图片修改后，在支持 AVIF 的 Pillow 环境运行 `python3 scripts/build-mascot-previews.py`，再重建 HTML。提交的 `assets/mascot-evolution/preview-manifest.json` 保存原图与变体散列和尺寸，本机检查同步与完整性，不在线调用图片服务。回归检查：`node scripts/test-mascot-loading.js`。

## 本地预览

```bash
python3 -m http.server 4173
```

打开`http://127.0.0.1:4173/`。

首页保留在根路径，不跳转到单个专题。2026-10-23 按用户要求恢复工作台入口，沿用既有视觉与页面；不恢复旧“当前进展”看板或编写未经核实的成果摘要。

## 重要工作完成后的更新

正式提交前运行：

```bash
node scripts/test-hub-navigation.js
node scripts/test-user-voice-render.js
python3 scripts/test-customer-analytics.py
node scripts/check-public-pages.js
node scripts/check-public-user-voice.js
node scripts/test-public-user-voice-check.js
node scripts/check-products.js
node scripts/check-product-library.js
```

本地预览确认后提交并推送，GitHub Actions会自动发布。

用户数据分析更新时，将已核实的后台计数作为 `--snapshot` 输入运行 `scripts/build-customer-analytics.py`，首批样本从既有 `data/outreach-users.json` 聚合。省略 `--snapshot` 会生成待补数据状态，不能覆盖已核实的全体快照。`test-customer-analytics.py` 只读取并核对已发布聚合，不重写数据；本机同时检查源码和最终产物中的聚合文件。

## 成果展示

每项成果至少记录日期、项目、类型、说明、用途、状态和关联工作。

成果可以只有公开安全摘要。有适合公开的图片、PDF或视频时，可作为静态文件放入`assets`并提供查看或下载入口；没有必要为了下载文件引入后端。

## 公开边界

公开仓库和页面不包含：

- 用户个人信息、账号和完整原始记录；
- 密码、密钥、Cookie或其他凭据；
- 公司敏感数据和未公开商业资料；
- 未批准承诺、假进展和未经核实的结果；
- 本机路径和完整私有数据库。

不适合公开的成果只记录安全摘要，完整材料继续留在本地知识库或项目目录。

## 当前架构决定

当前继续使用静态 HTML、CSS、JavaScript、JSON、GitHub仓库和GitHub Pages。不接Supabase、Firebase、Cloudflare数据库、登录系统或AI API。

公开问题检查由本机Codex自动任务每天北京时间09:17运行。Codex调用固定版本的私有OEDRO扫描代码，使用Tavily、YouTube和Bluesky只读接口。公开安全的完整快照、查询游标和去重状态会先写入本机耐久outbox；Hub工作区有其他改动时仍继续扫描，只延迟公开发布。发布使用独立临时Git工作区，并且只允许提交`data/demand-radar.json`和`.github/demand-radar-state.json`。扫描临时目录、SQLite、原始批次和日志不会进入Git。GitHub Actions不再定时扫描，负责发布 Pages。

YouTube检查每天执行8组固定查询，每组最多查看3个视频、每个视频最多20条顶层评论，并接收接口直接附带的回复。页面公开本轮视频、评论、回复和不可读取视频的请求结果数；作者和完整原文不会公开。不同查询可能产生重复结果。这扩大了免费官方API的覆盖，但不等于能搜索YouTube全站所有评论或全部回复。

Bluesky检查每天通过现有Tavily免费额度运行1组限定`bsky.app`的`OEDRO`品牌查询。官方AppView在本机可匿名读取，但GitHub云端出口连续返回403，因此未作为生产来源。新增查询约增加30 credits/月，当前Tavily总量约510 credits/月，仍低于1000免费额度；页面只公开聚合数量和通过固定门槛的原帖链接。

此前的ChatGPT Work云任务和GitHub定时扫描已经停用。当前只保留本机Codex每日任务这一条扫描路线；GitHub仓库与Pages继续作为公开代码和网页托管位置。

需要重新评估后端的情况包括：网页直接编辑并永久保存、多人同时协作、不同用户权限，或私密业务数据必须在线存储。

## 设计与发布检查

Hub 的设计规则见 design.md。暖米白背景 assets/hub-light.webp 由共享 theme.css 引用。

980px 以下导航收起、表格采用键值行，手机菜单支持触摸、Tab 和 Escape，并恢复原焦点。导航打开时隐藏后方正文以避免文字重影，底图保持可见。数据加载失败可重试；空项目列表明确提示，而不是留下空白。

页面或可见文案变更还需运行：

```bash
node scripts/check-anti-slop.js
node scripts/check-email-templates.js
```

## Light Research

侧边栏的“AI问卷”进入 `research.html`，可打开云端真实 AI 访谈（https://oedro-light-research.onrender.com/）。GitHub Pages 发布的是入口和界面预览，不执行模型调用。完整 Next.js 应用位于 `apps/light-research`，由 Render 免费 Web Service 运行，回答与访谈进度保存于 Neon 免费 PostgreSQL；模型凭据只配置在服务端。它不进入 Pages 静态发布目录，也不依赖本机开机。

当前版本使用 Hawthorne 字体。参见应用目录的 README 获取启动和验证命令。

## 产品资料分享页

`product-library.html` 是供同事直接浏览的独立入口，复用产品图片、分类、详情与 `data/products` 数据，不加载 Hub 导航或工作计划。它仍是公开静态页面，独立入口不构成访问控制。

“下载当前筛选的完整资料”在浏览器本地生成当前分类、品牌及资料状态筛选下的全部记录，包含所有分页，供 AI 读取；价格库存是更新当天的快照。无上传或模型调用。验证：`node scripts/check-product-library.js` 和 `node scripts/check-products.js`。

Cozeware Post Schedule（`team-src/feed-cozeware.html`）里的 FreshFlow 帖子每次更新后都从 Cozeware Content Plan 的 Schedule 表读取 Date（B）、Post ID（E）及 Link（T）。保留每条标有 `freshflow` 用途的帖子的对应行，空链接写空值，链接单元格优先取实际超链接。把这些行转换成含 `day`、`id`、`url` 的 JSON 数组（`day` 用 `YYYY-MM-DD`），通过标准输入交给 `node scripts/update-freshflow-schedule-links.js`，再检查提交差异。脚本按 ID 和日期匹配，只在有网址的卡片下显示链接，旧链接清空后也会移除。

## 发帖团队专页 · Posting-team pages

`scripts/build-team-pages.py`（由 `scripts/build-public.sh` 调用）在构建时把 `team-src/feed-oedro.html`、`team-src/feed-cozeware.html` 复制成不带侧栏和 Hub 链接的隐藏页，路径写在 `team-pages.json`（随机、固定不变）。这两页由排期页自动生成，禁止手改；给团队的链接就是这两个 URL，不要给 Hub 首页。路径不进 robots、不进任何 Hub 页面。
