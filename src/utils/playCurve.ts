// 공유 이미지의 플레이 기록 곡선. 가로 0(시작)~1(끝), 세로 0(순위 밖)~1(정답)
import type { ShareFlowEntry } from "@/hooks/useGameState";

/** 이보다 잘게 나누면 순위 밖 단어 때문에 톱니가 된다 */
export const MAX_POINTS = 16;
/** 1위 단어의 높이. 정답(1)과 구분되게 띄운다 */
const TOP_WORD_HEIGHT = 0.86;
/** 999위도 순위 밖(0)과 구분되게 띄운다 */
const LAST_RANK_HEIGHT = 0.1;

export interface CurvePoint {
  x: number;
  y: number;
}
export interface CurveMark extends CurvePoint {
  kind: "hint" | "consonant";
}
export interface PlayCurve {
  points: CurvePoint[];
  marks: CurveMark[];
}

/** 순위 차이는 앞쪽일수록 크게 느껴져 로그로 */
function rankHeight(rank: number): number {
  if (rank <= 0) return 0;
  return TOP_WORD_HEIGHT - (TOP_WORD_HEIGHT - LAST_RANK_HEIGHT) * Math.min(1, Math.log10(rank) / 3);
}

/** a와 b 사이를 잇는 곡선의 조절점 가로 위치. 양 끝이 수평이라 점보다 높거나 낮게 튀지 않는다 */
export const controlX = (a: CurvePoint, b: CurvePoint) => (a.x + b.x) / 2;

/** 곡선 위의 높이. 힌트 점을 선 위에 올리는 데 쓴다 */
function heightAt(points: CurvePoint[], x: number): number {
  const i = Math.max(1, points.findIndex((p) => p.x >= x));
  const [a, b] = [points[i - 1], points[i]];
  const mid = controlX(a, b);
  let lo = 0;
  let hi = 1;
  for (let n = 0; n < 24; n++) {
    const t = (lo + hi) / 2;
    const at = (1 - t) ** 3 * a.x + 3 * (1 - t) * t * mid + t ** 3 * b.x;
    if (at < x) lo = t;
    else hi = t;
  }
  return a.y + (b.y - a.y) * (3 * lo ** 2 - 2 * lo ** 3);
}

export function playCurve(flow: ShareFlowEntry[], outcome: "solved" | "givenUp"): PlayCurve {
  const entries = flow.filter((e) => e !== "answer");
  const xOf = (index: number) => (index + 1) / (entries.length + 1);
  const perPoint = Math.max(1, Math.ceil(entries.length / MAX_POINTS));

  const points: CurvePoint[] = [{ x: 0, y: 0 }];
  for (let start = 0; start < entries.length; start += perPoint) {
    const group = entries.slice(start, start + perPoint);
    const ranks = group.filter((e): e is number => typeof e === "number");
    if (!ranks.length) continue; // 힌트만 받은 구간은 앞뒤 단어를 잇는다
    const ranked = ranks.filter((r) => r > 0);
    points.push({ x: xOf(start + (group.length - 1) / 2), y: ranked.length ? rankHeight(Math.min(...ranked)) : 0 });
  }
  points.push({ x: 1, y: outcome === "solved" ? 1 : points[points.length - 1].y });

  const kindOf = (e: ShareFlowEntry | undefined) =>
    e === "consonant" ? "consonant" : typeof e === "object" ? "hint" : null;
  const marks = entries.flatMap((e, i): CurveMark[] => {
    const kind = kindOf(e);
    // 이어진 힌트는 한 점
    if (!kind || kind === kindOf(entries[i - 1])) return [];
    return [{ kind, x: xOf(i), y: heightAt(points, xOf(i)) }];
  });
  return { points, marks };
}
