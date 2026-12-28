// 공유 이미지 그리기. 화면 설정과 상관없이 받는 사람에게 늘 같은 밝은 그림이다
import type { DailyResult, GuessDistribution } from "@/types/stats";
import { barHeights, barLabel } from "@/utils/distribution";
import { formatElapsed, hintCount, resultTitle, resultTitleText } from "@/utils/gameResult";
import { controlX, playCurve, type PlayCurve } from "@/utils/playCurve";
import { completeFlow, resultLine, type ShareGame } from "@/utils/shareText";

const WIDTH = 390;
const PADDING = 24;
const INNER = WIDTH - PADDING * 2;
/** 고해상도 폰에서도 흐리지 않게 */
const SCALE = 3;
const FONT =
  "-apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', 'Noto Sans CJK KR', sans-serif";

const COLOR = {
  background: "#ffffff",
  ink: "#111827",
  body: "#374151",
  sub: "#4b5563",
  mute: "#6b7280",
  card: "#f9fafb",
  axis: "#d1d5db",
  title: "#1d4ed8",
  mine: "#2563eb",
  bar: "#bfdbfe",
  hint: "#f59e0b",
};

const HEADER_HEIGHT = 27;
const TITLE_HEIGHT = 36;
const CARD_HEIGHT = 60;
const GAP = 16;
const LABEL_HEIGHT = 22;
const BAR_MAX = 84;
const DISTRIBUTION_HEIGHT = LABEL_HEIGHT + 22 + BAR_MAX + 8 + 22;
const CURVE_HEIGHT = 96;
const RESULT_LINE_HEIGHT = 22;

export interface ShareImageContent {
  date: string;
  title: string;
  givenUp: boolean;
  cards: { value: string; label: string }[];
  distribution: (GuessDistribution & { topPercent: number | null }) | null;
  curve: PlayCurve | null;
  /** 몇 위 단어에서 끝났는지 */
  resultLine: string | null;
}

interface ShareImageInput {
  gameDate: string;
  game: ShareGame;
  attempts: number;
  elapsed: number | null;
  streak: number | null;
  daily: DailyResult | null;
}

/** 정답과 입력한 단어는 넣지 않는다. 그림에 들어갈 글자는 여기서만 정한다 */
export function shareImageContent({ gameDate, game, attempts, elapsed, streak, daily }: ShareImageInput): ShareImageContent {
  const [year, month, day] = gameDate.split("-").map(Number);
  const hints = hintCount(game);
  const flow = completeFlow(game);
  return {
    date: `${year}년 ${month}월 ${day}일`,
    title: game.givenUp
      ? "아쉽게 포기했어요"
      : resultTitleText(resultTitle({ givenUp: false, solveOrder: daily?.solve_order ?? null, streak })),
    givenUp: game.givenUp,
    cards: [
      { value: `${attempts}번`, label: "시도" },
      { value: hints > 0 ? `${hints}번` : "없음", label: "힌트" },
      ...(elapsed === null ? [] : [{ value: formatElapsed(elapsed), label: "걸린 시간" }]),
    ],
    distribution: daily?.distribution && !game.givenUp ? { ...daily.distribution, topPercent: daily.top_percent } : null,
    curve: flow && playCurve(flow, game.givenUp ? "givenUp" : "solved"),
    resultLine: resultLine(game),
  };
}

type Ctx = CanvasRenderingContext2D;

interface TextStyle {
  size: number;
  color: string;
  weight?: number;
  align?: CanvasTextAlign;
}

/** y는 글자 줄의 세로 가운데 */
function drawText(ctx: Ctx, text: string, x: number, y: number, { size, color, weight = 400, align = "left" }: TextStyle) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

