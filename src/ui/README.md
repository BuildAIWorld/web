# 页面外壳

管理应用页面、全局样式、视口与缩放。专属功能交互放 features，场景绘制放 engine。

[上级目录](../README.md) · [开发约定](../../AGENTS.md)

[WorldHome.tsx](WorldHome.tsx) 显示入口地图， [App.tsx](App.tsx) 显示大陆业务。共用 [Language.tsx](Language.tsx) 的语言选择器。引擎加载函数由上层入口提供，UI 不导入引擎。
