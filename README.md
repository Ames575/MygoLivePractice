# MyGO!!!!! Live Practice (3D 打 Call 模拟器)

基于 **Three.js** 构建的浏览器端 **MyGO!!!!!** 3D Live House 前排打 Call 模拟器，支持桌面键盘、手机触控、游戏手柄、地下艺骨架回放与开圈、多人联机房间、实时聊天、B 站背景巨幕与标签页高清投屏、内置 BGM 播放以及中/日双语切换。

---

## 主要功能

### 1. MyGO!!!!! 3D Live House 舞台
- **五人乐队配置**（下手→上手）：千早爱音（Gt. `#ff8899`）、长崎爽世（Ba. `#ffdd88`）、高松灯（Vo. `#77bbdd`，默认推）、椎名立希（Dr. `#7777aa` + 鼓台）、要乐奈（Gt. `#77dd77`），配以 3D 乐器、舞台音箱、雨夜蓝主题灯光、3D 下雨粒子与动态 `MyGO!!!!!` 巨幕背景。
- **6 种固定视角（`C`）**：TPP 背后 / FPP 主观（支持三档光学防抖「强 / 标准 / OFF」、平视舞台与物理向下甩头视角）/ 侧面 / 舞台侧 / 推的视角 / 全景。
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
- **自定义应援棒颜色与右手「孔雀」（`🦚 孔雀` / `9`）**：
  - 左手与右手独立切换常规持物（`N` / `P`：仅循环切换 `空手 / 应援棒 / UO`，不会在持物切换中调出孔雀）；孔雀仅可通过专属动作按钮 **`🦚 孔雀`**（或快捷键 **`9`**）调出，右手以 **135° 手臂角高举** **12 管扇形高频爆闪孔雀棒**（再次点击或切换右手常规持物即可收起）；
  - 孔雀棒采用与 **UO 化棒同色系** 的过曝白热核心 + 金琥珀内冕 + 炽烈化棒橙双点光源全场漫射与横向炫光，开启时强光眩目会使**周围观众与玩家产生动态光学模糊效果**；可在 **「设置 → 🔥 UO」** 中自由调节 **孔雀亮度（`200 ~ 1600`，默认 `900`）**；
  - **5 秒光害退场机制**：**连续开启孔雀满 5 秒**会自动触发 `STAFF` 吹哨冲上前强制请出场，并开具可保存图片的专属 **《LIVE HOUSE RiNG 退场通知书》**（联机房间内同步退场表现）。
  - 顶部 **「棒色」** 悬浮调色盘支持 **双手同步 / 仅左手 / 仅右手** 独立定制普通应援棒颜色，内置 MyGO!!!!! 五人成员色 + 9 种常见 Live 应援色 + 任意 RGB 取色器，切换「推」不再覆盖应援棒颜色。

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
- **🎵 BGM 播放器**：内置 MyGO!!!!! 曲目并支持本地选文件夹 / MP3 按需懒加载，加载后自动进行 5 秒倒数开播，支持进度拖拽、音量与单曲循环。

### 5. 多人联机房间、实时聊天与全房视频同步
- **低流量纯离散动作同步**：房间上限由服务端配置，玩家随人数自动分排站位。服务端批量发送密集动作并增量同步成员名单，客户端按顺序还原动作和 UO 光效。
- **实时聊天与 3D 头顶气泡**：内置右下角悬浮聊天窗（未读角标、一键应援快捷词、Enter 发送后自动失焦不抢动作按键），发言同时在 3D 人物头顶弹出 4.5 秒实时气泡。
- **全房视频同步**：支持向全房推送当前 B 站 BV 号并发起 **全房 3 秒齐播倒数**、按房间当前估算进度 **一键追上进度**，以及兼容标签页投屏模式的 **仅全房 3 秒倒数**。

