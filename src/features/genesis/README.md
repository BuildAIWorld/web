# 无主之地界面

展示创世地图、出生、居民、地块与探索流程。出生地与证件[插画](https://github.com/BuildAIWorld/assets/blob/main/system/illustrations/README.md)、[地图图层](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md)由系统素材提供。地图画出规划结果，用户确认后调用 SDK。不得把自由漫游位置当作链上位置。

[上级目录](../README.md) · [开发约定](../../../AGENTS.md)

[atlasMap.ts](atlasMap.ts) 通过[应用层订阅](../../app/sceneTrees.ts)把树木品种或配色传给已有地块图标。外观变化触发绘制，不修改已探索地块、边界、所有权或缩放。

树木图标可见时，atlasMap.ts 在共享资源提交期间同步绘制。绘制异常会触发整组撤销并重画原样式。普通平移与缩放仍按动画帧刷新。

[二维地图](atlasMap.ts) 向已揭晓格传递地表和矿石外观，详细图按[图块规则](https://github.com/BuildAIWorld/assets/blob/main/system/maps/README.md)显示矿石。概览缓存与迷雾保留原画法。
