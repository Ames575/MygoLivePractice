# 精细模型和双曲动作

在仓库根目录用 Python 3.12 构建。只改动作或贴图时不需要原演出 HTML、视频或音频。

```sh
python3 -B scripts/build-performances.py --output-dir .local-performances
```

这会生成或替换 `mayoiuta.local.js` 和 `tanebi.local.js`，打印两份脚本的 SHA-256，保留目录里的音频。提交修改时只提交源文件，`.local-performances/` 已被 Git 忽略。

## 从哪里改

| 内容 | 源文件 |
| --- | --- |
| 角色骨架、材质、网格顺序和表情通道 | [models/actors](models/actors) 下每人的 `model.json` |
| 衣服、眼睛、头发和乐器贴图 | [models/textures](models/textures) 中的 WebP。角色贴图清单见 [textures.json](models/textures.json) |
| 吉他、贝斯、鼓组、鼓棒、拨片、话筒 | [instruments.json](models/instruments.json)、[instruments](models/instruments)、[drums.json](models/drums.json)、[picks.json](models/picks.json) |
| 《迷星叫》骨骼、表情、接触点、机位和灯光 | [mayoiuta](mayoiuta) 下的角色目录、[采样代码](mayoiuta/performance.js)、[时间轴](mayoiuta/timeline.json)、[灯光](mayoiuta/lights.json) |
| 《焚音打》音符、弦品、节拍和小节 | [tanebi/score](tanebi/score) 中五份成员谱面和 `songScore.json`，共 250 小节 |
| 《焚音打》按弦、拨弦、击鼓、主唱手势和表情 | [strings](tanebi/strings)、[drums](tanebi/drums)、[singer](tanebi/singer)、[face](tanebi/face) |
| 《焚音打》走位、转身、运镜和尾奏 | [舞台动作](tanebi/stage)、[130 个镜头](tanebi/stage/liveEdit.json) |
| 多人材质、灯轨、描边、加权透明与后期 | [共用渲染管线](RENDERING.md) 和 [Meteor 源码](../assets/meteor) |
| 本机曲目包接入与精细模型默认渲染 | [舞台适配](../assets/concert-shows.js)、[渲染器](../assets/concert-renderer.js)、[资源校验](../server/local_shows.py) |
| 舞台摆位、播放时钟和曲目适配 | [通用舞台](../assets/universal-stage.js)、[乐队灯光](../assets/band-lighting.js)、[两曲专属舞台](../assets/concert-stage.js)、[主循环](../assets/mayoiuta.js)、[第二曲适配器](../scripts/tanebi-adapter.js) |

例如，调整《焚音打》第 148 小节灯的扶耳动作时，修改 [hands.js](tanebi/singer/hands.js) 中的 `ear` 时间窗，重建后在约 3 分 06 秒检查抬手、交接和放下。调整谱面时，保留歌曲开头的负时间预拍。若修改从《迷星叫》采样的参考帧，还要同步 [共享待机帧表](../server/concert_idle.py)。

## 本地验证

仅检查构建、脚本语法和模型接触时，可执行以下命令。接触检查使用上面已生成的脚本。

```sh
python3 -B scripts/build-performances.py --check
MYGO_MAYOIUTA_DIR="$PWD/.local-performances" node scripts/check-mayoiuta-contacts.cjs
```

播放测试需要自行提供与时间轴匹配的 `迷星叫.mp3`（约 103.817 秒）和 `焚音打.mp3`（7th 版，约 316.256 秒）。将音频放入同一个 `.local-performances/`，按根目录 README 安装服务端依赖后启动。

```sh
MYGO_MAYOIUTA_DIR="$PWD/.local-performances" \
MYGO_TANEBI_DIR="$PWD/.local-performances" \
python3 -B -m server.app --host 127.0.0.1 --port 18768
```

打开 [本机精细舞台](http://127.0.0.1:18768/?hd=1) 或 [《焚音打》](http://127.0.0.1:18768/?hd=1&song=tanebi)。修改源文件后重新构建并重启本机服务。生产环境仍使用独立的只读版本目录，合并源文件不会自动覆盖已安装的演出包。

## 二进制格式

所有数值采用小端序。`.zlib` 文件可用 Python 标准库的 `zlib.decompress` 解压，修改后用 `zlib.compress` 写回。构建器直接封装原压缩流，未修改的文件无需重新压缩。

- 每个角色网格的 `xyz`、`normal`、`uv` 和 `weights` 分别为每顶点 3、3、2、4 个 Float32。`joints` 为每顶点 4 个 Uint16，`idx` 为三角形索引 Uint16。`bind` 按对应的 `rig.skins` 排列，每个关节 16 个 Float32。`delta` 是按 `active` 顺序排列的表情相对位移。
- 乐器几何先存每顶点 8 个 Float32（位置、法线、UV），再存 Uint16 索引。`pick.bin` 采用同样的格式，直接读取即可。
- 《迷星叫》有 6,229 帧，每秒 60 帧。`pose` 每帧为根位置的 3 个 Int16 和每个 `targets` 骨骼的 4 个四元数分量。`off` 是 `alt` 对应的备用旋转。两者使用逐帧 Int16 差分，读取时按通道累加并保留 16 位，写回时重新求相邻帧之差。
- `facial` 每帧 32 个 Uint16，除以 32,000 得到权重。`goals` 每帧四组位置和权重，共 16 个 Float32。`track.zlib` 按轨道排列，每帧 8 个 Float32，存放道具和相机数据。

## 来源

精细角色和乐器由《迷星叫》（曲目 489）的原生 3D Live 素材转换而来。《焚音打》采用 7th 演出时间轴和五人编排，部分指法与走位为推定。模型、贴图及原始动作的权利归各自权利人所有，代码依赖的许可不涵盖这些素材。解压库 [fflate 0.6.9](vendor/fflate-0.6.9.min.js) 保留原 MIT 许可。步态数据采用 Quaternius UAL Standard（CC0）。本目录不包含歌曲音频或演出录像。
