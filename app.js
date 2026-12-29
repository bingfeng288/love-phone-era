/* Love Phone Era — 商品展示 + 线上获客交互
 * SITE_CONFIG.whatsappNumber 为店铺 WhatsApp 号码（国际区号开头，不含 + 号）。
 * SITE_CONFIG.paypalBusiness 为 PayPal 收款邮箱或 Merchant Account ID（留空时 PayPal 按钮提示未启用）。
 */
const SITE_CONFIG = {
  whatsappNumber: "8618336972050",
  storeName: "Love Phone Era",
  paypalBusiness: "",
  paypalMode: "live"
};

const STORAGE = {
  lang: "lpe_lang",
  currency: "lpe_currency",
  shortlist: "lpe_shortlist",
  leads: "lpe_leads",
  alerts: "lpe_alerts"
};

const I18N = {
  en: {
    title: "Love Phone Era · Certified Pre-Loved Phones & Accessories in Southeast Asia",
    metaCount: (n, total) => `Showing ${n} of ${total} units · Prices in USD reference, converted at indicative rates`,
    grade: "Grade",
    battery: "Battery",
    stock: "In stock",
    units: "units",
    warranty: "Warranty",
    specs: "Full specifications",
    conditionNote: "Condition note",
    emptyTitle: "No matching units right now",
    emptyDesc: "Try clearing a filter, or send us a sourcing request on WhatsApp.",
    emptyAction: "Reset filters",
    addedToShortlist: "Added to your inquiry list",
    removedFromShortlist: "Removed from your inquiry list",
    savedLead: "Inquiry saved locally and opened in WhatsApp",
    savedAlert: "Stock alert saved. We will notify you when new units land.",
    noLeads: "No inquiries saved in this browser yet.",
    exported: "Leads CSV exported",
    copied: "Inquiry list sent to WhatsApp",
    cleared: "Inquiry list cleared",
    nameRequired: "Please enter your name",
    phoneRequired: "Please enter a valid WhatsApp number",
    countryRequired: "Please select your country",
    modelRequired: "Please enter the model you want",
    currencyNote: "Indicative rate only",
    paypalNotConfigured: "PayPal checkout is not enabled yet. Please inquire on WhatsApp first.",
    paypalNoItems: "Add at least one item before paying.",
    selectCountry: "Select country",
    leadCountry: (country) => country,
    waGeneral: "Hi Love Phone Era, I'd like to ask about your available phones and accessories.",
    waProduct: (p, price) => `Hi Love Phone Era, I'm interested in ${p.name.en} (${p.variant.en}, ${p.sku}), Grade ${p.grade}, listed at ${price}. Is it still available? Could you share real photos and delivery details?`,
    waShortlist: (lines) => `Hi Love Phone Era, I'd like to inquire about these units:\n${lines.join("\n")}\nPlease quote availability and delivery.`,
    waLead: (d) => `Hi Love Phone Era, new inquiry:\nName: ${d.name}\nWhatsApp: ${d.phone}\nCountry: ${d.country}\nModel: ${d.model}\nBudget: ${d.budget ? "USD " + d.budget : "Flexible"}\nMessage: ${d.message || "-"}`
  },
  zh: {
    title: "Love Phone Era 爱机时代 · 东南亚二手手机与配件",
    metaCount: (n, total) => `当前显示 ${n} / ${total} 台 · 美元基准价，按参考汇率换算`,
    grade: "成色",
    battery: "电池",
    stock: "现货",
    units: "台",
    warranty: "保修",
    specs: "详细参数",
    conditionNote: "验机备注",
    emptyTitle: "暂无符合条件的现货",
    emptyDesc: "试试放宽筛选条件，或直接通过 WhatsApp 让我们帮你找机。",
    emptyAction: "重置筛选",
    addedToShortlist: "已加入询盘清单",
    removedFromShortlist: "已从询盘清单移除",
    savedLead: "线索已保存在本地，并已生成 WhatsApp 询盘消息",
    savedAlert: "到货提醒已保存，新机上架将第一时间通知",
    noLeads: "当前浏览器还没有保存询盘线索",
    exported: "已导出线索 CSV",
    copied: "询盘清单已发送至 WhatsApp",
    cleared: "已清空询盘清单",
    nameRequired: "请填写称呼",
    phoneRequired: "请填写有效的 WhatsApp 号码",
    countryRequired: "请选择所在国家",
    modelRequired: "请填写意向机型",
    currencyNote: "仅参考汇率",
    paypalNotConfigured: "PayPal 收款尚未启用，请先通过 WhatsApp 询盘。",
    paypalNoItems: "请至少选择一件商品后再付款。",
    selectCountry: "请选择国家",
    leadCountry: (country) => country,
    waGeneral: "你好 Love Phone Era，想咨询一下当前的二手手机与配件现货。",
    waProduct: (p, price) => `你好 Love Phone Era，我想咨询 ${p.name.zh}（${p.variant.zh}，SKU：${p.sku}），成色 ${p.grade}，标价 ${price}。请问还有现货吗？可以发实拍图和配送说明吗？`,
    waShortlist: (lines) => `你好 Love Phone Era，我想咨询以下机型：\n${lines.join("\n")}\n请帮忙确认现货与配送方案。`,
    waLead: (d) => `你好 Love Phone Era，新的询盘：\n称呼：${d.name}\nWhatsApp：${d.phone}\n国家：${d.country}\n意向机型：${d.model}\n预算：${d.budget ? "USD " + d.budget : "未指定"}\n备注：${d.message || "无"}`
  }
};

