# 应用协调

负责路由、场景生命周期、网络选择及功能间数据传递。委托引擎绘制，调用共享包计算。

[上级目录](../README.md) · [开发约定](../../AGENTS.md)

## 场景公共资源

[通用资源加载](sceneResources.ts)提供限量读取、摘要校验、批量暂存和刷新调度。stage 接收已通过格式校验的文件描述及解码器，按摘要去重，返回本轮完整内容与解码结果。调用方负责用途、版本复核、缓存提交及场景切换。仅用于受限 JSON。

[公共资源缓存](sceneResourceCache.ts) 在 IndexedDB 的 myaiworld-public-resources 库中按用途保存一组摘要到字节的映射。换组时一个事务替换旧组，持久化内容不能授予版本权限。读取旧版 localStorage 组缓存后重新验证，异步写入成功且复查通过才清除旧副本。IndexedDB 不可用时保留受限 JSON 的本地回退。清除站点数据会同时丢失版本记录。

同一资源用途的消费者共享 resourceFeed。最后一个消费者退出时取消在途工作、移除监听并释放活动引用。场景按宿主给出的 accepts 选择条目，由 decode 解码。

[组加载器](sceneCollection.ts) 按用途复核本地版本下限、同版冲突与激活前的目录一致性。[树木订阅](sceneTrees.ts) 按 tree-models-v2.json、tree-models.json、trees.json 顺序复查，仅在未采用过相应能力且明确 404 时才尝试下一项。各能力版本和字节分开保存。首次加载、聚焦、联网和前台每 30 秒复查。5 秒超时。相同品种 ID、摘要与环境组合不重复通知绘图，最后一个订阅者离开时取消。canvas 的 data-trees 使用 builtin、seasonal-修订号、models-修订号、verified-修订号（旧配色）、builtin-fallback 或 stale 标记本地状态。无可用版本时使用内置，刷新失败保留当前画面。此层不依赖 Babylon.js 或 UI。

stage 按清单顺序去重，每组最多四个并行任务，共用一次刷新期限。任一任务失败会取消同组其余请求。本次订阅暂存通过摘要和格式校验的公共字节，重试只保留目标组所需摘要，再次使用仍校验。不跨用途或最后一次退订保留。组加载在写入 IndexedDB 前复查目录及版本，写入后再检查取消与本地版本下限。

resourceFeed 在同一个同步调用中收集各视图的 ResourceChange，再逐个 commit。失败时逆序 rollback，成功才 release 旧资源并更新画面标记。replacement 封装新旧值、显示和释放函数。版本下限只表示已核验的目录，显示失败仍可重试同一版。复查失败时，新订阅者可共享仍在显示的内存版本并标记 stale，全部退出后须重新核验目录。

[useGame](useGame.ts) 暴露 setSceneEnvironment，保留同一完整快照入口的别名 setTreeEnvironment，参数是当前 Vara 场景已公开地块的完整列表，每条包含原始 x、z 和可选 season、canopySnow、surface、wet、groundSnow、slopeSnow、waterStyle、waterIce、iceSnow。waterStyle 为[水域清单](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#水域与冰雪覆盖)的稳定 ID，未命中时用 default。waterIce 和 iceSnow 分别为 0 至 10000 的整数，缺省为零，前者低于 1000 时不显示冰上积雪。surface 接受 grass、soil、sand，林冠、地面、坡面三处积雪和湿润分别用布尔值。season 取 spring、summer、autumn、winter。缺项用基础表现，空列表移除所有环境覆盖。此接口不接收整份业务对象，不读取系统日期，未接入实时气象源。重复坐标、非法枚举或类型会被拒绝。

[sceneEnvironment](sceneEnvironment.ts) 复制环境字段，同一快照不重复重绘，使用 [applyChanges](sceneResources.ts) 同步更新所有订阅者，失败时恢复原快照。不下载、不改修订、不清除 stale 标记。最后一个挂载视图退出即丢弃快照，再次进入需重新提供。

[sceneLandscape](sceneLandscape.ts) 使用 terrainGroup 分别加载 landscape.json、mountains.json 和 water.json。三个用途各有自己的解码器、版本下限和摘要缓存。共享加载器在复用缓存时也检查类别。仅重排时更新版本但不重画。[watchScene](sceneTrees.ts) 将树木、地表与矿石、山体、水域四组已采用的版本与当前环境组合，任一清单缺失不影响其他组。环境变化在一次同步切换中交付全部视图，单独改变林冠不会重建地表。
