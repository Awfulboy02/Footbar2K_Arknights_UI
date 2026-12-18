# 罗德岛 · 夜航 02

为本地 CD 收藏设计的《明日方舟》非官方音乐界面。项目包含独立运行的罗德岛播放器网页，以及 foobar2000 的原生 CD 曲库布局。两者各自读取本机音乐，目前没有共享播放进度和队列。

![夜航播放台，展示三位干员、波形和八张示例唱片](docs/preview.png)

## 快速体验

下载仓库 ZIP 并完整解压，用 Windows 版 Edge 打开 `index.html`。演示版内含 8 张虚构唱片、50 首模拟曲目和波形，可离线浏览，不含录音。

- **播放台**　单击封面查看曲目，选曲后回到播放台。点击专辑名或「播放队列」可以再次打开当前专辑。波形可拖动，空格键可在页面主体有焦点时控制播放。
- **唱片库**　按 CD 系列、专辑艺术家筛选，或搜索专辑名、艺术家及曲名。
- **场景设置**　右上角切换白昼、夜航和自动模式。自动模式以本地时间 06:00 和 18:00 为界。可以分别隐藏干员、关闭舰灯与飘尘。设置在本次打开期间有效。

## 在 foobar2000 中使用

[原生布局安装与恢复说明](foobar2000/README.md) 包含组件来源、文件校验值和导入步骤。使用 Default User Interface 和第三方 Facet Browser，导入列设置和 `CD Library.fth` 后，可按系列和艺术家筛选封面墙。请先导出自己的配置。

`foobar2000/panel.cjs` 和 `foobar2000/build-theme.cjs` 是面板配置与主题的生成源码。原生主题不加载网页场景。当前没有独立的罗德岛 DLL，仓库也不分发第三方组件安装包。

## 让网页播放本机 WAV

使用 Node.js 运行 `catalog.cjs`，无需额外 npm 包。脚本按清单顺序建立索引，支持每轨独立的 44.1 kHz、16 位、双声道 PCM WAV。每首歌抽取 256 个片段生成波形与双声道电平。电平来自文件采样，不能反映声卡实时输出。

1. 在仓库下新建 `local` 文件夹。将自己的清单以 UTF-8 保存为 `local/library.json`。示例使用一张 CD 和一首歌。

```json
[
  {
    "series": "夜航",
    "artist": "Dockside Ensemble",
    "album": "Night Watch",
    "year": 2024,
    "disc": 1,
    "dest": "夜航/Night Watch",
    "coverName": "cover.jpg",
    "tracks": [
      {"title": "Midnight Radio", "performer": "Dockside Ensemble", "src": "audio/01.wav"}
    ]
  }
]
```

2. `src` 可以是本机绝对路径，或相对于清单的路径。上例对应 `local/audio/01.wav`。按以下命令，封面应位于 `local/covers/夜航/Night Watch/cover.jpg`。封面支持 JPG 和 PNG。多碟专辑每碟一个对象，共用唯一的 `dest`，`disc` 从 1 连续编号，曲目按数组顺序排列。
3. 在项目根目录运行以下命令。

```powershell
node catalog.cjs "./local/library.json" "./local/covers"
```

4. 用 Edge 打开生成的 `index.local.html`，选曲后按播放键。修改清单或移动文件后重新执行命令即可。原始 WAV 只读，脚本把封面副本和含本机路径的索引保存在 `assets/covers/`、`assets/collection.js`。这些文件和 `local/` 已加入 Git 忽略规则，请勿公开打包自己的工作目录。

## 美术与归属

`assets/` 包含本舰昼夜场景、音像档案室与试听室背景、阿米娅、凯尔希和迷迭香的透明小像。迷迭香使用白色睫毛、右耳通讯夹、披在肩上的制服、白色无袖连衣裙和腿部装备绑带。界面插画由 AI 辅助创作，演示封面由 `assets/demo.js` 生成。

这是独立的同人项目，与游戏及播放器官方无隶属关系。游戏角色、标识和相关设定归各自权利人所有。仓库不包含个人唱片目录、商业唱片封面、音乐录音或用作参考的同人原图。
