# AlphaValue 开发进度

2026-12-29T11:09:04 北京 · work · 仅当前工作区可恢复

最近验收　A09 做一次干净会话恢复演练 2026-12-29T11:09:04 北京 node qa/progress.cjs 隔离副本变更及恢复正确选 A02。node build.cjs public/latest.json、test.cjs --snapshot、qa/test.cjs、publish.cjs 通过

当前工作　B01 定义统一成交字段及本地 CSV 模板 · 测正常行、缺字段、精度、币种、日期、错误行定位

下一项　B01 定义统一成交字段及本地 CSV 模板 · 按依赖及任务顺序

需要你处理　无

|版本|验收 / 自动|阻塞|待验收|候选|取代|
|---|---|---|---|---|---|
|2.3|9 / 9|—|—|—|—|
|2.4|0 / 8|—|—|—|—|
|3.0|0 / 11|—|—|—|—|
|3.1|0 / 4|—|—|—|—|
|3.2|0 / 3|—|—|—|—|
|3.3|0 / 4|—|—|F05|—|

线上 2.2 · 2.3 起未合并、未部署、未在线验证。版本回归见任务证据。

恢复　node progress.cjs check → [任务及证据](docs/tasks.json) · [变更](docs/decisions.md) · [手册](docs/AlphaValue_Codex.md)
