// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

// このLPだけ募集中、ほかのLPは停止中にして描画する。
// ページが読む切り替えを取り違えていると(open や v1Open を読んでいると)、ここで落ちる。
// 設定ファイルは書き換えず、このテストの中だけで差し替える
vi.mock("@/config/kabuSalon", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/config/kabuSalon")>();
  return {
    ...real,
    kabuSalonConfig: {
      ...real.kabuSalonConfig,
      enrollment: { open: false, v1Open: false, v3Open: true },
    },
  };
});

afterEach(cleanup);

describe("3つ目のLP: 募集中(v3Open だけ true)の表示", () => {
  it("ボタン5本は申込ページへ向き、LINE待機と募集終了の表示は出ない", async () => {
    const { default: Page } = await import("@/app/kabu-salon/v3/page");
    const { kabuSalonConfig } = await import("@/config/kabuSalon");
    const { container } = render(<Page />);
    const ctas = Array.from(
      container.querySelectorAll(
        ".nav__cta, #cta-hero, #cta-pricing, #cta-final, #cta-ps"
      )
    );
    expect(ctas).toHaveLength(5);
    for (const link of ctas) {
      expect(link.getAttribute("href")).toBe(kabuSalonConfig.urls.apply);
      expect(link.textContent).toBe("申し込む");
    }
    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      a.getAttribute("href")
    );
    expect(hrefs).not.toContain(kabuSalonConfig.urls.waitlist);
    const text = container.querySelector("main")?.textContent ?? "";
    expect(text).not.toContain("今期の募集は終了");
    expect(text).not.toContain("LINE");
    expect(container.querySelector(".plan__tag")?.textContent).toBe("月額会員");
    // 初月無料のリンクのあいだは、最初のボタンの下に、言葉と条件を並べて出す(それ以外は何も出さない)
    const { kabuSalonFreeStartNote } = await import("@/content/kabuSalon");
    const after = container.querySelector(".hero__after");
    if (kabuSalonFreeStartNote) {
      expect(after?.textContent).toBe(kabuSalonFreeStartNote);
      expect(container.querySelector(".plan__limit")?.textContent).toContain(
        "お申込みの月は無料"
      );
    } else {
      expect(after).toBeNull();
    }
    // 価格の行には、解約できることを書く。流れは申込ボタンから始まる
    expect(container.querySelector(".hero__note")?.textContent).toContain(
      "いつでも解約できます"
    );
    const steps = Array.from(container.querySelectorAll("#flow .precept__desc")).map(
      (el) => el.textContent ?? ""
    );
    expect(steps[0]).toContain("申込ボタンから");
  });
});
