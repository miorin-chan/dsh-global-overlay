# @miorin/dsh-dialog

[English](README.md) | 中文

供 DeepSeek Harness 客户端插件复用的全局单一弹窗协调包。

页面级管理器保证同一时刻只有一个弹窗处于激活状态；其他提供方请求打开时自动切换，
所有受管弹窗共用一个 DSH 快捷键模态作用域。
不变量、内容提供方边界与焦点交接规则见 [DESIGN.md](DESIGN.md)。

## 安装

插件将本包列为 `devDependencies`，由 esbuild 在构建时内联进各自的 `client.js`，`react` 保持外置。

```sh
pnpm add -D @miorin/dsh-dialog
```

## 用法

在插件的 effect 中注册弹窗，并用 `DialogOutlet` 包住 `shell.overlay` 入口：

```tsx
import { DIALOG_MODAL, DialogOutlet, getDialogManager } from '@miorin/dsh-dialog'

const dialog = getDialogManager().register('my-dialog')
ctx.effect(() => () => { dialog.dispose() }, 'my-dialog')

ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'my-dialog', locale: NS }, () =>
  <DialogOutlet dialog={dialog}>
    <MyDialog onClose={() => dialog.close()} />
  </DialogOutlet>))

// 快捷键命令允许共享模态作用域，并切换自己的弹窗：
ctx.shortcuts.register({
  /* ... */
  modals: ['sidebar', DIALOG_MODAL],
  resolve: context => [null, 'sidebar', DIALOG_MODAL].includes(context.modal)
    ? { status: 'handled', run: dialog.toggle }
    : { status: 'pass' },
})
```

弹窗根元素声明 `data-shortcut-modal={DIALOG_MODAL}`（原生 `Modal` 使用 `shortcutModal={DIALOG_MODAL}`）。
关闭时若要把焦点交给其他界面，向 `close()` 传入 `{ restoreFocus: false }`。
来源焦点已断开且有特定回退控件时，注册时提供 `fallbackFocus`。

## 开发

运行 `pnpm install --frozen-lockfile` 与 `npm run check`。
构建产物写入 `dist/`；消费插件从该目录内联本包，运行时使用 DSH 提供的 React。
