// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

// 初月無料のリンクで、3つのLPを全部募集中にしたときの表示。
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

const NOTE = "初月無料。お申込みの月は0円で、月額の課金は翌月1日からです。";

describe("初月無料のリンクで募集中のとき(firstPayment が free)", () => {
  it.each(PAGES)(
    "%s: 「初月無料」は、条件(お申込みの月は0円・翌月1日から課金)と同じ文で出る",
    async (_name, path) => {
      const { default: Page } = await import(path);
      const { container } = render(<Page />);
      const text = container.textContent ?? "";
      // 最初のボタンの下と、最後のボタンの下
      expect(container.querySelector(".hero__after")?.textContent).toBe(NOTE);
      expect(container.querySelector(".final__note")?.textContent).toBe(NOTE);
      // 料金の欄: 無料なのは「お申込みの月」。課金は翌月1日から
      expect(container.querySelector("#pricing")?.textContent).toContain(
        "お申込みの月は無料です。月額の課金は翌月1日から始まり、以後は毎月1日に自動で更新されます。"
      );
      // FAQ: 月末に申し込んだ場合と、無料のうちに解約した場合
      const faq = container.querySelector("#faq")?.textContent ?? "";
      expect(faq).toContain("月末にお申込みの場合も、課金は翌月1日からです");
      expect(faq).toContain("決済ページに「次回課金日」として表示されます");
      expect(faq).toContain(
        "無料の月のうちに解約のご連絡をいただいた場合、料金はかかりません"
      );
      // 流れ: 申込時の支払いは0円。Discord のログインも、自動の付与も書かない
      const flow = container.querySelector("#flow")?.textContent ?? "";
      expect(flow).toContain("お申込み時のお支払いは0円です");
      // お申込みのあとは、Discord の招待リンクがメールで届く
      const steps = Array.from(container.querySelectorAll("#flow .precept__desc")).map(
        (el) => el.textContent ?? ""
      );
      expect(steps[2]).toContain("招待リンク");
      expect(steps[2]).toContain("招待リンクがメールで届きます");
      expect(steps[3]).toContain("招待リンクを開いて");
      expect(text).not.toContain("会員限定のDiscordへご案内します");
      // 料金の注記にも、同じ事実が出る(画面に出た文を見る)
      expect(container.querySelector("#pricing .pricing-note")?.textContent).toContain(
        "Discordの招待リンクがメールで届きます"
      );
      expect(text).not.toContain("Discordでログイン");
      expect(text).not.toContain("1分ほど");
      // 申込時に決済する、とは書かない。「まる1ヶ月無料」と読める言い方もしない
      expect(text).not.toContain("初回はお申込み時に");
      expect(text).not.toContain("日割りはありません");
      expect(text).not.toMatch(/1ヶ月無料|30日間無料|1か月無料/);
      // 決めていない締切は書かない
      expect(text).not.toMatch(/\d+月\d+日まで/);
    }
  );

  it("本線: いちばん上の帯で、初月無料を知らせる", async () => {
    const { default: Page } = await import("@/app/kabu-salon/page");
    const { container } = render(<Page />);
    expect(container.querySelector(".hero__badge")?.textContent).toContain(
      "いまは初月無料"
    );
  });

  it("LPと特商法表記で、支払いの条件が食い違わない", async () => {
    const { getTokushoho } = await import("@/content/kabuSalonLegal");
    const text = getTokushoho(new Date("2026-12-15T12:00:00+09:00"))
      .rows!.map((r) => (typeof r.value === "string" ? r.value : r.value.join("\n")))
      .join("\n");
    expect(text).toContain("お申込みの月は無料です(お申込み時の決済額は0円)");
    expect(text).toContain("初回の課金日は、お申込みの翌月1日です");
    expect(text).toContain("月末にお申込みの場合も同じです");
    expect(text).toContain("料金は発生しません");
    expect(text).not.toContain("初回はお申込み時に決済します");
    expect(text).not.toContain("Discordにログイン");
    // お申込みのあとの案内も、LPと同じ事実(招待リンクがメールで届く)。「サービスの提供時期」の行だけを見る
    const row = getTokushoho().rows!.find((r) => r.label === "サービスの提供時期")!;
    const rowText = typeof row.value === "string" ? row.value : row.value.join("\n");
    expect(rowText).toContain("招待リンクをメールでお送りします");
  });
});
