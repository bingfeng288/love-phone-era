/* Love Phone Era — PayPal 官方 Checkout（JavaScript SDK v6 + Orders v2）
 * 参考：https://developer.paypal.com/checkout/integrate （2026-11-30 版）
 *
 * 优先级：
 *   1) /api/paypal-config 返回 checkoutEnabled=true → 官方 SDK v6 + 服务端 Orders v2
 *      金额由服务端按 SKU 计算，浏览器只传 SKU，无法篡改。
 *   2) 否则若 SITE_CONFIG.paypalBusiness 已配置 → 回退 Payments Standard 表单。
 *   3) 否则 → 提示未启用，引导 WhatsApp 询盘。
 */
const PAYPAL_CHECKOUT = {
  loaded: false,
  initializing: false,
  eligible: false,
  clientId: "",
  mode: "live",
  session: null
};

const CHECKOUT_COPY = {
  en: {
    successTitle: "Payment confirmed",
    successDesc: "Your payment was captured by PayPal. We will verify the shipping address and dispatch your order.",
    cancelTitle: "Payment cancelled",
    cancelDesc: "No charge was made. Your list is still saved.",
    errorTitle: "PayPal could not complete the payment",
    errorDefault: "Please try again or contact us on WhatsApp.",
    declined: "Your payment method was declined. Please try another method.",
    expired: "Your session expired. Please refresh and try again.",
    popup: "The PayPal window was blocked. Please allow popups and retry.",
    verifyWa: "Send order details on WhatsApp",
    dismiss: "Dismiss",
    captureId: "Capture ID",
    invoice: "Order reference"
  },
  zh: {
    successTitle: "PayPal 付款已确认",
    successDesc: "PayPal 已完成扣款。我们将核对收货地址后安排发货。",
    cancelTitle: "已取消 PayPal 付款",
    cancelDesc: "本次未产生扣款，清单仍已保留。",
    errorTitle: "PayPal 付款未能完成",
    errorDefault: "请重试，或通过 WhatsApp 联系我们。",
    declined: "支付方式被拒绝，请换一种方式重试。",
    expired: "会话已过期，请刷新页面后重试。",
    popup: "PayPal 窗口被浏览器拦截，请允许弹窗后重试。",
    verifyWa: "发订单信息到 WhatsApp",
    dismiss: "关闭",
    captureId: "交易号",
    invoice: "订单号"
  }
};

function checkoutCopy(lang) {
  return CHECKOUT_COPY[lang] || CHECKOUT_COPY.en;
}

function paypalSdkUrl(mode) {
  return mode === "sandbox"
    ? "https://www.sandbox.paypal.com/web-sdk/v6/core"
    : "https://www.paypal.com/web-sdk/v6/core";
}

function isOfficialCheckoutReady() {
  return Boolean(PAYPAL_CHECKOUT.session && PAYPAL_CHECKOUT.eligible);
}

function renderCheckoutNotice(kind, detail, lang) {
  const box = document.getElementById("paypalBanner");
  if (!box) return;
  const copy = checkoutCopy(lang);
  let title = copy.errorTitle;
  let desc = copy.errorDefault;
  let meta = "";
  if (kind === "success") {
    title = copy.successTitle;
    desc = copy.successDesc;
    meta = (detail && detail.invoiceId ? `<div class="paypal-banner-meta">${copy.invoice}: <code>${detail.invoiceId}</code></div>` : "") +
      (detail && detail.captureId ? `<div class="paypal-banner-meta">${copy.captureId}: <code>${detail.captureId}</code> · USD ${detail.totalUsd}</div>` : "");
  } else if (kind === "cancel") {
    title = copy.cancelTitle;
    desc = copy.cancelDesc;
  } else if (kind === "error" && detail) {
    desc = detail;
  }
  const waText = lang === "zh"
    ? "你好 Love Phone Era，我刚通过 PayPal 付款，请帮忙核对订单并确认发货。"
    : "Hi Love Phone Era, I just paid via PayPal. Please verify my order and confirm dispatch.";
  const waHref = "https://wa.me/" + ((typeof SITE_CONFIG !== "undefined" && SITE_CONFIG.whatsappNumber) || "8618336972050") +
    "?text=" + encodeURIComponent(waText);
  box.className = "paypal-banner " + (kind === "success" ? "is-success" : "is-cancel");
  box.innerHTML = `
    <div class="paypal-banner-inner">
      <div><strong>${title}</strong>${meta}<p>${desc}</p></div>
      <div class="paypal-banner-actions">
        ${kind === "success" ? `<a class="btn btn-dark btn-sm" href="${waHref}" target="_blank" rel="noopener">${copy.verifyWa}</a>` : ""}
        <button type="button" class="btn btn-outline btn-sm" id="paypalBannerClose">${copy.dismiss}</button>
      </div>
    </div>`;
  box.hidden = false;
  const closeBtn = document.getElementById("paypalBannerClose");
  if (closeBtn) closeBtn.addEventListener("click", () => { box.hidden = true; });
}

