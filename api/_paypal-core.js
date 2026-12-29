/* Love Phone Era — PayPal Orders v2 服务端公共逻辑（零 npm 依赖）
 *
 * 安全核心：金额永远由服务端按 SKU 查 products.js 计算，忽略浏览器传来的任何价格。
 * 环境变量：PAYPAL_CLIENT_ID、PAYPAL_CLIENT_SECRET、PAYPAL_MODE=live|sandbox、SITE_URL
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

class PayPalError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function getEnv() {
  const mode = process.env.PAYPAL_MODE === "sandbox" ? "sandbox" : "live";
  return {
    mode,
    clientId: (process.env.PAYPAL_CLIENT_ID || "").trim(),
    clientSecret: (process.env.PAYPAL_CLIENT_SECRET || "").trim(),
    apiBase: mode === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com",
    siteUrl: (process.env.SITE_URL || "https://e.one-person-testing.top").replace(/\/$/, "")
  };
}

function isConfigured() {
  const e = getEnv();
  return Boolean(e.clientId && e.clientSecret);
}

let tokenCache = null;
function clearTokenCache() { tokenCache = null; }

async function getAccessToken() {
  const e = getEnv();
  if (!e.clientId || !e.clientSecret) throw new PayPalError(503, "PayPal API credentials not configured");
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt > now + 60000) return tokenCache.token;
  const auth = Buffer.from(e.clientId + ":" + e.clientSecret).toString("base64");
  const resp = await fetch(e.apiBase + "/v1/oauth2/token", {
    method: "POST",
    headers: { Authorization: "Basic " + auth, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials"
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.access_token) {
    throw new PayPalError(502, "Failed to obtain PayPal access token", data.error || resp.status);
  }
  const expiresIn = Number(data.expires_in) || 3600;
  tokenCache = { token: data.access_token, expiresAt: now + expiresIn * 1000 };
  return tokenCache.token;
}

function loadCatalog() {
  const src = fs.readFileSync(path.join(__dirname, "..", "products.js"), "utf8");
  return vm.runInNewContext(src + "; ({ PRODUCTS })").PRODUCTS;
}

function resolveItems(skus) {
  if (!Array.isArray(skus) || skus.length === 0) {
    throw new PayPalError(400, "skus must be a non-empty array");
  }
  if (skus.length > 20) throw new PayPalError(400, "Too many items (max 20)");
  const catalog = loadCatalog();
  let cents = 0;
  const items = skus.map(sku => {
    if (typeof sku !== "string" || sku.length > 64) throw new PayPalError(400, "Invalid SKU");
    const p = catalog.find(x => x.sku === sku || x.id === sku);
    if (!p) throw new PayPalError(400, "Unknown SKU: " + sku);
    cents += Math.round(Number(p.price) * 100);
    return {
      name: `${p.name.en} ${p.variant.en} (Grade ${p.grade})`.slice(0, 127),
      sku: p.sku,
      unit_amount: { currency_code: "USD", value: Number(p.price).toFixed(2) },
      quantity: "1"
    };
  });
  return { items, totalUsd: (cents / 100).toFixed(2) };
}

async function createOrder(skus, invoiceId) {
  const e = getEnv();
  const { items, totalUsd } = resolveItems(skus);
  const token = await getAccessToken();
  const body = {
    intent: "CAPTURE",
    purchase_units: [{
      reference_id: invoiceId,
      invoice_id: invoiceId,
      custom_id: invoiceId,
      description: "Love Phone Era — certified pre-loved phones and accessories",
      amount: {
        currency_code: "USD",
        value: totalUsd,
        breakdown: { item_total: { currency_code: "USD", value: totalUsd } }
      },
      items
    }],
    application_context: {
      return_url: e.siteUrl + "/?paypal=success",
      cancel_url: e.siteUrl + "/?paypal=cancel",
      user_action: "PAY_NOW"
    }
  };
  const resp = await fetch(e.apiBase + "/v2/checkout/orders", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.id) {
    throw new PayPalError(502, "Failed to create PayPal order", data);
  }
  return { orderId: data.id, invoiceId, totalUsd, currency: "USD" };
}

async function captureOrder(orderId) {
  if (typeof orderId !== "string" || !/^[A-Za-z0-9_-]{6,64}$/.test(orderId)) {
    throw new PayPalError(400, "Invalid orderId");
  }
  const e = getEnv();
  const token = await getAccessToken();
  const resp = await fetch(`${e.apiBase}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new PayPalError(502, "Failed to capture PayPal order", data);
  if (data.status !== "COMPLETED") throw new PayPalError(409, "PayPal order not completed: " + data.status);
  const pu = (data.purchase_units || [])[0] || {};
  const cap = ((pu.payments || {}).captures || [])[0] || {};
  if (!cap.id) throw new PayPalError(502, "Capture ID missing in PayPal response");
  // 实测：Orders v2 capture 响应不一定回显 invoice_id，但 GET /v2/checkout/orders/{id} 会返回。
  // 缺 invoiceId 时补查一次订单详情，保证前端能把本地留痕从 awaiting_capture 更新为 captured。
  let invoiceId = pu.invoice_id || pu.custom_id || pu.reference_id || "";
  if (!invoiceId) {
    try {
      const detailResp = await fetch(`${e.apiBase}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
        headers: { Authorization: "Bearer " + token }
      });
      if (detailResp.ok) {
        const detail = await detailResp.json().catch(() => ({}));
        const dpu = (detail.purchase_units || [])[0] || {};
        invoiceId = dpu.invoice_id || dpu.custom_id || dpu.reference_id || "";
      }
    } catch (_) { /* 补查失败不影响已完成的资金捕获结果 */ }
  }
  return {
    orderId: data.id,
    captureId: cap.id,
    status: data.status,
    totalUsd: cap.amount ? cap.amount.value : pu.amount ? pu.amount.value : "",
    currency: cap.amount ? cap.amount.currency_code : "USD",
    invoiceId
  };
}

function sendError(res, err) {
  const code = err instanceof PayPalError ? err.statusCode : 500;
  res.status(code).json({ error: err && err.message ? err.message : "Internal error" });
}

module.exports = {
  PayPalError, getEnv, isConfigured, clearTokenCache, sendError,
  getAccessToken, loadCatalog, resolveItems, createOrder, captureOrder
};