function fillRounded(ctx: Ctx, x: number, y: number, w: number, h: number, [top, bottom]: [number, number], color: string) {
  ctx.beginPath();
  ctx.moveTo(x + top, y);
  ctx.arcTo(x + w, y, x + w, y + h, top);
  ctx.arcTo(x + w, y + h, x, y + h, bottom);
  ctx.arcTo(x, y + h, x, y, bottom);
  ctx.arcTo(x, y, x + w, y, top);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawCircle(ctx: Ctx, x: number, y: number, radius: number, fill: string, stroke?: string, lineWidth = 2) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawHeader(ctx: Ctx, date: string, y: number) {
  const mid = y + HEADER_HEIGHT / 2;
  drawText(ctx, "뉴맨틀", PADDING, mid, { size: 18, color: COLOR.title, weight: 700 });
  const nameWidth = ctx.measureText("뉴맨틀").width;
  drawText(ctx, "newmantle.kr", PADDING + nameWidth + 6, mid + 2, { size: 11, color: COLOR.mute });
  drawText(ctx, date, WIDTH - PADDING, mid + 1, { size: 13, color: COLOR.mute, align: "right" });
}

function drawCards(ctx: Ctx, cards: ShareImageContent["cards"], y: number) {
  const gap = 8;
  const width = (INNER - gap * (cards.length - 1)) / cards.length;
  cards.forEach(({ value, label }, i) => {
    const x = PADDING + i * (width + gap);
    fillRounded(ctx, x, y, width, CARD_HEIGHT, [8, 8], COLOR.card);
    drawText(ctx, value, x + width / 2, y + 23, { size: 18, color: COLOR.ink, weight: 700, align: "center" });
    drawText(ctx, label, x + width / 2, y + 42, { size: 12, color: COLOR.mute, align: "center" });
  });
}

function drawDistribution(ctx: Ctx, { bars, my_bar_index: mine, topPercent }: NonNullable<ShareImageContent["distribution"]>, y: number) {
  drawText(ctx, "맞힌 사람들의 시도 횟수", PADDING, y + 9, { size: 13, color: COLOR.mute });
  const gap = 4;
  const width = (INNER - gap * (bars.length - 1)) / bars.length;
  const base = y + LABEL_HEIGHT + 22 + BAR_MAX + 8;
  const heights = barHeights(bars, BAR_MAX);
  bars.forEach((bar, i) => {
    const x = PADDING + i * (width + gap);
    const isMine = i === mine;
    const top = Math.min(4, heights[i]);
    if (heights[i] > 0) fillRounded(ctx, x, base - heights[i], width, heights[i], [top, 0], isMine ? COLOR.mine : COLOR.bar);
    drawText(ctx, barLabel(bar), x + width / 2, base + 14, {
      size: 12,
      color: isMine ? COLOR.ink : COLOR.mute,
      weight: isMine ? 700 : 400,
      align: "center",
    });
    if (!isMine) return;
    ctx.fillStyle = COLOR.mine;
    ctx.fillRect(x + width / 2 - 0.5, y + LABEL_HEIGHT + 22, 1, base - heights[i] - (y + LABEL_HEIGHT + 22));
    const text = topPercent === null ? "나" : `상위 ${topPercent}%`;
    ctx.font = `700 14px ${FONT}`;
    const half = ctx.measureText(text).width / 2;
    // 양 끝 막대에서 글자가 그림 밖으로 나가지 않게
    const center = Math.min(WIDTH - PADDING - half, Math.max(PADDING + half, x + width / 2));
    drawText(ctx, text, center, y + LABEL_HEIGHT + 10, { size: 14, color: COLOR.title, weight: 700, align: "center" });
  });
  ctx.fillStyle = COLOR.axis;
  ctx.fillRect(PADDING, base, INNER, 1);
}

/** 쓴 힌트만 오른쪽 위에 설명한다 */
function drawCurveLegend(ctx: Ctx, marks: PlayCurve["marks"], y: number) {
  let right = WIDTH - PADDING;
  for (const [kind, label] of [["hint", "힌트"], ["consonant", "초성"]] as const) {
    if (!marks.some((m) => m.kind === kind)) continue;
    drawText(ctx, label, right, y, { size: 12, color: COLOR.mute, align: "right" });
    right -= ctx.measureText(label).width + 9;
    if (kind === "hint") drawCircle(ctx, right, y, 4, COLOR.hint);
    else drawCircle(ctx, right, y, 3.5, COLOR.background, COLOR.hint);
    right -= 14;
  }
}

function drawCurve(ctx: Ctx, { points, marks }: PlayCurve, givenUp: boolean, y: number) {
  drawText(ctx, "플레이 기록", PADDING, y + 9, { size: 13, color: COLOR.mute });
  drawCurveLegend(ctx, marks, y + 9);

  const top = y + LABEL_HEIGHT + 16;
  const bottom = y + LABEL_HEIGHT + CURVE_HEIGHT - 2;
  const line = givenUp ? COLOR.mute : COLOR.mine;
  const place = (p: { x: number; y: number }) => ({ x: PADDING + 4 + p.x * (INNER - 14), y: bottom - 6 - p.y * (bottom - 6 - top) });
  const placed = points.map(place);
  const end = placed[placed.length - 1];

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(placed[0].x, placed[0].y);
    for (let i = 1; i < placed.length; i++) {
      const [a, b] = [placed[i - 1], placed[i]];
      const mid = controlX(a, b);
      ctx.bezierCurveTo(mid, a.y, mid, b.y, b.x, b.y);
    }
  };
  trace();
  ctx.lineTo(end.x, bottom);
  ctx.lineTo(placed[0].x, bottom);
  ctx.closePath();
  const fill = ctx.createLinearGradient(0, Math.min(...placed.map((p) => p.y)), 0, bottom);
  fill.addColorStop(0, `${line}61`);
  fill.addColorStop(1, `${line}08`);
  ctx.fillStyle = fill;
  ctx.fill();
  trace();
  ctx.strokeStyle = line;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.stroke();

  marks.forEach((mark) => {
    const { x, y: markY } = place(mark);
    if (mark.kind === "hint") drawCircle(ctx, x, markY, 4, COLOR.hint, COLOR.background, 1.5);
    else drawCircle(ctx, x, markY, 4, COLOR.background, COLOR.hint);
  });

  if (givenUp) {
    drawCircle(ctx, end.x, end.y, 5.5, line, COLOR.background);
    drawText(ctx, "포기", end.x + 5, end.y - 16, { size: 12, color: COLOR.sub, weight: 700, align: "right" });
  } else {
    drawCircle(ctx, end.x, end.y, 10, `${line}2e`);
    drawCircle(ctx, end.x, end.y, 5.5, line, COLOR.background);
    drawText(ctx, "정답", end.x - 16, end.y, { size: 12, color: COLOR.title, weight: 700, align: "right" });
  }
}