function createOfficialOrder(skus, invoiceId, lang) {
  const body = { skus, invoiceId };
  return fetch("/api/paypal-orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  })
    .then(resp => resp.json().then(data => ({ ok: resp.ok, data })))
    .then(({ ok, data }) => {
      if (!ok || !data.orderId) throw new Error(data.error || "Order creation failed");
      // 留痕供对账；金额以服务端返回为准
      if (typeof recordOrder === "function") {
        recordOrder({
          order_id: invoiceId,
          paypal_order_id: data.orderId,
          created_at: new Date().toISOString(),
          mode: PAYPAL_CHECKOUT.mode,
          currency: "USD",
          total_usd: Number(data.totalUsd),
          items: skus.map(sku => ({ sku })),
          status: "awaiting_capture"
        });
      }
      // v6 要求 Promise 解析为 { orderId }
      return { orderId: data.orderId };
    });
}

async function onOfficialApprove(data) {
  const lang = (typeof state !== "undefined" && state.lang) || "en";
  const resp = await fetch("/api/paypal-capture", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId: data.orderId })
  });
  const result = await resp.json();
  if (!resp.ok || result.status !== "COMPLETED") {
    throw new Error(result.error || "Capture failed");
  }
  if (typeof readOrders === "function" && result.invoiceId) {
    const orders = readOrders();
    const hit = orders.find(o => o.order_id === result.invoiceId);
    if (hit) {
      hit.status = "captured";
      hit.capture_id = result.captureId;
      try { localStorage.setItem("lpe_orders", JSON.stringify(orders)); } catch (_) { /* ignore */ }
    }
  }
  renderCheckoutNotice("success", result, lang);
  return result;
}

function mapOfficialError(err) {
  const lang = (typeof state !== "undefined" && state.lang) || "en";
  const copy = checkoutCopy(lang);
  const code = err && err.code ? err.code : "";
  if (code === "INSTRUMENT_DECLINED") return copy.declined;
  if (code === "ERR_INVALID_CLIENT_TOKEN" || code === "ERR_DOMAIN_MISMATCH") return copy.expired;
  if (code === "ERR_DEV_UNABLE_TO_OPEN_POPUP") return copy.popup;
  return copy.errorDefault;
}

function onOfficialCancel() {
  const lang = (typeof state !== "undefined" && state.lang) || "en";
  renderCheckoutNotice("cancel", null, lang);
}

function onOfficialError(err) {
  console.error("[PayPal Checkout]", err);
  renderCheckoutNotice("error", mapOfficialError(err), (typeof state !== "undefined" && state.lang) || "en");
}

async function onPayPalWebSdkLoaded() {
  try {
    if (!window.paypal || typeof window.paypal.createInstance !== "function") return { enabled: false };
    const sdkInstance = await window.paypal.createInstance({
      clientId: PAYPAL_CHECKOUT.clientId,
      components: ["paypal-payments"],
      pageType: "checkout"
    });
    const methods = await sdkInstance.findEligibleMethods({ currencyCode: "USD" });
    PAYPAL_CHECKOUT.loaded = true;
    PAYPAL_CHECKOUT.eligible = Boolean(methods && typeof methods.isEligible === "function" && methods.isEligible("paypal"));
    if (PAYPAL_CHECKOUT.eligible) {
      PAYPAL_CHECKOUT.session = sdkInstance.createPayPalOneTimePaymentSession({
        onApprove: onOfficialApprove,
        onCancel: onOfficialCancel,
        onError: onOfficialError
      });
    }
    return { enabled: PAYPAL_CHECKOUT.eligible };
  } catch (err) {
    console.error("[PayPal SDK v6 init]", err);
    return { enabled: false };
  }
}

function payOfficialCheckout(items, options) {
  const session = PAYPAL_CHECKOUT.session;
  if (!session || !PAYPAL_CHECKOUT.eligible) return { ok: false, reason: "unavailable" };
  const opts = options || {};
  const skus = items.map(p => p.sku);
  const invoiceId = opts.orderId || (typeof createOrderId === "function" ? createOrderId() : "LPE-" + Date.now());
  // 关键：不 await createOfficialOrder，避免丢失浏览器 transient activation
  const orderPromise = createOfficialOrder(skus, invoiceId, opts.lang);
  try {
    const startResult = session.start({ presentationMode: "auto" }, orderPromise);
    if (startResult && typeof startResult.catch === "function") startResult.catch(onOfficialError);
  } catch (err) {
    onOfficialError(err);
    return { ok: false, reason: "start_failed" };
  }
  return { ok: true, started: true, invoiceId, skus };
}

async function initOfficialCheckout(options) {
  const opts = options || {};
  if (PAYPAL_CHECKOUT.initializing) return { enabled: isOfficialCheckoutReady() };
  PAYPAL_CHECKOUT.initializing = true;
  try {
    let config = opts.config;
    if (!config) {
      const resp = await fetch("/api/paypal-config", { headers: { Accept: "application/json" } });
      if (!resp.ok) return { enabled: false, reason: "config_unavailable" };
      config = await resp.json();
    }
    if (!config || !config.checkoutEnabled || !config.clientId) {
      return { enabled: false, reason: "not_configured" };
    }
    PAYPAL_CHECKOUT.clientId = config.clientId;
    PAYPAL_CHECKOUT.mode = config.mode === "sandbox" ? "sandbox" : "live";
    if (window.paypal && typeof window.paypal.createInstance === "function") {
      return await onPayPalWebSdkLoaded();
    }
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.async = true;
      script.src = paypalSdkUrl(PAYPAL_CHECKOUT.mode);
      script.onload = resolve;
      script.onerror = () => reject(new Error("PayPal SDK load failed"));
      document.head.appendChild(script);
    });
    return await onPayPalWebSdkLoaded();
  } catch (err) {
    console.warn("[PayPal Checkout] falling back to Standard", err.message);
    return { enabled: false, reason: "sdk_unavailable" };
  } finally {
    PAYPAL_CHECKOUT.initializing = false;
  }
}

if (typeof window !== "undefined") window.onPayPalWebSdkLoaded = onPayPalWebSdkLoaded;

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    PAYPAL_CHECKOUT, CHECKOUT_COPY, checkoutCopy, paypalSdkUrl,
    isOfficialCheckoutReady, renderCheckoutNotice, createOfficialOrder,
    onOfficialApprove, onOfficialCancel, onOfficialError, mapOfficialError,
    onPayPalWebSdkLoaded, payOfficialCheckout, initOfficialCheckout
  };
}
