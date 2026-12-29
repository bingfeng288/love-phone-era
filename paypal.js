/* Love Phone Era — PayPal 结算层（Payments Standard，零后端密钥）
 *
 * 为什么用 Payments Standard：
 *   站点当前为 Vercel 纯静态托管，没有服务端订单库与密钥管理。
 *   Orders v2 需要服务端 OAuth access_token，不能把 Client Secret 放进前端；
 *   Standard 通过签名表单直接跳转 PayPal 完成收款，配置一个收款邮箱即可上线。
 *
 * 上线配置（只改 app.js 的 SITE_CONFIG）：
 *   paypalBusiness: "你的 PayPal 收款邮箱或 Merchant Account ID"
 *   paypalMode: "live" 或 "sandbox"（联调时用 sandbox + sandbox 收款账号）
 *
 * 结算原则：
 *   1) 页面 7 币种为展示参考价，PayPal 一律以 USD 结算（与 JSON-LD priceCurrency 一致）；
 *      PayPal 会在买家端按其汇率折算本地货币扣款。
 *   2) 前端金额不构成发货凭据：发货前必须在 PayPal 后台核对实际到账金额、收货地址与 txn_id。
 */
const PAYPAL_STORAGE = "lpe_orders";

const PAYPAL_COPY = {
  en: {
    pay: "Pay with PayPal",
    payList: "Pay for List with PayPal",
    note: "Settled in USD · PayPal converts to your local currency at checkout",
    notConfigured: "PayPal checkout is not enabled yet. Please inquire on WhatsApp first.",
    noItems: "Add at least one item before paying.",
    returnTitle: "Payment submitted to PayPal",
    returnDesc: "We verify every payment manually in PayPal before dispatch. Please keep your order reference and contact us on WhatsApp for delivery confirmation.",
    cancelTitle: "Payment cancelled",
    cancelDesc: "No charge was made. Your inquiry list is still saved — you can retry PayPal or send it on WhatsApp.",
    verifyWa: "Confirm my PayPal order on WhatsApp",
    dismiss: "Dismiss",
    orderRef: "Order reference",
    status: "Pending manual verification"
  },
  zh: {
    pay: "PayPal 立即付款",
    payList: "用 PayPal 结算清单",
    note: "以美元结算 · PayPal 结账时自动换算为买家本地货币",
    notConfigured: "PayPal 收款尚未启用，请先通过 WhatsApp 询盘。",
    noItems: "请至少选择一件商品后再付款。",
    returnTitle: "已跳转 PayPal 完成付款",
    returnDesc: "我们会在 PayPal 后台人工核对到账金额与收货地址后发货。请保留订单号，并通过 WhatsApp 确认配送。",
    cancelTitle: "已取消 PayPal 付款",
    cancelDesc: "本次未产生扣款，询盘清单仍已保留，可重新付款或发送 WhatsApp 询盘。",
    verifyWa: "发订单号到 WhatsApp 核对",
    dismiss: "关闭",
    orderRef: "订单号",
    status: "待人工核验"
  }
};

function paypalTx(lang) {
  return PAYPAL_COPY[lang] || PAYPAL_COPY.en;
}

function paypalConfig() {
  const cfg = (typeof SITE_CONFIG !== "undefined" && SITE_CONFIG) ? SITE_CONFIG : {};
  const mode = cfg.paypalMode === "sandbox" ? "sandbox" : "live";
  const host = mode === "sandbox" ? "https://www.sandbox.paypal.com" : "https://www.paypal.com";
  let origin = "https://e.one-person-testing.top";
  let path = "/";
  try {
    if (typeof location !== "undefined" && location.origin) {
      origin = location.origin;
      path = location.pathname || "/";
    }
  } catch (_) { /* non-browser context */ }
  const base = origin + path;
  return {
    business: String(cfg.paypalBusiness || "").trim(),
    mode,
    endpoint: host + "/cgi-bin/webscr",
    returnUrl: base + "?paypal=success",
    cancelUrl: base + "?paypal=cancel",
    notifyUrl: origin + "/api/paypal-ipn"
  };
}

function paypalEnabled() {
  const b = paypalConfig().business;
  return b.length > 0 && !/@example\.com$/i.test(b) && !/^YOUR_/i.test(b);
}

function createOrderId(now) {
  const d = now instanceof Date ? now : new Date();
  const ymd = d.getUTCFullYear().toString() +
    String(d.getUTCMonth() + 1).padStart(2, "0") +
    String(d.getUTCDate()).padStart(2, "0");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return "LPE-" + ymd + "-" + suffix;
}

function readOrders() {
  try {
    const v = JSON.parse(localStorage.getItem(PAYPAL_STORAGE));
    return Array.isArray(v) ? v : [];
  } catch (_) {
    return [];
  }
}

function recordOrder(order) {
  const orders = readOrders();
  orders.push(order);
  // 仅保留最近 50 笔本地留痕，避免 localStorage 膨胀
  const trimmed = orders.slice(-50);
  try { localStorage.setItem(PAYPAL_STORAGE, JSON.stringify(trimmed)); } catch (_) { /* ignore */ }
  return order;
}

