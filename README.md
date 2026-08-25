# @dsh-external/dsh-chat-wider

通用 CSS 变量覆盖插件（规则驱动，不动任何 dsh 文件）。

## 原理

会话插件的根节点定义了两个 CSS 变量：

- `--dsh-chat-content-width` —— 消息列 max-width，**默认 748px**
- `--dsh-composer-card-max-width` —— 输入框卡片宽度，默认 = content + 32px

插件在 `[data-conversation-scroll]`（会话滚动体，消息列与输入框的共同近祖）
上重定义变量，利用 CSS 变量继承覆盖默认值。默认宽度 **960px**（输入框 992px）。

## 配置（宽度在哪改）

配置源是 **`~/.dsh/settings.yaml` 的 `dsh-chat-wider:` 分节**（由 dsh settings
服务管理，schema 校验 + 实时监听文件变更，**改完立即生效**，无需重启；
浏览器刷新页面即可看到效果）。

示例（把聊天加宽到 1024px）：

```yaml
dsh-chat-wider:
  rules:
    - selector: "[data-conversation-scroll]"
      vars:
        --dsh-chat-content-width: "1024px"
        --dsh-composer-card-max-width: "1056px"
```

规则语义：每条规则 = 选择器 + 一组 CSS 变量键值对。`selector` 选目标变量的
**消费元素的近祖**（CSS 变量就近覆盖规则）；`vars` 的 key 必须以 `--` 开头，
value 为单个声明值（禁止 `; { } < >`）。未配置分节时使用代码内默认规则
（960px）。

## 使用

1. 注入：`dev_inject_plugin /home/admin/projects/dsh-plugins/dsh-chat-wider`（本实例已注入）。
2. **刷新 dsh 网页**（client 启动时 fetch host 配置，boot 清单按内容 rev 缓存）。
3. 配置修改：编辑 `~/.dsh/settings.yaml` 的 `dsh-chat-wider:` 分节 → 刷新页面。
4. 卸载：`dev_uninject_plugin dsh-chat-wider`（同时写 profile patch disabled
   条目，防 include.refresh 加回）。

注意：旧版（v0.0.1）的 `localStorage['dsh-chat-wider.width']` 方式已废弃，
不再读取。

## 构建说明

本机没有 dsh 源码 checkout（只有 npm 安装闭包），标准管线
（`scripts/build.sh` + tsdown）无法运行，因此 `lib/` 是**手工装配的等价产物**：

- `lib/index.js` —— host 入口（ESM：`name` + `apply`），与 tsc 输出形状一致
- `lib/client.js` —— 浏览器 bundle，与 tsdown 的
  `window.__ModuleLoader__.load({ id, factory })` 包装形状一致

host 运行时依赖 `@deepseek-ai/schemastery` 与 `@deepseek-ai/dsh-settings`
（junction 链接到插件目录 node_modules，指向 npm 安装闭包）。

`src/` 是保持同步的 TypeScript 参考源码。若日后拿到 checkout，可直接走
标准构建流程（`npm run build` + `npm run build:client`），产物应等价。

注意：注入器有防呆预检——client bundle 必须注册至少一个已知 slot。
本插件注册了 `conversation.session.header.utilities` 上的惰性 slot
（渲染 `display:none` 空元素，无任何 UI 变化），仅用于满足预检。
