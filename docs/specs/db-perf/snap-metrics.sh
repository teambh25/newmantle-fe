#!/usr/bin/env bash
# Supabase 인스턴스 메트릭 스냅샷 (Swap·디스크·메모리). 키는 출력하지 않는다.
# 사용: bash snap-metrics.sh   (키 파일: ~/.newmantle-service-role, 권한 600)
set -euo pipefail
FE="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
OUT=$FE/docs/specs/db-perf/metrics
mkdir -p "$OUT"
URL=$(grep '^NEXT_PUBLIC_SUPABASE_URL=' "$FE/.env" | cut -d= -f2- | tr -d '"'"'"' ')
KEY=$(cat ~/.newmantle-service-role)
f="$OUT/$(date +%Y%m%d-%H%M%S).txt"
curl -sf "$URL/customer/v1/privileged/metrics" --user "service_role:$KEY" \
  | grep -E '^node_(vmstat_pswp(in|out)|vmstat_pg(maj)?fault|vmstat_pgpg(in|out)|memory_[A-Za-z_]+_bytes|vmstat_oom_kill|disk_(read|written)_bytes_total|disk_(reads|writes)_completed_total|disk_io_time_seconds_total|boot_time_seconds|time_seconds)[ {]' \
  > "$f"
echo "saved: $f ($(wc -l < "$f") lines)"
