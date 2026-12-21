# 客户端源码

main.tsx 启动应用，app 协调流程，features 组织业务界面，engine 绘制世界，ui 管理页面外壳，i18n 管理语言。

[上级目录](../README.md) · [开发约定](../AGENTS.md)

[main.tsx](main.tsx) 直接加载首页，进入大陆路由后再加载 [Continent.tsx](Continent.tsx) 及其依赖。大陆入口向 useGame 注入岛屿、地块和地图的异步加载函数。模块加载失败可重新加载当前路径。维护分包时检查首页构建请求，避免提前引入大陆、钱包和链交互代码。

二维地图和三维场景通过 [app](app/README.md) 共用资源复查、缓存和树木造型及配色订阅。具体绘图与释放仍由各视图负责。