const GRADE_ORDER = { "A+": 3, A: 2, B: 1, NEW: 4 };

const state = {
  lang: localStorage.getItem(STORAGE.lang) === "zh" ? "zh" : "en",
  currency: localStorage.getItem(STORAGE.currency) || "USD",
  category: "all",
  brand: "",
  search: "",
  sort: "newest",
  shortlist: readJSON(STORAGE.shortlist, []),
  leads: readJSON(STORAGE.leads, []),
  alerts: readJSON(STORAGE.alerts, []),
  activeProduct: null
};

function readJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : fallback;
  } catch (_) {
    return fallback;
  }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* storage full or blocked */ }
}
function t(key, ...args) {
  const fn = I18N[state.lang][key];
  return typeof fn === "function" ? fn(...args) : fn;
}
function formatPrice(usd) {
  const cur = CURRENCIES[state.currency] || CURRENCIES.USD;
  const value = usd * cur.rate;
  const digits = ["VND", "IDR"].includes(state.currency) ? 0 : (value % 1 === 0 ? 0 : 2);
  return cur.symbol + new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(value);
}
function waUrl(message) {
  return "https://wa.me/" + SITE_CONFIG.whatsappNumber + "?text=" + encodeURIComponent(message);
}

/* ---------- SEO: 单品 URL 与动态元信息 ---------- */
const DEFAULT_META = {
  title: document.title,
  description: (document.querySelector('meta[name="description"]') || {}).content || ""
};
function setMetaDescription(text) {
  const m = document.querySelector('meta[name="description"]');
  if (m) m.content = text;
}
function updateProductMeta(p) {
  if (!p) {
    document.title = DEFAULT_META.title;
    setMetaDescription(DEFAULT_META.description);
    return;
  }
  document.title = `${p.name.en} ${p.variant.en} · Grade ${p.grade} · $${p.price} | Love Phone Era`;
  setMetaDescription(`${p.name.en} (${p.variant.en}), Grade ${p.grade}${p.battery !== null ? `, battery health ${p.battery}%` : ""}, $${p.price} USD, ${p.warranty} warranty. ${p.note.en} 42-point inspected, shipped across Southeast Asia.`);
}
function syncUrlForProduct(p, push) {
  try {
    const params = new URLSearchParams(location.search);
    if (p) params.set("sku", p.sku);
    else params.delete("sku");
    const qs = params.toString();
    const url = location.pathname + (qs ? "?" + qs : "") + location.hash;
    if (push) history.pushState({ sku: p ? p.sku : null }, "", url);
    else history.replaceState({ sku: p ? p.sku : null }, "", url);
  } catch (_) { /* history unavailable */ }
}
function showToast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => { el.hidden = true; }, 3600);
}