### 6. 地下艺练习与联机开圈
- **动作条**：底部「搭肩摇」右侧的「地下艺」按钮展开菜单，雷蛇、龙茅、村正、罗曼斯直接点选，右侧「＋」展开其余扩展技。每次点选打一技，打完回待机；播放中选下一技会排队，双击同一技立即打断重打。
- **OAD 与抢包**：底栏「OAD」每按一次播放一段，按左、右、左、右循环，每段 2 拍。扩展菜单中的「草拟马我抢不到包」每次播放 2 拍。两者会打断正在播放的其他技，播放中再按同一按钮会排队。
- **停止**：点「停止」或拍手（键盘 `B` 或拍手按钮）会停止当前地下艺并清空队列。
- **BPM 联动**：点顶部 BPM 按钮打拍测速（至少三下，或按住左右滑动直接调速），与舞台「歌曲 BPM」双向同步，共用 80–220 范围。挥棒、举挥、指推、跳跃只做动作，不计入打拍。
- **开圈（单人 / 联机）**：点「开圈」建立圈，圈主可加 NPC，其他成员点「加入」走进圈内；加入的真人都在圈上等距站位、面向圆心，NPC 跟随圈主当前技一起打。圈主长按退圈或离房时按加入顺序交接，非成员保持原站位与原视角不受干扰。晚进房、断线重连、圈主交接后的 NPC、播放技和时间轴都能恢复。
- **开圈仲裁在服务端**：圈 ID、版本、成员、NPC 数量与入场计划由房间进程统一裁决，同一房间不会出现两个圈，先后到达的旧消息按版本丢弃。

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
| **持物、UO 与孔雀** | `N` / `P` | 左手 / 右手 切换常规持物（空手 / 应援棒 / UO） |
| | `9` | 专属动作按钮：右手 135° 高举 / 收起 12 管化棒橙高频爆闪孔雀棒 |
| | `T` / `I` | UO 转圈（未亮先对敲） / 熄灭电化棒或重敲换新化棒 |
| **互动与姿态** | `B` / `Y` / `K` | 拍手 / 甩头 / 搭肩摇（完整周期） |
| | `L` / `X` / `O` | 架起（Lift） / 扶或松栏杆 / 切换推 |
| **视角与界面** | `C` / `H` | 切换 6 种视角 / 完全隐藏或显示界面 |

---

## 运行自托管版本（含完整多人联机）

联机房间、聊天、房间媒体与语音只有自托管后端提供；GitHub Pages 上是单人版本。

需要 **Python 3.12** 或更新版本。在仓库根目录运行：

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/python -m server.app --host 127.0.0.1 --port 8080
```

打开 `http://127.0.0.1:8080/`。同一服务提供静态资源、`/healthz`、`/r/{code}` 房间短链重定向、`/rooms` 在线房间列表和 `/realtime` 同源 WebSocket。在线成员、聊天、开圈状态和动作都在该进程内按房间处理，进程重启会结束当前房间会话。

Lightsail 私有预览可以沿用回环监听。在本机另开终端，把 `USER` 和 `LIGHTSAIL_HOST` 换成 SSH 连接信息：

```sh
ssh -N -o ExitOnForwardFailure=yes \
  -L 127.0.0.1:8080:127.0.0.1:8080 USER@LIGHTSAIL_HOST
```

正式部署时，可用进程管理器运行同一命令，在已有 HTTPS 入口代理页面和 `/realtime`。代理应保留原始 `Host` 和 WebSocket Upgrade。启用多个应用进程前，需要先为它们提供共享的房间状态。

可通过环境变量 `MYGO_MAX_ROOM_PLAYERS` 或启动参数
`--max-room-players` 设置单房间人数，默认 20 人。进程最多同时承载 256 条房间连接和
256 条语音连接。新版网页接收动作批次和成员名单变更。首次进房会收到完整名单。

### 地下艺回归脚本

