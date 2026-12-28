# AlphaValue 项目维护约定

- 先读 README.md、DEVELOPMENT.md、DELIVERY.md，检查 git status。修改前保留可恢复的 Git 检查点，保护用户未提交内容。
- 原生静态页面、Node CommonJS 构建、GitHub Pages。编辑 app.html 和独立模块。index.html、imports、data、public 为生成产物。保留 MODEL、PACK、QUOTE_READER、DESIGN、V2 注入点和 test.cjs 使用的函数边界。
- 现有独立估值与九维权重需用户明确批准才可调整。不得让新闻情绪、机构目标或技术信号进入原评分。IBIT 跟踪基金，不套用企业模板。银行独立处理。
- 区分行情时间、抓取时间、财期、披露日和模型判断。严守证券类别、币种、复权、交易时段和报表单位。缺失使用 — 或明确状态。禁止用虚构行情、模拟机构、未来披露或补零制造覆盖。测试材料仅限 qa。
- 自选、历史、持仓及富途连接保持原键、原数据。验证使用隔离浏览器。禁止提交用户持仓、研究授权凭据和 private 目录。外部访问按来源条款，403 停止重试该端点，保留旧数据和日期。
- 首页市场环境后依次为情绪、全球新闻。个股首屏核心概览，第二项为行情与估值试算，研究和历史随后，评分权重最后。复用 design.css 语义变量与 Lucide 图标，纯图标提供名称与提示。检查红涨绿跌、国际配色、深浅主题和移动端横向溢出。
- 修改后运行构建、node test.cjs、node qa/test.cjs、node publish.cjs。涉及交互时运行 qa 下的浏览器测试。检查工作流仅分发 public 及必需资源。说明未验证项和数据覆盖，未经请求不推送或发布。