/* ---------- 矢量商品图（可在 products.js 中给商品加 image 字段替换为实拍图） ---------- */
let svgSeq = 0;
function renderDeviceSVG(p) {
  if (p.image) {
    return `<img src="${p.image}" alt="${p.name[state.lang]}" loading="lazy" style="width:100%;height:100%;object-fit:cover">`;
  }
  const uid = p.id.replace(/[^a-zA-Z0-9]/g, "") + (++svgSeq);
  const c = p.color;
  const shadow = `
    <defs>
      <linearGradient id="body-${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c.frame}"/><stop offset="55%" stop-color="${c.body}"/><stop offset="100%" stop-color="${c.frame}"/>
      </linearGradient>
      <linearGradient id="glass-${uid}" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.22"/><stop offset="45%" stop-color="#FFFFFF" stop-opacity="0.02"/><stop offset="100%" stop-color="#000000" stop-opacity="0.12"/>
      </linearGradient>
      <radialGradient id="floor-${uid}"><stop offset="0%" stop-color="#2E2620" stop-opacity="0.18"/><stop offset="100%" stop-color="#2E2620" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="130" cy="282" rx="66" ry="10" fill="url(#floor-${uid})"/>`;

  const lens = (x, y, r) => `
    <circle cx="${x}" cy="${y}" r="${r}" fill="#1A1C1F" stroke="${c.frame}" stroke-width="2"/>
    <circle cx="${x}" cy="${y}" r="${r * 0.58}" fill="#2D3A46"/>
    <circle cx="${x - r * 0.2}" cy="${y - r * 0.22}" r="${r * 0.16}" fill="#8FB3C9" opacity="0.75"/>`;

  let art = "";
  if (p.visual === "iphone-pro") {
    art = `
      <rect x="66" y="22" width="128" height="248" rx="24" fill="url(#body-${uid})"/>
      <rect x="70" y="26" width="120" height="240" rx="21" fill="${c.body}"/>
      <rect x="70" y="26" width="120" height="240" rx="21" fill="url(#glass-${uid})"/>
      <rect x="78" y="34" width="66" height="66" rx="15" fill="${c.frame}" opacity="0.55"/>
      ${lens(96, 52, 12)}${lens(96, 82, 12)}${lens(126, 67, 12)}
      <circle cx="126" cy="42" r="4" fill="#F5E7C8"/><circle cx="126" cy="92" r="3.5" fill="#1A1C1F"/>
      <circle cx="130" cy="164" r="13" fill="#FFFFFF" opacity="0.12"/>`;
  } else if (p.visual === "iphone-dual") {
    art = `
      <rect x="66" y="22" width="128" height="248" rx="24" fill="url(#body-${uid})"/>
      <rect x="70" y="26" width="120" height="240" rx="21" fill="${c.body}"/>
      <rect x="70" y="26" width="120" height="240" rx="21" fill="url(#glass-${uid})"/>
      <rect x="78" y="34" width="64" height="64" rx="15" fill="${c.frame}" opacity="0.5"/>
      ${lens(96, 52, 12)}${lens(124, 80, 12)}
      <circle cx="124" cy="52" r="4" fill="#F5E7C8"/>
      <circle cx="130" cy="164" r="13" fill="#FFFFFF" opacity="0.12"/>`;
  } else if (p.visual === "galaxy-ultra") {
    art = `
      <rect x="64" y="18" width="132" height="254" rx="16" fill="url(#body-${uid})"/>
      <rect x="68" y="22" width="124" height="246" rx="13" fill="${c.body}"/>
      <rect x="68" y="22" width="124" height="246" rx="13" fill="url(#glass-${uid})"/>
      ${lens(90, 48, 11)}${lens(90, 80, 11)}${lens(90, 112, 10)}
      <circle cx="120" cy="48" r="4" fill="#F5E7C8"/><circle cx="120" cy="64" r="3" fill="#1A1C1F"/>
      <rect x="196" y="70" width="7" height="122" rx="3.5" fill="${c.frame}" transform="rotate(8 199 130)"/>
      <text x="130" y="228" text-anchor="middle" font-family="sans-serif" font-size="9" letter-spacing="2" fill="#FFFFFF" opacity="0.35">SAMSUNG</text>`;
  } else if (p.visual === "flip") {
    art = `
      <rect x="86" y="30" width="88" height="224" rx="18" fill="url(#body-${uid})"/>
      <rect x="91" y="35" width="78" height="214" rx="14" fill="${c.body}"/>
      <rect x="102" y="46" width="56" height="100" rx="10" fill="${c.screen}"/>
      <rect x="102" y="46" width="56" height="100" rx="10" fill="url(#glass-${uid})"/>
      ${lens(116, 166, 9)}${lens(144, 166, 9)}
      <circle cx="130" cy="166" r="3" fill="#F5E7C8"/>
      <line x1="86" y1="278" x2="174" y2="278" stroke="${c.frame}" stroke-width="3" stroke-linecap="round"/>`;
  } else if (p.visual === "earbuds") {
    art = `
      <rect x="70" y="92" width="120" height="116" rx="38" fill="url(#body-${uid})"/>
      <rect x="70" y="92" width="120" height="116" rx="38" fill="url(#glass-${uid})"/>
      <path d="M72 138 Q130 146 188 138" stroke="${c.frame}" stroke-width="2" fill="none"/>
      <circle cx="130" cy="164" r="3" fill="#6E8F6B"/>
      <rect x="118" y="206" width="24" height="6" rx="3" fill="#D4CEC2"/>
      <rect x="46" y="70" width="36" height="54" rx="18" fill="#F9F8F4" stroke="${c.frame}" stroke-width="1.5" transform="rotate(-16 64 97)"/>
      <rect x="178" y="70" width="36" height="54" rx="18" fill="#F9F8F4" stroke="${c.frame}" stroke-width="1.5" transform="rotate(16 196 97)"/>`;
  } else if (p.visual === "charger") {
    art = `
      <rect x="74" y="84" width="112" height="132" rx="16" fill="url(#body-${uid})"/>
      <rect x="74" y="84" width="112" height="132" rx="16" fill="url(#glass-${uid})"/>
      <rect x="98" y="116" width="30" height="11" rx="5" fill="#111315"/>
      <rect x="136" y="116" width="30" height="11" rx="5" fill="#111315"/>
      <rect x="108" y="148" width="40" height="14" rx="3" fill="#111315"/>
      <rect x="100" y="58" width="12" height="28" rx="2" fill="#B8B3A8"/>
      <rect x="148" y="58" width="12" height="28" rx="2" fill="#B8B3A8"/>
      <text x="130" y="195" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="700" fill="#FFFFFF" opacity="0.55">65W GaN</text>`;
  } else {
    art = `
      <rect x="68" y="22" width="124" height="248" rx="24" fill="url(#body-${uid})"/>
      <rect x="72" y="26" width="116" height="240" rx="21" fill="${c.body}"/>
      <rect x="72" y="26" width="116" height="240" rx="21" fill="url(#glass-${uid})"/>
      <rect x="116" y="66" width="28" height="66" rx="14" fill="none" stroke="${c.frame}" stroke-width="4" opacity="0.8"/>
      <circle cx="130" cy="99" r="6" fill="none" stroke="${c.frame}" stroke-width="3" opacity="0.8"/>`;
  }
  return `<svg class="visual" viewBox="0 0 260 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${p.name[state.lang]}">${shadow}${art}</svg>`;
}