/** 이미지(PNG)로 만든다. 만들지 못하면 실패한다 */
export async function renderShareImage(content: ShareImageContent): Promise<Blob> {
  // 없는 부분은 자리도 남기지 않는다. 위에서부터 [높이, 다음과의 간격, 그리기]
  const sections: [number, number, (ctx: Ctx, y: number) => void][] = [
    [HEADER_HEIGHT, GAP, (ctx, y) => drawHeader(ctx, content.date, y)],
    [TITLE_HEIGHT, GAP, (ctx, y) =>
      drawText(ctx, content.title, WIDTH / 2, y + 22, {
        size: 20,
        color: content.givenUp ? COLOR.body : COLOR.title,
        weight: 700,
        align: "center",
      })],
    [CARD_HEIGHT, GAP, (ctx, y) => drawCards(ctx, content.cards, y)],
  ];
  const { distribution, curve, resultLine: line } = content;
  if (distribution) sections.push([DISTRIBUTION_HEIGHT, GAP + 4, (ctx, y) => drawDistribution(ctx, distribution, y)]);
  if (curve) sections.push([LABEL_HEIGHT + CURVE_HEIGHT, 0, (ctx, y) => drawCurve(ctx, curve, content.givenUp, y)]);
  if (line)
    sections.push([RESULT_LINE_HEIGHT, 0, (ctx, y) =>
      drawText(ctx, line, WIDTH / 2, y + 14, { size: 12, color: COLOR.sub, align: "center" })]);

  const last = sections.length - 1;
  const height = PADDING * 2 + sections.reduce((sum, [h, gap], i) => sum + h + (i === last ? 0 : gap), 0);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas를 쓸 수 없음");
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = COLOR.background;
  ctx.fillRect(0, 0, WIDTH, height);
  let y = PADDING;
  for (const [h, gap, draw] of sections) {
    draw(ctx, y);
    y += h + gap;
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("이미지를 만들지 못함"))), "image/png"),
  );
}
