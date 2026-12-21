# 浏览器客户端

承载界面、输入、场景与钱包交互。按需导入[系统素材](../assets/system/README.md)，不得直接加载玩家组织的投稿文件。调用共享游戏算法和链 SDK，不能以显示状态替代权威账本。

[上级目录](../README.md) · [开发约定](../AGENTS.md)

大陆推演已迁至[独立实验工作区](../experiments/README.md)。正式前端不导入实验，也不通过开发服务器公开实验目录。运行 `npm run experiments:world` 单独打开沙盘。

工作区包名为 @myaiworld/web。在根目录运行 `npm run dev` 联调，或构建依赖后用 `npm run dev -w @myaiworld/web` 单独启动浏览器端。Vite 将 /api 与 /ws 转至本机世界节点，保留浏览器登录来源。运行 `npm run build -w @myaiworld/web` 输出到 web/dist。