/* ---------- 筛选与商品展示 ---------- */
function getFilteredProducts() {
  let list = PRODUCTS.slice();
  if (state.category === "phones" || state.category === "accessories") {
    list = list.filter(p => p.category === state.category);
  } else if (state.category === "A+") {
    list = list.filter(p => p.grade === "A+");
  } else if (state.category === "under300") {
    list = list.filter(p => p.price < 300);
  }
  if (state.brand) list = list.filter(p => p.brand === state.brand);
  if (state.search) {
    const q = state.search.toLowerCase();
    list = list.filter(p =>
      (p.name.en + " " + p.name.zh + " " + p.variant.en + " " + p.variant.zh + " " + p.sku + " " + p.brand).toLowerCase().includes(q)
    );
  }
  if (state.sort === "price-asc") list.sort((a, b) => a.price - b.price);
  else if (state.sort === "price-desc") list.sort((a, b) => b.price - a.price);
  else if (state.sort === "grade") list.sort((a, b) => (GRADE_ORDER[b.grade] || 0) - (GRADE_ORDER[a.grade] || 0) || a.price - b.price);
  else list.sort((a, b) => a.addedDaysAgo - b.addedDaysAgo);
  return list;
}

function renderGrid() {
  const list = getFilteredProducts();
  const grid = document.getElementById("productGrid");
  document.getElementById("catalogMeta").textContent = t("metaCount", list.length, PRODUCTS.length);

  if (!list.length) {
    grid.innerHTML = `<div class="empty-state"><h3>${t("emptyTitle")}</h3><p>${t("emptyDesc")}</p><button type="button" class="btn btn-dark btn-sm" data-action="reset">${t("emptyAction")}</button></div>`;
    return;
  }
  grid.innerHTML = list.map(p => {
    const saved = state.shortlist.includes(p.id);
    const badge = p.grade === "NEW"
      ? `<span class="badge badge-new">NEW</span>`
      : `<span class="badge badge-grade">${p.grade}</span>`;
    const battery = p.battery !== null ? `${t("battery")} ${p.battery}%` : `${t("warranty")} ${p.warranty}`;
    return `<article class="product-card" data-id="${p.id}">
      <div class="product-media" data-action="detail">
        ${renderDeviceSVG(p)}
        <div class="media-badges">${badge}${p.featured ? `<span class="badge badge-featured">${state.lang === "zh" ? "热销" : "POPULAR"}</span>` : ""}</div>
        <button type="button" class="fav-btn" data-action="shortlist" aria-pressed="${saved}" aria-label="Toggle inquiry list">
          <svg viewBox="0 0 24 24" fill="${saved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>
        </button>
      </div>
      <div class="product-body">
        <div class="product-meta-row"><span>${p.sku}</span><span>${battery}</span></div>
        <h3 class="product-title"><a href="?sku=${encodeURIComponent(p.sku)}" data-action="detail" aria-label="${p.name[state.lang]} · ${p.variant[state.lang]}">${p.name[state.lang]}</a></h3>
        <p class="product-variant">${p.variant[state.lang]}</p>
        <div class="product-bottom">
          <div class="product-price">${formatPrice(p.price)}<small>${state.currency} · ${state.lang === "zh" ? "参考价" : "indicative"}</small></div>
          <button type="button" class="inquire-btn" data-action="wa">${state.lang === "zh" ? "WhatsApp 询盘" : "Inquire"}</button>
        </div>
      </div>
    </article>`;
  }).join("");
}

