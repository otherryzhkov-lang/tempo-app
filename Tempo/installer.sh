#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [ ! -x build/env/bin/dmgbuild ]; then
 python3 -m venv build/env
 build/env/bin/pip install dmgbuild==2.0.0
fi
swift installer.swift
tiffutil -cathidpicheck build/scene.png build/scene@2x.png -out build/scene.tiff
build/env/bin/dmgbuild -s dmg.py "Tempo" build/Installer.dmg
hdiutil verify build/Installer.dmg >/dev/null
mv build/Installer.dmg Tempo.dmg
