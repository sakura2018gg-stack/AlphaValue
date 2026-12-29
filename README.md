**3.3.0-dev 本机实验版** · [进度与恢复](PROGRESS.md) · [开发基准](docs/AlphaValue_Codex.md) · [维护说明](DEVELOPMENT.md) · node progress.cjs status

**2.2 开发版** · [更新调度、安装、数据限制和实测](OPERATIONS22.md)。下方 2.0 / 2.1 记录保留供对照。

# AlphaValue 2.0

供个人研究使用的静态 PWA，包含今日、股票池、资讯、持仓与个股详情。仅显示有来源的报价和研究证据，模型基准、机构目标、技术区域分别计算。没有订单执行功能。

[交付与验收](DELIVERY.md) · [开发与数据接口](DEVELOPMENT.md) · [维护约定](AGENTS.md)

## 运行

在项目目录使用 Node 22+、现代 curl 和 Python 3。无需 npm install。Windows 可用 py 替代 python。

```sh
node market.cjs all
node refresh.cjs
node test.cjs
node qa/test.cjs
node publish.cjs
python -m http.server 8080 --bind 127.0.0.1 --directory public
```

打开 http://127.0.0.1:8080/ 。若基础行情无法访问，首次构建可用 `node fallback.cjs` 替代 refresh，使用仓库已有的有日期快照。已有有效快照时优先 `node build.cjs imports/AlphaValue-YYYY-MM-DD.json`。静态包已含构建结果，解压后只需在 index.html 所在目录启动本地 HTTP 服务。直接双击 HTML 会受浏览器本地文件读取限制。

## 更新与安全

- `node market.cjs news --force` 手动检查新闻，`node market.cjs pulse` 补抓新闻和 VIX，`node market.cjs META` 单独更新个股。随后执行 `node publish.cjs`。网站刷新按钮重读已发布快照。
- 页面读取同源 data 目录。市场情绪与新闻缓存 3 小时，个股 12 小时。历史日线有独立来源，缺失时优先保留旧值。分时仅在导入且用户点击后加载。
- 只向本人提供本地服务。持仓、自选保留在原浏览器、原站点的存储内，更换端口或域名不会自动迁移。不要把持仓、账户文件、密钥、.cache 或 private 目录放到公开站点。导入的研究数据会进入 data 和 public，限有权使用的材料。
- GitHub Pages 沿用 main 分支工作流。合并后检查 Actions 运行记录及站点数据日期。云端发布和长期调度尚未在本次工作区生效。
- 无必需 API Key。可选配置和数据缺失范围见开发文档。
