# Build Replay Video · 工程回放视频

一份可安装的 Codex Skill，也是一套本地视频渲染工具。输入截图、录屏和本期工程数据，用一份 JSON 分镜制作带步骤进度、命令摘要、小助手讲解和局部放大的横屏短片。

[观看或下载 30 秒示例](https://github.com/zaoziren-lgtm/build-replay-video/releases/download/v1.0.0/matrix-demo.mp4) · [分镜字段](skills/build-replay-video/references/story.md) · [嘉立创采集](skills/build-replay-video/references/eda.md) · [示例 JSON](skills/build-replay-video/assets/example.json)

![十六键光阵教学演示封面](docs/cover.jpg)

示例里的 4 × 4 键盘由程序绘制，用于说明矩阵寻址，未做电路验证。示例视频为静音版本。渲染器支持独立背景音乐、旁白和提示音，仓库不附带第三方音频、字体或录屏。

## 装进 Codex

把 [Releases](https://github.com/zaoziren-lgtm/build-replay-video/releases) 中的 `build-replay-video.zip` 解压到 Codex 的技能目录。默认路径为 `~/.codex/skills`。解压后应能看到 `build-replay-video/SKILL.md`。也可将本仓库的 `skills/build-replay-video` 目录链接到同一位置。

在技能文件夹中完成下面的依赖安装和环境检查。重新打开 Codex 会话，然后直接描述下一期内容。

> 用 $build-replay-video 把这批截图和录屏做成 90 秒横屏演示。先看效果，再放大一次实际排错。右侧只写本次执行过的操作。给我成片、封面和字幕。

## 本地跑通第一条视频

准备 Node.js 20+、可用的中文字体、PATH 中的 FFmpeg 与 ffprobe。FFmpeg 需包含 libx264 和 AAC。示例完全在本机生成，无需模型密钥或 EDA 客户端。

```sh
git clone https://github.com/zaoziren-lgtm/build-replay-video.git
cd build-replay-video/skills/build-replay-video
npm ci --ignore-scripts --no-audit --no-fund
node scripts/replay.cjs doctor
node scripts/replay.cjs demo ../../../matrix-demo
node scripts/replay.cjs preview ../../../matrix-demo
node scripts/replay.cjs render ../../../matrix-demo 1080
```

渲染后查看 `matrix-demo/成品`。默认输出 1920 × 1080、30 fps，也可用 720 预览。重复渲染自动生成新版本。

## 换成你的项目

1. 在技能目录运行 `node scripts/replay.cjs init ../../../my-episode`，选择一个未占用的目录。
2. 将本期画面和音频放入 `my-episode/素材`。编辑 `my-episode/工程/story.json`，素材路径从项目根目录起算。
3. 用 `validate` 检查素材和时间轴，运行 `preview` 看定位环、字幕和镜头衔接。两条命令都接受项目目录。
4. 运行 `render`。成品包括 H.264 视频、JPG 封面、讲解字幕 SRT（有 caption 时）和 QC 报告。原始视频的声音默认不混入，请用 music 或 cues 添加项目音轨。

| 场景 | 画面 |
| --- | --- |
| questions、challenge | 问题卡片和挑战标题 |
| reveal | 展示成品、关键规格与小助手 |
| step | 左侧操作画布，右侧实际步骤摘要，底部讲解框 |
| showcase、stack | 大幅特写、成片片段、2 至 6 层正交分解动画 |
| results、end | 可核验的结果、限制和片尾署名 |

![示例工程的分镜预览](docs/storyboard.jpg)

## 嘉立创 EDA 可选流程

`scripts/capture.cjs` 读取指定会话当前激活的画布，支持额外采集原理图或 PCB 的检查摘要。它不自动设计新板。先完成当期工程操作，再采集不同阶段。面板里的文字来自分镜，三维模型实拍或渲染需作为视频导入。使用示意图时应在画面中注明。公开素材前，请检查路径、账号、未发布设计和授权范围。

## 回归检查

依赖安装后在仓库根目录运行 `node checks/replay.cjs ../replay-check`，目标目录需尚未创建。检查使用自动生成的图像，覆盖无效分镜、解码、变速、字幕、封面与旧版本保留。输出留在指定目录供人工复核。

## 许可

代码和原创教学示例采用 [MIT License](LICENSE)。外部工具、用户导入的素材和依赖各自遵循原有许可。
