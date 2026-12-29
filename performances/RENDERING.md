# 多人舞台共用渲染管线

[入口](../assets/meteor/index.js)按需加载，沿用宿主的 Three.js r128、相机、播放时钟、骨架和渲染循环。首页使用[通用舞台](../assets/universal-stage.js)和轻量角色。精细模型默认启用 Meteor。代码目录只包含渲染实现，演出数据由调用方单独提供。

## 模拟器

[主循环](../assets/mayoiuta.js)按需导入[舞台适配](../assets/concert-shows.js)和[精细模型渲染器](../assets/concert-renderer.js)。每个乐队只创建一套人物材质。处于同一场景的五人共用深度、透明合成和后期。关闭精细模型或切换乐队时会释放全尺寸缓冲，暂停舞台视频并保留已解码纹理。

| 状态 | 绘制方式 |
| --- | --- |
| 首页和手动切回轻量 | 通用舞台与轻量角色，按节拍驱动灯光 |
| 安装了新舞台的迷星叫 | 现有 MyGO!!!!! 五人骨架、表情和乐器，489 舞台、话筒架、发丝、灯轨和运镜 |
| 安装了 FIRE BIRD | Roselia 五人和乐器、187 主题舞台、喷火、灯轨和运镜 |
| 焚音打、普通练习、视频背景 | 复用 MyGO!!!!! 材质，按原有动作和机位表演，使用通用光照并清除上一曲的调色和焦距 |
| 未安装新舞台包 | 在通用舞台上使用精细模型自带的颜色和阴影贴图，保留已安装曲目 |

自动运镜时只使用曲目包的背景观众，保留本地玩家和房间队友。切到普通、自由或成员视角后恢复模拟器的应援人群。成员按乐器席位对应，键盘与第二吉他占同一席。

### 舞台加载

通用舞台只创建一次。台面、后排升降台、灯架和 LED 背景全部在本地构建。精细模式下，[人物照明和脚底阴影](../assets/band-lighting.js)读取现有灯光轨道。播放背景视频时隐藏 LED 背景，沿用视频窗口的位置和缩放，灯光与台面可分别开关。退出专属演出时恢复同一个通用舞台。

两曲原来的 `makeStage` 在同一组 Promise 中等待模型、灯具贴图、LED 遮罩、屏幕时间轴和两条视频。只要其中一条视频没有触发 `loadeddata` 或 `error`，舞台就无法挂载，即使浏览器已经下载完所有文件。

[专属舞台加载器](../assets/concert-stage.js)读取两种已安装包的 GLB 和屏幕时间轴。灯具贴图和 LED 遮罩先用中性底色。[屏幕视频](../assets/concert-video.js)先显示包内首帧图，逐帧检查媒体状态，视频可用后按歌曲当前时间接管相同纹理。暂时不能解码时保留静态图。两种演出继续使用各自的亮度、阶梯屏滚动规则、道具和特效。

浏览器性能面板按曲名记录 `tracks`、`GLB download`、`GLB decode`、`monitors`、`effects`、`audience`、`band` 各环节耗时及 `mounted` 标记。两条屏幕视频分别记录首帧图、视频首帧或解码失败，如 `489_main_screen:frame`。单个必需环节超过 60 秒或报错时，保留通用舞台，记录失败环节，并允许点击「重试动作」。加载期间不会定时再开一份场景。

### 普通视角和大屏

普通模式下，大屏保留曲目指定的主机位、副机位和舞台视频。遇到纯色段（`Color`）时，大屏改用同一时刻的自动运镜。采样原分镜时，舞台加载器会临时隐藏六块主屏，避免画面递归。完成大屏绘制后再计算普通视角的站位和玩家相机。成员主观视角只在最后一次绘制前隐藏自己的头部。暂停跳播时，等阶梯屏视频完成解码再刷新回送。阶梯屏的暗色占位段继续使用开场纹理。

[普通视角适配](../assets/concert-practice.js)按双脚位置消除镜头构图偏移，固定麦架、键盘和鼓组，只为切镜时动作不连续的成员补过渡。停止后按本地时钟待机，暂停时保留当前姿势。

