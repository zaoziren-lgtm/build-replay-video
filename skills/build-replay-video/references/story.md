# 分镜与渲染

`init` 创建一个待填的工程，你需要把首张图放在 `素材/01-画布.png` 或改分镜指向实际文件。`demo` 会在另一新目录生成三张原创示意图和九个镜头，可离线跑通全流程。两者均拒绝覆盖已有目录。

脚本要求 Node.js 20 或更新版本，FFmpeg 和 ffprobe 在 PATH 内，支持 libx264 和 AAC。没有中文字库时安装 Noto Sans CJK SC，或给分镜的 `font` 字段指定项目内的字体文件。只给项目加入可用的字体。

## 最小可渲染分镜

将以下 JSON 存为项目内的 `工程/story.json` 并准备对应图片。所有素材路径相对项目根目录，使用正斜杠。渲染器只读本地素材。

```json
{
  "title": "面板间距检查",
  "brand": "BUILD LAB",
  "mode": "过程回放",
  "cover": 2,
  "scenes": [
    {
      "type": "step",
      "duration": 4,
      "phase": "定位",
      "visual": "素材/01-画布.png",
      "focus": [0.59, 0.42],
      "zoom": 1.7,
      "tag": "拐点",
      "lines": ["读取原始坐标", "放大检查拐点位置"],
      "caption": "把这里的*拐点*放大。",
      "note": "在原始画布上比较前后位置。"
    },
    {"type":"end","duration":2,"title":"面板间距检查"}
  ]
}
```

## 字段

| 顶层字段 | 约定 |
| --- | --- |
| title、brand、mode | 必填。标题同时用于输出文件名。brand 是左上角短名称。mode 是素材来源提示，如“过程回放” |
| subtitle、cover、font | 可选。副标题、封面时间（秒）、字体路径。默认取成果预览或首镜头开始后 0.45 秒 |
| scenes | 1 至 150 段，按顺序排列。单镜 0.6 至 120 秒，按 30 fps 四舍五入至整帧 |
| music | 可选，如 `{"file":"素材/配乐.wav","gainDb":-3}`。短音乐只有显式设置 `"loop":true` 才会循环 |
| cues | 可选，如 `[{"file":"素材/提示音.wav","at":3.8,"gainDb":-8}]`。at 是相对全片的开始时间，单位秒。独立的旁白音轨也可放这里 |

| 镜头 type | 用途 | 专用字段 |
| --- | --- | --- |
| questions | 问题墙 | title、cards（3 到 6 个短问题，每个最多两行） |
| challenge | 挑战标题与星芒过渡 | title、subtitle |
| reveal | 成品抢先看 | visual、facts（1 至 4 条），可加 title 和 subtitle |
| step | 左画布右执行摘要 | visual、phase、lines（1 至 8 行），heading 可替换右栏小标题 |
| showcase | 大幅展示录屏、分层或 3D | visual，建议填 phase、heading |
| stack | 正交投影分层动画 | layers 为 2 至 6 张同尺寸图片，按自上而下的顺序排列。可选同长度的 labels 和短标题 heading。原图应使用相同中心与比例，层距仅为演示 |
| results | 成绩单 | metrics（1 至 4 对名称和值）、lines（1 至 4 行依据），可加 visual 和 title |
| end | 居中落版 | 可自定义 title、subtitle |

所有镜头均需 duration。常用选项如下。

- caption 是主讲解，尽量 12 至 25 字。note 是第二行，建议少于 40 字。SRT 只含这两行，不含界面文字。星号成对使用，主要用于 caption 以及 questions、reveal 的标题。
- side 决定讲解框在 left 或 right。accent 可设 blue、mint、green、amber、red、purple。tag 为角标。phase 在 step、stack 和 showcase 用于顶部进度，宜短且连续。
- visual 可用 PNG、JPEG、WebP 静态图或 MP4、MOV、MKV、M4V、WebM 视频。视频的 in 为源文件起始秒数，speed 为倍速（0.25 至 50）。例如 `"in":2,"speed":3,"duration":4` 会使用第 2 至 14 秒。原视频音轨默认不进入混音。
- focus 是源素材里的 `[x/宽,y/高]`，左上角为 `[0,0]`。step 和 showcase 显示定位环。标签会出现在侧上方，别让它压住关键说明。zoom 为 1 至 5，按镜头时长从全图缩放到目标。fit 默认为 contain，step 和 showcase 可用 cover 裁切铺满。重要信息靠下时将气泡放另一侧。
- 可用音频格式包括 WAV、MP3、M4A、AAC、OGG 和 FLAC。gainDb 的范围为 −60 至 12。背景乐、音效和旁白先混合再限幅，片尾淡出。不自动降背景声，旁白有需要时先单独混好音。

## 交付与质检

preview 每 12 镜生成一张联系表。render 可指定 720 或 1080，默认 1080。成功解码后交付同名 MP4、JPG、可选 SRT 和 QC JSON。重名自动改用 _v2、_v3。第二次渲染前如调整过标题，文件名也会变化。

`node scripts/replay.cjs check <成片.mp4>` 可单独复查。review 内记录黑屏、冻结和静音的起点。静态图或有意停顿也会触发，需要回看。自动检查无法判断指向是否正确、数字是否真实或字体有没有缺字。
