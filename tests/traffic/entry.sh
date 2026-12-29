#!/bin/bash
# Runs inside a throwaway debian:trixie container, so the capture holds only the test's own traffic.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q --no-install-recommends chromium tor tcpdump tshark rustc curl ca-certificates gzip python3-venv hostname fonts-noto-cjk fonts-dejavu-core
python3 -m venv /tmp/venv && /tmp/venv/bin/pip install -q playwright==1.55.0
rustc --edition 2021 -O -o /tmp/kyanite-onion /repo/kd/src/bin/kyanite-onion.rs
chromium --version; tor --version | head -1
/tmp/venv/bin/python /repo/tests/traffic/run.py
/tmp/venv/bin/python /repo/tests/traffic/report.py
