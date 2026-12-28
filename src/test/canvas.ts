import { vi } from "vitest";

/**
 * jsdom에는 그림판이 없어 캔버스를 흉내 낸다. 그린 글자만 남기고 나머지 그리기는 무시한다.
 * fail이면 이미지를 만들지 못하는 브라우저처럼 toBlob이 null을 준다
 */
export function fakeCanvas({ fail = false } = {}) {
  const texts: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(target, prop: string) {
      if (prop === "fillText") return (text: string) => texts.push(text);
      if (prop === "measureText") return (text: string) => ({ width: text.length * 8 });
      if (prop === "createLinearGradient") return () => ({ addColorStop() {} });
      return prop in target ? target[prop] : () => {};
    },
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
    done(fail ? null : new Blob(["png"], { type: "image/png" })),
  );
  return { texts };
}
