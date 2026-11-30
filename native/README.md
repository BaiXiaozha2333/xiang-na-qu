# 向哪去 · Android 原生壳

现有网页版 UI + Capacitor Android 壳，位置/罗盘换成原生实现：

- **定位**：`FusedLocationProviderClient`，`PRIORITY_HIGH_ACCURACY`，1 秒间隔，500ms 最小间隔；`NativeGeo` 插件通过 `position` 事件把 `lat/lng/accuracy/speed/ts` 推给网页。
- **罗盘**：`SensorManager` 的 `TYPE_ROTATION_VECTOR`，`NativeCompass` 插件通过 `heading` 事件推 `azimuth`。
- **网页**：`app/js/geo.js` 检测到 `window.Capacitor.Plugins.NativeGeo` 就走原生；`app/js/compass.js` 检测 `NativeCompass` 就走原生；没有 Capacitor 时保持原来的浏览器定位。
- **UI**：完全复用 `../app`，Capacitor 的 `webDir` 指向它。

## 构建

环境：JDK 17、Android SDK 34、build-tools 34.0.0、platform-tools。

```powershell
$env:JAVA_HOME = "C:\Program Files\Microsoft\jdk-17.0.21.103-hotspot"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME

cd native
npx cap copy android
cd android
.\gradlew.bat assembleDebug --no-daemon
```

APK：`android/app/build/outputs/apk/debug/app-debug.apk`

## 说明

原生定位仍然是同一颗 GPS，1 秒更新能改善刷新率，但**不会消除静止漂移**；要数字稳定仍需要活动识别/计步/滤波。B 站 Toy 仍然是网页版，这个 APK 是独立的 Android 安装包。

发布时运行 `build-apk.ps1`：它读取 `app/build.gradle` 的 `versionName`，构建后输出 `app/download/xiang-na-qu-<version>.apk`，并同步 `xiang-na-qu.apk` 作为固定最新入口。
