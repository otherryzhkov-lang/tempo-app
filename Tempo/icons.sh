#!/bin/bash
set -eu
mkdir -p build/AppIcon.iconset
swift TempoIcon.swift
for n in 16 32 128 256 512; do
 sips -z "$n" "$n" build/icon.png --out "build/AppIcon.iconset/icon_${n}x${n}.png" >/dev/null
 sips -z "$((2*n))" "$((2*n))" build/icon.png --out "build/AppIcon.iconset/icon_${n}x${n}@2x.png" >/dev/null
done
cp build/AppIcon.iconset/icon_128x128.png tempo.png
