/* GET /api/paypal-config — 仅返回前端必需的公开配置，绝不返回 Secret */
const core = require("./_paypal-core");

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  const e = core.getEnv();
  return res.status(200).json({
    checkoutEnabled: core.isConfigured(),
    mode: e.mode,
    clientId: e.clientId
  });
};
