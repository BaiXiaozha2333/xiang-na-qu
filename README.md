# 向哪去 · XIANG NA QU

> 不知道要去哪，才叫出发。
> 随机抽一个地方把它藏起来，只给你方向和距离；走到那里，它才说出自己的名字。

v0.9.11 · 圆润、简单、好按；GPS 重写成一条链路：当前位置 + 目标位置 → 直线距离。没有平滑、锚点、速度门限、已走、精度、步数、进度环；数字就是 GPS 返回的原始距离，所以 GPS 飘的时候它会跟着飘——这是传感器，不是网页或算法。导航只留箭头、距离、用时；罗盘只留一根指针。定位用 watchPosition + 1s getCurrentPosition 轮询兜底，但浏览器仍可能节流；真正接近实时需要原生 app。支持真正的浅色 / 深色主题；桌面端暂时居中。

**稳定访问**：<https://baixiaozha2333.github.io/xiang-na-qu/>
（GitHub Pages，HTTPS。以后每次改完我 push 一次，Actions 自动发布，手机刷新即可。）

<table>
<tr>
<td><img src="shots/home-mobile.png" alt="主界面" width="260"></td>
<td><img src="shots/nav-mobile.png" alt="导航" width="260"></td>
<td><img src="shots/amap-mobile.png" alt="抵达" width="260"></td>
</tr>
<tr>
<td align="center">主界面</td>
<td align="center">导航</td>
<td align="center">抵达 + 轨迹 + 地图</td>
</tr>
</table>

![抵达卡片](shots/share-card.png)

---

## 1. 现在能做什么

- **单卡首页**：居中的路程卡，只有距离、五档路程（散步 500 m / 漫游 1.5 km / 远行 5 km / 自由自定上限 / 漂泊无上限）和「启程」；不再有标题、副标题、按钮提示和 logo，左上角只留很小的字标。
- **核心循环**：五档路程 → 随机藏一个目的地 → 圆形箭头 + 实时距离 + 用时 → 抵达后揭晓。
- **定位与罗盘**：每次定位只做一件事：`haversine(当前位置, 目标位置)`；watchPosition 之外加 1s 轮询，尽量提高刷新率，但网页无法保证。抵达半径按精度自适应（18–60 m）；罗盘只控制箭头方向，iOS 会在点击后请求权限。没有罗盘时可以左右拖动箭头区域校准「北」。
- **抵达揭晓**：用**抵达时的真实位置**反查地名（不是随机点），优先 Nominatim，可选高德 Key；显示地名、精确到路/门牌/弄的地址、类型、POI 距离、直线距离、用时、坐标；有高德 Key 时还会显示带标记的静态地图。
- **位置精度**：首次定位不要缓存、精度不够时最多再等 4 秒挑更好的点；导航中每帧直接算“当前位置到目标”的直线距离，抵达半径仍按精度自适应；**没有平滑/锚点/速度门限/已走/精度显示**：距离就是 GPS 原始值。GPS 在静止时也会漂，原样显示就会看到数字跳；原生 app 直接算也一样。精度只用于抵达半径，不再显示。轨迹也只是按原始定位点记录，不做补偿。
- **行走轨迹 WALK TRACE**：导航时记录轨迹，抵达卡与分享卡上把它画成一张北朝上的抽象路线图（虚线是直线方向，实线是你真实走过的线）。
- **分享卡片**：Canvas 生成 1080×1350 的抵达卡片，浅雾蓝底 + 白色圆角卡；支持系统分享（Web Share）或直接下载 PNG。
- **在地图中查看**：WGS-84 → GCJ-02 转换后打开高德标记点（国内准确）。
- **档案**：每次抵达自动记入本机，带轨迹缩略图、距离、用时；可清空。
- **行程记录**：抵达后或中途结束时，可拍一张照片 / 从相册选一张，写一段文字（都选填）；照片会压缩后存进本机档案，不上传；档案里显示照片缩略图与文字。
- **同行模式**：启程前可创建 / 加入同行房间。房主生成 6 位邀请码，朋友输入后前往同一个目的地；实时显示每个人的排名、到终点的方向和距离，以及彼此之间的方向和距离；最多 12 人。同行数据经公共 MQTT 服务器同步，只有拿到邀请码的房间成员能看到；不开同行时位置不上传。
- **首次玩法说明**：三步讲清怎么玩，并顺手请求定位/罗盘权限；设置里可重看。导航页底部出现「演示模式 · 自动前进」时，是模拟在替你走；点「暂停」即可。
- **PWA**：manifest + Service Worker + 192/512 图标，可「安装到桌面」；断网时用缓存壳打开，档案仍在本地。
- **浅色 / 深色主题**：跟随系统，或在「设置 → 外观」固定浅色 / 深色；深色是柔和的海军蓝 + 雾蓝字 + 淡紫蓝，圆角卡片和软阴影保留，不是浏览器强制反色。
- **手机优先**：先按 360×640、390×844、430×932 收的版式；`prefers-reduced-motion`、安全区、屏幕常亮、文字入口的可点击高度都处理了。

