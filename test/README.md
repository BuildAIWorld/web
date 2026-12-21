# 客户端测试

覆盖视图模型、用户操作和场景适配。共享游戏规则或链协议测试回到所属模块。

[上级目录](../README.md) · [开发约定](../AGENTS.md)

[资源边界测试](asset-boundaries.test.ts)核对开发服务对系统素材、组织投稿、世界节点与独立实验的访问范围。

[首页小屋测试](cottage.test.ts) 验证格式、缓存、版本切换、断网与取消。

[资源组测试](resources.test.ts) 使用两份官方小屋样例，检查重复摘要、增量复用、坏件、冲突长度和取消。HTTP 使用隔离响应，浏览器联验单独记录。

多变体测试覆盖新旧目录选择、重复 ID、重排、删除、错误响应、同版冲突、迟到目录和禁止降版。

resources.test.ts 还覆盖目录未变时单次复查、按视图选件、旧缓存迁移、损坏修复、淘汰、订阅合并与最后退出时取消迟到结果。持久层单测使用内存替身，IndexedDB 需浏览器联验。boundaries.test.ts 检查 UI 与引擎的依赖方向。

[树木跨视图](trees.test.ts) 用真实配色文件和几何适配器、二维指令记录及隔离 HTTP 响应验证类型、视图回退、槽位、隐藏地块、缓存、损坏与迟到更新。

trees.test.ts 还覆盖分层轮廓边界、品种重排和增删、原始与显示坐标、远景回退、摘要去重、同版冲突、整组拒绝与禁止退回旧配色。

在根目录运行 `node --import tsx --test web/test/{resources,trees,cottage}.test.ts`。资源组回归覆盖准备或切换失败、过期状态下新订阅、重试与退出、候选目录过期不淘汰旧组、损坏暂存和失败时取消并行请求。树木回归用 16 个不同摘要检查并行上限、乱序完成与目录交付顺序。

trees.test.ts 覆盖季节树形的严格校验、兼容优先级和防降版。用原地块快照核对五种画法、落叶与常绿、局部挂雪、缺省、未揭晓与库存耗尽。模拟多订阅者检查环境切换零请求、错误撤销、过期状态、最后退出清理和重复快照去重。

[地表和矿石](landscape.test.ts) 验证字段范围、目录角色、版本与缓存、环境优先级和失败撤销，覆盖四种几何输出、二维阈值、隐藏与耗尽。运行 `node --import tsx --test web/test/landscape.test.ts`。

landscape.test.ts 也覆盖山体目录上限与解码、跨用途隔离、同摘要复用、雪线覆盖及五视图。对照已整地、平原和水域，核对融雪前后的几何与岛屿高度表。

[water.test.ts](water.test.ts) 检查水面格式、摘要复用、公开快照校验与撤销、分层覆盖和五视图消融。对照陆地、未知格、相邻水格、冰量阈值、原高度与权属。

## 独立预览

在工作区根执行 `web/node_modules/.bin/tsx web/test/preview.ts "$stage" "$output"`，分别传入已有的官方暂存目录与尚不存在的 .html 文件名。[完整示例](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#成品预览与批量更新)包含准备数据和投放步骤。

[preview.ts](preview.ts) 通过官方校验器读取成品，用正式结构解释器与 Geometry 生成固定样本。[thumbnail.ts](thumbnail.ts) 以正交投影和逐像素深度测试生成 384 × 384 透明 PNG。样稿无脚本或外部依赖，按单件居中。各树种独立展示近景、地块预览、远景与季节样本。地表、山体、水域展示各自声明的季节及覆盖。单件样稿不复现游戏的选种权重、场景镜头、动态效果或实际点击范围。

[preview.test.ts](preview.test.ts) 检查八种目录、样稿可重现性、摘要绑定、版本预检、共享件、坏件、链接、超限、用途隔离及写入结果。运行 `node --import tsx --test web/test/preview.test.ts`。
