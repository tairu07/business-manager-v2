// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import KabuSalonV2Page, { metadata } from "@/app/kabu-salon/page";
import { kabuSalonConfig, withTax, yen } from "@/config/kabuSalon";
import {
  kabuSalonCopy,
  kabuSalonFreeStartNote,
  kabuSalonPaymentNote,
  kabuSalonSharedFaq,
} from "@/content/kabuSalon";
import { getTokushoho } from "@/content/kabuSalonLegal";
import { kabuSalonV2Copy, memberVoices } from "@/content/kabuSalonV2";

afterEach(cleanup);

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === "object")
    Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

const CTA_SELECTOR = ".nav__cta, #cta-hero, #cta-pricing, #cta-final, #cta-ps";

// 2026/11/13 から新LP(v2 のデザイン)が本線。前のLPは /kabu-salon/v1(tests/kabu-salon-v1.test.tsx)
describe("株分析サロン 本線のLP(/kabu-salon。新LP)", () => {
  it("CTAボタン5本は、本線の切り替えに従って申込ページ(またはLINE)へ向く", () => {
    const { container } = render(<KabuSalonV2Page />);
    const { enrollment, urls } = kabuSalonConfig;
    const ctas = Array.from(container.querySelectorAll<HTMLAnchorElement>(CTA_SELECTOR));
    expect(ctas).toHaveLength(5);
    const expected = enrollment.open ? urls.apply : urls.waitlist;
    for (const link of ctas) expect(link).toHaveAttribute("href", expected);
    if (enrollment.open) {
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
      expect(text).toContain("次の募集は、LINEで最初にお知らせします。");
      // 「決済すると1分で部屋が開く」の案内は、ボタンの下からは消す
      expect(container.querySelector(".final__note")?.textContent).not.toContain("決済");
    }
  });

  it("前のLPの「募集終了」の切り替えとは独立している", () => {
    // 本線(新LP)は enrollment.open、前のLPは enrollment.v1Open を見る
    expect(kabuSalonConfig.enrollment).toHaveProperty("open");
    expect(kabuSalonConfig.enrollment).toHaveProperty("v1Open");
    expect(kabuSalonConfig.enrollment).not.toHaveProperty("v2Open");
    expect(kabuSalonConfig.urls.lp).toBe("/kabu-salon");
    expect(kabuSalonConfig.urls.lpV1).toBe("/kabu-salon/v1");
  });

  it("価格は税込併記で、支払いと課金日の条件が、いまの申込リンクに合わせて書かれている", () => {
    const { container } = render(<KabuSalonV2Page />);
    const text = container.textContent ?? "";
    const regular = yen(kabuSalonConfig.pricing.regular);
    const tax = yen(withTax(kabuSalonConfig.pricing.regular));
    expect(container.querySelector(".plan__amount")?.textContent).toBe(regular);
    expect(text).toContain(`税込 ${tax}`);
    expect(text).toContain(`${regular}(税込 ${tax})`);
    expect(text).toContain("毎月1日");
    const limit = container.querySelector(".plan__limit")?.textContent ?? "";
    const { enrollment, pricing } = kabuSalonConfig;
    if (!enrollment.open) {
      // 募集停止中は、お申込み時の条件(初月無料など)を約束しない
      expect(limit).toContain("募集のときにご案内します");
      expect(text).not.toContain("初月無料");
      expect(text).not.toContain("お申込みの月は無料");
    } else if (pricing.billing.firstPayment === "free") {
      // 初月無料: 無料なのは「お申込みの月」で、課金は翌月1日から。条件を料金の欄に書く
      expect(limit).toContain("お申込みの月は無料");
      expect(limit).toContain("翌月1日から");
      expect(text).not.toContain("初回はお申込み時に");
      expect(text).not.toContain("日割りはありません");
    } else {
      expect(limit).toContain("初回はお申込み時に決済");
      expect(limit).toContain("日割りはありません");
      expect(text).not.toContain("初月無料");
    }
    // 先行価格はもう売っていないので出さない
    expect(text).not.toContain(yen(kabuSalonConfig.pricing.earlyBird));
    expect(text).not.toContain("先着");
  });

  it("免責事項と「投資助言・代理業ではない」旨が、折り畳みの外に表示される", () => {
    render(<KabuSalonV2Page />);
    const heading = screen.getByRole("heading", { name: "免責事項" });
    expect(heading.parentElement?.textContent).toMatch(/投資助言・代理業ではありません/);
    expect(heading.closest("details")).toBeNull();
    // 過去の売買(シリウスビジョン)を載せているので、その一文も出す
    expect(heading.parentElement?.textContent).toContain(
      "本ページに記載した過去の売買は運営者個人の事実の記述であり、将来の成果を保証するものではありません。"
    );
  });

  it("推奨・利回りの約束・会員の売買実績と読まれる表現、本名・社名を含まない", () => {
    const { container } = render(<KabuSalonV2Page />);
    const rendered = container.textContent ?? "";
    const content = collectStrings(kabuSalonV2Copy).join("\n");
    for (const text of [rendered, content]) {
      for (const phrase of [
        "必ず儲",
        "確実に儲",
        "元本保証",
        "絶対に上が",
        "買い推奨",
        "推奨銘柄を配信",
        "銘柄を買った",
        "選んだ銘柄",
        "儲かる銘柄",
        "稼げる",
        "仕手",
        "ファンド",
        "サヤ取り",
        "銘柄が動",
      ]) {
        expect(text).not.toContain(phrase);
      }
      for (const word of ["SENRITSU", "戦慄", "加藤", "大成", "Taisei", "組織"]) {
        expect(text).not.toContain(word);
      }
    }
    expect(rendered).toContain("タイちゃん");
  });

  it("中心の約束(自分で見つける・探し方)と、配信の実際の中身5つが出る", () => {
    const { container } = render(<KabuSalonV2Page />);
    const text = container.textContent ?? "";
    // 「見つけられる人へ」は、すでに見つけられる人宛てにも読めるので使わない
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "バリュー株を、自分で見つけたい人へ。"
    );
    expect(metadata.title).toEqual({
      absolute: expect.stringContaining("バリュー株を、自分で見つけたい人へ"),
    });
    // 2節目の見出しは、1行目の見出しと同じ言葉を繰り返さない
    expect(container.querySelector("#problem h2")?.textContent).toBe(
      "ひとつでも、当てはまるなら。"
    );
    expect(text).toContain("答えではなく、探し方を見せる。");
    expect(container.querySelectorAll("#contents .step")).toHaveLength(5);
    expect(text).toContain("162社を、105社まで絞り込みました");
    // 「見ているだけでは身につかない」と、必要な手間を隠さない
    expect(text).toContain("見ているだけでは身につきません");
    // 追伸がある
    expect(container.querySelector("#ps .ps__label")?.textContent).toBe("追伸");
  });

  it("割安の型4つ・回戦制・これからの1年が出て、先の話は「予定」「目安」と書かれている", () => {
    const { container } = render(<KabuSalonV2Page />);
    const text = container.textContent ?? "";
    expect(
      container.querySelectorAll("#solution .values--four .value__title")
    ).toHaveLength(4);
    for (const t of ["資産で割安", "利益で割安", "成長で割安", "知名度で割安"]) {
      expect(text).toContain(t);
    }
    expect(text).toContain("1回戦目は、最後に17銘柄まで絞り込みました");
    // 途中から入る人の不安には、回戦の説明のすぐ下で答える
    expect(container.querySelector("#contents .rounds__join")?.textContent).toContain(
      "途中から入った人も"
    );
    expect(container.querySelectorAll("#roadmap .roadmap__item")).toHaveLength(4);
    // 「これから1ヶ月」がいつからかを注記で示す
    expect(container.querySelector("#roadmap")?.textContent).toContain("2026年11月時点");
    expect(text).toContain("投資分析アナリストマスター");
    expect(container.querySelector("#roadmap")?.textContent).toMatch(/予定/);
    expect(container.querySelector("#roadmap")?.textContent).toMatch(/時期は目安/);
  });

  it("料金の前に「毎月なにが手に入るか」があり、参加の手間に答える質問もある", () => {
    const { container } = render(<KabuSalonV2Page />);
    const lead = container.querySelector("#pricing .pricing-lead")?.textContent ?? "";
    expect(lead).toContain("1時間半〜2時間ほど");
    expect(lead).toContain("月に6〜8時間ほど");
    expect(lead).toContain("質問にはタイちゃん本人が");
    const questions = Array.from(container.querySelectorAll("#faq .faq__q")).map(
      (el) => el.textContent ?? ""
    );
    for (const q of [
      "出られない日",
      "聞くだけでも大丈夫",
      "スマホだけでも参加",
      "Discordを使ったことがありません",
      "招待のメールが届かないときは",
      "月の途中で入ったら",
      "解約はいつでも",
    ]) {
      expect(questions.filter((text) => text.includes(q))).toHaveLength(1);
    }
  });

  it("値段に見合うかの迷いに答える(スペースとの違い・元は取れるか)。利益は約束しない", () => {
    const { container } = render(<KabuSalonV2Page />);
    const faq = new Map(
      Array.from(container.querySelectorAll("#faq .faq__item")).map((el) => [
        el.querySelector(".faq__q")?.textContent?.replace(/^Q\./, "") ?? "",
        el.querySelector(".faq__a")?.textContent ?? "",
      ])
    );
    expect(faq.get("無料のスペースと、何が違いますか?")).toContain(
      "毎週のZoom配信を約束"
    );
    const roi = faq.get("サロン代の元は取れますか?") ?? "";
    expect(roi).toMatch(/^約束はできません/);
    expect(roi).toContain("課金日の前日まで");
    // 料金の一覧にある項目は、本文のどこかで説明する
    const contents = container.querySelector("#contents")?.textContent ?? "";
    expect(contents).toContain("論文を読む回");
    expect(contents).toContain("コーチ");
    // 「聞くだけでも大丈夫」と食い違う「自分で調べる時間は、取れない」は、向かない人に入れない
    const notFor = container.querySelector(".fit__col--no")?.textContent ?? "";
    expect(notFor).not.toContain("調べる時間");
    expect(notFor).toContain("最後の判断を、人に任せたい");
    // 同じ銘柄を数ヶ月追うのに「来週には古くなる」とは書かない
    expect(container.querySelector("#ps")?.textContent).not.toContain("来週には");
  });

  it("募集停止中は、流れが LINE の追加から始まり、価格の行に解約の話を出さない", () => {
    const { container } = render(<KabuSalonV2Page />);
    const steps = Array.from(container.querySelectorAll("#flow .precept__desc")).map(
      (el) => el.textContent ?? ""
    );
    expect(steps).toHaveLength(4);
    const heroNote = container.querySelector(".hero__note")?.textContent ?? "";
    const after = container.querySelector(".hero__after");
    if (kabuSalonConfig.enrollment.open) {
      expect(steps[0]).toContain("申込ボタンから");
      // 決済ページに出る商品名は、LPのサロン名と違う。流れの最初で知らせる
      expect(steps[0]).toContain(kabuSalonConfig.checkout.productName);
      expect(heroNote).toContain("いつでも解約できます");
      // 初月無料のリンクのあいだは、最初のボタンの下に、言葉と条件を並べて出す
      if (kabuSalonFreeStartNote) expect(after?.textContent).toBe(kabuSalonFreeStartNote);
      else expect(after).toBeNull();
    } else {
      expect(steps[0]).toContain("LINE");
      expect(steps.join("")).not.toContain("申込ボタンから");
      expect(heroNote).not.toContain("いつでも解約できます");
      expect(heroNote).toContain("今期の募集は終了しました");
      expect(after?.textContent).toContain("LINE");
    }
  });

  it("参加までの流れは、いまの決済ページの動きに合わせる(Discord のログインも、自動の付与も書かない)", () => {
    const { container } = render(<KabuSalonV2Page />);
    const text = container.textContent ?? "";
    // 決済ページ(UnivaPay)に Discord のログインは無い。お申込みのあと、招待リンクがメールで届く
    // (2026/12/16 本人の回答)。届くまでの時間や、自動かどうかは分かっていないので書かない
    expect(text).not.toContain("Discordでログイン");
    expect(text).not.toContain("1分ほど");
    expect(text).not.toContain("自動で付与");
    const steps = Array.from(container.querySelectorAll("#flow .precept__desc")).map(
      (el) => el.textContent ?? ""
    );
    expect(steps[2]).toContain("招待リンク");
    expect(steps[2]).toContain("招待リンクがメールで届きます");
    expect(steps[3]).toContain("招待リンクを開いて");
    expect(text).not.toContain("会員限定のDiscordへご案内します");
  });

  it("お申込みのあと Discord に入るまで: 確かめてある事実(招待リンクがメールで届く)だけを書く", () => {
    const { steps, closedSteps } = kabuSalonCopy.flow;
    // 募集中も停止中も、流れの最後の2つは同じ文
    expect(closedSteps.slice(2)).toEqual(steps.slice(2));
    expect(kabuSalonPaymentNote).toContain("Discordの招待リンクがメールで届きます");
    const discordFaq = kabuSalonSharedFaq.find((item) =>
      item.q.includes("Discordを使ったことがありません")
    );
    expect(discordFaq?.a).toContain("招待リンク");
    expect(discordFaq?.a).toContain("メール");
    expect(discordFaq?.a).not.toContain("参加のご案内の前に");
    // メールが届かない人の行き先を、LPにも書く(LPの本文に問い合わせ先は無いので、法務ページへつなぐ)
    const tokushoho = getTokushoho();
    const lostMail = kabuSalonSharedFaq.find((item) =>
      item.q.includes("招待のメールが届かないときは")
    );
    expect(lostMail?.a).toContain("迷惑メール");
    expect(lostMail?.a).toContain(`「${tokushoho.title}」のお問い合わせ先`);
    // まだ Discord に入れていない人が解約したいときの連絡先も、同じ答えに書く。
    // メールでの解約は、特商法の「解約方法」に前からある(LPの解約の案内は Discord のメッセージだけ)
    expect(lostMail?.a).toContain(
      "Discordに入る前に解約したいときも、同じページのメールアドレスへご連絡ください"
    );
    const cancelRow = tokushoho.rows!.find((r) => r.label === "解約方法")!;
    const cancelText =
      typeof cancelRow.value === "string" ? cancelRow.value : cancelRow.value.join("\n");
    expect(cancelText).toContain("メールアドレスへのご連絡で、いつでも解約できます");
    expect(kabuSalonCopy.footer.tokushoho).toBe(tokushoho.title);
    // 特商法の「サービスの提供時期」も同じ事実。届かないときの連絡先は、同じ表の下にある
    const labels = tokushoho.rows!.map((row) => row.label);
    const row = tokushoho.rows!.find((r) => r.label === "サービスの提供時期")!;
    const rowText = typeof row.value === "string" ? row.value : row.value.join("\n");
    expect(rowText).toContain("招待リンクをメールでお送りします");
    expect(rowText).toContain("下記のお問い合わせ先");
    expect(labels.indexOf("お問い合わせ")).toBeGreaterThan(
      labels.indexOf("サービスの提供時期")
    );
    // 分かっていないこと(届くまでの時間・自動か手作業か・差出人・招待リンクの期限・届く先のアドレス)は、
    // どこにも書かない。本人に確認して書き足すときは、ここも合わせて直す
    const UNKNOWN = [
      // 届くまでの時間と、自動か手作業か
      /すぐ|自動|手動|手作業|即|直後|直ちに|ただちに|速やか|まもなく|間もなく|ほどなく|同時|その場|当日|翌日|翌営業日|以内|まで(に|で)|[0-90-9数]+十?(分|時間|営業日|日|週間)/,
      // 届く先のアドレス(「…アドレスに届きます」「…アドレス宛てにお送りします」など)
      /アドレス(に|へ|宛)[^。]*(届|送)/,
      // 差出人と、招待リンクの期限
      /期限|有効|差出人|(から|より)(届|お送り|送)/,
    ];
    for (const sentence of [
      steps[2],
      steps[3],
      kabuSalonPaymentNote,
      discordFaq!.a,
      lostMail!.a,
      rowText,
    ]) {
      for (const pattern of UNKNOWN) expect(sentence).not.toMatch(pattern);
    }
    // 上の決まりが、ありそうな書き方を実際に止めることも確かめておく
    for (const bad of [
      "数分で届きます。",
      "当日中にお送りします。",
      "翌営業日までにお送りします。",
      "速やかにお送りします。",
      "決済と同時に届きます。",
      "入力したメールアドレスに、招待リンクが届きます。",
      "ご登録のメールアドレス宛てにお送りします。",
      "招待リンクの有効期限は7日間です。",
      "運営より届きます。",
    ]) {
      expect(UNKNOWN.some((pattern) => pattern.test(bad))).toBe(true);
    }
  });

  it("「初月無料」と書くのは募集中だけで、必ず条件(お申込みの月は0円・翌月1日から課金)を添える", () => {
    const { container } = render(<KabuSalonV2Page />);
    const text = container.textContent ?? "";
    const { enrollment, pricing } = kabuSalonConfig;
    const offered = enrollment.open && pricing.billing.firstPayment === "free";
    expect(text.includes("初月無料")).toBe(offered);
    if (!offered) return;
    expect(kabuSalonFreeStartNote).toContain("お申込みの月は0円");
    expect(kabuSalonFreeStartNote).toContain("翌月1日から");
    // 最初のボタンの下と、最後のボタンの下の両方に、条件つきで出る
    expect(container.querySelector(".hero__after")?.textContent).toBe(
      kabuSalonFreeStartNote
    );
    expect(container.querySelector(".final__note")?.textContent).toBe(
      kabuSalonFreeStartNote
    );
    // 月末に申し込んだ人が「まる1ヶ月無料」と受け取らないよう、FAQに書く
    const faq = container.querySelector("#faq")?.textContent ?? "";
    expect(faq).toContain("月末にお申込みの場合も、課金は翌月1日からです");
    expect(faq).toContain("次回課金日");
    expect(faq).toContain(
      "無料の月のうちに解約のご連絡をいただいた場合、料金はかかりません"
    );
    // 締切の日付は書かない(決めていない締切を作らない)
    expect(text).not.toMatch(/\d+月\d+日まで/);
  });

  it("会員の声は、許可を取った言葉が無いうちは欄ごと出さない", () => {
    const { container } = render(<KabuSalonV2Page />);
    if (memberVoices.length === 0) {
      expect(container.querySelector("#voices")).toBeNull();
    } else {
      expect(container.querySelectorAll("#voices .voice")).toHaveLength(
        memberVoices.length
      );
    }
  });

  it("本線なので検索に出す。正規URLは告知で使っている /kabu-salon", () => {
    expect(metadata.robots).toMatchObject({ index: true });
    expect(metadata.alternates?.canonical).toBe("/kabu-salon");
    expect(metadata.alternates?.canonical).toBe(kabuSalonConfig.urls.lp);
  });

  it("特商法・プライバシーポリシー・利用規約へのリンクがある", () => {
    const { container } = render(<KabuSalonV2Page />);
    const hrefs = Array.from(container.querySelectorAll("footer a")).map((a) =>
      a.getAttribute("href")
    );
    const { urls } = kabuSalonConfig;
    expect(hrefs).toEqual(
      expect.arrayContaining([urls.tokushoho, urls.privacyPolicy, urls.terms])
    );
  });

  it("背景は交互になり、同じ色の節が隣り合わない", () => {
    const { container } = render(<KabuSalonV2Page />);
    const sections = Array.from(
      container.querySelectorAll("main > section.section")
    ).filter((s) => s.id !== "ps");
    for (let i = 1; i < sections.length; i++) {
      expect(sections[i].classList.contains("section--alt")).not.toBe(
        sections[i - 1].classList.contains("section--alt")
      );
    }
  });
});
