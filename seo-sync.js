/* Love Phone Era — SEO / GEO 同步生成器（零依赖）
 * 单一数据源：products.js + 下方 FAQ 定义
 * 运行：node seo-sync.js
 * 输出：index.html 中 SEO / FAQ 区块、sitemap.xml、llms.txt
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const DIR = __dirname;
const SITE = "https://e.one-person-testing.top";
const WHATSAPP = "+86-18336972050";
const TODAY = new Date().toISOString().slice(0, 10);

const catalog = fs.readFileSync(path.join(DIR, "products.js"), "utf8");
const { PRODUCTS, SEA_COUNTRIES, CURRENCIES } = vm.runInNewContext(
  catalog + "; ({ PRODUCTS, SEA_COUNTRIES, CURRENCIES })"
);
// PayPal 声明与实际配置严格同步：未配置时不对外宣称支持 PayPal
// 两条路径：① Standard 回退 paypalBusiness；② 官方 Checkout 的 Vercel Env
// 生成静态 SEO 资产时推荐显式 PAYPAL_ENABLED=true，避免把 Secret 带进本地命令历史
const appSrc = fs.readFileSync(path.join(DIR, "app.js"), "utf8");
const paypalBusiness = (appSrc.match(/paypalBusiness:\s*"([^"]*)"/) || ["", ""])[1].trim();
const businessConfigured = Boolean(paypalBusiness) && !/^YOUR_/i.test(paypalBusiness) && !/@example\.com$/i.test(paypalBusiness);
const officialConfigured = process.env.PAYPAL_ENABLED === "true" ||
  Boolean((process.env.PAYPAL_CLIENT_ID || "").trim() && (process.env.PAYPAL_CLIENT_SECRET || "").trim());
const PAYPAL_ENABLED = businessConfigured || officialConfigured;

const FAQ = [
  {
    en: "Where does Love Phone Era ship?",
    zh: "Love Phone Era 发货到哪些国家？",
    aEn: "We ship tracked orders to six Southeast Asian markets: Singapore, Malaysia, Thailand, Vietnam, Philippines and Indonesia. Dispatched from Singapore.",
    aZh: "支持直邮东南亚六国：新加坡、马来西亚、泰国、越南、菲律宾与印度尼西亚，全程物流可查，从新加坡发货。"
  },
  {
    en: "What does the 42-point inspection cover?",
    zh: "42 项验机具体检测什么？",
    aEn: "Every unit is tested across display, camera, sensors, speaker, network and core functions before listing. Results are logged and the exact battery reading is published on each listing.",
    aZh: "每台设备上架前均对屏幕、摄像头、传感器、扬声器、网络及核心功能逐项实测并记录，页面标注准确电池读数。"
  },
  {
    en: "How is battery health verified and what are the minimums?",
    zh: "电池健康如何实测？各成色最低标准是多少？",
    aEn: "We publish the real cycle count and capacity rather than estimates. Grade A+ requires battery health of at least 90%, Grade A at least 85%, and Grade B at least 80%.",
    aZh: "我们标注真实循环次数与电池容量，不做估算。A+ 要求电池健康 ≥ 90%，A 级 ≥ 85%，B 级 ≥ 80%。"
  },
  {
    en: "What is the difference between Grade A+, A and B?",
    zh: "A+、A、B 成色有什么区别？",
    aEn: "Grade A+ is like new with zero visible marks. Grade A has light wear such as minor hairlines. Grade B has visible cosmetic wear but is fully functional. Every listing includes a condition note and real device photos.",
    aZh: "A+ 近全新、无可见痕迹；A 级轻微使用痕（如细微发丝纹）；B 级有明显外观使用痕但功能全部正常。每款附带成色说明与实拍图。"
  },
  {
    en: "What warranty is included?",
    zh: "保修政策是怎样的？",
    aEn: "Most phones include a 12-month warranty; selected items (iPhone 12 128GB and AirPods Pro 2) include 6 months, and the MagSafe Leather Case includes 3 months. Local claim support is available across all six SEA markets.",
    aZh: "多数手机享 12 个月保修；iPhone 12 128GB 与 AirPods Pro 2 为 6 个月，MagSafe 皮革保护壳为 3 个月；东南亚六国均支持本地售后申请。"
  },
  {
    en: "Can I pay cash on delivery?",
    zh: "支持货到付款吗？",
    aEn: "Yes. Cash on delivery and bank transfer are both supported, with full tracking on every order.",
    aZh: "支持货到付款与银行转账，每笔订单均提供全程物流追踪。"
  },
  {
    en: "Are the phones unlocked and dual SIM?",
    zh: "手机是无锁版吗？支持双卡吗？",
    aEn: "Phones listed are unlocked. Dual SIM support (nano-SIM or eSIM, depending on model) is specified in each product's full specifications.",
    aZh: "上架手机均为无锁版；具体双卡支持（实体 nano-SIM 或 eSIM，视机型而定）在商品详情规格中逐项标明。"
  },
  {
    en: "Can you source a model that is not listed?",
    zh: "现货里没有我想要的机型，可以代找吗？",
    aEn: "Yes. Send us the model, storage and budget via the inquiry form or WhatsApp. We reply on WhatsApp with a real quote and stock photo, typically within 2 hours.",
    aZh: "可以。通过询盘表单或 WhatsApp 告知机型、容量与预算，我们通常在 2 小时内通过 WhatsApp 回复实拍图与真实报价。"
  },
  ...(PAYPAL_ENABLED ? [
    {
      en: "Can I pay with PayPal?",
      zh: "支持用 PayPal 付款吗？",
      aEn: "Yes. You can pay for a single unit or your full list with PayPal. All PayPal orders are settled in USD; PayPal converts the amount to your local currency at checkout. We verify each payment in PayPal before dispatch.",
      aZh: "支持。单件商品或整个清单均可通过 PayPal 付款，统一以美元结算，PayPal 会在结账时折算为买家本地货币。我们在 PayPal 后台人工核对到账后发货。"
    },
    {
      en: "Why is the PayPal charge in USD when the site shows my local currency?",
      zh: "页面显示的是本地货币，为什么 PayPal 按美元扣款？",
      aEn: "Site prices in SGD, MYR, THB, VND, PHP and IDR are indicative conversions from our USD list prices. PayPal settlement is always in USD so the charged amount matches the official listing; your bank or PayPal applies the exchange rate at checkout.",
      aZh: "页面上的新元、令吉、泰铢、越南盾、比索与卢比金额均为美元标价的参考换算。PayPal 统一按美元结算，确保与商品标价一致，实际折算汇率由 PayPal 或发卡行在结账时确定。"
    }
  ] : [])
];

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const jsonSafe = s => JSON.stringify(s).replace(/</g, "\\u003c");

const productUrl = p => `${SITE}/?sku=${encodeURIComponent(p.sku)}`;
const photoCondition = p => p.grade === "NEW" ? "https://schema.org/NewCondition" : "https://schema.org/RefurbishedCondition";

function buildGraph() {
  const graph = [
    {
      "@type": "Organization",
      "@id": `${SITE}/#organization`,
      name: "Love Phone Era",
      alternateName: "爱机时代",
      url: SITE,
      logo: { "@type": "ImageObject", url: `${SITE}/icon-512.png`, width: 512, height: 512 },
      image: `${SITE}/icon-512.png`,
      description: "Certified pre-loved smartphones and accessories, 42-point inspected with verified battery health, delivered across Southeast Asia.",
      contactPoint: {
        "@type": "ContactPoint",
        telephone: WHATSAPP,
        contactType: "customer service",
        availableLanguage: ["English", "Chinese"]
      },
      areaServed: SEA_COUNTRIES.map(c => ({ "@type": "Country", name: c.en })),
      paymentAccepted: PAYPAL_ENABLED ? "PayPal, Cash on Delivery, Bank Transfer" : "Cash on Delivery, Bank Transfer",
      knowsAbout: ["Refurbished smartphones", "Second-hand iPhones", "Samsung Galaxy", "Mobile accessories", "Battery health inspection"]
    },
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      name: "Love Phone Era",
      url: SITE,
      publisher: { "@id": `${SITE}/#organization` },
      inLanguage: "en",
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${SITE}/?q={search_term_string}` },
        "query-input": "required name=search_term_string"
      }
    },
    {
      "@type": "ItemList",
      "@id": `${SITE}/#inventory`,
      name: "Love Phone Era Inventory",
      numberOfItems: PRODUCTS.length,
      itemListElement: PRODUCTS.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: productUrl(p),
        name: `${p.name.en} · ${p.variant.en}`
      }))
    }
  ];

  for (const p of PRODUCTS) {
    const props = [
      { "@type": "PropertyValue", name: "Grade", value: p.grade },
      { "@type": "PropertyValue", name: "Warranty", value: p.warranty },
      { "@type": "PropertyValue", name: "Units in stock", value: p.stock }
    ];
    if (p.battery !== null) {
      props.push({ "@type": "PropertyValue", name: "Battery health", value: `${p.battery}%` });
    }
    graph.push({
      "@type": "Product",
      "@id": `${productUrl(p)}#product`,
      name: `${p.name.en} — ${p.variant.en}`,
      description: `${p.name.en} (${p.variant.en}), Grade ${p.grade}${p.battery !== null ? `, battery health ${p.battery}%` : ""}, ${p.warranty} warranty. ${p.note.en} 42-point inspected and shipped across Southeast Asia.`,
      sku: p.sku,
      brand: { "@type": "Brand", name: p.brand },
      category: p.category === "phones" ? "Refurbished smartphones" : "Mobile accessories",
      itemCondition: photoCondition(p),
      url: productUrl(p),
      image: `${SITE}/icon-512.png`,
      additionalProperty: props,
      offers: {
        "@type": "Offer",
        url: productUrl(p),
        priceCurrency: "USD",
        price: p.price,
        availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: photoCondition(p),
        seller: { "@id": `${SITE}/#organization` },
        eligibleRegion: SEA_COUNTRIES.map(c => ({ "@type": "Country", name: c.en }))
      }
    });
  }

  graph.push({
    "@type": "FAQPage",
    "@id": `${SITE}/#faq`,
    mainEntity: FAQ.map(f => ({
      "@type": "Question",
      name: f.en,
      acceptedAnswer: { "@type": "Answer", text: f.aEn }
    }))
  });

  return { "@context": "https://schema.org", "@graph": graph };
}

function buildSeoBlock() {
  const canonical = `<link rel="canonical" href="${SITE}/">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Love Phone Era">
  <meta property="og:locale" content="en_US">
  <meta property="og:title" content="Love Phone Era · Certified Pre-Loved iPhones &amp; Galaxies in Southeast Asia">
  <meta property="og:description" content="42-point inspected second-hand phones with verified battery health, honest grading and 12-month warranty. Shipped to 6 SEA countries.">
  <meta property="og:url" content="${SITE}/">
  <meta property="og:image" content="${SITE}/icon-512.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="Love Phone Era · Certified Pre-Loved Phones in SEA">
  <meta name="twitter:description" content="Verified battery health, honest grading, 12-month warranty. Delivered across 6 Southeast Asian countries.">
  <meta name="twitter:image" content="${SITE}/icon-512.png">
  <script type="application/ld+json">${jsonSafe(buildGraph())}</script>`;
  return `  <!-- SEO:START -->\n  ${canonical}\n  <!-- SEO:END -->`;
}

function buildFaqBlock() {
  const items = FAQ.map(f => `          <details class="faq-item">
            <summary data-en="${esc(f.en)}" data-zh="${esc(f.zh)}">${esc(f.en)}</summary>
            <p data-en="${esc(f.aEn)}" data-zh="${esc(f.aZh)}">${esc(f.aEn)}</p>
          </details>`).join("\n");
  return `    <!-- FAQ:START -->
    <section class="faq" id="faq">
      <div class="wrap">
        <div class="section-eyebrow" data-en="FREQUENTLY ASKED QUESTIONS · 常见问题" data-zh="常见问题 · FREQUENTLY ASKED QUESTIONS">FREQUENTLY ASKED QUESTIONS · 常见问题</div>
        <h2 data-en="Everything you need to know" data-zh="购买前常见问题">Everything you need to know</h2>
        <div class="faq-list">
${items}
        </div>
      </div>
    </section>
    <!-- FAQ:END -->`;
}

function buildNoscriptBlock() {
  const rows = PRODUCTS.map(p => {
    const batt = p.battery !== null ? `, battery ${p.battery}%` : "";
    return `        <li><a href="?sku=${encodeURIComponent(p.sku)}">${esc(p.name.en)} — ${esc(p.variant.en)}</a> · Grade ${esc(p.grade)}${batt} · $${p.price} USD · ${esc(p.warranty)}</li>`;
  }).join("\n");
  return `        <!-- NOSCRIPT:START -->
        <noscript><div class="noscript-catalog"><h3>Inventory · 现货清单</h3><ul>
${rows}
        </ul></div></noscript>
        <!-- NOSCRIPT:END -->`;
}

function buildSitemap() {
  const urls = [SITE + "/", ...PRODUCTS.map(productUrl)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${esc(u)}</loc><lastmod>${TODAY}</lastmod></url>`).join("\n")}
</urlset>
`;
}

function buildLlms() {
  const lines = [
    "# Love Phone Era",
    "",
    "> Certified pre-loved smartphones and accessories for Southeast Asia. 42-point inspected, verified battery health, honest grading, 12-month warranty, tracked delivery to 6 countries.",
    "",
    "## Entity facts",
    "- Legal / brand name: Love Phone Era (爱机时代)",
    "- Website: https://e.one-person-testing.top/",
    "- WhatsApp: +86 18336972050",
    "- Ships to: " + SEA_COUNTRIES.map(c => c.en).join(", "),
    "- Dispatch origin: Singapore",
    "- Inspection: 42-point hardware check (display, camera, sensors, speaker, network)",
    "- Battery: real cycle count and capacity published; A+ >= 90%, A >= 85%, B >= 80%",
    "- Warranty: 12 months on most phones; 6 months on iPhone 12 128GB and AirPods Pro 2; 3 months on MagSafe Leather Case",
    PAYPAL_ENABLED
      ? "- Payment: PayPal (USD settlement, buyer local-currency conversion at checkout), cash on delivery and bank transfer; tracked shipping; payments manually verified before dispatch"
      : "- Payment: cash on delivery and bank transfer; tracked shipping",
    "- Sourcing: custom model sourcing with quote and stock photo on WhatsApp, average reply within 2 hours",
    "- Reference currency: USD (SGD / MYR / THB / VND / PHP / IDR indicative conversions on site)",
    "",
    "## Current inventory (" + PRODUCTS.length + " SKUs)",
    ""
  ];
  for (const p of PRODUCTS) {
    const batt = p.battery !== null ? `, battery ${p.battery}%` : "";
    lines.push(`- [${p.name.en} ${p.variant.en}](${productUrl(p)}) — Grade ${p.grade}${batt}, $${p.price} USD, ${p.warranty} warranty, ${p.stock} in stock (SKU ${p.sku})`);
  }
  lines.push("", "## Frequently asked questions", "");
  for (const f of FAQ) {
    lines.push(`### ${f.en}`, f.aEn, "");
  }
  lines.push("## Machine-readable data", "- JSON-LD embedded in index.html (Organization, WebSite, ItemList, Product, FAQPage)", "- Sitemap: https://e.one-person-testing.top/sitemap.xml", "- Robots: https://e.one-person-testing.top/robots.txt", "");
  return lines.join("\n");
}

function replaceBlock(text, start, end, replacement) {
  const re = new RegExp(`^[ \\t]*${start}[\\s\\S]*?${end}[ \\t]*$`, "m");
  if (!re.test(text)) throw new Error(`Marker not found: ${start} / ${end}`);
  return text.replace(re, () => replacement);
}

let html = fs.readFileSync(path.join(DIR, "index.html"), "utf8");
html = replaceBlock(html, "<!-- SEO:START -->", "<!-- SEO:END -->", buildSeoBlock());
html = replaceBlock(html, "<!-- FAQ:START -->", "<!-- FAQ:END -->", buildFaqBlock());
html = replaceBlock(html, "<!-- NOSCRIPT:START -->", "<!-- NOSCRIPT:END -->", buildNoscriptBlock());
fs.writeFileSync(path.join(DIR, "index.html"), html);
fs.writeFileSync(path.join(DIR, "sitemap.xml"), buildSitemap());
fs.writeFileSync(path.join(DIR, "llms.txt"), buildLlms());
console.log(`SEO synced: ${PRODUCTS.length} products, ${FAQ.length} FAQs, ${PRODUCTS.length + 1} sitemap URLs.`);
