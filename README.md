# MyGO!!!!! Live Practice

基于 **Three.js** 构建的浏览器端 **MyGO!!!!!** 3D Live House 前排打 Call 模拟器，支持桌面键盘、手机触控、游戏手柄、多人联机房间、实时聊天、B 站背景巨幕与标签页高清投屏、内置 BGM 播放以及中/日双语切换。

---

## 主要功能

### 1. MyGO!!!!! 3D Live House 舞台
- **五人乐队配置**（下手→上手）：千早爱音（Gt. `#ff8899`）、长崎爽世（Ba. `#ffdd88`）、高松灯（Vo. `#77bbdd`，默认推）、椎名立希（Dr. `#7777aa` + 鼓台）、要乐奈（Gt. `#77dd77`），配以 3D 乐器、舞台音箱、雨夜蓝主题灯光、3D 下雨粒子与动态 `MyGO!!!!!` 巨幕背景。
- **6 种固定视角（`C`）**：TPP 背后 / FPP 主观（已优化身高平视舞台与物理向下甩头视角）/ 侧面 / 舞台侧 / 推的视角 / 全景。
- **沉浸式控制**：支持浏览器一键 **全屏（`⛶ 全屏`）** 与 **完全隐藏界面（`H`）**（隐藏底部操作栏与顶部工具栏，适合录屏或专心看演出，键盘快捷键全程可用）。

### 2. 丰富的打 Call 动作与持物系统
- **跳跃与律动**：跳跃（`Space`，支持长短按高度）、起跳蓄力 / 反弓 / 后空翻（`S`）、连续跳跃锁定（`Q`）、BPM 纵摇（`V`）。
- **双臂独立操作**：
  - **左右手挥棒**（`R` / `U`）：胸前按拍前后挥动，跟随敲击节奏变速；
  - **左右手举挥**（`F` / `J`）：长按举高前推、松手回位（保证完整回位，停止点击后停留预备位 `0.5s` 再平缓收回）；
  - **单独右手指推**（`E`）与 **指推 / 挥手切换**（`G`）；
  - **下压手臂**（`Z`）：右手完全伸直并伸出食指，从 `+30°` 下压至 `0°` 水平再抬起，单次点击下压两次，速度跟随敲击节奏。
- **全身与互动动作**：
  - **甩头**（`Y`）：长按前倾 `85°`、松手经 `-10°` 回弹后保证回正 `0°`（主观视角同步俯仰）；
  - **搭肩摇 / 勾肩**（`K`）：与左右邻座搭肩摇摆，单次点击保证完成「中间 → 最右 → 中间 → 最左 → 回中」完整周期；
  - **拍手**（`B`）：按次快速拍手；
  - **扇形挥棒**（`M`）：头顶约 `90°` 低延迟跟手扇形挥舞；
  - **架起 Lift**（`L`）、**扶 / 松栏杆**（`X`）、**切换推**（`O`）。
- **自定义应援棒颜色（与「推」完全解耦）**：
  - 左右手独立切换持物（`N` / `P`：空手 / 应援棒 / UO）；
  - 顶部 **「棒色」** 悬浮调色盘支持 **双手同步 / 仅左手 / 仅右手** 独立配色，内置 MyGO!!!!! 五人成员色 + 9 种常见 Live 应援色 + 任意 RGB 取色器，切换「推」不再覆盖应援棒颜色。

### 3. 拟真 UO 化棒与物理光效系统（设置 → `🔥 UO`）
- **对敲点亮前置动作**：开始转 UO（`T`）或将左右手切为化棒（`N` / `P`）时，角色会先掏出两根不发光的暗棒在胸前 X 形对敲碰撞（附带光学闪光与震动），点亮后再握持或起转；转 UO 采用按累计圈数缓漂机制，相近几圈轨迹规律一致，持续多转后自然产生有机偏移。
- **三种 UO 形态与精确亮度曲线**：
  - **电化棒**：`0` → `0.5s` 升至 `400` → 持续 `10s` 后衰减至 `300` 无限常亮；按 **`I`** 或顶部按钮可**主动熄灭**，下次重新走完整亮起曲线；
  - **化棒 · EX 橙**：`0` → 对敲 `0.2s` 爆发至白热 `600` → 持续 `10s` 后线性衰减至 `0`；
  - **化棒 · 橙**：`0` → 对敲 `0.3s` 升至 `400` → 持续 `30s` 后线性衰减至 `0`。
