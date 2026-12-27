# 多人舞台共用渲染管线

[入口](../assets/meteor/index.js)按需加载，沿用宿主的 Three.js r128、相机、播放时钟、骨架和渲染循环。首页沿用轻量舞台。精细模型默认启用 Meteor。代码目录只包含渲染实现，演出数据由调用方单独提供。

## 模拟器

[主循环](../assets/mayoiuta.js)按需导入[舞台适配](../assets/concert-shows.js)和[精细模型渲染器](../assets/concert-renderer.js)。每个乐队只创建一套人物材质。处于同一场景的五人共用深度、透明合成和后期。关闭精细模型或切换乐队时会释放全尺寸缓冲，暂停舞台视频并保留已解码纹理。

| 状态 | 绘制方式 |
| --- | --- |
| 首页和手动切回轻量 | 原有轻量场景 |
| 安装了新舞台的迷星叫 | 现有 MyGO!!!!! 五人骨架、表情和乐器，489 舞台、话筒架、发丝、灯轨和运镜 |
| 安装了 FIRE BIRD | Roselia 五人和乐器、187 主题舞台、喷火、灯轨和运镜 |
| 焚音打、普通练习、视频背景 | 复用 MyGO!!!!! 材质，按原有动作和机位表演，使用通用光照并清除上一曲的调色和焦距 |
| 未安装新舞台包 | 使用旧精细模型自带的颜色和阴影贴图，保留原有舞台与曲目 |

自动运镜时只使用曲目包的背景观众，保留本地玩家和房间队友。切到普通、自由或成员视角后恢复模拟器的应援人群。成员按乐器席位对应，键盘与第二吉他占同一席。

### 本机演出包

本地启动器向 `server.app.create_app` 传入 `mayoiuta_dir`、`tanebi_dir` 和可选的 `shows_dir`。从命令行启动时，保留原有的 `MYGO_MAYOIUTA_DIR` 配置，将 `MYGO_SHOWS_DIR` 指向存放各曲目子目录的受信任目录。未设置时沿用原舞台。每首歌在 `shows_dir/<performance>/manifest.json` 声明文件、摘要、时长和版本。只为核验通过的文件开放带版本的本机地址。歌曲音频沿用 `/music/` 和房间曲目白名单。资源包提供同源的 `show.js` 工厂，须使用受信任的本机目录。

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

当前效果是浏览器实现。环境补光、面部边缘和景深与原客户端仍可能有差异。没有启用额外的实时自阴影，也没有重建完整的三维调色 LUT。
