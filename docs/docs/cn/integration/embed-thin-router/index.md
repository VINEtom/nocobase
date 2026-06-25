---
title: "NocoBase 嵌入薄路由壳方案"
description: "说明如何基于 @nocobase/plugin-embed 隐藏 NocoBase 原有导航，仅嵌入核心页面内容，并在嵌入场景下用薄路由壳切换多个页面。"
keywords: "NocoBase 嵌入,薄路由壳,embed-shell,FlowPage,UI Schema,iframe,token"
---

# NocoBase 嵌入薄路由壳方案

## 目标

当前需求不是把完整 NocoBase 后台嵌进去，而是只把业务页面的核心内容嵌入外部系统，例如：

- 角色测试页面：`http://localhost:13002/embed/pll1hobgi2y/7f2f5c8312a`
- 用户测试页面：`http://localhost:13002/embed/k1efya70sq6/90ee26e8a04`

外部系统希望自己控制导航和路由，所以 NocoBase 原来的顶部栏、侧边栏、菜单管理按钮不适合直接暴露。当前源码里采用的是“薄路由壳”方案：保留 NocoBase 的应用运行时、认证、权限、数据请求、区块渲染能力，只在嵌入入口外面加一层很薄的页面映射和导航。

## 普通 NocoBase 页面结构

普通后台页面大致是下面的拼接结构：

```text
/admin/:pageUid

┌──────────────────────────────────────────────────────────────┐
│ AdminLayout                                                   │
│ └─ AdminProvider                                              │
│    └─ InternalAdminLayout                                     │
│       ┌────────────────────────────────────────────────────┐ │
│       │ ProLayout (@ant-design/pro-layout)                 │ │
│       │ layout="mix" + splitMenus                          │ │
│       │                                                    │ │
│       │ ┌────────────────────────────────────────────────┐ │ │
│       │ │ Header：logo / 顶部菜单 / actionsRender        │ │ │
│       │ │ headerRender -> HeaderWrapper                  │ │ │
│       │ └────────────────────────────────────────────────┘ │ │
│       │ ┌──────────────┬─────────────────────────────────┐ │ │
│       │ │ Sider 菜单   │ ProLayout content               │ │ │
│       │ │ route/routes  │ ┌─────────────────────────────┐ │ │ │
│       │ │ menuItemRender│ │ LayoutContent               │ │ │ │
│       │ │ collapsed...  │ │ ┌─────────────────────────┐ │ │ │ │
│       │ │              │ │ │ PageHeader / PageTabs   │ │ │ │ │
│       │ │              │ │ ├─────────────────────────┤ │ │ │ │
│       │ │              │ │ │ PageContent             │ │ │ │ │
│       │ │              │ │ │ Grid / Blocks / Fields  │ │ │ │ │
│       │ │              │ │ └─────────────────────────┘ │ │ │ │
│       │ │              │ └─────────────────────────────┘ │ │ │
│       │ └──────────────┴─────────────────────────────────┘ │ │
│       └────────────────────────────────────────────────────┘ │
│       └─ #nocobase-embed-container                           │
└──────────────────────────────────────────────────────────────┘
```

这里真正想嵌入的是 `PageContent` 里的业务区块。顶部栏和侧边栏属于 NocoBase 后台容器，不属于外部系统要接管的内容。

更贴近源码看，普通后台的顶部栏、侧边栏和内容区主要不是 NocoBase 自己手写的 DOM 拼接，而是由 `InternalAdminLayout` 里的 `ProLayout` 统一生成：

- `route={route}`：把 `desktopRoutes` 转成 ProLayout 菜单树。
- `layout="mix"` 和 `splitMenus`：形成顶部菜单 + 侧边菜单的混合布局。
- `logo`：渲染应用切换入口和 `NocoBaseLogo`。
- `actionsRender`：渲染右上角操作区，移动端会走 `MobileActions`。
- `headerRender`：包一层 `HeaderWrapper`，处理顶部菜单上下文和样式。
- `menuItemRender` / `subMenuItemRender`：渲染菜单项、设计器按钮、徽标、点击导航等。
- `collapsedButtonRender`：渲染侧边栏折叠按钮。
- `contentStyle`：控制 ProLayout 内容区尺寸，最终里面放的是 `LayoutContent`。

