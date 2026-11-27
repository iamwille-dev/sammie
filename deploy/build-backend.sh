#!/bin/sh
set -eu

registry_dir=$(mktemp -d)
cat > "$registry_dir/config.yml" <<CONFIG
version: 0.1
storage:
  filesystem:
    rootdirectory: $registry_dir/data
http:
  addr: 127.0.0.1:5000
CONFIG

registry serve "$registry_dir/config.yml" &
registry_pid=$!
trap 'kill "$registry_pid"; wait "$registry_pid" || true; rm -rf "$registry_dir"' EXIT

for attempt in 1 2 3 4 5; do
  if curl -fsS --connect-timeout 1 http://127.0.0.1:5000/v2/ >/dev/null; then
    break
  fi
  sleep 1
done
curl -fsS --max-time 2 http://127.0.0.1:5000/v2/ >/dev/null

image=localhost:5000/sammie-backend:build
encore build docker --arch "$1" --push "$image"
crane export --insecure "$image" "$registry_dir/rootfs.tar"
mkdir -p /out
tar -xf "$registry_dir/rootfs.tar" -C /out
test -x /out/artifacts/0/build/encore_app_out
test -f /out/encore/infra.config.json