FIRE BIRD 的 8,276 帧版本使用 `phrases` 指定同一成员已入镜的完整弹奏片段。成员离镜后，按当前节拍复用身体与乐器的配套动作，口型和表情保留原来的时间轴。前奏中 Lisa 使用第 1,440 帧的持琴姿势，键盘独奏另取同一段落的弹奏动作。友希那在第 845、1305、6593 帧起的三个离镜段复用 `vocals` 中的握麦和挥手动作。保留成员合声时的张手动作。复用动作不能保证逐音对应。

迷星叫的 6,229 帧版本在普通视角下全曲使用原有的握麦、按弦、拨片和鼓棒修正。新版舞台单独固定人物和鼓组位置，跳过通用舞台的鼓手平移与鞋底补偿。切镜时在灯的左手局部坐标内插值麦克风位置和角度。

两个舞台都在混合完人物姿态后执行[乐器接触修正](../assets/concert-contacts.js)。迷星叫按爱音的吉他位置收束裙褶。FIRE BIRD 分别处理友希那与麦架、亚子与军鼓、燐子与下层键盘，以及 Lisa、纱夜的拨弦手。这些尺寸和帧号针对现有演出包。换包时需复核身高、站位、乐器尺寸、可见区间与动作片段。

### 本机演出包

本地启动器向 `server.app.create_app` 传入 `mayoiuta_dir`、`tanebi_dir` 和可选的 `shows_dir`。从命令行启动时，保留原有的 `MYGO_MAYOIUTA_DIR` 配置，将 `MYGO_SHOWS_DIR` 指向存放各曲目子目录的受信任目录。未设置时使用通用舞台。每首歌在 `shows_dir/<performance>/manifest.json` 声明文件、摘要、时长和版本。只为核验通过的文件开放带版本的本机地址。歌曲音频沿用 `/music/` 和房间曲目白名单。资源包提供同源的 `show.js` 工厂，须使用受信任的本机目录。

所有演出共用 `practiceMusic.time`，不创建额外播放器。舞台先在原坐标内求姿态、特效和大屏，再与相机一同移入模拟器。待机时用全景展示五人的呼吸和眨眼。播放从音频零点开始，暂停和拖动时按音频位置定格。切歌发生在绘制边界，迟到的下载只能填充缓存。可通过 `mayo.show`、`mayo.activeCast`、`mayo.pass` 和 `mayo.time` 查看当前状态。

### 调试覆盖

如需更换 MyGO!!!!! 材质，在第一帧出现后使用 `mayo.useRenderer`。示例中的 `loadAsset` 接收包内相对路径并返回 `Promise<Response>`。

```js
const {loadMeteor} = await import('/assets/meteor/index.js')
const meteor = await loadMeteor()
const pass = await mayo.useRenderer(host => meteor.loadShow({
  ...host,
  load: loadAsset,
  grade: {profiles:'data/grade.json', curves:'data/curves.bin'}
}), 'mayoiuta')
```

调试覆盖只在指定曲目激活。调用 `await mayo.useRenderer(null)` 卸载后，模拟器会在绘制时异步恢复默认渲染器。Roselia 使用独立的材质绑定。

## 独立播放器

```js
const pass = await MygoMeteor.loadShow({T: THREE, renderer, cast, load: fetch})
function draw(seconds) {
  updateMotionAndStage(seconds)
  pass.update(seconds)
  stage.capture(renderer, camera)
  pass.render(scene, camera, seconds)
}
```

`update` 在有大屏回送时提前更新人物材质。无回送时直接调用 `render` 即可。用 `pass.update(seconds, {grade:false, post:{bloom:.28}})` 可为当前帧指定通用光照和后期。主画面使用一个全场深度缓冲，回送画面使用常规混合以控制开销。渲染器跟踪实际绘图缓冲区大小，播放结束且不再使用时调用 `pass.dispose()`。

单文件构建按顺序内嵌 `mikktspace.js`、`mesh.js`、`shaders.js`、`materials.js`、`lighting.js`、`resolve.js`、`renderer.js`。使用经典脚本即可，省去在本地文件中请求 ES 模块。服务器可直接使用上方动态导入。

## 输入约定