---

## Android 版（APK）

原生 Android 壳，复用同一套网页 UI；定位改为 Android 自带 `LocationManager`（GPS + 网络，1 秒更新），罗盘改为原生 `SensorManager`。

- 最新安装包：[xiang-na-qu-1.0.19.apk](https://baixiaozha2333.github.io/xiang-na-qu/download/xiang-na-qu-1.0.19.apk)
- 固定入口（始终指向最新）：[xiang-na-qu.apk](https://baixiaozha2333.github.io/xiang-na-qu/download/xiang-na-qu.apk)
- 安装：手机浏览器打开下载链接，允许“安装未知应用”，安装即可。
- 源码：`native/`（Capacitor 6 + NativeGeo / NativeCompass 两个本地插件）。
- 说明：B 站 Toy 仍然是网页版；APK 是独立 Android 包，不经过 Toy。原生定位仍是同一颗 GPS，1 秒更新改善刷新频率，但**不消除静止漂移**。


---

## 2. 本地跑起来

```powershell
python -m http.server 8123 --directory app
```

- 电脑：<http://127.0.0.1:8123/index.html>
- 手机（同一 Wi-Fi）：`http://<电脑局域网 IP>:8123/index.html`
- **定位、罗盘、PWA 都需要 HTTPS 或 localhost**。用局域网 IP 的 http 打开时，浏览器不会弹定位权限（这是浏览器的硬规则），作品会进入演示模式。

### 想在手机上用真实定位？

1. **部署到 HTTPS**（推荐，见下一节）；或
2. **临时隧道**：本机 `python -m http.server 8123 --bind 0.0.0.0`，再运行
   `cloudflared tunnel --url http://127.0.0.1:8123`，把输出的 `https://*.trycloudflare.com` 地址发到手机。隧道地址是临时的，关掉命令就失效。
3. 在本机用 `http://localhost:8123` 也满足安全上下文（但只有本机能访问）。

### 定位权限的三种状态

- **待询问**：第一次点「抽一个地方」时，浏览器会自己弹权限窗。
- **已拒绝**：浏览器不会再弹窗（这是规范限制，网页无法绕过）。页面会显示 iPhone / Android 的开启路径，并在你回到页面时自动检测、检测到已允许就自动重试。
- **非 HTTPS**：浏览器不会询问，页面会直接说明原因，不让你白等。

调试参数：

| 参数 | 作用 |
| --- | --- |
| `?demo=1` | 强制演示模式（不请求定位） |
| `?act=nav` | 自动抽签并进入导航 |
| `?act=reveal&mockgeo=1` | 直接看揭晓卡（演示地名） |
| `?act=archive` | 打开档案 |
| `?range=1500` | 指定档位 |
| `?nointro=1` | 跳过首次玩法说明 |
| `?debug=1` | 暴露 `window.__xnq`，便于自动化测试 |

---

### 调试装置（测试用）

- 打开方式：**设置 → 调试模式**，或地址后加 `?debug=1`。
- 导航页底部会出现 **「DEBUG 跳到终点」** 文字链接。点一下会把位置直接挪到终点、补一条轨迹，然后走**完整的抵达流程**——高德地名、静态地图、分享卡都能测到。
- 抵达卡与档案会标成「调试」，不会和真实记录混淆。
- 调试模式记在本机 `localStorage`；正式散步前记得在设置里关掉。

## 3. 部署

这是一个纯静态站点，`app/` 目录就是全部产物。**必须用 HTTPS**，否则定位不可用。

### 当前稳定发布：GitHub Pages

- 地址：<https://baixiaozha2333.github.io/xiang-na-qu/>
- 仓库：<https://github.com/BaiXiaozha2333/xiang-na-qu>
- 工作流：`.github/workflows/pages.yml`；push 到 `main` 后自动发布。
- 本机更新：`tools\deploy.cmd`（自动 commit + 走本机 Clash 代理 push）。
- 仓库是公开的，`app/js/config.js` 里的高德 Key 也会公开；如果介意，把 Key 改成只在「设置」里填。
- 仓库只上传 `app/`、`README.md` 和四张截图；`tools/`、`dist/`、`docs/`、`poster/`、`reference/` 留在本机。

### 其他方式

- **Netlify Drop**：把 `app/` 文件夹拖到 <https://app.netlify.com/drop>，立刻得到 HTTPS 域名。
- **Vercel**：新建项目，Framework 选 Other，Output Directory 填 `app`。
- **GitHub Pages**：把 `app/` 作为 Pages 根目录（或 `docs/`），仓库 Settings → Pages 选分支目录。
- **Cloudflare Pages**：Build command 留空，Build output directory 填 `app`。

单页应用，不需要 rewrite 规则；`sw.js` 与 `manifest.json` 必须放在部署根目录（与 `index.html` 同级）。

---

## 4. 目录

```
app/                        可直接部署的前端（也是 Toy 发布包的内容）
  index.html
  manifest.json             PWA 清单
  sw.js                     离线壳（网络优先，断网回退缓存）
  css/style.css
  js/
    main.js                 状态机、界面、抵达、档案、设置、PWA
    geo.js                  定位引擎（GPS / 演示漫步）
    compass.js              罗盘（绝对朝向 / 手动校准）
    arrow.js                大箭头：朝向、弹簧、进度
    geocode.js              地名反查（并发竞速 + 30 天缓存）
    trace.js                轨迹 → 抽象路线图
    share.js                抵达卡片（Canvas）+ 分享 / 下载
    coord.js                WGS-84 → GCJ-02 + 高德链接
    archive.js              localStorage 档案与设置
    sound.js                WebAudio 机械音效（无素材）
    util.js                 距离 / 方位 / 格式化
    config.js               可调参数
  assets/
    fonts/                  Outfit + Noto Sans SC 子集（SIL OFL 1.1）
    img/                    mark.svg、icon-180/192/512.png
dist/                       Toy 发布包与封面/图标（当前阶段先不管）
shots/                      各状态截图与分享卡片样张
poster/                     封面与图标的可再生成源文件
tools/                      截图 / 流程测试脚本、官方 toy_doctor.py
docs/                       Toy 官方文档与 SDK 摘录
```

---

## 5. 可调参数（`app/js/config.js`）

```js
amapKey: ""            // 可选：高德 Web 服务 Key；也可在「设置 → 高德 Key」里填
ranges: 500 / 1500 / 5000
arrivalRadius: 25      // 抵达半径（还会按 GPS 精度放宽到 18–60 m）
nearRadius: 120        // 进入「接近」状态
geocodeTimeout: 15000  // 地名反查总超时
demoOrigin / demo.speed
```

地名服务顺序：高德（有 Key 时，坐标先做 WGS-84 → GCJ-02）→ Nominatim（中文路名/门牌最细）→ BigDataCloud（行政区兜底）→ Photon → 坐标兜底。
结果按坐标（4 位小数）缓存 30 天；改了高德 Key 会清空缓存。

### 高德 Key（已配置）

`app/js/config.js` 的 `amapKey` 已经填入项目 Key；也可以在应用「设置 → 高德 Key」里覆盖（存本机 localStorage）。抵达时会先用高德反查（坐标先做 WGS-84 → GCJ-02），并显示一张带标记的静态地图；高德失败才退回 Nominatim / BigDataCloud / Photon。

如果要换一把自己的 Key：

1. 打开 <https://lbs.amap.com/>，注册/登录（淘宝/支付宝账号也可以）。
2. 控制台 → 应用管理 → 创建新应用 → **添加 Key**。
3. 服务平台选 **Web 服务**（不是「Web端(JS API)」），提交后复制 Key。
4. 回到「向哪去」→ 设置 → **高德 Key** → 粘贴 → 保存。

说明：Web 服务 Key 在前端是可见的，建议在控制台设置配额的日上限；如果要公开大规模传播，最好换成后端代理。Key 泄露的话在控制台重置即可。

---

## 6. 隐私
- 位置只在本机参与距离/方位计算，不上传、不写日志。
- **抵达时**会把抵达位置的坐标匿名发给地名服务换取地名（Nominatim / Photon / BigDataCloud，或你配置的高德）。设置和揭晓卡上都有说明。
- 档案、设置、轨迹都只存在本机 `localStorage`；清空档案在档案页操作。

---

## 7. 已知限制 / 下一步

- 罗盘在部分 iOS WebView 需要用户手势授权；没有罗盘时使用手动校准模式。
- **当前是手机优先版本**：360×640 / 390×844 / 430×932 是主要目标；桌面端暂时保持居中可用，等移动端定稿后再做专门的桌面版式。深色主题已覆盖首页、导航、抵达、档案、设置和玩法。
- 真机上的罗盘方向、定位漂移、屏幕常亮还需要你实际走一段验证。
- 地名服务在极端网络下可能全部失败，此时展示坐标并允许你给这个地方命名。
- 分享卡在桌面浏览器通常走「下载 PNG」；手机浏览器会拉起系统分享面板。
- 下一步候选：把档案升级为可按时间/地点检索的手账、把轨迹做成可分享的「年度地图」、接入 Toy 云存档。

---

## 8. 附：Bilibili TOY（暂时搁置）

- Toy 官方 SDK 没有定位能力，官方 FAQ（2026.10.23）也写明「获取用户位置的 API 尚未开放」。在 B 站 App 内打开时拿不到真实位置，会进入演示模式。
- 当前包仍可直接上传（`dist/xiang-na-qu.zip`，根目录 `index.html`，官方 `toy_doctor.py` 0 ERROR），但真实体验请以网页版为准。
- 若之后要正式发 Toy，推荐走「步数盲盒」：以出发朝向为基准随机抽方位 + 步数预算，用罗盘和计步推进，抵达后由玩家命名并存入 Toy 云存档。

字体许可见 `app/assets/fonts/LICENSE.md`。

向哪去 · XIANG NA QU · 2026