function buildPayPalCart(items, orderId, cfg) {
  const c = cfg || paypalConfig();
  const fields = {
    cmd: "_cart",
    upload: "1",
    business: c.business,
    currency_code: "USD",
    charset: "utf-8",
    rm: "1",
    return: c.returnUrl,
    cancel_return: c.cancelUrl,
    notify_url: c.notifyUrl,
    invoice: orderId,
    custom: orderId,
    no_shipping: "0",
    address_override: "0",
    lc: "US",
    bn: "LovePhoneEra_Store_JS"
  };
  let total = 0;
  items.forEach((p, idx) => {
    const n = idx + 1;
    fields["item_name_" + n] = `${p.name.en} ${p.variant.en} (Grade ${p.grade}, ${p.sku})`;
    fields["item_number_" + n] = p.sku;
    fields["amount_" + n] = Number(p.price).toFixed(2);
    fields["quantity_" + n] = "1";
    total += Number(p.price);
  });
  return { endpoint: c.endpoint, fields, totalUsd: Number(total.toFixed(2)), itemCount: items.length };
}

function submitPayPalCart(items, options) {
  const opts = options || {};
  const lang = opts.lang || "en";
  const cfg = paypalConfig();
  if (!paypalEnabled()) return { ok: false, reason: "not_configured" };
  if (!Array.isArray(items) || items.length === 0) return { ok: false, reason: "empty" };
  const orderId = opts.orderId || createOrderId(opts.now);
  const cart = buildPayPalCart(items, orderId, cfg);

  recordOrder({
    order_id: orderId,
    created_at: new Date().toISOString(),
    mode: cfg.mode,
    currency: "USD",
    total_usd: cart.totalUsd,
    items: items.map(p => ({ sku: p.sku, name: p.name.en, grade: p.grade, price_usd: Number(p.price) })),
    status: "pending_verification"
  });

  if (opts.dryRun) return { ok: true, orderId, cart, submitted: false };

  const form = document.createElement("form");
  form.method = "post";
  form.action = cart.endpoint;
  form.id = "paypalCheckoutForm";
  form.setAttribute("aria-hidden", "true");
  form.style.display = "none";
  Object.entries(cart.fields).forEach(([key, value]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = key;
    input.value = String(value);
    form.appendChild(input);
  });
  document.body.appendChild(form);
  if (typeof opts.submit === "function") opts.submit(form);
  else form.submit();
  return { ok: true, orderId, cart, submitted: true };
}

function paypalBanner(lang) {
  const box = document.getElementById("paypalBanner");
  if (!box) return;
  let params;
  try { params = new URLSearchParams(location.search); } catch (_) { return; }
  const status = params.get("paypal");
  if (status !== "success" && status !== "cancel") { box.hidden = true; return; }

  const copy = paypalTx(lang);
  const isSuccess = status === "success";
  const last = isSuccess ? readOrders().slice(-1)[0] : null;
  const waText = isSuccess
    ? (lang === "zh"
      ? `你好 Love Phone Era，我刚通过 PayPal 付款，订单号：${last ? last.order_id : "（见 PayPal 记录）"}，金额 USD ${last ? last.total_usd.toFixed(2) : "?"}。请帮忙核对并确认发货。`
      : `Hi Love Phone Era, I just paid via PayPal. Order reference: ${last ? last.order_id : "(see PayPal record)"}, amount USD ${last ? last.total_usd.toFixed(2) : "?"}. Please verify and confirm dispatch.`)
    : (lang === "zh" ? "你好 Love Phone Era，刚才 PayPal 付款取消了，想继续确认现货与配送方式。" : "Hi Love Phone Era, I cancelled the PayPal checkout. Could you confirm availability and delivery options?");
  const waHref = "https://wa.me/" + ((typeof SITE_CONFIG !== "undefined" && SITE_CONFIG.whatsappNumber) || "8618336972050") +
    "?text=" + encodeURIComponent(waText);

  box.className = "paypal-banner " + (isSuccess ? "is-success" : "is-cancel");
  box.innerHTML = `
    <div class="paypal-banner-inner">
      <div>
        <strong>${isSuccess ? copy.returnTitle : copy.cancelTitle}</strong>
        ${last ? `<div class="paypal-banner-meta">${copy.orderRef}: <code>${last.order_id}</code> · USD ${last.total_usd.toFixed(2)} · ${copy.status}</div>` : ""}
        <p>${isSuccess ? copy.returnDesc : copy.cancelDesc}</p>
      </div>
      <div class="paypal-banner-actions">
        <a class="btn btn-dark btn-sm" href="${waHref}" target="_blank" rel="noopener">${copy.verifyWa}</a>
        <button type="button" class="btn btn-outline btn-sm" id="paypalBannerClose">${copy.dismiss}</button>
      </div>
    </div>`;
  box.hidden = false;
  document.getElementById("paypalBannerClose").addEventListener("click", () => {
    box.hidden = true;
    try {
      const url = new URL(location.href);
      url.searchParams.delete("paypal");
      history.replaceState({}, "", url.toString());
    } catch (_) { /* ignore */ }
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    PAYPAL_COPY, paypalTx, paypalConfig, paypalEnabled, createOrderId,
    readOrders, recordOrder, buildPayPalCart, submitPayPalCart, paypalBanner
  };
}
