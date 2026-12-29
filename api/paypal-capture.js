/* POST /api/paypal-capture — 服务端捕获已批准订单并记录 capture ID
 * 请求体：{ "orderId": "PAYPAL_ORDER_ID" }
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
    const result = await core.captureOrder(body.orderId);
    // 只打对账要素，不输出买家 PII
    console.log(JSON.stringify({ event: "paypal_capture_completed", ...result }));
    return res.status(200).json(result);
  } catch (err) {
    console.error("[paypal-capture]", err.message);
    return core.sendError(res, err);
  }
};
