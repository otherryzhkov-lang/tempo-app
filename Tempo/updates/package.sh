#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app=build/disk/Tempo.app
version=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Contents/Info.plist")
dest="releases/v$version"
zip="Tempo-$version-macOS-arm64.zip"
exe="Tempo-Setup-$version-x64.exe"
cmp updates/public.bin "$app/Contents/Resources/public.bin"
cmp app.js "$app/Contents/Resources/app.js"
grep -Fq "const version='$version'" app.js
codesign --verify --strict "$app"
mkdir -p "$dest"
ditto -c -k --keepParent "$app" "$dest/$zip"
cp "$exe" "$dest/"
cp Tempo.dmg "$dest/Tempo-$version.dmg"
for file in "$zip" "$exe"; do
 swift updates/sign.swift "$version" "$dest/$file"
done
(cd "$dest"; shasum -a 256 *.zip *.exe *.dmg *.sig > SHA256SUMS.txt; shasum -a 256 -c SHA256SUMS.txt)
node updates/site.cjs
