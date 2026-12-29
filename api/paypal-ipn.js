/* Love Phone Era — PayPal IPN 验证端点（Vercel Serverless Function，零依赖）
 *
 * 配置（Vercel 项目 Settings → Environment Variables）：
 *   PAYPAL_BUSINESS = PayPal 收款邮箱 / Merchant Account ID（必填）
 *   PAYPAL_MODE     = live 或 sandbox（默认 live）
 *
 * 在 PayPal 后台设置：
 *   Website Payments Standard → Instant Payment Notification (IPN)
 *   URL: https://e.one-person-testing.top/api/paypal-ipn
 *
 * 安全边界（重要）：
 *   本端点验证「消息确实来自 PayPal + 收款方正确 + 状态 Completed + 币种 USD」，
 *   并将对账要素输出到 Vercel Logs；它不写订单库、不自动发货。
 *   发货前仍需人工在 PayPal 后台核对到账金额、收货地址与商品清单。
 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    if (typeof req.body === "string") { resolve(req.body); return; }
    if (req.body && typeof req.body === "object") {
      resolve(new URLSearchParams(req.body).toString());
      return;
    }
    if (typeof req.on !== "function") { resolve(""); return; }
    let raw = "";
    req.on("data", chunk => { raw += chunk; });
    req.on("end", () => resolve(raw));
    req.on("error", reject);
  });
}

async function verifyWithPayPal(rawBody, mode) {
  const host = mode === "sandbox" ? "https://ipnpb.sandbox.paypal.com" : "https://ipnpb.paypal.com";
  const resp = await fetch(host + "/cgi-bin/webscr", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "LovePhoneEra-IPN/1.0"
    },
    body: "cmd=_notify-validate&" + rawBody
  });
  return resp.text();
}

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  if (req.method !== "POST") {
    res.status(405).send("Method Not Allowed");
    return;
  }
  const business = process.env.PAYPAL_BUSINESS || "";
  if (!business) {
    console.error("[IPN] PAYPAL_BUSINESS not configured");
    res.status(500).send("Receiver not configured");
    return;
  }
  const mode = process.env.PAYPAL_MODE === "sandbox" ? "sandbox" : "live";
  try {
    const rawBody = await readBody(req);
    const verification = await verifyWithPayPal(rawBody, mode);
    if (verification !== "VERIFIED") {
      console.warn("[IPN] Verification failed:", verification);
      res.status(200).send("IGNORED");
      return;
    }
    const d = new URLSearchParams(rawBody);
    const receiver = (d.get("receiver_email") || d.get("business") || "").trim().toLowerCase();
    const expected = business.trim().toLowerCase();
    const status = d.get("payment_status") || "";
    const currency = d.get("mc_currency") || d.get("currency_code") || "";
    const txnId = d.get("txn_id") || "";
    const invoice = d.get("invoice") || d.get("custom") || "";

    if (receiver !== expected) {
      console.warn("[IPN] Receiver mismatch", { receiver, expected });
      res.status(200).send("IGNORED");
      return;
    }
    if (status !== "Completed" || currency !== "USD" || !txnId) {
      console.warn("[IPN] Unaccepted payment state", { status, currency, txnId });
      res.status(200).send("IGNORED");
      return;
    }
    // 仅记录对账要素，不输出买家姓名/地址等个人信息
    console.log(JSON.stringify({
      event: "paypal_ipn_verified",
      txn_id: txnId,
      invoice,
      gross_usd: d.get("mc_gross") || d.get("payment_gross") || "",
      payment_status: status,
      currency,
      receiver
    }));
    res.status(200).send("OK");
  } catch (err) {
    console.error("[IPN] Error", err && err.message);
    res.status(500).send("ERROR");
  }
};

module.exports.verifyWithPayPal = verifyWithPayPal;
