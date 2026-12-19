# 夜航 03 · foobar2000 面板安装

夜航 03 使用 foobar2000 的 **Default User Interface** 和 **WebView** 面板。播放、暂停、切歌和音量均由 foobar2000 执行。只想看看界面时，可以直接在浏览器打开项目根目录的 `index.html`。浏览器预览不出声。

## 1. 准备便携版和曲库

1. 从 [foobar2000 下载页](https://www.foobar2000.org/download) 获取 Windows x64 安装程序。选择 **Portable installation**，安装到独立目录，例如 `D:\Apps\foobar2000-portable`，使用 **Default User Interface**。
2. 在该便携版中打开 **File → Preferences → Components → Install…**，安装 [WebView 组件](https://www.foobar2000.org/components/view/foo_uie_webview) 并按提示重启。面板需要 [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。夜航 03 无需安装 Facet Browser。
3. 按[项目说明](../README.md)建立本地索引，确认仓库根目录有 `index.local.html` 和 `assets/collection.js`。项目文件夹仍会在播放时使用，请把它放在固定位置。

实测组合为 foobar2000 2.26.4 x64、WebView 0.2.1.0 和 Node.js 24。组件接口与配置格式见 [WebView 项目](https://github.com/stuerp/foo_uie_webview)。

## 2. 在本机生成主题

在仓库根目录打开 PowerShell，将命令中的路径换成**包含 foobar2000.exe 的便携版目录**。

```powershell
node foobar2000/build-nightwatch.cjs "D:\Apps\foobar2000-portable"
```

脚本检查便携版标记、播放器和 WebView 的 x64 文件、本地页面与曲库索引，然后生成 `local/NightWatch03.fth`。重复运行会更新这份文件。脚本只读检查安装目录，启动与应用布局由你在播放器中操作。

## 3. 导入与验证

1. 打开该便携版，在 **File → Preferences → Display → Default User Interface** 中点击 **Export Theme**，将原布局另存。
2. 点击 **Import Theme**，选择上一步生成的 `local/NightWatch03.fth`，应用更改。界面保留了 foobar2000 的原生菜单，方便选择输出设备和恢复布局。
3. 先调低播放器音量。单击封面并选择一首曲目，确认原生状态栏与夜航播放台同步变化。用原生菜单切歌，再检查标题和进度是否同步。
4. 需要回退时，在同一设置页用 **Import Theme** 导回原先保存的布局。

## 维护与排查

- **提示缺少文件**　检查命令中的目录是否为正确的便携版。脚本会检查 `portable_mode_enabled` 和 `profile/user-components-x64/foo_uie_webview/` 内的 `foo_uie_webview.dll`、`WebView2Loader.dll`。
- **出现组件示例页或空白**　检查 **Preferences → Display → WebView** 中的模板路径，应指向仓库里的 `index.local.html`。可在 foobar2000 控制台查看 WebView 消息。
- **更新曲库**　重新运行曲库脚本，重开播放器。移动项目或便携版目录后，重新生成并导入主题。搬迁前建议在「聆听档案」导出备份。
- **隐私**　主题内有本机页面与 WebView 数据目录的绝对路径。请只在本机使用生成的主题、索引和档案备份。公开的 [CD Library.fth](./CD%20Library.fth) 仅提供主题底板，夜航生成器会完整替换其中的页面布局。
