# @miorin/dsh-global-overlay

[English](README.md) | 中文

供 DeepSeek Harness 客户端插件复用的全局独占浮层协调与跨平台快捷键注册辅助包。

页面级管理器保证同一时刻只有一个浮层处于激活状态；其他提供方请求打开时自动切换，
所有受管浮层共用一个 DSH 快捷键模态作用域。
不变量、内容提供方边界、快捷键辅助规则与焦点交接规则见 [DESIGN.md](DESIGN.md)。

## 安装

插件将本包列为 `devDependencies`，由 esbuild 在构建时内联进各自的 `client.js`，`react` 保持外置。

```sh
pnpm add -D @miorin/dsh-global-overlay
```

## 用法

在插件的 effect 中注册浮层，并用 `OverlayOutlet` 包住 `shell.overlay` 入口：

```tsx
import { OVERLAY_MODAL, OverlayOutlet, getOverlayManager } from '@miorin/dsh-global-overlay'

const overlay = getOverlayManager().register('my-dialog')
ctx.effect(() => () => { overlay.dispose() }, 'my-dialog')

ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'my-dialog', locale: NS }, () =>
  <OverlayOutlet overlay={overlay}>
    <MyDialog onClose={() => overlay.close()} />
  </OverlayOutlet>))
```

注册接受共享模态作用域、并在冲突时回退为未绑定的快捷键：

```ts
import { registerOverlayShortcut } from '@miorin/dsh-global-overlay/shortcuts'

const stopShortcut = registerOverlayShortcut(ctx.shortcuts, {
  id: 'my-dialog.toggle',
  label: 'Toggle dialog',
  binding: 'Mod+Shift+O',
  run: overlay.toggle,
})
```

`./shortcuts` 子路径不依赖 React（`react` 为可选 peer dependency），导出 `crossPlatformDefaults`、
`OVERLAY_SHORTCUT_MODALS`、`OVERLAY_SHORTCUT_REGIONS`、`isOverlayShortcutContext`、
`registerShortcutWithFallback` 与 `registerOverlayShortcut`。
所有快捷键辅助函数与类型同时从根入口 `@miorin/dsh-global-overlay` 重导出。

浮层根元素声明 `data-shortcut-modal={OVERLAY_MODAL}`（原生 `Modal` 使用 `shortcutModal={OVERLAY_MODAL}`）。
关闭时若要把焦点交给其他界面，向 `close()` 传入 `{ restoreFocus: false }`。
打开浮层的控件已从页面移除、且有特定回退控件时，注册时提供 `fallbackFocus`。

## 开发

运行 `pnpm install --frozen-lockfile` 与 `pnpm run check`。
构建产物写入 `dist/`；消费插件从该目录内联本包，运行时使用 DSH 提供的 React。
