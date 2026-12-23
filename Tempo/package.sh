#!/bin/bash
set -eu
cd "$(dirname "$0")"
app="build/disk/Tempo.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" build/AppIcon.iconset
clang++ -std=c++17 -O2 -target arm64-apple-macosx13.0 -c cloud/Callback.cpp -o build/Callback.o
swiftc -swift-version 6 -O -target arm64-apple-macosx13.0 main.swift updates/MacUpdate.swift cloud/Yandex.swift build/Callback.o -lc++ -o "$app/Contents/MacOS/Tempo"
python3 license_assets.py
bash icons.sh
iconutil -c icns build/AppIcon.iconset -o "$app/Contents/Resources/AppIcon.icns"
cp updates/public.bin tempo.png index.html app.js landscape.js style.css "$app/Contents/Resources/"
mkdir -p "$app/Contents/Resources/cloud"
cp cloud/config.js cloud/progress.js cloud/account.js cloud/yandex.js "$app/Contents/Resources/cloud/"
cp LICENSE "$app/Contents/Resources/LICENSE.txt"
ditto Tempo-Focus "$app/Contents/Resources/Tempo-Focus"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Tempo</string>
<key>CFBundleName</key><string>Tempo</string>
<key>CFBundleIdentifier</key><string>local.mops.Pomodoro</string>
<key>NSHumanReadableCopyright</key><string>© 2026 otherryzhkov-lang</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>3.5.0</string>
<key>CFBundleVersion</key><string>11</string>
<key>CFBundleDevelopmentRegion</key><string>ru</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
plutil -lint "$app/Contents/Info.plist"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
test -L build/disk/Applications || ln -s /Applications build/disk/Applications
bash installer.sh
