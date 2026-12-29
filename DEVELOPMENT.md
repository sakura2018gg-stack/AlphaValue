**2.2 开发版** · [更新调度、安装、数据限制和实测](OPERATIONS22.md)。下方 2.0 / 2.1 记录保留供对照。

# 开发与数据维护

## 架构与发布

沿用无框架 PWA 和 Node CommonJS。app.html 包含已有的四页、详情、行情导入、富途本地目录连接和九维评分。build.cjs 注入 quotes.cjs 的解析器、design.css、icons.json、analytics.js、terminal.js。refresh.cjs 从腾讯和旧资讯链路更新，再由 research.cjs、pipeline.cjs、filings.cjs、archive.cjs 完成估值、财报校验和历史快照。build.cjs 也可直接重建已验证的数据包，避免新闻任务触发评分归档。publish.cjs 将应用和 data、vendor 拷入 public，并从已嵌入的同一份快照生成 latest.json。生产构建应使用干净的发布目录。

不变更原有 schema 2、个人账户及自选键。行情档案 version 1.2.1 保留作为原模型口径，前端 manifest 与 release 为 2.0.0。新增浏览器键 av:dark、av:intl，Cache Storage 使用 av-v2-data。原有持仓仍由本机导入。日常更新不会将本机持仓传给服务器。恢复历史时优先备份整个 imports 和 data，核对交易日、币种和历史行数，避免把旧包覆盖为最新。已有历史完整的本地 imports 可按证券和记录日期合并，同日已保存的记录优先保留。

## 数据与调度

