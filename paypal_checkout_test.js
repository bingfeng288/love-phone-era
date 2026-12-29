/* Love Phone Era — PayPal 官方 Checkout（SDK v6 + Orders v2）专项验收
 * 运行：node paypal_checkout_test.js
 */
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { JSDOM } = require("jsdom");

const dir = __dirname;
const core = require(path.join(dir, "api/_paypal-core.js"));
const configHandler = require(path.join(dir, "api/paypal-config.js"));
const ordersHandler = require(path.join(dir, "api/paypal-orders.js"));
const captureHandler = require(path.join(dir, "api/paypal-capture.js"));

let pass = 0;
function check(name, fn) { fn(); pass++; console.log("PASS  " + name); }
async function checkAsync(name, fn) { await fn(); pass++; console.log("PASS  " + name); }

function mockRes() {
  return {
    statusCode: 0, payload: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(o) { this.payload = o; return this; }
  };
}

const originalFetch = global.fetch;
const originalEnv = { ...process.env };
function setEnv(obj) {
  delete process.env.PAYPAL_CLIENT_ID;
  delete process.env.PAYPAL_CLIENT_SECRET;
  delete process.env.PAYPAL_MODE;
  delete process.env.SITE_URL;
  Object.assign(process.env, obj);
}
function restoreEnv() {
  Object.keys(process.env).forEach(k => {
    if (!(k in originalEnv)) delete process.env[k];
  });
  Object.assign(process.env, originalEnv);
}

