/* POST /api/paypal-orders — 服务端按 SKU 算价并创建 PayPal Orders v2 订单
 * 请求体：{ "skus": ["LPE-IP15P-256-NT"], "invoiceId": "LPE-20261229-XXXXXX" }
 * 绝不信任客户端传来的金额。
 */
const core = require("./_paypal-core");

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === "object") { resolve(req.body); return; }
    let raw = "";
    if (typeof req.on === "function") {
      req.on("data", c => { raw += c; });
      req.on("end", () => {
        try { resolve(raw ? JSON.parse(raw) : {}); } catch (_) { reject(new core.PayPalError(400, "Invalid JSON")); }
      });
      req.on("error", reject);
    } else if (typeof req.body === "string" && req.body) {
      try { resolve(JSON.parse(req.body)); } catch (_) { reject(new core.PayPalError(400, "Invalid JSON")); }
    } else resolve({});
  });
}

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  try {
    const body = await readJsonBody(req);
    const invoiceId = typeof body.invoiceId === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(body.invoiceId)
      ? body.invoiceId
      : "LPE-" + Date.now().toString(36).toUpperCase();
    const created = await core.createOrder(body.skus, invoiceId);
    console.log(JSON.stringify({ event: "paypal_order_created", ...created, item_count: (body.skus || []).length }));
    return res.status(201).json(created);
  } catch (err) {
    console.error("[paypal-orders]", err.message);
    return core.sendError(res, err);
  }
};