- `cast` 是角色数组或按 ID 索引的对象。每人提供 `group`、`byName.Head`、`skins`。先绑定骨架和表情再安装。若已经开始表演，传入 `headRest`，用头骨对象索引初始世界四元数。模拟器入口会保留这份数据。
- `data/meteor/catalog.json` 以原材质名索引。每条记录包含 `name`、`keywords`、`floats`、`colors`、`maps`、`alpha`、`queue`。颜色按 RGBA 数组给出，贴图按 `maps._MainTex.texture` 这样的相对路径取值。保留原始 UV0 和未预乘 Alpha，载入图像时翻转 Y。已经翻转 UV 的网格需要调整纹理加载器。
- `data/meteor/lighting.json` 的 `cuts` 每条为起帧、结束帧、镜号、列数据。60 Hz，左闭右开。列依次为人物、道具、背景的方向与强度及 RGB，四组部位字段和额外参数。常值存数字，变化量存包含末端插值点的数组。`post` 记录起帧、混合帧数和按 `channels` 排列的值。
- `grade` 可省略。带有景深和曲线时，传入按场景绑定解析的 `profiles` 和 `events` 的 JSON 路径，以及每行 256 字节的单通道曲线表路径。
- 已有自定义加载器时直接调用 `MygoMeteor.create({T, renderer, cast, catalog, lightAt, readTexture})`。`lightAt(seconds)` 返回世界光向、RGB、强度、角色部位参数、眼部发光和后期参数。`readTexture(path)` 提供的贴图由宿主负责释放。角色道具、舞台灯、屏幕和粒子的绘制仍由各曲目管理。

## 兼容与验证

`mesh.js` 独立生成描边法线。法线贴图优先使用 MikkTSpace，在 WASM 不可用时使用 Three.js 的索引网格切线实现。`mikktspace.js` 改编自 Three.js 0.183.2 的同名示例库，内含许可声明。没有引入第二个 Three.js 运行时。

`resolve.js` 在 WebGL2 和可用浮点颜色附件上将两个 RGBA16F 目标绑定到同一帧缓冲。第一张累加加权颜色，第二张保存权重、透过率。合成后进行辉光、暗角和调色。缺少支持或指定 `oit:false` 时用常规透明混合。运行时检查 `pass.oit`、`pass.hdr`、`pass.depth`。设备缺少深度纹理时关闭景深。Three.js 升级时需要复核帧缓冲绑定与 shader chunk 接口。

`bash scripts/check-project.sh` 包含模块语法和灯光采样检查。装有 Playwright 和支持浮点附件的浏览器时，运行 `node scripts/check-meteor.cjs`。可用环境变量 `CHROME` 指定浏览器。测试只用合成平面与纯色纹理，核对正反绘制、深度、缩放、常规混合、暂停和卸载。

在本机加载迷星叫和 FIRE BIRD 的舞台包后，可运行 `node scripts/check-show-idle.cjs http://127.0.0.1:8080/`。脚本比较五人骨骼在待机和暂停时的变化，检查自动机位、精细开关与停止后的状态。

同一服务上可用以下两项检查验证普通视角。动作检查默认抽查切镜、隐藏段和跳播，传入 `--full` 后逐帧扫描可见性与位移，同时核对迷星叫三人的按弦位置与拨片深度、FIRE BIRD 下层键盘指尖高度。骨点检查无法排除衣物、手指或乐器网格之间的小面积交叠。大屏检查在第三人称、第一人称、自由和成员视角下核对回送，再切回自动运镜。

```sh
node scripts/check-stage-positions.cjs http://127.0.0.1:8080/ --full
node scripts/check-stage-screens.cjs http://127.0.0.1:8080/
```

以下回归测试使用安装了三曲的本机服务。最后一项会实际等待超时并点击重试。

```sh
node scripts/check-universal-stage.cjs http://127.0.0.1:8080/
node scripts/check-stage-media.cjs http://127.0.0.1:8080/
node scripts/check-stage-loading.cjs http://127.0.0.1:8080/
node scripts/check-stage-loading.cjs http://127.0.0.1:8080/ --deadline
```

通用舞台检查覆盖轻量与精细角色、手机视口、背景视频透明区域、无专属包和焚音打。媒体检查分别延迟和拒绝两曲的屏幕视频。加载检查延迟迷星叫的屏幕时间轴，在等待期间切到 FIRE BIRD，再切回并确认没有重复场景。

当前效果是浏览器实现。环境补光、面部边缘和景深与原客户端仍可能有差异。没有启用额外的实时自阴影，也没有重建完整的三维调色 LUT。
