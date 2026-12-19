# foobar2000 原生 CD 曲库 · 旧版可选布局

安装夜航 03 请看 [WebView 面板指南](NIGHTWATCH.md)。本页保留第二版的 Facet Browser 布局，导入后会切换成原生 CD 浏览器。左侧按「CD 系列」和「专辑艺术家」筛选，右侧浏览专辑封面，下方显示大图和曲目列表。

## 安装和导入

1. 安装 [foobar2000 Windows x64](https://www.foobar2000.org/download)，使用 Default User Interface。从 [官方组件库](https://www.foobar2000.org/components/view/foo_facet_browser) 获取 Faris Aljanubi 的 **Facet Browser**。打开 `File → Preferences → Components → Install…`，选择下载的 `.fb2k-component`，应用并按提示重启。
2. 先备份两组设置。在 `Preferences → Display → Default User Interface` 用 **Export Theme** 保存当前布局。在 `Preferences → Media Library → Facet Browser` 用 **Export…** 保存组件设置。若已有名为「唱片选曲」的个人播放列表，请先改名，避免选中专辑时重写该列表。
3. 在 Facet Browser 设置页用 **Import…** 导入 [Facet Browser settings.txt](./Facet%20Browser%20settings.txt)。该操作会替换所有面板共享的列定义、选曲列表名和排序规则，保留现有过滤器和自定义统计项。若要保留已有列，可改在 **Columns → Add new** 逐项添加文件开头的七个中文列，并手动填入文件末尾的列表名和排序规则。详见[组件设置说明](https://faljanubi.github.io/facet-browser/preferences.html)。
4. 在 `Preferences → Display → Default User Interface` 用 **Import Theme** 导入 [CD Library.fth](./CD%20Library.fth)。在 `Preferences → Media Library` 添加自己的音乐目录，等待扫描完成。

单击封面可将曲目送到「唱片选曲」，双击曲目播放。要清除筛选，点选前两栏的 **All** 并清空搜索框。恢复旧布局时，依次导入第 2 步保存的组件设置和主题。

## 曲库约定

- 有 `SERIES` 标签时优先用它。缺少该标签时，按文件上两级目录归类。例如 `系列名/专辑名/Disc 01.cue` 会归到「系列名」。
- 同一套多碟专辑使用一致的 `ALBUM ARTIST` 与 `ALBUM`，每碟分别填好 `DISCNUMBER` 和 `TRACKNUMBER`。在专辑目录放入 `cover.jpg` 或 `cover.png`，或使用播放器支持的内嵌封面。
- 用独立 CUE 目录索引 WAV 时，只把索引目录加入媒体库，避免同一首曲目出现两次。此处不附带任何音源、曲库索引、播放历史或个人路径。

## 重建与校验

直接导入上面两个文件即可使用。开发时可用 Node.js 在本目录执行以下命令，无需安装 npm 包。脚本不读取或更改播放器配置。

```powershell
# 在内存中重建布局并与随附文件逐字节比较
node build-theme.cjs

# 仅在需要保存修改时，覆盖本目录的 CD Library.fth
node build-theme.cjs --write
```

[panel.cjs](./panel.cjs) 负责 Facet Browser v1.4.1 的面板序列化和解析，封面缩放为 108%。[build-theme.cjs](./build-theme.cjs) 写入分栏、播放列表、状态栏、工具栏和颜色。若修改前三个中文列名，请同步更新面板源码和设置文本。脚本采用该版本的配置格式，其他版本未验证。

下表为本次使用的文件及实测 SHA-256，仅供比对同一版本。安装程序和第三方组件请通过上方链接获取。

| 文件 | SHA-256 |
| --- | --- |
| `CD Library.fth` | `59251dacdc764946d0c42564dd5579265e5f818fbbc8cb0e4e39bcdae5cdf4c6` |
| `foobar2000-x64_v2.26.4.exe` | `457347f6124a759208e3a24425351c864072be8394b0c8ea55b1efa7b8730d12` |
| `FacetBrowser-1.4.1.fb2k-component` | `c342db87f33461a219473b5ae30376be3f609f190896a1ad44ed8d3faf6fa257` |
| `x64/foo_facet_browser.dll` | `13298aebfbf99d7e2f9a4c4ee96c65042345451c6237d23586464fb6497f5408` |