所以“隐藏 NocoBase 原始导航”的关键，不是把 Header/Sider DOM 强行 CSS 隐藏，而是在嵌入入口绕过普通后台的 `ProLayout` 壳，只保留渲染业务内容所需的 provider 和内容组件。

## plugin-embed 原本做了什么

`@nocobase/plugin-embed` 的核心作用是注册一组独立的嵌入路由，并在这些路由里使用简化布局。

源码入口：

- `packages/plugins/@nocobase/plugin-embed/src/client/index.tsx`
- `packages/plugins/@nocobase/plugin-embed/src/client/EmbedLayout.tsx`

原理图：

```text
浏览器访问 /embed/...
        │
        ▼
PluginEmbedClient.beforeLoad()
        │
        ├─ 如果 URL 上有 ?token=xxx
        │  ├─ 切换 apiClient storage 到 sessionStorage
        │  └─ apiClient.auth.setToken(token)
        │
        ▼
PluginEmbedClient.load()
        │
        ├─ 注册 /embed
        ├─ 注册 /embed/:name
        ├─ 注册 /embed/:name/tabs/:tabUid
        └─ 在页面设置器里加入“复制嵌入链接”
```

也就是说，插件不是把 NocoBase 变成微前端，也不是把页面导出成静态 HTML。它还是运行一个完整的 NocoBase 前端应用，只是走 `/embed` 入口时换成 `EmbedLayout`，隐藏原来的后台布局。

普通后台和嵌入入口的差异可以简化成：

```text
/admin
AdminLayout
  -> AdminProvider
  -> InternalAdminLayout
  -> ProLayout
  -> LayoutContent
  -> Page / FlowRoute / Blocks

/embed
EmbedLayout
  -> AdminProvider
  -> EmbedAdminLayout
  -> antd Layout
  -> LayoutContent
  -> EmbedPageRenderer
  -> Page / FlowRoute / Blocks

/embed-shell
EmbedShellLayout
  -> AdminProvider
  -> antd Layout
  -> EmbedShellNav
  -> EmbedShellPage
  -> EmbedPageRenderer
```

也就是说，`/embed` 和 `/embed-shell` 仍然复用 NocoBase 的运行时能力，但不再进入 `InternalAdminLayout` 里的 `ProLayout`，因此不会带出原来的顶部栏、侧边栏和后台菜单系统。

## 当前源码增加的能力

当前改动在原插件基础上补了四件事。

### 1. 支持块级嵌入路径

新增路由：

```text
/embed/:name/:blockUid
```

这样下面这种链接不会再 404：

```text
http://localhost:13002/embed/pll1hobgi2y/7f2f5c8312a
```

其中：

- `name` 是来源页面 UID，例如 `pll1hobgi2y`
- `blockUid` 是页面内区块 UID，例如 `7f2f5c8312a`

对传统 UI Schema 页面，`blockUid` 会作为 `RemoteSchemaComponent` 的渲染 UID，只渲染指定区块。对 FlowPage，当前会以 `pageUid` 渲染整个 FlowPage，`blockUid` 主要用于兼容链接格式。

### 2. 区分 FlowPage 和 UI Schema 页面

空白页的一个关键原因是：FlowPage 不能直接用 `RemoteSchemaComponent` 当作普通 UI Schema 渲染。

当前逻辑：

```text
EmbedPageRenderer
        │
        ├─ findRouteBySchemaUid(pageUid)
        │
        ├─ 如果 route.type === flowPage
        │      └─ FlowRoute 渲染
        │
        └─ 否则
               └─ RemoteSchemaComponent 渲染 pageUid 或 blockUid
```

图形表示：

```text
┌─────────────────────┐
│ EmbedPageRenderer   │
└──────────┬──────────┘
           │
           ▼
   查询桌面端 route
           │
     ┌─────┴─────┐
     │           │
     ▼           ▼
 FlowPage     Schema 页面
     │           │
     ▼           ▼
 FlowRoute   RemoteSchemaComponent
```

### 3. 增加薄路由壳 `/embed-shell`

薄路由壳是一个很小的外层组件，负责把外部可读的页面 key 映射到 NocoBase 的页面 UID 和区块 UID。

