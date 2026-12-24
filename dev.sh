#!/bin/sh
# 로컬 실행: http://localhost:8770
cd "$(dirname "$0")/site" && exec python3 -m http.server 8770 --bind 127.0.0.1
