// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

// ほかのLP(本線・前のLP)だけ募集中、このLPは停止中にして描画する。
// 本線の募集を開いたときに、このLPにまで決済ボタンが出ないことを確かめる
vi.mock("@/config/kabuSalon", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/config/kabuSalon")>();
  return {
    ...real,
    kabuSalonConfig: {
      ...real.kabuSalonConfig,
      enrollment: { open: true, v1Open: true, v3Open: false },
    },
  };
});

afterEach(cleanup);

describe("3つ目のLP: ほかのLPだけ募集中(v3Open は false)の表示", () => {
  it("ボタン5本は LINE 待機のままで、決済ページへのリンクは1本も出ない", async () => {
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
      expect(link.getAttribute("href")).toBe(kabuSalonConfig.urls.waitlist);
      expect(link.textContent).toMatch(/LINE/);
    }
    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      a.getAttribute("href")
    );
    expect(hrefs).not.toContain(kabuSalonConfig.urls.apply);
    expect(container.querySelector(".plan__tag")?.textContent).toBe("募集終了");
    expect(container.textContent).toContain("今期の募集は終了");
  });
});