当前映射优先读取服务端配置表 `embedShellPages`，可以在插件设置页维护。没有配置或读取失败时，源码里保留 roles/users 作为兜底：

```ts
export const defaultEmbedShellPages = [
  {
    key: 'roles',
    title: 'Role test',
    pageUid: 'pll1hobgi2y',
    blockUid: '7f2f5c8312a',
  },
  {
    key: 'users',
    title: 'User test',
    pageUid: 'k1efya70sq6',
    blockUid: '90ee26e8a04',
  },
];
```

配置入口：

```text
插件设置 -> 嵌入配置 -> 嵌入壳页面
```

每条配置包含：

```text
key       -> URL 里的 pageKey，例如 users
title     -> 导航显示标题
embedUrl  -> 辅助填写项，可粘贴 /embed/:pageUid/:blockUid 链接自动识别
pageUid   -> NocoBase 页面 UID
blockUid  -> 可选，UI Schema 页面可指定区块 UID
sort      -> 导航排序
enabled   -> 是否启用
```

`embedUrl` 不是数据库字段，只是设置弹窗里的快速填写入口。例如粘贴：

```text
http://localhost:13002/embed/pll1hobgi2y/7f2f5c8312a
```

表单会自动填充：

```text
pageUid  = pll1hobgi2y
blockUid = 7f2f5c8312a
```

保存时仍然只写入 `key`、`title`、`pageUid`、`blockUid`、`sort`、`enabled` 这些配置字段。

访问方式：

```text
http://localhost:13002/embed-shell/roles
http://localhost:13002/embed-shell/users
```

薄路由壳结构：

```text
/embed-shell/:pageKey

┌────────────────────────────────────────────────────────────┐
│ EmbedShellLayout                                           │
│ ┌────────────────────────────────────────────────────────┐ │
│ │ EmbedShellNav：角色测试 / 用户测试                     │ │
│ └────────────────────────────────────────────────────────┘ │
│ ┌────────────────────────────────────────────────────────┐ │
│ │ EmbedShellPage                                         │ │
│ │ pageKey -> { pageUid, blockUid }                       │ │
│ │                                                        │ │
│ │ ┌────────────────────────────────────────────────────┐ │ │
│ │ │ EmbedPageRenderer                                  │ │ │
│ │ │ FlowPage -> FlowRoute                              │ │ │
│ │ │ Schema   -> RemoteSchemaComponent                  │ │ │
│ │ └────────────────────────────────────────────────────┘ │ │
│ └────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────┘
```

### 4. 给 React DevTools 补 displayName

为了避免 React 插件里大量组件显示为 `Anonymous`，当前已给本地关键组件补了 `displayName`。

主要涉及：

- `packages/plugins/@nocobase/plugin-embed/src/client/EmbedLayout.tsx`
- `packages/core/client/src/route-switch/antd/admin-layout/index.tsx`
- `packages/core/client/src/schema-component/antd/page/Page.tsx`

这里的 `core displayName` 指的是后两个 `packages/core/client/...` 文件里的显示名补丁。它不改变运行时功能，也不影响路由、权限或数据库；作用只是让 React DevTools 里原来显示为 `Anonymous` 或不明确名称的 NocoBase 核心布局组件变得可识别，例如 `AdminLayout`、`InternalAdminLayout`、`LayoutContent`、`Page`、`PageContent`、`PageTabs`。

已经命名的链路包括：

```text
EmbedShellLayout
  ├─ EmbedShellNav
  └─ EmbedShellPage
      └─ EmbedPageRenderer
          ├─ EmbedFlowPage
          └─ RemoteSchemaComponent

EmbedLayout
  └─ EmbedAdminLayout
      └─ LayoutContent
          └─ Page / PageContent / PageTabs
```

说明：第三方库组件、某些 HOC 包装组件、运行时动态生成组件仍可能显示为 `Anonymous`，但当前我们能控制的本地核心链路已经补了名称。

如果提交范围只希望包含嵌入插件能力，可以不提交 `packages/core/client/...` 里的 displayName 改动；如果希望 React DevTools 里普通后台布局也更容易识别，则把这些 core 改动一起提交。

## token 怎么拼

如果当前浏览器已经登录 NocoBase，直接打开嵌入链接可能能访问。但外部系统嵌入时，推荐显式拼接 token：