- **重敲换新与地上废弃化棒上限 `K`**：化棒模式下按 **`I`**（或烧尽后按 `T`）可将旧一对化棒以抛物线丢到地上（余光在地面继续衰减并投射地面橙色反光），同时掏出新一对暗棒对敲点亮；可在设置中调节单人/联机共享上限 **`K`（`0 ~ 120` 根，默认 `30` 根）** 或一键清理。
- **精致模型与多层光效**：区分一次性大閃光（六角握柄、尾钩环、半透明管壳与内部药液管芯）和电化棒（哑光黑电池手柄、银环与电源开关）两种 3D 外观，搭配五指环握拳模型、自定义 Fresnel 体积柔光 Shader、高斯径向辉光与 EX 镜头拉丝炫光。

### 4. 背景视频巨幕与内置 BGM
- **📺 背景视频**：
  - **B 站官方外链**：输入 BV 号或完整链接，通过 3D 透视联动直接嵌入舞台大屏；
  - **🖥️ 捕获标签页 / 窗口（`getDisplayMedia`）**：可将浏览器其他标签页的高清视频/直播（如 B 站 1080P/4K、直播间、YouTube Live）或播放器窗口实时投射到舞台大屏，内置防回声音频控制与画面铺满裁边；
  - 支持自由调节 **画面大小（`70% ~ 180%`）**、**上下位置（`-3.00m ~ +3.00m`）**，以及一键 **隐藏台上人物/乐器/音响**、**关闭两侧舞台灯**、**隐藏舞台台面**。
- **🎵 BGM 播放器**：内置多首 MyGO!!!!! 曲目并支持本地选文件夹 / MP3 按需懒加载，加载后自动进行 5 秒倒数开播，支持进度拖拽、音量与单曲循环。

### 5. 多人联机房间、实时聊天与全房视频同步
- **低流量纯离散动作同步**：支持最多 **20 人同房**（超过 8 人自动分前后两排错位站位并自动让出 NPC 观众）、任意多房间独立并发；仅同步离散按键/状态事件并对高频连打做 `85–95ms` 节流合并，队友端本地 60fps 确定性还原全部动作与 UO 光效，极省带宽。
- **实时聊天与 3D 头顶气泡**：内置右下角悬浮聊天窗（未读角标、一键应援快捷词、Enter 发送后自动失焦不抢动作按键），发言同时在 3D 人物头顶弹出 4.5 秒实时气泡。
- **全房视频同步**：支持向全房推送当前 B 站 BV 号并发起 **全房 3 秒齐播倒数**、按房间当前估算进度 **一键追上进度**，以及兼容标签页投屏模式的 **仅全房 3 秒倒数**。

---

## 键盘快捷键一览

| 类别 | 按键 | 功能 |
| :--- | :--- | :--- |
| **跳跃 / 律动** | `Space` / `W` / `↑` | 跳跃（长按跳得更高） |
| | `S` / `↓` | 起跳蓄力（长按后松手可触发反弓 / 后空翻） |
| | `Q` / `V` | 锁定连续跳跃 / 纵摇 |
| **手臂挥棒** | `R` / `U` | 左手 / 右手 胸前挥棒 |
| | `F` / `J`（或 `A` / `D` / `←` / `→`） | 左手 / 右手 举挥（长按前推、松手回位） |
| | `E` / `G` | 右手指推 / 切换指推与挥手 |
| | `M` / `Z` | 扇形挥棒 / 右手下压手臂 |
| **持物与 UO** | `N` / `P` | 左手 / 右手 切换持物（空手 / 应援棒 / UO） |
| | `T` / `I` | UO 转圈（未亮先对敲） / 熄灭电化棒或重敲换新化棒 |
| **互动与姿态** | `B` / `Y` / `K` | 拍手 / 甩头 / 搭肩摇（完整周期） |
| | `L` / `X` / `O` | 架起（Lift） / 扶或松栏杆 / 切换推 |
| **视角与界面** | `C` / `H` | 切换 6 种视角 / 完全隐藏或显示界面 |

---

## 运行自托管版本（含完整多人联机）

需要 **Python 3.12** 或更新版本。在仓库根目录运行：

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/python -m server.app --host 127.0.0.1 --port 8080
```

打开 `http://127.0.0.1:8080/`。同一服务提供静态资源、`/healthz`、`/r/{code}` 房间短链重定向和 `/realtime` 同源 WebSocket。在线成员、聊天和动作在该进程内按房间转发，进程重启会结束当前房间会话。

