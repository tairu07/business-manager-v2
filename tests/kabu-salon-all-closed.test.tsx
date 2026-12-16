// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

// 初月無料のリンクのまま、3つのLPを全部募集停止にしたときの表示。
// 募集を止めたら、スイッチを切るだけで「初月無料」がLPから消えることを確かめる
// (次の募集で条件が変わることがあるので、待っている人に約束しない)。
vi.mock("@/config/kabuSalon", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/config/kabuSalon")>();
  return {
    ...real,
    kabuSalonConfig: {
      ...real.kabuSalonConfig,
      enrollment: { open: false, v1Open: false, v3Open: false },
      pricing: {
        ...real.kabuSalonConfig.pricing,
        billing: { ...real.kabuSalonConfig.pricing.billing, firstPayment: "free" },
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

describe("募集停止中(初月無料のリンクのまま)", () => {
  it.each(PAGES)(
    "%s: 初月無料も、お申込み時の条件も、約束しない",
    async (_name, path) => {
      const { default: Page } = await import(path);
      const { kabuSalonConfig } = await import("@/config/kabuSalon");
      const { container } = render(<Page />);
      const text = container.textContent ?? "";
      expect(text).not.toContain("初月無料");
      expect(text).not.toContain("お申込みの月は無料");
      // 「0円」(支払いが無いこと)は出さない。本文の「300円」のような株価は別なので、数字に続く 0円 は見ない
      expect(text).not.toMatch(/(^|[^0-9,])0円/);
      expect(text).not.toContain("初回はお申込み時に");
      expect(container.querySelector("#pricing")?.textContent).toContain(
        "月額の課金は、毎月1日に自動で更新されます。お申込み時のお支払いと課金が始まる日は、募集のときにご案内します。"
      );
      expect(container.querySelector("#faq")?.textContent).toContain(
        "月額の課金日は、毎月1日です。お申込み時のお支払いと課金が始まる日は、募集のときにご案内します。"
      );
      // ボタンは全部 LINE。決済ページへのリンクは1本も出さない
      const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
        a.getAttribute("href")
      );
      expect(hrefs).not.toContain(kabuSalonConfig.urls.apply);
      expect(container.querySelector(".hero__after")?.textContent).toContain("LINE");
      // 流れは LINE の追加から。決済ページに出る商品名も、募集のときまで出さない
      const flow = container.querySelector("#flow")?.textContent ?? "";
      expect(flow).toContain("LINE");
      expect(flow).not.toContain("申込ボタンから");
      expect(flow).not.toContain(kabuSalonConfig.checkout.productName);
      // 募集停止中の流れも、お申込みのあとは同じ事実(Discord の招待リンクがメールで届く)
      const steps = Array.from(container.querySelectorAll("#flow .precept__desc")).map(
        (el) => el.textContent ?? ""
      );
      expect(steps).toHaveLength(4);
      expect(steps[2]).toContain("招待リンク");
      expect(steps[2]).toContain("招待リンクがメールで届きます");
      expect(steps[3]).toContain("招待リンクを開いて");
      expect(flow).not.toContain("会員限定のDiscordへご案内します");
      // 料金の注記にも、同じ事実が出る(画面に出た文を見る)
      expect(container.querySelector("#pricing .pricing-note")?.textContent).toContain(
        "Discordの招待リンクがメールで届きます"
      );
    }
  );
});
