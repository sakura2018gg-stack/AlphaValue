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
