#!/usr/bin/env bash
# Lädt das offene Sprachmodell Gemma 4 E4B (Apache 2.0) und prüft die Prüfsumme.
set -euo pipefail
sha=85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87
file=build/model.gguf
mkdir -p build
[ -s "$file" ] && exit 0
token=$(curl -fsS "https://auth.docker.io/token?service=registry.docker.io&scope=repository:ai/gemma4:pull" | grep -oE '"token":"[^"]+' | cut -d'"' -f4)
curl -fsSL --retry 3 -H "Authorization: Bearer $token" "https://registry-1.docker.io/v2/ai/gemma4/blobs/sha256:$sha" -o "$file.part"
echo "$sha  $file.part" | sha256sum -c -
mv "$file.part" "$file"