```text
http://localhost:13002/embed-shell/roles?token=<NocoBase token>
http://localhost:13002/embed-shell/users?token=<NocoBase token>
```

单页面嵌入也可以拼：

```text
http://localhost:13002/embed/pll1hobgi2y/7f2f5c8312a?token=<NocoBase token>
http://localhost:13002/embed/k1efya70sq6/90ee26e8a04?token=<NocoBase token>
```

当前 `beforeLoad()` 会在 `/embed` 和 `/embed-shell` 路由下识别 `token`，然后写入当前嵌入会话的 `sessionStorage`。所以外部应用生成 iframe 地址时，应该用：

```ts
const src = `http://localhost:13002/embed-shell/roles?token=${encodeURIComponent(token)}`;
```

生产环境建议后续再补一步：前端读取 token 后用 `history.replaceState()` 把地址栏里的 `token` 清掉，减少 token 出现在浏览器历史和截图里的风险。

## 路由切换是否会重新开一个应用

分两种情况。

### 使用 `/embed-shell` 内部导航

当前 `EmbedShellNav` 点击切换时使用 React Router：

```text
navigate('/embed-shell/users?token=xxx')
```

页面内容直接由 URL 参数驱动：

```text
/embed-shell/:pageKey
        │
        ▼
useParams().pageKey
        │
        ▼
findEmbedShellPage(pageKey)
        │
        ▼
EmbedPageRenderer(pageUid, blockUid)
```

这不会重新加载整个 NocoBase 前端应用，也不会重新执行 HTML、JS bundle、插件初始化。它只是让同一个 React Router 实例切换当前路由匹配，然后重新渲染对应的嵌入页面：

```text
同一个 React 应用实例
        │
        ├─ 保持 AdminProvider / apiClient / 已加载插件
        ├─ URL 变成 /embed-shell/users
        └─ useParams().pageKey 变成 users
```

所以它不是“每次重新开一个应用”。

### 外部系统每次修改 iframe src

如果外部系统这样做：

```ts
iframe.src = '/embed-shell/users?token=xxx';
```

浏览器会重新加载 iframe，这相当于重新启动 iframe 内部的 NocoBase 前端应用。实现简单，但切换成本更高。

更平滑的方式是后续增加 `postMessage`：

```text
外部应用导航点击
        │
        ▼
iframe.contentWindow.postMessage({ type: 'NOCOBASE_EMBED_NAVIGATE', pageKey: 'users' })
        │
        ▼
EmbedShellLayout 收到消息
        │
        └─ navigate('/embed-shell/users')
```

这样外部系统控制导航，但 iframe 内部不会整页刷新。

## 是否需要 wujie

当前不建议一开始就上 wujie。原因是 NocoBase 前端并不是一个普通静态页面，它依赖自己的插件系统、路由、认证存储、全局上下文、动态 schema、FlowEngine 和 WebSocket。用微前端框架能做，但会增加下面几类复杂度：

- 子应用 basename、history、资源路径需要额外处理
- token、sessionStorage、localStorage 隔离策略要重新确认
- NocoBase 插件运行时可能依赖 `window` 和全局副作用
- 升级 NocoBase 后，微前端适配层更容易受影响

当前最简洁、风险最低的路径是：

```text
第一阶段：iframe + /embed-shell + token
第二阶段：postMessage 控制 shell 内部路由
第三阶段：如果必须共享 DOM、样式或无 iframe，再评估 wujie
```

## FlowPage 和 Schema 是什么

### UI Schema 页面

传统 NocoBase 页面主要靠 UI Schema 描述界面结构。页面、区块、字段、操作按钮等都是 schema 节点。

渲染方式大致是：

```text
uid
 │
 ▼
RemoteSchemaComponent
 │
 ├─ 拉取 ui schema
 ├─ 解析 x-component / x-decorator / x-settings
 └─ 渲染表格、表单、详情等区块
```

所以对 UI Schema 页面，可以传 `blockUid` 来只渲染页面内某个区块。

### FlowPage

FlowPage 属于新的前端流引擎页面。它不是单纯拿一个 UI Schema UID 给 `RemoteSchemaComponent` 渲染，而是依赖 FlowEngine、route context 和 `FlowRoute`。

渲染方式大致是：

```text
pageUid
 │
 ▼
