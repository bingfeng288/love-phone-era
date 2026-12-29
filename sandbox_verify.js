/* Love Phone Era — 真实 PayPal Sandbox 建单验收（零 npm 依赖）
 *
 * 用法（凭证只从环境变量读取，绝不写入代码或仓库）：
 *   PAYPAL_CLIENT_ID=... PAYPAL_CLIENT_SECRET=... PAYPAL_MODE=sandbox node sandbox_verify.js
 *
 * 校验：OAuth → 单品/多品 Orders v2 建单 → 服务端算价与目录一致。
 * 不执行 capture：捕获必须由买家在 PayPal 弹窗批准后才可完成。
 */
const core = require("./api/_paypal-core");

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
}

async function main() {
  const env = core.getEnv();
  assert(env.clientId && env.clientSecret, "请设置 PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET");
  assert(env.mode === "sandbox", "本脚本仅用于 sandbox 验收，请设置 PAYPAL_MODE=sandbox");

  const token = await core.getAccessToken();
  assert(typeof token === "string" && token.length > 20, "OAuth token 获取失败");
  console.log("[PASS] OAuth token 获取成功（sandbox）");

  const catalog = core.loadCatalog();
  // 以「分」求和，避免浮点误差
  const cents = skus => skus.reduce((sum, sku) => {
    const p = catalog.find(x => x.sku === sku || x.id === sku);
    if (!p) throw new Error("未知 SKU: " + sku);
    return sum + Math.round(Number(p.price) * 100);
  }, 0);
  const multi = [catalog[0].sku, catalog[1].sku];
  const cases = [
    { label: "单品", skus: [catalog[0].sku], expected: (cents([catalog[0].sku]) / 100).toFixed(2) },
    { label: "多品", skus: multi, expected: (cents(multi) / 100).toFixed(2) }
  ];

  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    const invoiceId = "LPE-SBV" + Date.now().toString(36).toUpperCase() + "-" + (i + 1);
    const r = await core.createOrder(c.skus, invoiceId);
    assert(r.currency === "USD", "结算币种非 USD");
    assert(r.totalUsd === c.expected, `${c.label}金额不一致: ${r.totalUsd} vs ${c.expected}`);
    assert(r.invoiceId === invoiceId, "invoiceId 未回传一致");
    assert(/^[A-Z0-9]{10,}$/.test(r.orderId), "PayPal 未返回有效 orderId");
    console.log(`[PASS] ${c.label}建单成功: order=${r.orderId} invoice=${r.invoiceId} total=$${r.totalUsd} USD`);
  }
  console.log("[INFO] 未执行 capture：需在 PayPal 弹窗由买家批准后，由 /api/paypal-capture 完成捕获。");
}

main().catch(e => {
  console.error("[FAIL]", e.statusCode || "", e.message);
  if (e.details && e.details.details) console.error(JSON.stringify(e.details.details).slice(0, 400));
  process.exit(1);
});