```sh
node scripts/check-wotagei-pose.mjs             # 骨架与 root=feet 回归
node scripts/check-double-tap.mjs <页面地址>     # 双击切技回归
node scripts/check-circle-relay.mjs <页面地址>   # 双页联机开圈回归
```

### 房间语音与管理

进房后，麦克风和语音接收默认关闭。打开聊天可独立开启两项，也可以在「成员」中关掉某个人的声音。
麦克风需要浏览器授权，页面需通过 HTTPS 或本机地址打开。语音复用房间选中的入口地址，
通过另一条 WebSocket 传输。单房间最多同时转发 8 人的发言。语音连接均支持 Opus 时使用 Opus，
有旧语音客户端参加时使用 ADPCM。

临时房间内，第一位完成进房的玩家是房主。房主可以在「管理」中踢出成员、限制其文字聊天，或强制关麦。
解除关麦限制后，成员可自行重新开麦。房主退出后，权限移交给最早加入的在线成员。

### 固定房间

同时配置 `MYGO_ADMIN_KEY` 和 `MYGO_FIXED_ROOMS_FILE` 后，联机面板会显示「管理员」。管理员登录后可以创建或关闭固定房间。固定房间在无人在线时仍列在房间大厅。管理员入房后使用现有房主管理工具，离房后访客仍可聊天、使用语音和加入房间。固定房间只由在线管理员担任房主。

使用仓库提供的 `systemd` 单元时，固定房间的编号与名称保存在 `/var/lib/mygo-live/fixed-rooms.json`，随服务重启恢复。固定房间当前的 B 站或斗鱼直播源保存在与聊天记录共用的 SQLite 数据库，服务重启后会用平台房间链接重新接入。停止直播或切换为点播后，重启时会保留空的直播状态。其他媒体播放状态、在线成员和管理限制随联机进程重建。安装或更新该服务单元后，在 `/etc/mygo-live/admin.env` 设置 `MYGO_ADMIN_KEY`，将文件权限设为 `0600` 并由 root 持有。用 `openssl rand -hex 32` 生成随机密钥，在联机面板输入同一密钥。服务重启后管理员需要重新登录。

其他自托管方式需要把 `MYGO_FIXED_ROOMS_FILE` 指向一个服务可写且跨版本保留的目录下的文件。管理员通过网页同源的 `/realtime` 接入，网页应使用 HTTPS。用于房间直连和回退的代理须继续指向同一个房间进程。

### 服务器面板

服务器面板通过独立端口读取当前进程中的在线房间和成员。它使用单独的管理员密码，显示负载、CPU、内存、磁盘、进程内存和连接数。Linux 提供全部指标。房间和联机连接数在登录时读取，定时轮询只更新服务器指标。仅配置游戏网站的固定房间密钥时，面板保持关闭。「直播记录」可查看固定房间设置、停止和替换直播的时间、操作人和来源。关闭过的固定房间也保留历史记录。

在 `/etc/mygo-live/dashboard.env` 中配置以下项目，文件由 root 持有，权限设为 `0600`。用 `openssl rand -hex 24` 生成面板密码，然后填入配置。密码长度为 32–128 个不含空格的可打印 ASCII 字符。

```dotenv
MYGO_DASHBOARD_IP=203.0.113.10
MYGO_DASHBOARD_PORT=8444
MYGO_DASHBOARD_PASSWORD=<生成的密码>
MYGO_DASHBOARD_TLS_CERT=/path/to/ip-fullchain.pem
MYGO_DASHBOARD_TLS_KEY=/path/to/ip-privkey.pem
```

把示例地址换为访客输入的服务器 IP，并使用包含该 IP 的 HTTPS 证书。证书与私钥必须能由运行服务的用户读取。续期后可原子替换证书文件，面板会在后续 TLS 连接中加载新证书。服务按地址族监听本机网卡，可用 `MYGO_DASHBOARD_BIND` 指定内网监听地址。现有 Lightsail 安装可在 `mygo-live.service` 的 systemd drop-in 中加入 `EnvironmentFile=/etc/mygo-live/dashboard.env`。开放所配置的端口并重启服务后，使用 `https://服务器IP:8444/` 登录。IPv6 地址使用方括号。