function setFilter(category, brand = "") {
  state.category = category;
  state.brand = brand;
  document.querySelectorAll("#categoryPills .pill").forEach(btn => {
    btn.setAttribute("aria-pressed", String(btn.dataset.filter === category));
  });
  renderGrid();
}
function resetFilters() {
  state.search = "";
  document.getElementById("searchInput").value = "";
  setFilter("all", "");
}

/* ---------- 详情弹窗 ---------- */
function openModal(id, updateHistory = true) {
  const p = PRODUCTS.find(x => x.id === id);
  if (!p) return;
  state.activeProduct = p;
  updateProductMeta(p);
  if (updateHistory && new URLSearchParams(location.search).get("sku") !== p.sku) {
    syncUrlForProduct(p, true);
  }
  const badge = p.grade === "NEW" ? `<span class="badge badge-new">NEW</span>` : `<span class="badge badge-grade">${t("grade")} ${p.grade}</span>`;
  document.getElementById("modalVisual").innerHTML = renderDeviceSVG(p);
  document.getElementById("modalBadges").innerHTML = `<div class="media-badges" style="position:static;margin-bottom:6px">${badge}</div>`;
  document.getElementById("modalTitle").textContent = p.name[state.lang] + " · " + p.variant[state.lang];
  document.getElementById("modalPrice").textContent = formatPrice(p.price);
  const rows = [
    [t("grade"), p.grade],
    [t("battery"), p.battery !== null ? p.battery + "%" : "—"],
    [t("stock"), p.stock + " " + t("units")],
    [t("warranty"), p.warranty],
    ["SKU", p.sku]
  ];
  document.getElementById("modalSpecs").innerHTML = rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join("");
  document.getElementById("modalFeatureList").innerHTML = p.specs[state.lang].map(s => `<li>${s}</li>`).join("");
  document.getElementById("modalNote").textContent = t("conditionNote") + "：" + p.note[state.lang];
  document.getElementById("modalShortlist").textContent = state.shortlist.includes(p.id)
    ? (state.lang === "zh" ? "已在询盘清单中" : "In Inquiry List")
    : t("addedToShortlist").replace("已加入", "加入");
  document.getElementById("modalOverlay").hidden = false;
  document.body.style.overflow = "hidden";
  document.getElementById("closeModal").focus();
}
function closeModal(updateHistory = true) {
  document.getElementById("modalOverlay").hidden = true;
  state.activeProduct = null;
  updateProductMeta(null);
  document.body.style.overflow = "";
  if (updateHistory && new URLSearchParams(location.search).has("sku")) {
    syncUrlForProduct(null, false);
  }
}