Lightsail 私有预览可以沿用回环监听。在本机另开终端，把 `USER` 和 `LIGHTSAIL_HOST` 换成 SSH 连接信息：

```sh
ssh -N -o ExitOnForwardFailure=yes \
  -L 127.0.0.1:8080:127.0.0.1:8080 USER@LIGHTSAIL_HOST
```

正式部署时，可用进程管理器运行同一命令，在已有 HTTPS 入口代理页面和 `/realtime`。代理应保留原始 `Host` 和 WebSocket Upgrade。启用多个应用进程前，需要先为它们提供共享的房间状态。

### Lightsail 自动发布

在使用 `systemd` 的 Linux 服务器上安装以下服务。运行环境需要 Python 3.12+、`venv`、`curl`、`tar` 和 `flock`。在仓库根目录执行一次：

```sh
sudo useradd --system --user-group --home-dir /opt/mygo-live --shell /usr/sbin/nologin mygo-live
sudo install -d -m 0755 /opt/mygo-live
sudo install -m 0755 deploy/update.sh /opt/mygo-live/update.sh
sudo install -m 0644 deploy/systemd/mygo-live.service \
  deploy/systemd/mygo-live-update.service deploy/systemd/mygo-live-update.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start mygo-live-update.service
sudo systemctl enable mygo-live.service
sudo systemctl enable --now mygo-live-update.timer
```

定时器约每五分钟读取上游 `Ames575/MygoLivePractice` 的 `main`，按提交 SHA 下载源码。新版本先以独立账号安装依赖、运行测试并在 `127.0.0.1:18744` 通过健康检查，再原子切换 `current` 并重启服务。正式端口的检查失败时自动恢复上一个版本，更新器保留当前与上一版。

Cloudflare Tunnel 可以直接指向 `http://127.0.0.1:18743`。在服务器上可用 `curl -fsS http://127.0.0.1:18743/healthz` 检查服务，或用 `journalctl -u mygo-live-update.service -n 30` 查看最近发布结果。

---

## GitHub Pages 单人演示

纯静态单人版本（不含联机 `/realtime` 后端）：

- 默认视角：`https://ames575.github.io/MygoLivePractice/`
- 全景视角：`https://ames575.github.io/MygoLivePractice/?view=wide`

---

## 项目结构

```text
.
├── index.html                    # 前端主应用（3D 舞台、动作系统、UI、联机客户端）
├── assets/                       # 本地 Three.js r128 与应用图标
├── music/                        # 内置 BGM 曲目与 playlist.js 清单
├── server/
│   ├── app.py                    # aiohttp HTTP 静态托管、健康检查与路由入口
│   └── realtime.py               # 同源 WebSocket 多人房间中继（Phoenix 协议）
├── tests/
│   └── test_server.py            # 服务端异步单元测试
├── deploy/
│   ├── update.sh                 # Lightsail 拉取、单测、预检与原子回滚脚本
│   └── systemd/                  # systemd 服务与 5 分钟自动更新定时器
└── requirements.txt              # Python 服务端依赖
```

---

## 贡献者与致谢

感谢以下贡献者与开源项目的支持：

### 贡献者名单
- **[@Ames575](https://github.com/Ames575)**：项目发起与核心开发（MyGO!!!!! 3D 舞台定制、全套打 Call 动作物理与手感设计、UO 对敲/亮度衰减/精致模型与物理光效系统、自定义棒色、B 站巨幕与标签页投屏、内置 BGM 播放器、多人聊天与视频同步）。
- **[@JoeyZhuoer](https://github.com/JoeyZhuoer)**（Joe）：贡献自托管 `aiohttp` 多人实时房间后端（`server/`）、异步单元测试（`tests/`）、Lightsail `systemd` 自动化灰度发布与回滚脚本（`deploy/`）及界面文案精简优化（[#1](https://github.com/Ames575/MygoLivePractice/pull/1)）。

### 特别致谢
- 感谢 **[Let's Masai](https://letsmasai.omanchos.com/)**（[@otkrickey](https://x.com/otkrickey)）提供的 3D Live 前排打 Call 模拟器原始创意与基础场景框架。
- 感谢 **[Three.js](https://threejs.org/)** 与 **[aiohttp](https://docs.aiohttp.org/)** 等优秀开源项目。