本机开发或经 SSH 转发访问时，可设置 `MYGO_DASHBOARD_IP=127.0.0.1` 和面板密码，省略证书。HTTP 监听只在环回地址启用。

游戏内管理员与服务器面板可以额外共用一把密钥。在 root 持有、权限为 `0600` 的 `/etc/mygo-live/shared-admin.env` 设置 `MYGO_SHARED_ADMIN_KEY`，在服务的 systemd drop-in 中加入 `EnvironmentFile=/etc/mygo-live/shared-admin.env` 后重启。用 `openssl rand -hex 32` 生成共用密钥。两个入口仍各自需要原有的启用配置，并继续接受各自的原密钥或密码。

后台按页读取房间文字聊天。配置持久化房间文件时，聊天数据库默认是同目录下的 `room-chat.sqlite3`。也可以用 `MYGO_CHAT_DB` 指定其他服务可写的持久路径。固定房间重启后继续使用原历史，已关闭的房间记录会保留在数据库中。

### 可选的 WebSocket 直连入口

如果同一个房间服务同时提供同源和直连 WebSocket，可以把 `index.html` 中
`<meta name="mygo-direct-wss" content="">` 的 `content` 设为直连入口的完整
`wss://` 地址。HTTPS 网页会优先尝试直连，在握手报错、超时或连接关闭时使用同源
`/realtime`。留空时使用同源入口。直连反代应校验网页的 `Origin`，按房间服务的
同源要求转发 `Host`，并与同源入口指向同一个房间进程。

### Lightsail 自动发布

在使用 `systemd` 的 Linux 服务器上安装以下服务。运行环境需要 Python 3.12+、`venv`、`curl`、`tar` 和 `flock`。在仓库根目录执行一次：

```sh
sudo useradd --system --user-group --home-dir /opt/mygo-live --shell /usr/sbin/nologin mygo-live
sudo install -d -m 0755 /opt/mygo-live
sudo install -m 0755 deploy/update.sh /opt/mygo-live/update.sh
sudo install -m 0644 deploy/systemd/mygo-live.service \
  deploy/systemd/mygo-live-update.service deploy/systemd/mygo-live-update.timer \
  deploy/systemd/mygo-live-update.path /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start mygo-live-update.service
sudo systemctl enable mygo-live.service
sudo systemctl enable --now mygo-live-update.timer
```

每次推送到 `main`（包括合并 PR）都会运行 GitHub Actions 中的 `Validate production release`。服务器的定时器约每 75 秒查询工作流。只有最近一次推送的工作流通过，且它的提交仍是上游 `main` 的最新提交时，服务器才按提交 SHA 下载源码。连续合并时会部署最新通过验证的提交。

服务器以独立账号安装依赖、运行测试，并在 `127.0.0.1:18744` 进行健康检查。切换前再次确认 `main`，然后原子切换 `current` 并重启服务。正式端口或已配置的面板检查失败时，更新器恢复上一个版本。

可在更新服务的 systemd drop-in 中设置 `MYGO_LIVE_DEFER_ACTIVE_ROOMS=1`，有玩家在线时将已预检版本留到后续检查。用 `MYGO_LIVE_DASHBOARD_CHECK_URL` 配置生产 IP 后台的 HTTPS 地址，可在切换时同时检查面板和匿名访问拦截。使用 `MYGO_LIVE_DASHBOARD_CONNECT_TO` 可将该检查连接到本机监听端口，并继续校验面板证书。候选页面未填直连地址时，更新器会沿用上一版的直连地址。