/* ---------- 询盘清单 / Drawer ---------- */
function toggleShortlist(id) {
  const idx = state.shortlist.indexOf(id);
  if (idx >= 0) {
    state.shortlist.splice(idx, 1);
    showToast(t("removedFromShortlist"));
  } else {
    state.shortlist.push(id);
    showToast(t("addedToShortlist"));
  }
  writeJSON(STORAGE.shortlist, state.shortlist);
  renderGrid();
  renderShortlist();
}
function renderShortlist() {
  const count = state.shortlist.length;
  const badge = document.getElementById("shortlistCount");
  badge.textContent = String(count);
  badge.hidden = count === 0;
  const body = document.getElementById("shortlistBody");
  if (!count) {
    body.innerHTML = `<p style="color:var(--muted);font-size:13px">${state.lang === "zh" ? "清单为空。点击商品卡片上的心形或询盘按钮添加。" : "Your list is empty. Tap the heart on any product to add it."}</p>`;
    document.getElementById("shortlistTotal").textContent = formatPrice(0);
    document.getElementById("drawerWa").disabled = true;
    document.getElementById("drawerPaypal").disabled = true;
    return;
  }
  let total = 0;
  body.innerHTML = state.shortlist.map(id => {
    const p = PRODUCTS.find(x => x.id === id);
    if (!p) return "";
    total += p.price;
    return `<div class="shortlist-item">
      <div class="shortlist-thumb">${renderDeviceSVG(p)}</div>
      <div style="flex:1">
        <strong>${p.name[state.lang]}</strong>
        <small>${p.grade} · ${p.sku}</small>
        <button type="button" class="remove-item" data-remove="${p.id}">${state.lang === "zh" ? "移除" : "Remove"}</button>
      </div>
      <span class="price">${formatPrice(p.price)}</span>
    </div>`;
  }).join("");
  document.getElementById("shortlistTotal").textContent = formatPrice(total);
  document.getElementById("drawerWa").disabled = false;
  document.getElementById("drawerPaypal").disabled = false;
}
function openDrawer() {
  renderShortlist();
  document.getElementById("shortlistDrawer").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeDrawer() {
  document.getElementById("shortlistDrawer").hidden = true;
  document.body.style.overflow = "";
}

/* ---------- PayPal 结算 ---------- */
function handlePaypalCheckout(items) {
  if (!Array.isArray(items) || items.length === 0) { showToast(t("paypalNoItems")); return; }
  // 优先官方 Orders v2 + SDK v6（服务端按 SKU 算价）；未就绪时回退 Standard 表单
  if (typeof isOfficialCheckoutReady === "function" && isOfficialCheckoutReady()) {
    const official = payOfficialCheckout(items, { lang: state.lang });
    if (official.ok) return;
  }
  if (!paypalEnabled()) { showToast(t("paypalNotConfigured")); return; }
  const res = submitPayPalCart(items, { lang: state.lang });
  if (!res.ok) showToast(res.reason === "empty" ? t("paypalNoItems") : t("paypalNotConfigured"));
}

/* ---------- 表单与线索 ---------- */
function validateInquiry() {
  const fields = {
    name: document.getElementById("fName").value.trim(),
    phone: document.getElementById("fPhone").value.trim(),
    country: document.getElementById("fCountry").value,
    model: document.getElementById("fModel").value.trim(),
    budget: document.getElementById("fBudget").value.trim(),
    message: document.getElementById("fMessage").value.trim()
  };
  const errors = {};
  if (fields.name.length < 2) errors.name = t("nameRequired");
  if (!/^[+\d][\d\s()-]{6,18}$/.test(fields.phone)) errors.phone = t("phoneRequired");
  if (!fields.country) errors.country = t("countryRequired");
  if (!fields.model) errors.model = t("modelRequired");
  if (fields.budget && (!Number.isFinite(Number(fields.budget)) || Number(fields.budget) < 0)) errors.budget = state.lang === "zh" ? "预算须为非负数字" : "Budget must be a non-negative number";

  document.querySelectorAll("#inquiryForm .field").forEach(el => {
    const err = errors[el.dataset.field];
    el.classList.toggle("invalid", Boolean(err));
    const slot = el.querySelector("[data-error]");
    if (slot) slot.textContent = err || "";
  });
  return { ok: Object.keys(errors).length === 0, fields };
}
function exportLeadsCSV() {
  if (!state.leads.length) { showToast(t("noLeads")); return; }
  const headers = ["lead_id", "created_at", "name", "whatsapp", "country", "model", "budget_usd", "message"];
  const cell = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const csv = "\uFEFF" + [headers.join(",")]
    .concat(state.leads.map(l => headers.map(h => cell(l[h])).join(",")))
    .join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "love-phone-era-leads-" + new Date().toISOString().slice(0, 10) + ".csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(t("exported"));
}

/* ---------- 国际化 ---------- */
function applyI18n() {
  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  document.title = t("title");
  document.querySelectorAll("[data-en][data-zh]").forEach(el => {
    el.textContent = el.dataset[state.lang];
  });
  document.querySelectorAll("[data-en-placeholder][data-zh-placeholder]").forEach(el => {
    el.placeholder = el.dataset[state.lang + "Placeholder"];
  });
  document.querySelectorAll("[data-en][data-zh]", "option").forEach(opt => {
    if (opt.tagName === "OPTION") opt.textContent = opt.dataset[state.lang];
  });
  document.querySelectorAll(".lang-switch button").forEach(b => {
    b.setAttribute("aria-pressed", String(b.dataset.lang === state.lang));
  });
  const countrySel = document.getElementById("fCountry");
  const previous = countrySel.value;
  countrySel.innerHTML = `<option value="">${t("selectCountry")}</option>` +
    SEA_COUNTRIES.map(c => `<option value="${c.en}">${c.en} · ${c[state.lang]} (${c.dial})</option>`).join("");
  if (previous) countrySel.value = previous;
  document.querySelectorAll("#inquiryForm .field [data-error]").forEach(e => { e.textContent = ""; });
  document.querySelectorAll("#inquiryForm .field").forEach(e => e.classList.remove("invalid"));
  updateProductMeta(state.activeProduct);
}

function renderSelects() {
  const cur = document.getElementById("currencySelect");
  cur.innerHTML = Object.entries(CURRENCIES).map(([code, info]) =>
    `<option value="${code}" ${code === state.currency ? "selected" : ""}>${info.label[state.lang]}</option>`
  ).join("");
}

function updateWaLinks() {
  const general = waUrl(t("waGeneral"));
  ["headerWa", "floatWa", "directWa", "mobileWa"].forEach(id => {
    document.getElementById(id).href = general;
  });
}

/* ---------- 初始化 ---------- */
function init() {
  const params = new URLSearchParams(location.search);
  const q = params.get("q");
  const cat = params.get("cat");
  const sku = params.get("sku");
  if (q) state.search = q.trim();
  if (cat && ["all", "phones", "accessories", "A+", "under300"].includes(cat)) state.category = cat;

  const featured = PRODUCTS[0];
  document.getElementById("heroVisual").innerHTML = renderDeviceSVG(featured);
  document.getElementById("heroPrice").textContent = formatPrice(featured.price);
  document.getElementById("mobilePrice").textContent = formatPrice(featured.price);
  document.getElementById("searchInput").value = state.search;
  renderSelects();
  applyI18n();
  updateWaLinks();
  setFilter(state.category, state.brand);
  renderShortlist();
  paypalBanner(state.lang);
  if (typeof initOfficialCheckout === "function") initOfficialCheckout();

  if (sku) {
    const target = PRODUCTS.find(p => p.sku === sku || p.id === sku);
    if (target) openModal(target.id, false);
  }
  window.addEventListener("popstate", () => {
    const p = new URLSearchParams(location.search);
    const targetSku = p.get("sku");
    if (targetSku) {
      const target = PRODUCTS.find(x => x.sku === targetSku || x.id === targetSku);
      if (target) openModal(target.id, false);
    } else if (state.activeProduct) {
      closeModal(false);
    }
  });

  document.querySelectorAll(".lang-switch button").forEach(btn => {
    btn.addEventListener("click", () => {
      state.lang = btn.dataset.lang;
      localStorage.setItem(STORAGE.lang, state.lang);
      applyI18n();
      renderSelects();
      updateWaLinks();
      renderGrid();
      renderShortlist();
      if (state.activeProduct) openModal(state.activeProduct.id);
    });
  });

  document.getElementById("currencySelect").addEventListener("change", e => {
    state.currency = e.target.value;
    localStorage.setItem(STORAGE.currency, state.currency);
    document.getElementById("heroPrice").textContent = formatPrice(featured.price);
    document.getElementById("mobilePrice").textContent = formatPrice(featured.price);
    renderGrid();
    renderShortlist();
    if (state.activeProduct) openModal(state.activeProduct.id);
  });
  document.getElementById("sortSelect").addEventListener("change", e => {
    state.sort = e.target.value;
    renderGrid();
  });
  document.getElementById("searchInput").addEventListener("input", e => {
    state.search = e.target.value.trim();
    renderGrid();
  });
  document.getElementById("resetFilters").addEventListener("click", resetFilters);

  document.querySelectorAll("#categoryPills .pill").forEach(btn => {
    btn.addEventListener("click", () => setFilter(btn.dataset.filter));
  });
  document.querySelectorAll(".category-tile[data-cat]").forEach(tile => {
    tile.addEventListener("click", () => {
      setFilter(tile.dataset.cat, tile.dataset.brand || "");
      document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
    });
  });
  document.getElementById("sourceTile").addEventListener("click", () => {
    document.getElementById("lead").scrollIntoView({ behavior: "smooth" });
    setTimeout(() => document.getElementById("fModel").focus(), 400);
  });
  document.querySelectorAll(".footer-filter").forEach(btn => {
    btn.addEventListener("click", () => {
      setFilter(btn.dataset.filter);
      document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
    });
  });

  document.getElementById("productGrid").addEventListener("click", e => {
    const actionEl = e.target.closest("[data-action]");
    if (!actionEl) return;
    const card = e.target.closest(".product-card");
    if (!card) return;
    const id = card.dataset.id;
    const p = PRODUCTS.find(x => x.id === id);
    if (!p) return;
    const action = actionEl.dataset.action;
    if (action === "reset") { resetFilters(); return; }
    if (action === "detail") { e.preventDefault(); openModal(id); }
    if (action === "shortlist") toggleShortlist(id);
    if (action === "wa") {
      window.open(waUrl(t("waProduct", p, formatPrice(p.price))), "_blank", "noopener");
    }
  });

  document.getElementById("closeModal").addEventListener("click", closeModal);
  document.getElementById("modalOverlay").addEventListener("click", e => {
    if (e.target.id === "modalOverlay") closeModal();
  });
  document.getElementById("modalWa").addEventListener("click", () => {
    if (!state.activeProduct) return;
    const p = state.activeProduct;
    window.open(waUrl(t("waProduct", p, formatPrice(p.price))), "_blank", "noopener");
  });
  document.getElementById("modalShortlist").addEventListener("click", () => {
    if (state.activeProduct) toggleShortlist(state.activeProduct.id);
    closeModal();
  });
  document.getElementById("modalPaypal").addEventListener("click", () => {
    if (state.activeProduct) handlePaypalCheckout([state.activeProduct]);
  });

  document.getElementById("openShortlist").addEventListener("click", openDrawer);
  document.getElementById("closeDrawer").addEventListener("click", closeDrawer);
  document.getElementById("shortlistDrawer").addEventListener("click", e => {
    const remove = e.target.closest("[data-remove]");
    if (remove) toggleShortlist(remove.dataset.remove);
  });
  document.getElementById("clearShortlist").addEventListener("click", () => {
    state.shortlist = [];
    writeJSON(STORAGE.shortlist, state.shortlist);
    renderGrid();
    renderShortlist();
    showToast(t("cleared"));
  });
  document.getElementById("drawerWa").addEventListener("click", () => {
    const lines = state.shortlist.map(id => {
      const p = PRODUCTS.find(x => x.id === id);
      return p ? `- ${p.name[state.lang]} (${p.sku}, ${p.grade}, ${formatPrice(p.price)})` : "";
    }).filter(Boolean);
    if (!lines.length) return;
    window.open(waUrl(t("waShortlist", lines)), "_blank", "noopener");
    showToast(t("copied"));
  });
  document.getElementById("drawerPaypal").addEventListener("click", () => {
    const items = state.shortlist
      .map(id => PRODUCTS.find(x => x.id === id))
      .filter(Boolean);
    handlePaypalCheckout(items);
  });

  document.getElementById("inquiryForm").addEventListener("submit", e => {
    e.preventDefault();
    const result = validateInquiry();
    if (!result.ok) {
      const firstInvalid = document.querySelector("#inquiryForm .field.invalid input, #inquiryForm .field.invalid select");
      if (firstInvalid) firstInvalid.focus();
      return;
    }
    const countryObj = SEA_COUNTRIES.find(c => c.en === result.fields.country);
    const lead = {
      lead_id: "LPE-" + Date.now().toString(36).toUpperCase(),
      created_at: new Date().toISOString(),
      name: result.fields.name,
      phone: result.fields.phone,
      country: result.fields.country,
      model: result.fields.model,
      budget: result.fields.budget,
      message: result.fields.message
    };
    state.leads.push(lead);
    writeJSON(STORAGE.leads, state.leads);
    const waMessage = t("waLead", { ...result.fields, country: countryObj ? countryObj[state.lang] + " / " + countryObj.en : result.fields.country });
    window.open(waUrl(waMessage), "_blank", "noopener");
    showToast(t("savedLead"));
    e.target.reset();
    document.getElementById("fCountry").value = result.fields.country;
  });
  document.getElementById("exportLeads").addEventListener("click", exportLeadsCSV);

  document.getElementById("alertForm").addEventListener("submit", e => {
    e.preventDefault();
    const contact = document.getElementById("alertContact").value.trim();
    if (!contact) { document.getElementById("alertContact").focus(); return; }
    state.alerts.push({
      created_at: new Date().toISOString(),
      contact,
      model: document.getElementById("alertModel").value.trim()
    });
    writeJSON(STORAGE.alerts, state.alerts);
    e.target.reset();
    showToast(t("savedAlert"));
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { closeModal(); closeDrawer(); }
  });
}

document.addEventListener("DOMContentLoaded", init);
