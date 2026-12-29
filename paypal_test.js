/* Love Phone Era — PayPal 接入专项验收（jsdom，零额外依赖）
 * 运行：node paypal_test.js
 */
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const os = require("os");
const cp = require("child_process");
const { JSDOM } = require("jsdom");

const dir = __dirname;
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const productsSrc = fs.readFileSync(path.join(dir, "products.js"), "utf8");
const paypalSrc = fs.readFileSync(path.join(dir, "paypal.js"), "utf8");
const appSrc = fs.readFileSync(path.join(dir, "app.js"), "utf8");
const ipnHandler = require(path.join(dir, "api/paypal-ipn.js"));

let pass = 0;
function check(name, fn) { fn(); pass++; console.log("PASS  " + name); }
async function checkAsync(name, fn) { await fn(); pass++; console.log("PASS  " + name); }

function makeDom(options) {
  const opts = options || {};
  const url = "https://e.one-person-testing.top/" + (opts.query ? "?" + opts.query.replace(/^\?/, "") : "");
  const dom = new JSDOM(html, { url, runScripts: "outside-only" });
  const w = dom.window;
  w.open = () => null;
  let submitted = null;
  w.HTMLFormElement.prototype.submit = function () { submitted = this; };
  let app = appSrc;
  if (opts.business !== undefined) {
    app = app.replace(/paypalBusiness:\s*"[^"]*"/, `paypalBusiness: ${JSON.stringify(opts.business)}`);
  }
  if (opts.mode) {
    app = app.replace(/paypalMode:\s*"[^"]*"/, `paypalMode: ${JSON.stringify(opts.mode)}`);
  }
  w.eval(productsSrc + "\n" + paypalSrc + "\n" + app +
    "\nwindow.PRODUCTS = PRODUCTS; window.SITE_CONFIG = SITE_CONFIG;" +
    "\nwindow.paypalConfig = paypalConfig; window.paypalEnabled = paypalEnabled;" +
    "\nwindow.createOrderId = createOrderId; window.buildPayPalCart = buildPayPalCart;" +
    "\nwindow.submitPayPalCart = submitPayPalCart; window.readOrders = readOrders;" +
    "\nwindow.paypalBanner = paypalBanner; window.state = state;");
  w.document.dispatchEvent(new w.Event("DOMContentLoaded"));
  return { w, d: w.document, getSubmitted: () => submitted };
}

function field(form, name) {
  const el = form.querySelector(`input[name="${name}"]`);
  return el ? el.value : null;
}

