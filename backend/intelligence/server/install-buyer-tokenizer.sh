#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p assets
revision=7ae557604adf67be50417f59c2c2f167def9a775
base="https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/resolve/$revision"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl --fail --location --silent --show-error --retry 3 --max-time 120 "$base/tokenizer.json" -o "$tmp/tokenizer.json"
curl --fail --location --silent --show-error --retry 3 --max-time 120 "$base/tokenizer_config.json" -o "$tmp/tokenizer_config.json"
printf '%s  %s\n' c0382117ea329cdf097041132f6d735924b697924d6f6fc3945713e96ce87539 "$tmp/tokenizer.json" \
  5b5d4f65d0acd3b2d56a35b56d374a36cbc1c8fa5cf3b3febbbfabf22f359583 "$tmp/tokenizer_config.json" | sha256sum --check --status
mv "$tmp/tokenizer.json" "$tmp/tokenizer_config.json" assets/
