# 浏览器客户端

承载界面、输入、场景与钱包交互。按需导入[系统素材](https://github.com/BuildAIWorld/assets/blob/main/system/README.md)，不得直接加载玩家组织的投稿文件。调用共享游戏算法和链 SDK，不能以显示状态替代权威账本。

[上级目录](https://github.com/BuildAIWorld/my-ai-world/blob/main/README.md) · [开发约定](AGENTS.md)

大陆推演已迁至[独立实验工作区](https://github.com/BuildAIWorld/experiments/blob/main/README.md)。正式前端不导入实验，也不通过开发服务器公开实验目录。运行 `npm --prefix ../experiments run world` 单独打开沙盘。

按[主仓固定版本构建说明](https://github.com/BuildAIWorld/my-ai-world/blob/main/scripts/README.md#rebuild-the-private-packages)生成两个本地依赖。在独立仓根放置由主仓 game.json 核对的 myaiworld-assets-0.2.0.tgz 和 myaiworld-vara-0.2.0.tgz。使用 Node 24 执行 `npm ci && npm run check`。锁文件校验两包，禁止提交压缩包。开发用 `npm run dev`，构建用 `npm run build`。Vite 将 /api 和 /ws 转至本机节点并保留登录来源。

首页支持[官方小屋独立更新](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md)。地块相关视图支持[水域和冰雪](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#水域与冰雪覆盖)、[山体和坡雪](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#山体与坡面积雪)、[地表与矿石](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#地表与矿石)、[季节树形](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#树木季节与积雪)、[树形、品种](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#树木造型与品种)与[独立配色](https://github.com/BuildAIWorld/assets/blob/main/schemas/README.md#树木配色)，由[应用层](src/app/README.md)协调。[场景适配](src/engine/README.md)负责加载与释放，其他外观通过[工作区入口](https://github.com/BuildAIWorld/assets/blob/main/README.md#工作区入口)随构建交付。

## 生产加载与分发

[构建配置](vite.config.ts) 在 web/dist/assets 内为压缩后更小的 JS、CSS 生成同名 .gz 文件。原文件和副本一起部署，保留 Vite 文件名中的内容指纹。[世界节点](https://github.com/BuildAIWorld/world-node/blob/main/src/api/README.md) 按浏览器请求协商编码。其他静态服务器需自行配置对应的响应头。开发代理不使用这些副本。

[离线样稿](test/README.md#独立预览)在工作区本机生成，复用正式图元和网格数据。预览工具不进入应用构建。

[My AI World](https://github.com/BuildAIWorld/my-ai-world) · [License](LICENSE) · GPL-3.0-or-later WITH Classpath-exception-2.0
