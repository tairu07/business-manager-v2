// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import KabuSalonV3Page, { metadata } from "@/app/kabu-salon/v3/page";
import { kabuSalonConfig, withTax, yen } from "@/config/kabuSalon";
import { kabuSalonV3Copy } from "@/content/kabuSalonV3";

afterEach(cleanup);

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === "object")
    Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

/** 文字数(絵文字や結合文字を含まない前提で、コードポイントで数える) */
const len = (s: string) => [...s].length;

const CTA_SELECTOR = ".nav__cta, #cta-hero, #cta-pricing, #cta-final, #cta-ps";

// 2026/11/14 の本人の録音(サロンをどういうサロンにしていきたいか)をもとにした、3つ目のLP
describe("株分析サロン 3つ目のLP(/kabu-salon/v3。本業・副業・投資を 1:1:1 に)", () => {
  it("CTAボタン5本は、このLPの切り替え(v3Open)に従って申込ページ(またはLINE)へ向く", () => {
    const { container } = render(<KabuSalonV3Page />);
    const { enrollment, urls } = kabuSalonConfig;
    const ctas = Array.from(container.querySelectorAll<HTMLAnchorElement>(CTA_SELECTOR));
    expect(ctas).toHaveLength(5);
    const expected = enrollment.v3Open ? urls.apply : urls.waitlist;
    for (const link of ctas) expect(link).toHaveAttribute("href", expected);
    if (enrollment.v3Open) {
      for (const link of ctas) expect(link.textContent).toBe("申し込む");
    } else {
      // 募集停止中: ボタンは全部 LINE、決済ページへのリンクは1本も出さない
      for (const link of ctas) expect(link.textContent).toMatch(/LINE/);
      const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
        a.getAttribute("href")
      );
      expect(hrefs).not.toContain(urls.apply);
      expect(screen.queryAllByRole("link", { name: /申し込む/ })).toHaveLength(0);
      const text = container.textContent ?? "";
      expect(text).toContain("今期の募集は終了");
      expect(container.querySelector(".plan__tag")?.textContent).toBe("募集終了");
      expect(container.querySelector(".hero__after")?.textContent).toContain("LINE");
      // 流れは LINE の追加から始まる
      const steps = Array.from(container.querySelectorAll("#flow .precept__desc")).map(
        (el) => el.textContent ?? ""
      );
      expect(steps[0]).toContain("LINE");
      expect(steps.join("")).not.toContain("申込ボタンから");
    }
  });

  it("ほかのLPとは別の切り替えと、別のURLを持つ", () => {
    expect(kabuSalonConfig.enrollment).toHaveProperty("v3Open");
    expect(kabuSalonConfig.urls.lpV3).toBe("/kabu-salon/v3");
    expect(kabuSalonConfig.urls.lp).toBe("/kabu-salon");
    // 本線ではないので検索に出さない。正規URLは自分自身
    expect(metadata.robots).toMatchObject({ index: false });
    expect(metadata.alternates?.canonical).toBe("/kabu-salon/v3");
  });

  it("1画面目で「本業・副業・投資を 1:1:1 に」が伝わる(見出しと、3本柱の帯)", () => {
    const { container } = render(<KabuSalonV3Page />);
    const hero = container.querySelector("header.hero");
    const heroText = hero?.textContent ?? "";
    for (const pillar of ["本業", "副業", "投資"]) expect(heroText).toContain(pillar);
    // 帯は「1」が3つ。読み上げ用の名前も付いている
    expect(container.querySelectorAll(".hero__ratio-num")).toHaveLength(3);
    // 読み上げには、見えない文字で「本業1、副業1、投資1」を渡す(p に aria-label は付けられない決まり)。
    // 目で見る側の「1」と柱の名前は、二重に読まれないよう隠す
    expect(container.querySelector(".hero__ratio-sr")?.textContent).toBe(
      "本業1、副業1、投資1"
    );
    expect(container.querySelector(".hero__ratio")?.hasAttribute("aria-label")).toBe(
      false
    );
    for (const el of Array.from(
      container.querySelectorAll(".hero__ratio-item, .hero__ratio-sep")
    )) {
      expect(el.getAttribute("aria-hidden")).toBe("true");
    }
    // 見出しはスマホで折れない長さ(1行10文字以内、2〜3行)
    const lines = kabuSalonV3Copy.hero.heading;
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines.length).toBeLessThanOrEqual(3);
    for (const line of lines) expect(len(line)).toBeLessThanOrEqual(10);
    expect(lines.some((line) => line.includes(kabuSalonV3Copy.hero.gold))).toBe(true);
  });

  it("依頼どおり、見出しは「本業・副業・投資を、1:1:1に。」。すぐ下で約束ではないと打ち消し、スイッチを一緒に押すと受ける", () => {
    const { container } = render(<KabuSalonV3Page />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "本業・副業・投資を、1:1:1に。"
    );
    expect(container.querySelector("h1 .gold")?.textContent).toBe("1:1:1");
    const lead = kabuSalonV3Copy.hero.lead;
    // 見出しが言い切りなので、リードの1行目で「収入の約束ではない」と書く
    expect(lead[0]).toBe("収入の約束ではなく、目指す形。");
    expect(lead.join("")).toContain("スイッチを一緒に押します");
    for (const line of lead) expect(len(line)).toBeLessThanOrEqual(24);
    expect(metadata.title).toEqual({
      absolute: expect.stringContaining("本業・副業・投資を、1:1:1に"),
    });
    // 説明文でも、後ろが切られる前に打ち消しが出る
    const denialAt = String(metadata.description).indexOf("約束ではなく");
    expect(denialAt).toBeGreaterThanOrEqual(0);
    expect(denialAt).toBeLessThan(50);
    // 節の並びは、目指す形 → 読み手の気持ち → 見方を変える → スイッチ → 受け取れるもの → タイちゃんのこと
    expect(kabuSalonV3Copy.sections.map((section) => section.id)).toEqual([
      "ratio",
      "problem",
      "reframe",
      "switch",
      "contents",
      "story",
    ]);
    expect(container.querySelector("#reframe h2")?.textContent).toBe("怠け者は、才能。");
  });

  it("面談は「行動を一手進める時間」。株の売買や、投資の個別の相談の場ではないと、その場で線を引く", () => {
    const { container } = render(<KabuSalonV3Page />);
    // スイッチの節: 枠の注記で「一手」は株の売買ではないと書く
    const box = container.querySelector("#switch .note-box")?.textContent ?? "";
    expect(box).toContain("株の売買ではありません");
    expect(box).toContain("投資の個別の相談");
    // 場面は本人が話した進め方の例で、会員の体験談ではない(声を作らない)
    const footnote = container.querySelector("#switch .v3-footnote")?.textContent ?? "";
    expect(footnote).toContain("実際の会員の話ではありません");
    expect(footnote).toContain("ご自身の負担です");
    // 受け取れるもの: 面談のカードでも同じ線を引く
    const contents = container.querySelector("#contents")?.textContent ?? "";
    expect(contents).toContain("投資の個別の相談や、買う銘柄の話は扱いません");
    // 料金の注記と、向かない人にも書く
    expect(container.querySelector("#pricing .pricing-note")?.textContent).toContain(
      "買う銘柄・売り買いの判断は扱いません"
    );
    expect(container.querySelector(".fit__col--no")?.textContent).toContain(
      "面談で、買う株を相談したい"
    );
  });

  it("予定のことは、予定として書く(面談の回数・別のコース・副業の知識)", () => {
    const { container } = render(<KabuSalonV3Page />);
    const text = container.textContent ?? "";
    // 面談: 今は月1回(追加料金なし)。この先は「考えています」「まだ決まっていません」
    expect(text).toContain("今は毎月1回で、追加料金はありません");
    expect(text).toContain("3ヶ月に1回ほどに減らすことを考えています");
    expect(text).toContain("時期と料金は、まだ決まっていません");
    // 募集を開くときは、これから入る人の面談の回数を決めて書く。
    // 「募集のときにお知らせします」を、申込ボタンの横に残さない(v3Open を true にすると、ここで落ちる)
    if (kabuSalonConfig.enrollment.v3Open) {
      expect(text).not.toContain("募集のときにお知らせします");
      expect(container.querySelector("#faq")?.textContent).toContain("これから入る方");
    } else {
      expect(text).toContain("これから入る方の回数は、募集のときにお知らせします");
    }
    expect(text).not.toContain("3ヶ月に1回になります");
    // 副業の知識: まだ無いものを、あるように書かない
    expect(text).toContain("副業の講座や教材は、今はまだありません");
    expect(
      Array.from(container.querySelectorAll("#pricing .plan__list li")).map(
        (li) => li.textContent
      )
    ).toContain("副業の知識(予定。時期は未定)");
    // 1:1:1 は、達成した人の実績ではなく、これから掲げる目標
    const ratioNote = container.querySelector("#ratio .values-note")?.textContent ?? "";
    expect(ratioNote).toContain("達成した人の実績を示すものではなく");
    expect(ratioNote).toContain("損をすることもあります");
  });

  it("1:1:1 の節は3本の柱(本業・副業・投資)で、約束ではないことをその場で書く", () => {
    const { container } = render(<KabuSalonV3Page />);
    const ratio = container.querySelector("#ratio");
    expect(ratio).not.toBeNull();
    const labels = Array.from(ratio?.querySelectorAll(".ratio__label") ?? []).map(
      (el) => el.textContent
    );
    expect(labels).toEqual(["本業", "副業", "投資"]);
    expect(ratio?.querySelectorAll(".ratio__col")).toHaveLength(3);
    expect(ratio?.querySelector(".lead")?.textContent).toContain(
      "結果の約束ではありません"
    );
    expect(ratio?.querySelector(".values-note")?.textContent).toContain(
      "収入や利益を約束するものでもありません"
    );
  });

  it("スイッチの節があり、節の見出しはスマホで折れない長さ", () => {
    const { container } = render(<KabuSalonV3Page />);
    expect(container.querySelector("#switch")).not.toBeNull();
    expect(container.querySelectorAll("#switch .step").length).toBeGreaterThanOrEqual(3);
    const ids = kabuSalonV3Copy.sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const section of kabuSalonV3Copy.sections) {
      expect(section.heading.length).toBeLessThanOrEqual(2);
      for (const line of section.heading) expect(len(line)).toBeLessThanOrEqual(13);
      if (section.gold) {
        expect(section.heading.some((line) => line.includes(section.gold))).toBe(true);
      }
    }
    // 2つ目のボタンは、実際にある節へ飛ぶ
    expect(
      container.querySelector(`#${kabuSalonV3Copy.hero.secondaryTarget}`)
    ).not.toBeNull();
  });

  it("価格は税込併記で、支払いと課金日の条件が、いまの申込リンクに合わせて書かれている", () => {
    const { container } = render(<KabuSalonV3Page />);
    const text = container.textContent ?? "";
    const regular = yen(kabuSalonConfig.pricing.regular);
    const tax = yen(withTax(kabuSalonConfig.pricing.regular));
    expect(container.querySelector(".plan__amount")?.textContent).toBe(regular);
    expect(text).toContain(`税込 ${tax}`);
    expect(text).toContain(`${regular}(税込 ${tax})`);
    expect(text).toContain("毎月1日");
    const limit = container.querySelector(".plan__limit")?.textContent ?? "";
    const { enrollment, pricing } = kabuSalonConfig;
    if (!enrollment.v3Open) {
      // 募集を止めているあいだは、お申込み時の条件(初月無料など)を約束しない
      expect(limit).toContain("募集のときにご案内します");
      expect(text).not.toContain("初月無料");
      expect(text).not.toContain("お申込みの月は無料");
    } else if (pricing.billing.firstPayment === "free") {
      expect(limit).toContain("お申込みの月は無料");
      expect(limit).toContain("翌月1日から");
    } else {
      expect(limit).toContain("日割りはありません");
    }
    // 決済ページに Discord のログインは無い。自動の付与も書かない
    expect(text).not.toContain("Discordでログイン");
    expect(text).not.toContain("1分ほど");
    expect(text).not.toContain(yen(kabuSalonConfig.pricing.earlyBird));
  });

  it("免責事項と「投資助言・代理業ではない」旨が、折り畳みの外に表示される", () => {
    render(<KabuSalonV3Page />);
    const heading = screen.getByRole("heading", { name: "免責事項" });
    expect(heading.parentElement?.textContent).toMatch(/投資助言・代理業ではありません/);
    expect(heading.closest("details")).toBeNull();
    // このLPには過去の株の売買の記述が無いので、その一文は出さない(売買を勧めない旨は残す)
    expect(heading.parentElement?.textContent).not.toContain("過去の売買");
    expect(heading.parentElement?.textContent).toContain(
      "特定の金融商品の売買を推奨・勧誘するものではありません"
    );
  });

  it("収入や利益の約束に読める言葉、他社の登録商標、本名・社名を含まない", () => {
    const { container } = render(<KabuSalonV3Page />);
    const rendered = container.textContent ?? "";
    const content = collectStrings(kabuSalonV3Copy).join("\n");
    for (const text of [rendered, content]) {
      for (const phrase of [
        // 「やる気スイッチ」は学習塾の会社の登録商標。続けた形では書かない
        "やる気スイッチ",
        "必ず",
        "確実",
        "絶対",
        "元本保証",
        "稼げ",
        "儲か",
        "誰でも",
        "簡単に",
        "不労所得",
        "再現性",
        "最短",
        "買い推奨",
        "推奨銘柄",
        "銘柄を買った",
        "選んだ銘柄",
        "仕手",
        "ファンド",
        "サヤ取り",
        "爆益",
        "会社として",
      ]) {
        expect(text).not.toContain(phrase);
      }
      for (const word of ["SENRITSU", "戦慄", "加藤", "大成", "Taisei", "組織"]) {
        expect(text).not.toContain(word);
      }
    }
    // 「月◯万円」のような金額の例を出さない
    expect(content).not.toMatch(/月[0-90-9]+万円/);
    // 感嘆符で煽らない(描画結果には演出用スクリプトの「!」が混ざるので、文言だけを見る)
    expect(content).not.toMatch(/[!!]/);
    expect(rendered).toContain("タイちゃん");
  });

  it("面談で買う銘柄は教えないことと、参加の手間・料金の質問がFAQにある", () => {
    const { container } = render(<KabuSalonV3Page />);
    const faq = Array.from(container.querySelectorAll("#faq .faq__item")).map((el) => ({
      q: el.querySelector(".faq__q")?.textContent?.replace(/^Q\./, "") ?? "",
      a: el.querySelector(".faq__a")?.textContent ?? "",
    }));
    const interview = faq.find(
      (item) => item.q.includes("面談") && item.q.includes("銘柄")
    );
    expect(interview?.a).toMatch(/^教えません/);
    // 「入れば達成できますか」には、約束できないと答える
    const promise = faq.find((item) => item.q.includes("達成できますか"));
    expect(promise?.a).toMatch(/^約束はできません/);
    expect(promise?.a).toContain("損をすることもあります");
    // このLPだけの質問は7つ。すでに会員の人への説明もある
    expect(faq.some((item) => item.q.includes("すでに会員です"))).toBe(true);
    expect(faq).toHaveLength(7 + 5 + 2 + 1);
    for (const q of [
      "出られない日",
      "聞くだけでも大丈夫",
      "スマホだけでも参加",
      "Discordを使ったことがありません",
      "招待のメールが届かないときは",
      "月の途中で入ったら",
      "解約はいつでも",
      "投資助言サービスですか",
    ]) {
      expect(faq.filter((item) => item.q.includes(q))).toHaveLength(1);
    }
    // 同じ質問が2回出ない
    expect(new Set(faq.map((item) => item.q)).size).toBe(faq.length);
  });

  it("流れの見出しと「向いていません」の見出しは、文節のかたまりで折れる(最後の1文字だけ落ちない)", () => {
    const { container } = render(<KabuSalonV3Page />);
    const chunks = (selector: string) =>
      Array.from(container.querySelectorAll(`${selector} .nb`)).map(
        (el) => el.textContent
      );
    const flow = chunks("#flow h2");
    expect(flow.length).toBe(2);
    expect(flow[1]).toBe("参加まで。");
    expect(chunks(".fit__col--no .fit__head")).toEqual([
      "こんな人には",
      "向いていません",
    ]);
  });

  it("特商法・プライバシーポリシー・利用規約へのリンクがある", () => {
    const { container } = render(<KabuSalonV3Page />);
    const hrefs = Array.from(container.querySelectorAll("footer a")).map((a) =>
      a.getAttribute("href")
    );
    const { urls } = kabuSalonConfig;
    expect(hrefs).toEqual(
      expect.arrayContaining([urls.tokushoho, urls.privacyPolicy, urls.terms])
    );
  });

  it("背景は交互になり、同じ色の節が隣り合わない", () => {
    const { container } = render(<KabuSalonV3Page />);
    const sections = Array.from(
      container.querySelectorAll("main > section.section")
    ).filter((s) => s.id !== "ps");
    expect(sections.length).toBeGreaterThanOrEqual(8);
    for (let i = 1; i < sections.length; i++) {
      expect(sections[i].classList.contains("section--alt")).not.toBe(
        sections[i - 1].classList.contains("section--alt")
      );
    }
  });
});
