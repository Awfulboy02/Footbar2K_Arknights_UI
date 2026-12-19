# 罗德岛 · 夜航 03

**Rhodes Island Night Watch · foobar2000 for Windows · 第三版定稿**

把本地 CD 收藏放进一座罗德岛播放台。你可以从封面墙选一张唱片，按原碟顺序听完，或收起唱片墙，在舰桥、办公室和雨夜甲板之间切换。音乐由 foobar2000 播放，界面通过 WebView 面板读取进度和播放列表。

> **本项目是个人制作、无盈利、非商业的《明日方舟》同人项目，仅用于个人兴趣与技术交流。** 与《明日方舟》及 foobar2000 官方均无隶属、合作或授权关系。

![舰桥播放台，含三位干员、波形与八张虚构唱片](docs/preview.png)

## 选择使用方式

| 想做什么 | 从哪里开始 |
| --- | --- |
| 预览界面 | 下载并完整解压项目，用 Edge 打开 `index.html`。标有 `DEMO` 的页面含 8 张虚构唱片、50 首示例曲目和合成波形，仅供浏览，没有录音。 |
| 播放自己的 CD 抓轨 | 准备独立的 Windows x64 便携版 foobar2000，按下方说明生成曲库，再按[面板安装指南](foobar2000/NIGHTWATCH.md)导入主题。 |
| 继续使用旧版原生唱片墙 | 参阅 [Facet Browser 布局](foobar2000/README.md)。这是另一套可选布局，安装夜航 03 无需导入它。 |

预览同步歌词时，选择 `Night Watch` 的第一首 `Deck 04`，按 `I` 进入沉浸页，把波形拖到 `01:08`。下面的画面使用项目自带的原创示例文本。

![雨夜甲板沉浸播放，左侧封面，右侧中英双语时间轴](docs/lyrics.png)

## 把唱片接入 foobar2000

