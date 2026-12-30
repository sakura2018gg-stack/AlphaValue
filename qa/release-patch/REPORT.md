# R01–R03 发布补丁

R01仅当前五只，原25只复用。候选zip两个SVG已查阅，仅候选未直接批准。通过来源检索服务读取官方/文件说明，HTTP直连403不重试端点。

|证券|素材和具体依据|标准化/入包|结论|
|ASML|现有蓝色字标，与Commons具体ASML Holding N.V.文件说明的简单文字图形一致，文件页PD，保留商标限制和公司识别用途|已有256PNG复用，已入包|本地显示通过|
|AbbVie|官方media-materials有Logo及用于产品服务识别的例外；现有与候选仅单独a形，尚未核对与官方完整企业字标的一致性|已有图但未纳公开包|暂缓，未宣称必须取得独立授权函|
|Credo|官网legal及trademarks-copyrights核到知识产权/侵权处理说明，未找到覆盖当前识别展示的图形条款；Brandfetch直连403|已有图未入包|暂缓，来源与用途未明|
|Astera|官网terms-of-use 2.2明确具体标志用途须事前同意；Brandfetch未提供替代授权|已有图未入包|暂缓，保留统一兜底|
|谷歌|证券GOOG为Alphabet，现有Alphabet字标与Google候选身份不同；Google指导跳转营销中心，媒体文字引用许可不等同当前Alphabet图形用途|已有图未入包|暂缓，保留名称兜底，不注册合作伙伴|

来源分别为 https://commons.wikimedia.org/wiki/File:ASML_Holding_N.V._logo.svg 、https://news.abbvie.com/media-materials 、https://credosemi.com/legal/ 、https://credosemi.com/trademarks-copyrights/ 、https://www.asteralabs.com/terms-of-use/ 、https://about.google/brand-resource-center/guidance/media/ 。未把工具许可用作五只图形许可。没有出具法律保证。ASML原文件链接直连403，沿任务要求复用原本存在的相同字标，无额外下载。

R02使用干净main发布工作树，只带批准公开的50个标准图、NOTICE与许可。当前池26/30，池外仍暂缓，未扩范围。版本3.8.2.1为同业务版本资源补丁，缓存av-382-r1，激活移除旧av-382静态缓存，保留账本及av-v2-data。持仓与H04/I03原证据不重做。node test.cjs --snapshot、node qa/test.cjs、smoke.py四导航/26图/ASML详情/模型摘要/无溢出通过。ASML缺完整财报不应等待不存在的ledger表格，烟雾测试改核实际结论摘要，证据不足显示继续保留。

R03发布后观察。P0仅修真实持仓、行情时效或模型结果错误；P1按反馈减轻阅读负担及补具体模型字段证据；P2现有程序积累复盘。无新增问题不唤醒模型、不建周期任务、不开大版本。缺图不阻塞本轮发布，后续四只为候选。

回退点4ca0032；必要时在公开main回退本次资源版本并采用新缓存键发布，保护用户本机数据。实际发布与线上证据见online.json及生成PROGRESS。

## 正式交付结果
生产源提交32ab407987b0b23d2b346edd0ca1ef9f4a8b55b6，Actions52665477189成功。https://sakura2018gg-stack.github.io/AlphaValue/ 实际返回3.8.2.1。412视口四栏、ASML详情、26/30图片解码与无横溢通过，见online.json、site-pool.png、site-asml.png。新缓存av-382-r1与av-v2-data并存，未清本机持仓键。缺四只使用统一兜底，未把缺图计入真图。H04、持仓清仓与I03沿用已有验收。本轮未直接接入用户手机，不声称替其验证手机本机数据。

R03规划已完成，进入观察期。四只剩余Logo为DEFERRED候选，不阻塞发布。既有模型缺数据保持证据不足，不重分配权重。没有创建新后台任务或周期模型调用。
