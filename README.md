# MyGO!!!!! Live Practice (3D 打 Call 模拟器)

基于 Three.js 的浏览器端 **MyGO!!!!!** 3D Live House 前排打 Call 模拟器，支持桌面键盘、手机触控、游戏手柄与中/日双语切换。

## 运行自托管版本

需要 Python 3.12 或更新版本。在仓库根目录运行：

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/python -m server.app --host 127.0.0.1 --port 8080
```

打开 `http://127.0.0.1:8080/`。同一服务提供静态资源、`/healthz` 和 `/realtime` WebSocket。在线成员、聊天和动作在该进程内按房间转发，进程重启会结束当前房间会话。

Lightsail 私有预览可以沿用回环监听。在本机另开终端，把 `USER` 和 `LIGHTSAIL_HOST` 换成 SSH 连接信息：

```sh
ssh -N -o ExitOnForwardFailure=yes \
  -L 127.0.0.1:8080:127.0.0.1:8080 USER@LIGHTSAIL_HOST
```

正式部署时，可用进程管理器运行同一命令，在已有 HTTPS 入口代理页面和 `/realtime`。代理应保留原始 `Host` 和 WebSocket Upgrade。启用多个应用进程前，需要先为它们提供共享的房间状态。

可通过环境变量 `MYGO_MAX_ROOM_PLAYERS` 或启动参数
`--max-room-players` 设置单房间人数，默认 20 人。进程最多同时承载 256 条房间连接和
256 条语音连接。新版网页接收动作批次和成员名单变更。首次进房会收到完整名单。

### 房间语音与管理

进房后，麦克风和语音接收默认关闭。打开聊天可独立开启两项，也可以在「成员」中关掉某个人的声音。
麦克风需要浏览器授权，页面需通过 HTTPS 或本机地址打开。语音复用房间选中的入口地址，
通过另一条 WebSocket 传输。单房间最多同时转发 8 人的发言。

第一位完成进房的玩家是房主。房主可以在「管理」中踢出成员、限制其文字聊天，或强制关麦。
解除关麦限制后，成员可自行重新开麦。房主退出后，权限移交给最早加入的在线成员。

### 可选的 WebSocket 直连入口

如果同一个房间服务同时提供同源和直连 WebSocket，可以把 `index.html` 中
`<meta name="mygo-direct-wss" content="">` 的 `content` 设为直连入口的完整
`wss://` 地址。HTTPS 网页会优先尝试直连，在握手报错、超时或连接关闭时使用同源
`/realtime`。留空时使用同源入口。直连反代应校验网页的 `Origin`，按房间服务的
同源要求转发 `Host`，并与同源入口指向同一个房间进程。

### Lightsail 自动发布

在使用 systemd 的 Linux 服务器上安装以下服务。运行环境需要 Python 3.12+、`venv`、`curl`、`tar` 和 `flock`。在仓库根目录执行一次：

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

定时器约每 30 分钟读取原仓库 `Ames575/MygoLivePractice` 的 `main`，按提交 SHA 下载源码。新版本先以独立账号安装依赖、运行测试并在 `127.0.0.1:18744` 通过健康检查，再切换 `current` 并重启服务。正式端口的检查失败时恢复上一个版本。更新器保留当前和上一版。暂时缺少服务端入口的 `main` 会留待下一次更新。

Cloudflare Tunnel 可以直接指向 `http://127.0.0.1:18743`。在服务器上可用 `curl -fsS http://127.0.0.1:18743/healthz` 检查服务，或者用 `journalctl -u mygo-live-update.service -n 30` 查看最近发布结果。应用更新会重启进程，结束当时的房间会话。服务单元或更新器本身的改动通过以上安装命令更新。

## GitHub Pages 演示

- 默认视角：`https://ames575.github.io/MygoLivePractice/`
- 全景视角：`https://ames575.github.io/MygoLivePractice/?view=wide`

## 主要功能

- **MyGO!!!!! 五人乐队舞台**：千早爱音（下手 Gt.）、长崎爽世（Ba.）、高松灯（Vo.）、椎名立希（鼓台 Dr.）、要乐奈（上手 Gt.），配合雨夜蓝舞台与动态 `MyGO!!!!!` 巨幕背景。
- **丰富的实时打 Call 动作**：
  - **跳跃 / 蓄力 / 纵摇 / 锁定**（`Space` / `S` / `V` / `Q`）
  - **左右手独立指推 & 按拍前后挥棒**（`F` / `J`、`R` / `U`，触屏端已拆分为 4 个独立按键）
  - **左右手独立持物切换**（空手 / 应援棒 / UO：`N` / `P`）
  - **连打控速动作**：**UO转圈**（`T`）、**扇形挥棒**（`M`）、**搭肩摇**（`K`）、**按次拍手**（`B`）
  - **架起（Lift）**（`L`）、**扶/松栏杆**（`X`）、**切推**（`O`）、**6 种视角切换**（`C`）、**隐藏 UI 录屏**（`H`）
- **性能优化**：精简背景观众实例并优化渲染开销，移动端与笔记本均可流畅运行。