本版在 **foobar2000 2.26.4 x64、Default User Interface、WebView 0.2.1.0、WebView2 Runtime 和 Node.js 24** 上验证。构建脚本只使用 Node.js 内置模块，无需安装 npm 依赖。请从各自官方渠道获取 [foobar2000](https://www.foobar2000.org/download)、[WebView 组件](https://www.foobar2000.org/components/view/foo_uie_webview)、[WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) 和 [Node.js](https://nodejs.org/)。

### 1. 准备清单和封面

当前索引器支持**每轨一个 WAV 文件，PCM 44.1 kHz、16 位、双声道**。在项目根目录下创建 `local/library.json`，用 UTF-8 保存。以下是一张单曲 CD 的最小示例，文件名请替换成自己的。

```json
[
  {
    "series": "夜航",
    "artist": "Dockside Ensemble",
    "album": "Night Watch",
    "year": 2024,
    "releaseId": "night-watch-cd-2024",
    "disc": 1,
    "dest": "夜航/Night Watch",
    "coverName": "cover.jpg",
    "tracks": [
      {
        "title": "Deck 04",
        "performer": "Dockside Ensemble",
        "src": "audio/01.wav"
      }
    ]
  }
]
```

- `src` 是相对清单的路径或本机绝对路径。示例引用 `local/audio/01.wav`，也可以直接指向原来的抓轨目录，无需复制录音。
- 封面放在 `local/covers/夜航/Night Watch/cover.jpg`。支持 JPG 和 PNG。`dest` 是相对于封面根目录的发行版目录。
- 多碟套装每碟写一个对象，共用 `dest` 和 `releaseId`，`disc` 从 1 连续编号。每碟按实际轨序填写 `tracks`。
- `releaseId` 可省略，默认使用 `dest` 派生标识。建议为不同发行版设置不同且固定的 `releaseId`，移动文件时保留它，以便找回对应的歌词与收藏。

### 2. 构建曲库

在项目根目录运行以下命令。

```powershell
node catalog.cjs "./local/library.json" "./local/covers"
```

脚本读取 WAV 文件头并抽样，生成 `assets/collection.js`、封面副本和 `index.local.html`。默认在 `local/nightwatch-cues/` 为每碟生成一个多文件 CUE。已有符合要求的 CUE 时，可在该碟对象里填写 `cuePath`。此文件须使用 UTF-8，每轨单独引用对应 WAV，起点为 `INDEX 01 00:00:00`。整轨镜像和带分轨偏移的 CUE 暂不支持。

原始 WAV、用户提供的 CUE 和歌词文件只读。新增唱片后更新清单，重新运行同一命令并重开播放器。

### 3. 生成并导入面板

在独立便携版中安装 WebView 组件。将下方路径换成包含 `foobar2000.exe` 的目录，再运行主题生成器。

```powershell
node foobar2000/build-nightwatch.cjs "D:\Apps\foobar2000-portable"
```

生成器将主题写入 `local/NightWatch03.fth`。在 foobar2000 的 **Preferences → Display → Default User Interface** 中先导出原布局，再用 **Import Theme** 导入新主题。详见[安装、验证与回退](foobar2000/NIGHTWATCH.md)。

首次播放前请检查输出设备和音量。`STANDBY` 表示播放器已经连接并待机，`OFFLINE` 表示未连接。直接用浏览器打开本地页面时不会启用第二套音频引擎。

## 日常使用

| 入口 | 操作 |
| --- | --- |
| 播放台与唱片库 | 点封面查看分碟曲目，点曲名播放。按系列或专辑艺术家筛选，也可搜索专辑、曲名和艺术家。 |
| 播放列表 | 查看当前 foobar2000 列表并跳转至已收录的曲目。未建立列表时显示待播唱片。手动插队的顺序不在此列。 |
| 沉浸播放 | 按 `I` 切换，按 `Esc` 返回。点击歌词跳转，未载入歌词时显示唱片资料和场景。原生窗口可最大化，标题栏及菜单仍保留。 |
| 同步歌词 | 在沉浸页选择或拖入 `.lrc`。支持同一时间的双语行、多时间标签和单曲 0.1 秒校准。也可放在 `local/lyrics/夜航/Night Watch/Disc 01/01.lrc`，重建索引后生效。 |
| 音频信息 | 点击 WAV 参数区。波形和双声道条来自每轨 256 段文件抽样。无法读取的解码器、DSP、输出设备及 DAC 格式会明确标注，界面不据此判断位完美输出。 |
| 场景设置 | 本舰可按本地时间自动切换昼夜，另有舰桥、博士办公室和雨夜甲板。可分别开关环境效果和三位干员小像。 |
| 聆听档案 | 收藏曲目或整张唱片，浏览最近播放及每周逐日时长。按实际进度计时，暂停和跳过的时段不计入。可导出、恢复或清空本机记录。 |

页面主体获得焦点时，空格键控制播放或暂停，方向键左右跳转 5 秒。再次打开时优先跟随正在播放的曲目，否则恢复上次位置并等待手动播放。面板未运行期间不会补记时长。

## 数据、备份与测试

- 收藏、历史、歌词导入与偏移、场景偏好和续播位置保存在当前 WebView 配置中。更换配置或移动项目之前，建议在「聆听档案」里导出 JSON。备份可能含个人听歌记录及歌词，请私下保存。
- 本机生成的索引、CUE 和主题含绝对路径。`.gitignore` 已排除常用生成目录与文件。分享时请使用仓库的干净副本，避免打包个人工作目录。
- 运行 `node --test tests/*.test.cjs` 检查曲库、歌词和播放适配逻辑。更多验证范围见[验收记录](docs/verification.md)。

## 同人声明与致谢

本项目免费分享，无付费功能、广告或商业推广。游戏名称、角色、标识及相关设定归各自权利人所有。阿米娅、凯尔希、迷迭香小像与场景插画采用 AI 辅助创作。演示唱片、封面与歌词为本项目示例，仓库不分发私人曲库、商业唱片封面、音乐录音、参考同人原图或第三方软件安装包。

感谢 [foobar2000](https://www.foobar2000.org/) 和 [WebView 面板作者](https://github.com/stuerp/foo_uie_webview) 提供播放器及接口。各第三方项目遵循各自的使用条款。涉及署名或素材权益的问题，欢迎通过 [Issues](https://github.com/Awfulboy02/Footbar2K_Arknights_UI/issues) 联系。
