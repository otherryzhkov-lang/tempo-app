#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
if [ ! -f build/sdk/build/native/include/WebView2.h ]; then
 mkdir -p build
 curl -fsSL https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3537.50/microsoft.web.webview2.1.0.3537.50.nupkg -o build/web.zip
 unzip -oq build/web.zip -d build/sdk
fi
python3 license_assets.py
bash icons.sh
bash windows/compile.sh
swift windows/art.swift
i686-w64-mingw32-gcc -Os -s -shared -static windows/buttons.c -o build/win/TempoUI.dll -lcomctl32 -lgdi32
python3 windows/ui.py
makensis -V2 windows/setup.nsi
