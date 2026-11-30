# Build the Android APK and publish it under a versioned filename.
# Usage: powershell -ExecutionPolicy Bypass -File native/build-apk.ps1
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$android = Join-Path $PSScriptRoot "android"
$gradleFile = Join-Path $android "app\build.gradle"
$download = Join-Path $root "app\download"

$gradle = Get-Content $gradleFile -Raw
$m = [regex]::Match($gradle, 'versionName\s+"([^"]+)"')
if (-not $m.Success) { throw "versionName not found in app/build.gradle" }
$version = $m.Groups[1].Value

$env:JAVA_HOME = "C:\Program Files\Microsoft\jdk-17.0.21.103-hotspot"
$env:ANDROID_HOME = "C:\AndroidSdk"
$env:ANDROID_SDK_ROOT = "C:\AndroidSdk"
$env:GRADLE_USER_HOME = "C:\gradle-fresh"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"

Push-Location $android
try {
    & cmd /c "gradlew.bat assembleDebug --no-watch-fs --max-workers=1 --console=plain -I aliyun-init.gradle"
    if ($LASTEXITCODE -ne 0) { throw "gradle build failed" }
} finally {
    Pop-Location
}

$apk = Join-Path $android "app\build\outputs\apk\debug\app-debug.apk"
if (-not (Test-Path $apk)) { throw "APK not found: $apk" }
New-Item -ItemType Directory -Path $download -Force | Out-Null

$versioned = Join-Path $download "xiang-na-qu-$version.apk"
$latest = Join-Path $download "xiang-na-qu.apk"
Copy-Item $apk $versioned -Force
Copy-Item $apk $latest -Force
Write-Output "version: $version"
Write-Output "published: $versioned"
Write-Output "latest:    $latest"
