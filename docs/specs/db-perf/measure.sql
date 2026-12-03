-- db-perf 측정 SQL. 읽기 전용으로만 실행한다:
--   supabase db query --remote=<project ref> --read-only --workdir ~/Desktop/newmantle/supabase-cli "<sql>"
-- pg_stat_statements는 extensions 스키마에 있다. 누적값이라 조치 전후 같은 길이 구간의 차이로 비교한다.

-- 0. 누적 시작 시점 (pg_stat_statements_info가 없어 Postgres 시작 시각으로 본다)
select pg_postmaster_start_time();

-- 1. 역할별 합계 (프론트=authenticated/anon, Auth=supabase_auth_admin, 백엔드=postgres)
select r.rolname,
       sum(s.calls) as calls,
       round(sum(s.total_exec_time)/1000) as exec_sec,
       sum(s.shared_blks_read) as disk_reads,
       sum(s.temp_blks_written) as temp_writes,
       pg_size_pretty(sum(s.wal_bytes)) as wal
from extensions.pg_stat_statements s join pg_roles r on r.oid = s.userid
group by r.rolname order by exec_sec desc;

-- 2. 디스크 읽기 상위 쿼리
select r.rolname, s.calls, s.shared_blks_read,
       round(100.0 * s.shared_blks_hit / nullif(s.shared_blks_hit + s.shared_blks_read, 0), 1) as hit_pct,
       left(s.query, 150) as query
from extensions.pg_stat_statements s join pg_roles r on r.oid = s.userid
order by s.shared_blks_read desc limit 15;

-- 3. 메모리 부족 증상: 통계 조회와 Auth 토큰 갱신의 평균·최대 실행 시간
select s.calls, round(s.mean_exec_time::numeric, 1) as mean_ms, round(s.max_exec_time::numeric) as max_ms,
       left(s.query, 150) as query
from extensions.pg_stat_statements s
where s.query ilike '%user_quiz_results%' or s.query ilike '%refresh_tokens%'
order by s.calls desc limit 15;

-- 4. 닉네임 조회
select s.calls, round(s.mean_exec_time::numeric, 2) as mean_ms, s.shared_blks_read, left(s.query, 150) as query
from extensions.pg_stat_statements s
where s.query ilike '%profiles%'
order by s.calls desc limit 10;

-- 5. 연결 수 (역할별, 상태별)
select usename, state, count(*)
from pg_stat_activity
where backend_type = 'client backend'
group by usename, state order by usename;

-- 6. 트랜잭션
select xact_commit, xact_rollback, deadlocks, temp_bytes
from pg_stat_database where datname = current_database();

-- 7. 테이블 크기
select n.nspname, c.relname, c.reltuples::bigint as est_rows,
       pg_size_pretty(pg_total_relation_size(c.oid)) as total
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('public', 'auth') and c.relkind = 'r'
order by pg_total_relation_size(c.oid) desc limit 10;