启用后台面板的手动部署时，在 `mygo-live.service` 和 `mygo-live-update.service` 的 systemd drop-in 中设置 `MYGO_LIVE_DEPLOY_REQUEST_FILE=/var/lib/mygo-live/deployment.request`，然后执行 `sudo systemctl daemon-reload` 和 `sudo systemctl enable --now mygo-live-update.path`。游戏服务重启后会读取新配置。手动请求只允许部署已通过 GitHub Actions 验证的当前 `main`，并允许为这次部署重启联机。定时器仍会重试常规自动部署。

Cloudflare Tunnel 可以直接指向 `http://127.0.0.1:18743`。在服务器上可用 `curl -fsS http://127.0.0.1:18743/healthz` 检查服务，或用 `journalctl -u mygo-live-update.service -n 30` 查看最近发布结果。

---

## GitHub Pages 单人演示

纯静态单人版本（含地下艺与单人开圈，不含联机 `/realtime` 后端）：

- 默认视角：`https://ames575.github.io/MygoLivePractice/`
- 全景视角：`https://ames575.github.io/MygoLivePractice/?view=wide`

---

## 项目结构

```text
.
├── index.html                    # 前端主应用（3D 舞台、动作系统、UI、联机与开圈钩子）
├── assets/                       # 本地 Three.js r128、语音客户端、地下艺骨架与模块
│   ├── wotagei.js                # 地下艺动作、BPM 联动与开圈客户端
│   ├── wotagei.css               # 地下艺操作栏与 BPM 样式
│   ├── wotagei-public-poses.js   # 公开四技骨架（支持离线双击直接加载）
│   └── wotagei-extra-poses.js    # 扩展技骨架（支持离线双击直接加载）
├── music/                        # 内置 BGM 曲目与 playlist.js 清单
├── server/
│   ├── app.py                    # aiohttp HTTP 静态托管、健康检查与路由入口
│   ├── realtime.py               # WebSocket 多人房间中继（Phoenix 协议）与开圈仲裁
│   ├── media.py                  # 房间 BGM / B 站视频共享状态
│   ├── bilibili.py               # B 站直播短链解析
│   └── voice.py                  # 房间语音转发与房主管理
├── tests/                        # 房间动作、开圈、语音与服务端测试
├── scripts/                      # 地下艺骨架与浏览器回归脚本
├── deploy/
│   ├── update.sh                 # Lightsail 拉取、单测、预检与原子回滚脚本
│   └── systemd/                  # systemd 服务、更新定时器与部署请求监听
└── requirements.txt              # Python 服务端依赖
```

---

## 贡献者与致谢

感谢以下贡献者与开源项目的支持：

### 贡献者名单
- **[@Ames575](https://github.com/Ames575)**：项目发起与核心开发（MyGO!!!!! 3D 舞台定制、全套打 Call 动作物理与手感设计、UO 对敲/亮度衰减/精致模型与物理光效系统、FPP 光学防抖、自定义棒色、B 站巨幕与标签页投屏、内置 BGM 播放器、多人聊天与视频同步）。
- **[@JoeyZhuoer](https://github.com/JoeyZhuoer)**（Joe）：贡献自托管 `aiohttp` 多人实时房间后端（`server/`）、异步单元测试（`tests/`）、Lightsail `systemd` 自动化灰度发布与回滚脚本（`deploy/`）及界面文案精简优化（[#1](https://github.com/Ames575/MygoLivePractice/pull/1)）。
- **[@zhanima](https://github.com/zhanima)**（大RUI）：贡献地下艺21 套动作骨架回放、BPM 打拍联动与服务端仲裁开圈系统（[#7](https://github.com/Ames575/MygoLivePractice/pull/7)）。

### 特别致谢
- 感谢 **[Let's Masai](https://letsmasai.omanchos.com/)**（[@otkrickey](https://x.com/otkrickey)）提供的 3D Live 前排打 Call 模拟器原始创意与基础场景框架。
- 感谢 **[Three.js](https://threejs.org/)** 与 **[aiohttp](https://docs.aiohttp.org/)** 等优秀开源项目。