(async () => {
  const P = new JSDOM(productsSrc + "; ({ PRODUCTS, CURRENCIES })", { runScripts: "outside-only" })
    .window.eval(productsSrc + "; ({ PRODUCTS, CURRENCIES })");
  const sample = P.PRODUCTS[0];

  /* ---- 1. 未配置降级 ---- */
  const unconfigured = makeDom({ business: "" });
  check("未配置收款邮箱时 paypalEnabled=false 且点击按钮只提示、不提交表单", () => {
    const { w, d, getSubmitted } = unconfigured;
    assert.strictEqual(w.paypalEnabled(), false);
    d.querySelector('#productGrid [data-action="detail"]').click();
    assert.strictEqual(d.getElementById("modalOverlay").hidden, false);
    d.getElementById("modalPaypal").click();
    assert.ok(d.getElementById("toast").textContent.includes("not enabled"));
    assert.strictEqual(getSubmitted(), null);
    assert.strictEqual(w.readOrders().length, 0);
  });

  /* ---- 2. 配置与端点 ---- */
  const live = makeDom({ business: "sales@lovephoneera.example", mode: "live" });
  check("live 模式端点、return/cancel/notify URL 正确", () => {
    const c = live.w.paypalConfig();
    assert.strictEqual(live.w.paypalEnabled(), true);
    assert.strictEqual(c.endpoint, "https://www.paypal.com/cgi-bin/webscr");
    assert.strictEqual(c.returnUrl, "https://e.one-person-testing.top/?paypal=success");
    assert.strictEqual(c.cancelUrl, "https://e.one-person-testing.top/?paypal=cancel");
    assert.strictEqual(c.notifyUrl, "https://e.one-person-testing.top/api/paypal-ipn");
  });
  const sandbox = makeDom({ business: "sandbox-buyer@example.com", mode: "sandbox" });
  check("sandbox 模式使用 sandbox.paypal.com 端点", () => {
    assert.strictEqual(sandbox.w.paypalConfig().endpoint, "https://www.sandbox.paypal.com/cgi-bin/webscr");
  });

  /* ---- 3. 订单号 ---- */
  check("订单号格式 LPE-YYYYMMDD-XXXXXX 且 200 次不重复", () => {
    const set = new Set();
    for (let i = 0; i < 200; i++) {
      const id = live.w.createOrderId(new Date("2026-12-29T00:00:00Z"));
      assert.match(id, /^LPE-20261229-[A-Z2-9]{6}$/);
      set.add(id);
    }
    assert.strictEqual(set.size, 200);
  });

  /* ---- 4. 表单字段与金额 ---- */
  check("单件 PayPal 购物车字段完整、金额 USD 两位小数、invoice=custom=订单号", () => {
    const id = "LPE-20261229-TEST01";
    const cart = live.w.buildPayPalCart([sample], id);
    const f = cart.fields;
    assert.strictEqual(cart.endpoint, "https://www.paypal.com/cgi-bin/webscr");
    assert.strictEqual(f.cmd, "_cart");
    assert.strictEqual(f.upload, "1");
    assert.strictEqual(f.business, "sales@lovephoneera.example");
    assert.strictEqual(f.currency_code, "USD");
    assert.strictEqual(f.amount_1, Number(sample.price).toFixed(2));
    assert.strictEqual(f.item_number_1, sample.sku);
    assert.ok(f.item_name_1.includes(sample.name.en) && f.item_name_1.includes(sample.grade));
    assert.strictEqual(f.invoice, id);
    assert.strictEqual(f.custom, id);
    assert.strictEqual(f.no_shipping, "0");
    assert.strictEqual(cart.totalUsd, sample.price);
  });
  check("清单多件合并为单笔 _cart，合计精确无浮点误差", () => {
    const items = P.PRODUCTS.slice(0, 4);
    const cart = live.w.buildPayPalCart(items, "LPE-20261229-TEST02");
    assert.strictEqual(Object.keys(cart.fields).filter(k => k.startsWith("amount_")).length, 4);
    assert.strictEqual(cart.totalUsd, Math.round(items.reduce((s, p) => s + p.price * 100, 0)) / 100);
    items.forEach((p, i) => assert.strictEqual(cart.fields["item_number_" + (i + 1)], p.sku));
  });
  check("切换展示币种为 VND/SGD 时 PayPal 仍按 USD 结算（金额不变）", () => {
    const before = live.w.buildPayPalCart([sample], "LPE-A").fields.amount_1;
    live.w.state.currency = "VND";
    const vnd = live.w.buildPayPalCart([sample], "LPE-B");
    live.w.state.currency = "SGD";
    const sgd = live.w.buildPayPalCart([sample], "LPE-C");
    assert.strictEqual(vnd.fields.currency_code, "USD");
    assert.strictEqual(vnd.fields.amount_1, before);
    assert.strictEqual(sgd.fields.amount_1, before);
  });

  /* ---- 5. 真实提交流程与本地留痕 ---- */
  check("详情弹窗 PayPal 按钮生成隐藏表单、提交 PayPal 并写入订单留痕", () => {
    const { w, d, getSubmitted } = live;
    w.state.activeProduct = sample;
    d.getElementById("modalPaypal").click();
    const form = getSubmitted();
    assert.ok(form);
    assert.strictEqual(form.action, "https://www.paypal.com/cgi-bin/webscr");
    assert.strictEqual(form.method, "post");
    assert.strictEqual(field(form, "currency_code"), "USD");
    assert.strictEqual(field(form, "item_number_1"), sample.sku);
    const orders = w.readOrders();
    assert.strictEqual(orders.length, 1);
    assert.match(orders[0].order_id, /^LPE-\d{8}-[A-Z2-9]{6}$/);
    assert.strictEqual(orders[0].total_usd, sample.price);
    assert.strictEqual(orders[0].status, "pending_verification");
    assert.strictEqual(field(form, "invoice"), orders[0].order_id);
  });
  check("抽屉 PayPal 按钮合并清单全部商品结算", () => {
    const { w, d, getSubmitted } = live;
    w.state.shortlist = [P.PRODUCTS[0].id, P.PRODUCTS[1].id];
    w.renderShortlist();
    assert.strictEqual(d.getElementById("drawerPaypal").disabled, false);
    d.getElementById("drawerPaypal").click();
    const form = getSubmitted();
    assert.strictEqual(field(form, "item_number_1"), P.PRODUCTS[0].sku);
    assert.strictEqual(field(form, "item_number_2"), P.PRODUCTS[1].sku);
    assert.strictEqual(w.readOrders().length, 2);
    assert.strictEqual(w.readOrders()[1].total_usd, P.PRODUCTS[0].price + P.PRODUCTS[1].price);
  });
  check("空清单时 PayPal 按钮禁用，且 submitPayPalCart([]) 返回 empty", () => {
    const { w, d } = live;
    w.state.shortlist = [];
    w.renderShortlist();
    assert.strictEqual(d.getElementById("drawerPaypal").disabled, true);
    assert.strictEqual(w.submitPayPalCart([]).reason, "empty");
  });

  /* ---- 6. 支付结果横幅 ---- */
  const returned = makeDom({ business: "sales@lovephoneera.example", query: "paypal=success" });
  check("?paypal=success 显示订单号、USD 金额与 WhatsApp 核对链接", () => {
    const { w, d } = returned;
    w.submitPayPalCart([sample], { dryRun: false });
    w.paypalBanner("en");
    const box = d.getElementById("paypalBanner");
    assert.strictEqual(box.hidden, false);
    assert.ok(box.textContent.includes("Payment submitted to PayPal"));
    assert.ok(box.textContent.includes(w.readOrders().slice(-1)[0].order_id));
    const link = box.querySelector("a.btn");
    assert.ok(link.href.startsWith("https://wa.me/8618336972050"));
    assert.ok(decodeURIComponent(link.href).includes(w.readOrders().slice(-1)[0].order_id));
    d.getElementById("paypalBannerClose").click();
    assert.strictEqual(box.hidden, true);
    assert.strictEqual(w.location.search, "");
  });
  const cancelled = makeDom({ business: "sales@lovephoneera.example", query: "paypal=cancel" });
  check("?paypal=cancel 显示取消横幅且说明未扣款", () => {
    cancelled.w.paypalBanner("zh");
    const box = cancelled.d.getElementById("paypalBanner");
    assert.strictEqual(box.hidden, false);
    assert.ok(box.textContent.includes("已取消 PayPal 付款"));
    assert.ok(box.textContent.includes("未产生扣款"));
  });

  /* ---- 7. SEO/GEO 条件声明 ---- */
  check("未配置 business 时 SEO 不宣称支持 PayPal（事实一致）", () => {
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const org = ld["@graph"].find(n => n["@type"] === "Organization");
    assert.ok(!org.paymentAccepted.includes("PayPal"));
    assert.ok(!html.includes("Can I pay with PayPal?"));
  });
  check("配置 business 后运行 seo-sync.js 自动补齐 PayPal FAQ / paymentAccepted / llms.txt", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lpe-paypal-seo-"));
    try {
      ["index.html", "products.js", "app.js", "seo-sync.js", "robots.txt", "sitemap.xml", "llms.txt"]
        .forEach(f => fs.copyFileSync(path.join(dir, f), path.join(tmp, f)));
      const a = fs.readFileSync(path.join(tmp, "app.js"), "utf8")
        .replace(/paypalBusiness:\s*"[^"]*"/, 'paypalBusiness: "sales@lovephoneera.example"');
      fs.writeFileSync(path.join(tmp, "app.js"), a);
      cp.execFileSync(process.execPath, ["seo-sync.js"], { cwd: tmp, stdio: "pipe" });
      const outHtml = fs.readFileSync(path.join(tmp, "index.html"), "utf8");
      const outLlms = fs.readFileSync(path.join(tmp, "llms.txt"), "utf8");
      const ld = JSON.parse(outHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      const org = ld["@graph"].find(n => n["@type"] === "Organization");
      const faq = ld["@graph"].find(n => n["@type"] === "FAQPage");
      assert.ok(org.paymentAccepted.includes("PayPal"));
      assert.strictEqual(faq.mainEntity.length, 10);
      assert.ok(faq.mainEntity.some(q => q.name.includes("PayPal")));
      assert.ok(outLlms.includes("PayPal (USD settlement"));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  /* ---- 8. IPN 服务端验证 ---- */
  const validBody = new URLSearchParams({
    cmd: "_notify-validate",
    receiver_email: "sales@lovephoneera.example",
    payment_status: "Completed",
    mc_currency: "USD",
    mc_gross: "689.00",
    txn_id: "TXN-TEST-001",
    invoice: "LPE-20261229-TEST01"
  }).toString();
  function mockRes() {
    return {
      statusCode: 0, body: "",
      setHeader() {},
      status(c) { this.statusCode = c; return this; },
      send(s) { this.body = s; return this; }
    };
  }
  function mockReq(method, body) {
    return { method, body };
  }
  const prevFetch = global.fetch;
  function stubFetch(verification) {
    global.fetch = async () => ({ text: async () => verification });
  }
  await checkAsync("IPN 非 POST 返回 405、未配置收款方返回 500", async () => {
    delete process.env.PAYPAL_BUSINESS;
    const r1 = mockRes();
    await ipnHandler(mockReq("GET", ""), r1);
    assert.strictEqual(r1.statusCode, 405);
    const r2 = mockRes();
    await ipnHandler(mockReq("POST", validBody), r2);
    assert.strictEqual(r2.statusCode, 500);
  });
  await checkAsync("IPN VERIFIED + 收款方/状态/币种匹配返回 OK", async () => {
    process.env.PAYPAL_BUSINESS = "SALES@LOVEPHONEERA.EXAMPLE";
    stubFetch("VERIFIED");
    const r = mockRes();
    await ipnHandler(mockReq("POST", validBody), r);
    assert.strictEqual(r.statusCode, 200);
    assert.strictEqual(r.body, "OK");
  });
  await checkAsync("IPN 拒绝 INVALID / 收款方不符 / 未完成 / 非 USD", async () => {
    process.env.PAYPAL_BUSINESS = "sales@lovephoneera.example";
    const cases = [
      ["INVALID", validBody],
      ["VERIFIED", validBody.replace("sales%40lovephoneera.example", "other%40evil.example")],
      ["VERIFIED", validBody.replace("Completed", "Pending")],
      ["VERIFIED", validBody.replace("mc_currency=USD", "mc_currency=SGD")]
    ];
    for (const [verify, body] of cases) {
      stubFetch(verify);
      const r = mockRes();
      await ipnHandler(mockReq("POST", body), r);
      assert.strictEqual(r.statusCode, 200);
      assert.strictEqual(r.body, "IGNORED", `should ignore: ${verify} / ${body.slice(0, 60)}`);
    }
  });
  global.fetch = prevFetch;

  console.log(`\n${pass} / ${pass} PayPal checks passed.`);
})().catch(err => { console.error(err); process.exit(1); });