| 模块 | 来源与口径 | 时间及失败行为 |
|---|---|---|
| 基础报价 | qt.gtimg.cn 批量接口、用户已连接的富途快照 | 保留原有北京时间 16:37 工作流与浏览器同步。使用 quote.date 或 updated，禁止以构建时间代替行情时间 |
| 全球财经 | [美联储 RSS](https://www.federalreserve.gov/feeds/press_all.xml)、[CNBC RSS](https://www.cnbc.com/id/100003114/device/rss/rss.html) | 北京 00、03、06、09、12、15、18、21 时。抓取 RSS 及符合白名单的 FOMC 声明。按 URL 去跟踪参数，同类 24 小时内标题词项重合占较大集合至少 78% 时聚合。最多保留 120 组、60 天。首页显示近 24 小时最多 10 组 |
| 市场情绪 | [Cboe VIX 日线公开镜像](https://github.com/datasets/finance-vix) | 北京 07:30，保留 800 个交易日。产品解释阈值 12、20、30、40。自建 AV 情绪为过去 252 个交易日内 VIX 高于当日的比例乘百，分界 20、40、60、80。两者同源。无 CNN 官方值 |
| 日线 | push2his.eastmoney.com/api/qt/stock/kline/get，klt=101、fqt=0，首批最多 1500 根，后续回查 7 个自然日并按日期更新 | 美股北京 07:30，沪深港 17:00。按纽约或上海当地 17 时截断。另用腾讯收盘快照积累独立序列，分开使用，避免成交量口径混用。无交易则沿用上个日期 |
| 财报 | bootstrap.json 中东方财富 API，扩展至 48 期。可选 [SEC Company Facts](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) | 跟随市场日更，保留采集、财期和已知披露日期。SEC 限已映射发行人和美元 US GAAP，按科目保留 accession 和 filed。显示最新修订值，禁止用于历史时点回测 |
| 机构 | 经许可公开 JSON 或单证券导入 | 北京 07:30 对接可选来源。按原始评级和独立目标价展示，缺失留空。不会反推机构或折算 ADR |
| 估值与治理 | 原 evidence.json、leadership.json、cn.json、原始模型和公告来源 | 沿用原模型时效与分位说明。历史月末收盘截止 2026-11，更新研究快照时须同步修改 monthlyView 和 app.html 的月份锚点 |

GitHub Actions 采用 UTC cron，推送 main 或手动触发执行完整构建。新闻/分市场任务下载已发布 latest.json 验证后重建，不额外归档。GitHub 定时运行可能延迟，源数据延迟或节假日以实际返回日期为准。Actions cache 保存 data 和 .cache，受配额和回收策略限制，不能替代长期备份。恢复缓存缺失时全量补抓，逐日积累序列可能不完整。定期备份已发布数据。工作流依赖项目原有 Pages 地址，迁移仓库须同时修改 pages.yml、pipeline.cjs 和应用内相关链接。

本地按需运行 README 的命令或使用系统任务计划，工作目录为仓库根目录。定时分别执行 node market.cjs news、us、asia，对应完成后执行 node publish.cjs。首次运行或离线后可执行 node market.cjs all。各任务须串行，共用 .cache/body。程序不驻留，未安装系统计划。关闭页面不影响已启用的服务端工作流。

## 授权数据

- AV_SEC_CONTACT 可选，填 SEC 要求的真实联系邮箱，在 GitHub Actions Secrets 中配置。默认关闭，不需要 SEC API Key。
- AV_RATINGS_URL 可选，GitHub Actions Variables，须为有权分发、不带登录信息或密钥参数的 HTTPS JSON 数组地址。接口须返回完整公开研报记录，避免增量片段替代历史。没有适用授权时不设置。原始字段会进入静态输出，禁止包含任何秘密。
- 本地可将有权使用的研究文件放在 private/证券代码.json，再运行 node market.cjs 证券代码。仅在本地读入，结果会写入 data 和 public，删除输入不会自动撤回输出。不要公开分发受限资料。根字段 symbol、currency 必须对应证券，沪深 CNY、香港 HKD、美国 USD，港股五位、A 股六位。附加字段如下。

| 字段 | 约束 |
|---|---|
| ratings | 与在线接口相同的记录数组。每条含 symbol、currency、firm、date、target、url、sameBasis，可选 firmId、analyst、rating、action、category、previous、horizon、note |
| sameBasis | 仅在证券类别、拆合股、ADR 比例和货币已核对时填 true。跨市场不得直接换算。category 仅使用可核实的买入、持有、卖出分类。firmId 用于统一机构别名 |
| source、session、basis | 价格数据要求 HTTPS 来源、regular 正常时段和 raw 未复权口径 |
| bars | 日线数组，time 为 YYYY-MM-DD，open、high、low、close、volume 均为数值。按日期排序后独立使用，不拼接不同来源 |
| intraday、date | time 为 Unix 秒、value 为正价格，严格递增且属于交易所当地同一天，date 为该日。仅导入已核对为常规交易时段的序列，用户主动点击 1D 才加载 |

## 计算与解释

- 本地周线从周一开始，月线按自然月，取首开、最高、最低、末收、量和，末根可能尚未结束。MA 周期 5、10、20、50、60、120、200、250，样本不足为空。MA20、60、250 分别比较短中长趋势。
- EMA 按首收盘价起算，平滑系数 2/(N+1)。DIF 为 EMA12 减 EMA26，第 26 根开始。DEA 从首个 DIF 递推 EMA9，第 34 根显示。柱为 2 × (DIF − DEA)。背离只用已确认拐点，详见 analytics.js 的 divergence。
- BOLL 为 MA20 ± 两倍总体标准差，带宽为上下轨差除中轨，%B 为收盘减下轨后除轨宽。触轨不单独给买卖信号。
- ATR14 取最近 14 根真实波幅均值。最近 250 根中选取左右各两根确认的高低点，加入 MA20/60/120/250、布林上下轨、量比超过 1.5 的前 20 根区间突破收盘价。按价格聚类，跨度上限 0.9 ATR，均价上下各 0.45 ATR。每侧按距离取最多三个互不重叠区域。触及至少间隔三根，三次且两类证据时标记多重验证。收盘穿越外沿触发失效复核。趋势虚线使用 20 根收盘最小二乘拟合。情景不含预测概率。
- 机构统计以自然日 90、180、365 天为窗口，同机构只用最新合格记录。目标空间等于目标价除以行情价减一。30 和 90 天显示最新样本中可比的调整数。少于三家提示样本不足。
- 财年为 350 至 380 天，独立季度为 75 至 105 天，其他为累计。TTM 仅相加四个连续、同币种单季营收和归母净利润，缺季不推算。FCF 为经营现金流减购建固定资产支出。同比非正基期或跨零不展示误导性增速。五年营收复合增长要求两端相隔约五年且均为正。
- 技术指标、新闻、机构及 AV 情绪不传入 evaluate。原评分中已有的政策、宏观来源保持原有逻辑。

## 验证与排障

用 node test.cjs 和 node qa/test.cjs 验证原模型、行情校验、时区、指标、报表及事件合并。浏览器脚本依赖 Python Playwright 与 /usr/bin/chromium。分别在回环端口 8830、8831、8832 服务静态目录，运行 python qa/browser.py after、python qa/interactions.py 历史CSV路径、python qa/offline.py。交互脚本需要本机 data 中的已采集腾讯快照，历史 CSV 来自 [Plotly AAPL 数据](https://github.com/plotly/datasets/blob/master/finance-charts-apple.csv)，仅测试使用。

更新异常先查设置中的按来源诊断、data/market.json、个股 failed 与 finFailed、工作流日志及源日期。新脚本通过 curl 压缩、ETag、TTL、请求合并、上限三次退避和节流降低请求量。错误下载量不计入成功响应字节。403 不绕过。仅在确认缓存损坏且做好备份后重建。图表使用 TradingView Lightweight Charts 4.2.3，图标取自 Lucide Static 1.96.0，许可证在 vendor。

## 2.3 长期开发与复盘记录

决策与权限以根 AGENTS.md 为准。以下保留用户提供的分批范围，后续批次必须单独启动。已否决本轮增加第二套调度、付费定时模型、重复行情请求及新导航，现有任务、缓存和设置入口足够。热力图、自由布局、额外主题、独立页面因暂无明确决策收益而暂缓。

| 范围 | 核查结果 |
|---|---|
| 2.0 | 已实现四页、研究、估值、技术图、财报、评级窗口、情绪及新闻。部分实现日线和公告覆盖，真实机构数据受授权限制，CNN 未接入。 |
| 2.1 | 已实现统一组件、配色、减少动效、移动布局。既有七宽度回归记录可查，本批复测 390px。 |
| 2.2 | 已实现本机任务、报价共享、消息过滤、缓存、失败恢复、管理页及 Pages 小时配置。部分实现行情时段、行业关联及多源核实。未实现真实延长盘和完整语义分析。Windows 登录、VPN、长期稳定和云端连续小时执行未验证。 |
| 2.3 | 复用 service.cjs、live.cjs、原 evaluate 和本机 JSON。新增 review.cjs，管理页复用现有状态轮询。无新导航、外部请求、AI 或系统任务。 |

北京时间每日 09:00 后首次循环执行，周日同轮汇总，月首周日合并模型样本与重复检查。主进程关闭时不执行，错过整天不伪造报告。手动从仓库运行 node review.cjs，按日期只写一次，读取 private/reviews。周报统计版本、失败、异常天数、采样下载量、本机可选 private/feedback.json 数组条数。每日统计为采样当时累计，重复完成可能包含手动执行。月报仅统计判断覆盖和新闻重复，收益验证与功能语义复核待有证据后人工进行。无自动模型任务。设置 → 数据更新管理可查摘要。暂停、停止和恢复见 OPERATIONS22.md。停止后另存 private，切回 checkpoint-pre23 并重建即可回滚，保留快照目录。

持仓与手动自选在交易所收盘二次校准时记录 private/baselines/交易日/市场-代码。只接受交易日一致且时间达到收盘的原始报价。按输入摘要去重，修订另存，保留最初判断。共享内容寻址文件保存基础包及评分代码，逐条保存原报价、接收时间、截止时间、权重、风险和缺项。收盘附近报价不保证交易所最终确认，已有同日有效未复权日线才记录交叉核对。没有日线时 official 为空，不能据此宣称正式收盘已核实。新增维护是本机存储随修订增长，需备份 private/baselines 与 reviews。沪深日历仍需延长。

2026-12-29 实测 META 源时间及 390px 页面均为北京时间 05:00:01，729.11 USD，旧任务 08:17:15 发起，旧记录缺接收时间。新版本中 300308 源时间 10:57:03，接收 10:57:07.703，批次版本 1798513027703。首次复盘 35 请求、42826 字节、4 命中、18 过期、7 项故障、同小时重复 0。服务恢复后 36 请求、46827 字节、当前过期 0，增加的是原行情一批。日志显示新闻 09:05、10:05 完成。隔离断网恢复请求 2 次，8391 字节，41 条通过。个人订阅为空，真实收盘与周月连续执行待验证。模拟修订、缺项、过期、休市、月首周日及幂等见 qa/review.cjs。

## 开发接管
根目录运行 node progress.cjs status、check、render、import。import 仅按 ID 添加，任务语义变更需先追加决定再同步任务行、增加 revision，受影响的完成项改 VERIFY。node progress.cjs next 会领取，保留打印的会话编号。node progress.cjs save 编号 DONE "路径、命令及结果" "下一步" 写回；也可用 BLOCKED、VERIFY、ACTIVE、DECISION。ACTIVE 用于中断，确认旧会话退出后沿用记录的编号。pause、resume 控制开发领取。遇到 .progress.lock 先检查所在主机的写入进程。表为唯一状态源，中断导致摘要过期用 render。定期维护开发与交互共用此命令，健康检查只输出本机诊断。无后台模型唤醒。新决定按任务书 03 追加，保留双向关联。

### A03 实现核查 · 2026-12-29
|模块|证据与状态|
|---|---|
|2.0 新闻、情绪|market.cjs、events.js、terminal.js 部分。RSS 聚合及 VIX 历史可用，CNBC 受限，CNN 缺失。|
|机构|analytics.js、market.cjs 部分。窗口、去重通过，真实授权覆盖未验证。|
|K线|analytics.js、terminal.js 部分。聚合指标通过，历史源访问受限。|
|财报|market.cjs、sec.cjs 部分。财期和 SEC 解析通过，持续披露覆盖未验证。以上执行 node qa/test.cjs。|
|2.1 今日、股票池、资讯、持仓、详情|app.html、ui.js、components.css 已验收既有布局，qa/v21/after.json 七宽度无报错。真实账户未测试。|
|2.2 后台|service.cjs、live.cjs 部分。node qa/schedule.cjs 通过，登录启动及 VPN 切换未验证。|
|前台同步|updates.js、qa/live.py 已验收隔离增量及输入保留，云端非分钟级。|
本轮任务命令复用 Node，无新增定时器、外部请求或模型调用。各项未测范围按任务证据登记。回退到 checkpoint-r2，先保留 private 和浏览器数据。版本未通过全量回归前只标逐项结果。

### 3.0-exp1 实验约定
lab.js 与正式 evaluate 隔离。输入以毫秒截止时间、证券类别、币种、来源和可用日期为准。只有日期的研究字段保守延至次日，公开包生成时间是可用下限，绝不推算早期判断。直接输入的定性分须已核实、同一披露时间及来源、标准化为 0–100。财务最多 180 天、宏观 45 天、行情 5 天、未复权技术数据 7 天。scale 在上下界线性截断，逆向指标反向。子项至少 60% 避免少数指标主导，综合至少 65% 且有价格与估值依据。实验阈值 70/35 留出中性区，安全边际至少 15% 才可综合偏买入。类型和销售、成长和估值、负债和财务健康存在重叠，不能当作独立证据。DCF 仅接受同币种每股 FCFE 和权益成本，五年增长上下 3 个百分点、折现率加 1 点试压。假设均未验证。线上包没有可靠 FCFE 每股、定性分及完整宏观时点，缺失留空。交易明细和实验推演仅本地计算，零新增网络及 AI 调用，新增成本是快照存储及配置维护。可回滚 checkpoint-c01，保留 private。