(async () => {
  const catalog = core.loadCatalog();
  const p1 = catalog[0];
  const p2 = catalog[1];

  /* ---- 1. 服务端环境与 SKU 算价 ---- */
  check("环境判定：live/sandbox apiBase 与配置检测", () => {
    setEnv({ PAYPAL_CLIENT_ID: "cid", PAYPAL_CLIENT_SECRET: "csec", PAYPAL_MODE: "sandbox" });
    assert.strictEqual(core.isConfigured(), true);
    assert.strictEqual(core.getEnv().apiBase, "https://api-m.sandbox.paypal.com");
    setEnv({ PAYPAL_CLIENT_ID: "cid", PAYPAL_CLIENT_SECRET: "csec" });
    assert.strictEqual(core.getEnv().apiBase, "https://api-m.paypal.com");
    setEnv({ PAYPAL_CLIENT_ID: "cid" });
    assert.strictEqual(core.isConfigured(), false);
  });
  check("resolveItems 按 SKU 查表算价（单/多件），完全不读取客户端金额", () => {
    const r1 = core.resolveItems([p1.sku]);
    assert.strictEqual(r1.totalUsd, Number(p1.price).toFixed(2));
    assert.strictEqual(r1.items[0].unit_amount.value, Number(p1.price).toFixed(2));
    assert.strictEqual(r1.items[0].unit_amount.currency_code, "USD");
    const r2 = core.resolveItems([p1.sku, p2.sku, p1.id]);
    assert.strictEqual(r2.items.length, 3);
    assert.strictEqual(r2.totalUsd, (p1.price * 2 + p2.price).toFixed(2));
    const sum = r2.items.reduce((s, i) => s + Math.round(Number(i.unit_amount.value) * 100), 0) / 100;
    assert.strictEqual(sum.toFixed(2), r2.totalUsd);
  });
  check("resolveItems 拒绝空数组、未知 SKU、超量", () => {
    assert.throws(() => core.resolveItems([]), /non-empty/);
    assert.throws(() => core.resolveItems(["NOT-A-SKU"]), /Unknown SKU/);
    assert.throws(() => core.resolveItems(new Array(21).fill(p1.sku)), /Too many/);
  });

  /* ---- 2. Orders v2 创建与捕获 ---- */
  const calls = [];
  const tokenResp = { ok: true, json: async () => ({ access_token: "ACCESS-TOKEN", expires_in: 3600 }) };
  const orderResp = { ok: true, json: async () => ({ id: "5Y1234567ABCDEFG", status: "CREATED" }) };
  const captureResp = {
    ok: true,
    json: async () => ({
      id: "5Y1234567ABCDEFG", status: "COMPLETED",
      purchase_units: [{
        invoice_id: "LPE-20261229-ABC123",
        amount: { currency_code: "USD", value: "689.00" },
        payments: { captures: [{ id: "CAPTURE-001", status: "COMPLETED", amount: { currency_code: "USD", value: "689.00" } }] }
      }]
    })
  };
  global.fetch = async (url, opts) => {
    calls.push({ url, opts });
    if (url.endsWith("/v1/oauth2/token")) return tokenResp;
    if (url.endsWith("/v2/checkout/orders")) return orderResp;
    if (url.includes("/capture")) return captureResp;
    throw new Error("Unexpected URL: " + url);
  };
  await checkAsync("createOrder 发送标准 Orders v2 请求体（USD、invoice、items 合计一致）", async () => {
    setEnv({ PAYPAL_CLIENT_ID: "cid", PAYPAL_CLIENT_SECRET: "csec", PAYPAL_MODE: "sandbox", SITE_URL: "https://e.one-person-testing.top" });
    core.clearTokenCache();
    calls.length = 0;
    const res = await core.createOrder([p1.sku], "LPE-20261229-ABC123");
    assert.strictEqual(res.orderId, "5Y1234567ABCDEFG");
    assert.strictEqual(res.totalUsd, Number(p1.price).toFixed(2));
    const tokenCall = calls.find(c => c.url.endsWith("/v1/oauth2/token"));
    assert.strictEqual(tokenCall.opts.headers.Authorization, "Basic " + Buffer.from("cid:csec").toString("base64"));
    const orderCall = calls.find(c => c.url.endsWith("/v2/checkout/orders"));
    assert.strictEqual(orderCall.url, "https://api-m.sandbox.paypal.com/v2/checkout/orders");
    assert.strictEqual(orderCall.opts.headers.Authorization, "Bearer ACCESS-TOKEN");
    const body = JSON.parse(orderCall.opts.body);
    assert.strictEqual(body.intent, "CAPTURE");
    const pu = body.purchase_units[0];
    assert.strictEqual(pu.invoice_id, "LPE-20261229-ABC123");
    assert.strictEqual(pu.custom_id, "LPE-20261229-ABC123");
    assert.strictEqual(pu.amount.currency_code, "USD");
    assert.strictEqual(pu.amount.value, pu.amount.breakdown.item_total.value);
    assert.strictEqual(pu.items[0].sku, p1.sku);
    assert.strictEqual(body.application_context.return_url, "https://e.one-person-testing.top/?paypal=success");
    assert.strictEqual(body.application_context.cancel_url, "https://e.one-person-testing.top/?paypal=cancel");
  });
  await checkAsync("OAuth access_token 在同实例内缓存复用", async () => {
    calls.length = 0;
    await core.createOrder([p2.sku], "LPE-20261229-DEF456");
    assert.strictEqual(calls.filter(c => c.url.endsWith("/v1/oauth2/token")).length, 0);
    assert.strictEqual(calls.filter(c => c.url.endsWith("/v2/checkout/orders")).length, 1);
  });
  await checkAsync("captureOrder 校验 COMPLETED 并提取 captureId", async () => {
    const r = await core.captureOrder("5Y1234567ABCDEFG");
    assert.strictEqual(r.captureId, "CAPTURE-001");
    assert.strictEqual(r.status, "COMPLETED");
    assert.strictEqual(r.invoiceId, "LPE-20261229-ABC123");
    assert.strictEqual(r.totalUsd, "689.00");
    await assert.rejects(() => core.captureOrder("bad!id"), /Invalid orderId/);
  });
  await checkAsync("capture 响应缺 invoice_id 时回查订单详情补齐", async () => {
    const originalFetch = global.fetch;
    const detailCalls = [];
    global.fetch = async (url) => {
      if (url.endsWith("/v1/oauth2/token")) return tokenResp;
      if (url.includes("/capture")) return {
        ok: true,
        json: async () => ({
          id: "5Y1234567ABCDEFG", status: "COMPLETED",
          purchase_units: [{
            amount: { currency_code: "USD", value: "719.00" },
            payments: { captures: [{ id: "CAPTURE-002", status: "COMPLETED", amount: { currency_code: "USD", value: "719.00" } }] }
          }]
        })
      };
      if (url.endsWith("/v2/checkout/orders/5Y1234567ABCDEFG")) {
        detailCalls.push(url);
        return { ok: true, json: async () => ({ purchase_units: [{ invoice_id: "LPE-20261229-DEF456" }] }) };
      }
      throw new Error("Unexpected URL: " + url);
    };
    try {
      const r = await core.captureOrder("5Y1234567ABCDEFG");
      assert.strictEqual(r.invoiceId, "LPE-20261229-DEF456");
      assert.strictEqual(r.captureId, "CAPTURE-002");
      assert.strictEqual(detailCalls.length, 1);
    } finally {
      global.fetch = originalFetch;
    }
  });

  /* ---- 3. Vercel Function 路由级 ---- */
  await checkAsync("GET /api/paypal-config 只返回公开字段，不泄露 clientSecret", async () => {
    setEnv({ PAYPAL_CLIENT_ID: "public-client-id", PAYPAL_CLIENT_SECRET: "TOP-SECRET-123", PAYPAL_MODE: "live" });
    const r = mockRes();
    configHandler({ method: "GET" }, r);
    assert.strictEqual(r.statusCode, 200);
    assert.strictEqual(r.payload.checkoutEnabled, true);
    assert.strictEqual(r.payload.clientId, "public-client-id");
    assert.ok(!JSON.stringify(r.payload).includes("TOP-SECRET-123"));
    setEnv({});
    const r2 = mockRes();
    configHandler({ method: "GET" }, r2);
    assert.strictEqual(r2.payload.checkoutEnabled, false);
  });
  await checkAsync("POST /api/paypal-orders 忽略客户端伪造金额，按 SKU 服务端算价", async () => {
    setEnv({ PAYPAL_CLIENT_ID: "cid", PAYPAL_CLIENT_SECRET: "csec" });
    core.clearTokenCache();
    const r = mockRes();
    await ordersHandler({
      method: "POST",
      body: { skus: [p1.sku], invoiceId: "LPE-20261229-ZZ9911", amount: "0.01", price: 0, totalUsd: "0.01" }
    }, r);
    assert.strictEqual(r.statusCode, 201);
    assert.strictEqual(r.payload.totalUsd, Number(p1.price).toFixed(2));
    assert.strictEqual(r.payload.invoiceId, "LPE-20261229-ZZ9911");
    const bad = mockRes();
    await ordersHandler({ method: "POST", body: { skus: ["FAKE-SKU"] } }, bad);
    assert.strictEqual(bad.statusCode, 400);
    const wrongMethod = mockRes();
    await ordersHandler({ method: "GET" }, wrongMethod);
    assert.strictEqual(wrongMethod.statusCode, 405);
  });
  await checkAsync("POST /api/paypal-capture 校验入参并返回捕获结果", async () => {
    const bad = mockRes();
    await captureHandler({ method: "POST", body: {} }, bad);
    assert.strictEqual(bad.statusCode, 400);
    const ok = mockRes();
    await captureHandler({ method: "POST", body: { orderId: "5Y1234567ABCDEFG" } }, ok);
    assert.strictEqual(ok.statusCode, 200);
    assert.strictEqual(ok.payload.captureId, "CAPTURE-001");
  });

  /* ---- 4. 前端 SDK v6 会话 ---- */
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const dom = new JSDOM(html, { url: "https://e.one-person-testing.top/", runScripts: "outside-only" });
  const w = dom.window;
  const d = w.document;
  let submittedForm = null;
  w.HTMLFormElement.prototype.submit = function () { submittedForm = this; };
  const fetchCalls = [];
  let sdkStartArgs = null;
  w.fetch = async (url, opts) => {
    fetchCalls.push({ url, opts });
    if (url === "/api/paypal-config") {
      return { ok: true, json: async () => ({ checkoutEnabled: true, mode: "sandbox", clientId: "PUBLIC-CID" }) };
    }
    if (url === "/api/paypal-orders") {
      return { ok: true, json: async () => ({ orderId: "PAYPAL-ORDER-1", totalUsd: p1.price.toFixed(2), invoiceId: JSON.parse(opts.body).invoiceId }) };
    }
    if (url === "/api/paypal-capture") {
      const last = w.readOrders().slice(-1)[0];
      return { ok: true, json: async () => ({
        orderId: "PAYPAL-ORDER-1", captureId: "CAP-1", status: "COMPLETED",
        totalUsd: p1.price.toFixed(2), currency: "USD", invoiceId: last ? last.order_id : "LPE-20261229-QQ1234"
      }) };
    }
    return { ok: false, json: async () => ({ error: "not found" }) };
  };
  global.fetch = w.fetch; // jsdom eval 的 fetch 可能解析到 Node 全局，统一 mock
  w.paypal = {
    createInstance: async (opts) => {
      w.__sdkOpts = opts;
      return {
        findEligibleMethods: async (o) => {
          w.__eligOpts = o;
          return { isEligible: (name) => name === "paypal" };
        },
        createPayPalOneTimePaymentSession: (cb) => {
          w.__sessionCb = cb;
          return { start: (o, promise) => { sdkStartArgs = { o, promise }; return Promise.resolve(); } };
        }
      };
    }
  };
  const frontBundle = [
    fs.readFileSync(path.join(dir, "products.js"), "utf8"),
    fs.readFileSync(path.join(dir, "paypal.js"), "utf8"),
    fs.readFileSync(path.join(dir, "paypal-checkout.js"), "utf8"),
    fs.readFileSync(path.join(dir, "app.js"), "utf8"),
    "window.X = { PAYPAL_CHECKOUT, paypalSdkUrl, isOfficialCheckoutReady, initOfficialCheckout, payOfficialCheckout, onOfficialApprove, onOfficialCancel, onOfficialError, mapOfficialError, CHECKOUT_COPY, state, PRODUCTS };"
  ].join("\n");
  w.eval(frontBundle);
  d.dispatchEvent(new w.Event("DOMContentLoaded"));

  check("SDK URL 按 live/sandbox 区分", () => {
    assert.strictEqual(w.X.paypalSdkUrl("live"), "https://www.paypal.com/web-sdk/v6/core");
    assert.strictEqual(w.X.paypalSdkUrl("sandbox"), "https://www.sandbox.paypal.com/web-sdk/v6/core");
  });

  await checkAsync("initOfficialCheckout 加载 v6 SDK、createInstance 与资格检查参数正确", async () => {
    // DOMContentLoaded 已异步触发 initOfficialCheckout，等待加载完成
    for (let i = 0; i < 40 && !w.X.isOfficialCheckoutReady(); i++) {
      await new Promise(r => setTimeout(r, 10));
    }
    assert.strictEqual(w.X.isOfficialCheckoutReady(), true);
    assert.strictEqual(w.__sdkOpts.clientId, "PUBLIC-CID");
    assert.deepStrictEqual(Array.from(w.__sdkOpts.components), ["paypal-payments"]);
    assert.strictEqual(w.__sdkOpts.pageType, "checkout");
    assert.strictEqual(w.__eligOpts.currencyCode, "USD");
  });

  await checkAsync("SDK 未预置时动态插入 sandbox/live v6 core 脚本", async () => {
    const savedSessionCb = w.__sessionCb;
    const savedGlobalFetch = global.fetch;
    const dom2 = new JSDOM(html, { url: "https://e.one-person-testing.top/", runScripts: "outside-only" });
    const w2 = dom2.window;
    w2.fetch = async (url) => {
      if (url === "/api/paypal-config") {
        return { ok: true, json: async () => ({ checkoutEnabled: true, mode: "sandbox", clientId: "PUBLIC-CID" }) };
      }
      return { ok: false, json: async () => ({}) };
    };
    w2.eval(frontBundle);
    w2.document.dispatchEvent(new w2.Event("DOMContentLoaded"));
    for (let i = 0; i < 30 && ![...w2.document.querySelectorAll("script[src]")].some(s => s.src.includes("web-sdk/v6/core")); i++) {
      await new Promise(r => setTimeout(r, 10));
    }
    const script = [...w2.document.querySelectorAll("script[src]")]
      .find(s => s.src.includes("web-sdk/v6/core"));
    assert.ok(script, "should inject SDK script");
    assert.strictEqual(script.src, "https://www.sandbox.paypal.com/web-sdk/v6/core");
    w2.paypal = w.paypal;
    if (typeof script.onload === "function") script.onload();
    for (let i = 0; i < 30 && !w2.X.isOfficialCheckoutReady(); i++) {
      await new Promise(r => setTimeout(r, 10));
    }
    assert.strictEqual(w2.X.isOfficialCheckoutReady(), true);
    // 还原主 window 的 session 回调与全局 fetch，避免 realm 串扰
    w.__sessionCb = savedSessionCb;
    global.fetch = savedGlobalFetch;
  });

  await checkAsync("官方按钮触发 session.start：仅传 SKU、不 await createOrder、presentationMode=auto", async () => {
    sdkStartArgs = null;
    const res = w.X.payOfficialCheckout([p1, p2], { orderId: "LPE-20261229-QQ1234" });
    assert.strictEqual(res.ok, true);
    assert.deepStrictEqual(res.skus, [p1.sku, p2.sku]);
    assert.ok(sdkStartArgs.promise instanceof Promise, "第二个参数必须是未 await 的 Promise");
    assert.strictEqual(sdkStartArgs.o.presentationMode, "auto");
    const orderCall = fetchCalls.filter(c => c.url === "/api/paypal-orders").slice(-1)[0];
    const body = JSON.parse(orderCall.opts.body);
    assert.strictEqual(body.invoiceId, "LPE-20261229-QQ1234");
    assert.deepStrictEqual(body.skus, [p1.sku, p2.sku]);
    assert.ok(!("amount" in body), "浏览器不得传金额");
    await sdkStartArgs.promise;
    const orders = w.readOrders();
    assert.strictEqual(orders.slice(-1)[0].status, "awaiting_capture");
  });

  await checkAsync("onApprove 调服务端 capture、更新留痕状态并展示成功横幅", async () => {
    await w.__sessionCb.onApprove({ orderId: "PAYPAL-ORDER-1", payerId: "PAYER-1" });
    const cap = fetchCalls.filter(c => c.url === "/api/paypal-capture").slice(-1)[0];
    assert.strictEqual(JSON.parse(cap.opts.body).orderId, "PAYPAL-ORDER-1");
    assert.strictEqual(w.readOrders().slice(-1)[0].status, "captured");
    assert.strictEqual(w.readOrders().slice(-1)[0].capture_id, "CAP-1");
    const box = d.getElementById("paypalBanner");
    assert.strictEqual(box.hidden, false);
    assert.ok(box.textContent.includes("CAP-1"));
    assert.ok(box.querySelector("a.btn").href.startsWith("https://wa.me/8618336972050"));
  });

  check("onCancel / onError 映射错误码并给出可操作提示", () => {
    w.X.state.lang = "zh";
    w.X.onOfficialCancel();
    assert.ok(d.getElementById("paypalBanner").textContent.includes("已取消"));
    w.X.state.lang = "en";
    assert.strictEqual(w.X.mapOfficialError({ code: "INSTRUMENT_DECLINED" }), w.X.CHECKOUT_COPY.en.declined);
    assert.strictEqual(w.X.mapOfficialError({ code: "ERR_DEV_UNABLE_TO_OPEN_POPUP" }), w.X.CHECKOUT_COPY.en.popup);
    w.X.onOfficialError({ code: "INSTRUMENT_DECLINED" });
    assert.ok(d.getElementById("paypalBanner").textContent.includes("declined"));
  });

  check("页面同时包含官方脚本与 Standard 回退脚本，且顺序正确", () => {
    const srcs = [...d.querySelectorAll("script[src]")].map(s => s.getAttribute("src"));
    assert.ok(srcs.indexOf("paypal.js") < srcs.indexOf("paypal-checkout.js"));
    assert.ok(srcs.indexOf("paypal-checkout.js") < srcs.indexOf("app.js"));
  });

  global.fetch = originalFetch;
  restoreEnv();
  console.log(`\n${pass} / ${pass} official PayPal Checkout checks passed.`);
})().catch(err => { console.error(err); global.fetch = originalFetch; restoreEnv(); process.exit(1); });
