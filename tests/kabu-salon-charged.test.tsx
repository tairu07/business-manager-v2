// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

// 申込リンクを「申込時に1ヶ月分を決済する」ものへ戻したときの表示。3つのLPを全部募集中にして描画する。
// 設定ファイルは書き換えず、このテストの中だけで差し替える
vi.mock("@/config/kabuSalon", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/config/kabuSalon")>();
  return {
    ...real,
    kabuSalonConfig: {
      ...real.kabuSalonConfig,
      enrollment: { open: true, v1Open: true, v3Open: true },
      pricing: {
        ...real.kabuSalonConfig.pricing,
        billing: { ...real.kabuSalonConfig.pricing.billing, firstPayment: "charged" },
      },
    },
  };
});

afterEach(cleanup);

const PAGES = [
  ["本線", "@/app/kabu-salon/page"],
  ["前のLP", "@/app/kabu-salon/v1/page"],
  ["3つ目のLP", "@/app/kabu-salon/v3/page"],
] as const;

describe("申込時に決済するリンクのとき(firstPayment が charged)", () => {
  it.each(PAGES)(
    "%s: 初月無料とは書かず、申込時に決済することを書く",
    async (_name, path) => {
      const { default: Page } = await import(path);
      const { container } = render(<Page />);
      const text = container.textContent ?? "";
      expect(text).not.toContain("初月無料");
      expect(text).not.toContain("お申込みの月は無料");
      // 「0円」(支払いが無いこと)は出さない。本文の「300円」のような株価は別なので、数字に続く 0円 は見ない
      expect(text).not.toMatch(/(^|[^0-9,])0円/);
      expect(text).toContain(
        "初回はお申込み時に決済し、2ヶ月目からは、毎月1日に自動で更新されます"
      );
      expect(text).toContain("日割りはありません");
      // 最初のボタンの下には何も出さず、最後のボタンの下に、申込時に決済することを書く
      expect(container.querySelector(".hero__after")).toBeNull();
      expect(container.querySelector(".final__note")?.textContent).toBe(
        "初回はお申込み時に、1ヶ月分を決済します。"
      );
      expect(container.querySelector("#faq")?.textContent).toContain(
        "初回はお申込み時に1ヶ月分"
      );
      // 料金の注記にも、同じ事実が出る(画面に出た文を見る)
      expect(container.querySelector("#pricing .pricing-note")?.textContent).toContain(
        "Discordの招待リンクがメールで届きます"
      );
    }
  );

  it("本線: いちばん上の帯は、ふだんの表示に戻る", async () => {
    const { default: Page } = await import("@/app/kabu-salon/page");
    const { container } = render(<Page />);
    expect(container.querySelector(".hero__badge")?.textContent).toContain("MEMBERSHIP");
    expect(container.querySelector(".hero__badge")?.textContent).not.toContain("LAUNCH");
  });

  it("特商法表記: 支払時期は「初回はお申込み時に決済」になる", async () => {
    const { getTokushoho } = await import("@/content/kabuSalonLegal");
    const text = getTokushoho(new Date("2026-12-15T12:00:00+09:00"))
      .rows!.map((r) => (typeof r.value === "string" ? r.value : r.value.join("\n")))
      .join("\n");
    expect(text).toContain("初回はお申込み時に決済します");
    expect(text).toContain("日割り計算を行いません");
    expect(text).not.toContain("お申込みの月は無料");
    expect(text).not.toContain("料金は発生しません");
  });
});
