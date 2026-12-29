#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
name="$(plutil -extract CFBundleExecutable raw desktop/Info.plist)"
app="$name.app"
out="$app/Contents"
work="$(mktemp -d "${TMPDIR:-/private/tmp}/deskbuild.XXXXXXXX")"
trap 'rm -rf "$work"' EXIT
export MACOSX_DEPLOYMENT_TARGET=14.0
mkdir -p "$work/Desk.iconset" "$out/MacOS" "$out/Resources/Engine/src" "$out/Resources/Engine/desktop"
export CLANG_MODULE_CACHE_PATH="${TMPDIR:-/private/tmp}/micecrew-swift-modules"
xcrun swiftc -swift-version 5 -O desktop/Main.swift -framework WebKit -framework AppKit -o "$out/MacOS/$name"
xcrun swift desktop/Icon.swift "$work/Desk.iconset"
node desktop/icns.mjs "$work/Desk.iconset" "$out/Resources/Desk.icns"
xcrun swift desktop/brand/OpeningAssets.swift "$out/Resources/Opening.json"
node --check public/opening.js
cp public/opening.js "$out/Resources/"
cp desktop/Info.plist "$out/Info.plist"
cp desktop/verify.js "$out/Resources/"
cp -R desktop/*.lproj "$out/Resources/"
cp local.mjs "$out/Resources/Engine/"
cp desktop/machines.mjs desktop/platform.mjs "$out/Resources/Engine/desktop/"
cp -R public "$out/Resources/Engine/"
cp src/tools.mjs "$out/Resources/Engine/src/"
plutil -lint "$out/Info.plist"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