查找 route，确认是 flowPage
 │
 ▼
补 CurrentPageUid / CurrentRoute / flowEngine route context
 │
 ▼
FlowRoute
```

所以 FlowPage 嵌入时要走 `FlowRoute`，否则容易出现“不报错但没有内容”。

## 当前验证路径

本地验证可以按下面顺序：

1. 确认插件启用：`@nocobase/plugin-embed`
2. 打开薄路由壳：

```text
http://localhost:13002/embed-shell/roles?token=<token>
```

3. 点击顶部的 `Role test` / `User test`，确认地址变化但页面不整页刷新。
4. 单独打开块级嵌入链接：

```text
http://localhost:13002/embed/pll1hobgi2y/7f2f5c8312a?token=<token>
http://localhost:13002/embed/k1efya70sq6/90ee26e8a04?token=<token>
```

5. 用 React DevTools 查看核心组件名：

```text
EmbedShellLayout
EmbedShellNav
EmbedShellPage
EmbedPageRenderer
EmbedFlowPage
Page
PageContent
LayoutContent
```

## 迁移到 create-nocobase-app 开发

如果后续不在 NocoBase 源码安装仓库里继续开发，而是迁移到 `create-nocobase-app` 安装方式，建议把它作为“本地插件包”迁移，不要只复制几个源码文件。

推荐目录：

```text
<create-nocobase-app>/
└─ packages/
   └─ plugins/
      └─ @nocobase/
         └─ plugin-embed/
```

至少需要带过去：

```text
package.json
src/
client.js
server.js
client.d.ts
server.d.ts
.npmignore
```

当前新增的服务端集合也必须包含：

```text
src/server/collections/embedShellPages.ts
```

注意这个插件包的 `client.js` 和 `server.js` 指向 `dist`：

```js
module.exports = require('./dist/client/index.js');
module.exports = require('./dist/server/index.js');
```

因此在 `create-nocobase-app` 里开发时，要么每次改完 `src` 后重新构建插件，让 `dist` 更新；要么确认目标应用的开发模式会从源码入口编译本地插件。否则只改 `src`，运行时可能仍然读取旧的 `dist` 产物。

迁移后的基本步骤：

```bash
yarn install
yarn nocobase db:sync
yarn pm enable @nocobase/plugin-embed
yarn dev
```

如果目标应用已经安装过官方 `@nocobase/plugin-embed`，需要确认本地 workspace 插件包优先于 `node_modules` 里的官方包。版本也要尽量和当前源码仓库一致或接近，否则 `@nocobase/client`、路由注册和插件设置页 API 可能有兼容性差异。

## 常见问题

### 直接 404

优先检查是否访问了已注册路由：

```text
/embed/:name
/embed/:name/:blockUid
/embed-shell
/embed-shell/:pageKey
```

如果是源码热更新后仍 404，重启前端服务，确认插件客户端代码重新编译。

### 没有内容也不报错

常见原因：

- 页面是 FlowPage，但走了 `RemoteSchemaComponent`
- `pageUid` 不在当前用户可访问的桌面端路由里
- 没有登录，也没有拼 `?token=xxx`
- `blockUid` 只适用于 UI Schema 区块，不适用于直接截取 FlowPage 的内部块

### 为什么 `/embed-shell` 里才有导航

`/embed/...` 是单页面嵌入入口，目标是尽量纯净，只显示被嵌入内容。

`/embed-shell/...` 是我们新增的薄路由壳，才负责多个嵌入页面之间的切换。

## 后续建议

当前已经从“源码硬编码”演进为“服务端配置表 + 插件设置页”。后续可以继续增强外部系统控制能力：

```text
方案 A：继续使用插件设置页维护 key/pageUid/blockUid
适合页面少、由 NocoBase 管理员配置的场景。

方案 B：由外部系统通过 postMessage 下发 pageKey 或目标配置
适合外部系统完全接管菜单和路由。

方案 C：把配置 API 对接到外部系统
适合外部系统作为主数据源，NocoBase 只负责渲染。
```

最推荐的下一步是方案 B 的轻量版：保留 `/embed-shell`，增加 `postMessage` 导航协议。这样外部应用控制导航，NocoBase 只负责在同一个嵌入应用实例里切换内容。
