# 三维引擎适配

使用 Babylon.js 构建网格、材质、拾取和漫游。具体角色、树矿、建筑、场景组合和特效源码归[系统素材](https://github.com/BuildAIWorld/assets/blob/main/system/README.md)。引擎仅负责图元实现、动画驱动、命中测试、选择标记与生命周期。只呈现世界输入，地形规则、资源分配与寻路放在 game-core 或权威合约。

[上级目录](../README.md) · [开发约定](../../AGENTS.md)

[加载器](cottage.ts) 在首页挂载、聚焦、联网和前台每 30 秒向同源节点复核[官方小屋](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md)。Web Locks 串行化同源更新，5 秒超时。localStorage 保留两代目录的版本下限与旧版单件。已显示的多件目录未变化时只复查一次。每次重新激活均校验字节和摘要，切换前再查目录。安全上下文、锁或版本存储不可用时保留内置。清除站点数据会丢失本机版本记录。

[首页](world.ts) 单独替换小屋网格并更新拾取与阴影。卸载时取消请求、定时器和监听。canvas 的 data-cottage 为 builtin、verified-修订号、builtin-fallback 或 stale（复查失败，保留已显示版本），data-cottage-format 标记清单格式，data-cottage-digest 按摆放顺序列出内容摘要。仅供本地联调，不能证明链上授权。

[小屋适配](cottage.ts)通过[组加载器](../app/sceneCollection.ts) 优先使用 index.json，首次遇到 404 且没有接受过新版时才允许走 cottage.json。每次按摘要复核并复用已缓存字节。重排会改变摆放顺序。按序号循环选取模型，一个批次重建全部小屋，地形、相机和引擎保持不变。单件损坏保留当前画面。此缓存只适用于小型 JSON，未接入大型二进制资源。

[树木订阅](../app/sceneTrees.ts) 由各场景在挂载时领取、退出时释放。parcelScene.ts 保留当前地块的内置拾取网格，旧配色更新其顶点颜色。品种模式隐藏原网格并单独绘制新造型，沿用原槽位和遮挡阈值，点击范围可能与树冠边缘有差异。相邻树木按距离分开或合批。atlasRelief.ts 更新时清理旧预览缓存并重画当前地块。island.ts 与 expedition.ts 按最近一次公开库存更新资源或地形批次。相机、地图选择与世界状态由原场景维护。

小屋与树木视图为资源订阅同步准备候选网格，交付前保留旧网格。geometry.ts 在上传顶点失败时移除未完成的网格。切换失败撤销候选，漫游恢复命中网格的可见度和旧配色，预览保留原缓存。切换成功才释放旧网格。后续渲染帧和设备上下文丢失不在同步撤销范围内。

配合 [watchScene](../app/sceneTrees.ts)，parcelScene.ts 把矿石外观合入场景网格，保留原采集网格、选中槽位及地界。地表变化也更新树下投影。island.ts 同步切换底面与资源，复用拾取高度表。expedition.ts 保留重排前的地块坐标和高程。atlasRelief.ts 按组更新预览。地表和林冠快照共用同步撤销机制。

[山体外观](https://github.com/BuildAIWorld/assets/blob/main/system/terrain/README.md#已揭晓地块的山体)通过 Landscape.mountains 可独立启用。parcelScene.ts 仅在矿石清单可用时隐藏内置矿石拾取网格。island.ts 在只换山体时保留库存网格，拾取继续使用原地块高度。
