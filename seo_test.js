/* Love Phone Era — SEO / GEO 专项验收（零外部依赖，jsdom）
 * 运行：node seo_test.js
 */
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const vm = require("vm");
const { JSDOM } = require("jsdom");

const dir = __dirname;
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const sitemap = fs.readFileSync(path.join(dir, "sitemap.xml"), "utf8");
const robots = fs.readFileSync(path.join(dir, "robots.txt"), "utf8");
const llms = fs.readFileSync(path.join(dir, "llms.txt"), "utf8");
const catalog = fs.readFileSync(path.join(dir, "products.js"), "utf8");
const bundle = fs.readFileSync(path.join(dir, "paypal.js"), "utf8") + "\n" +
  fs.readFileSync(path.join(dir, "app.js"), "utf8");
const { PRODUCTS } = vm.runInNewContext(catalog + "; ({ PRODUCTS })");

let pass = 0;
const check = (name, fn) => { fn(); pass++; console.log("PASS  " + name); };

const doc = new JSDOM(html).window.document;
const ldScripts = [...doc.querySelectorAll('script[type="application/ld+json"]')];
check("JSON-LD 存在且 JSON 合法", () => {
  assert.strictEqual(ldScripts.length, 1);
  assert.ok(JSON.parse(ldScripts[0].textContent));
});
const graph = JSON.parse(ldScripts[0].textContent)["@graph"];
const byType = type => graph.filter(n => n["@type"] === type);
check("结构化数据节点齐全（Org/WebSite/ItemList/12 Product/FAQPage）", () => {
  assert.strictEqual(byType("Organization").length, 1);
  assert.strictEqual(byType("WebSite").length, 1);
  assert.strictEqual(byType("ItemList").length, 1);
  assert.strictEqual(byType("Product").length, PRODUCTS.length);
  assert.strictEqual(byType("FAQPage").length, 1);
  assert.strictEqual(graph.length, 16);
});
check("Organization 实体含联系方式与 6 国服务区", () => {
  const org = byType("Organization")[0];
  assert.strictEqual(org.telephone || org.contactPoint.telephone, "+86-18336972050");
  assert.strictEqual(org.areaServed.length, 6);
  assert.strictEqual(org.alternateName, "爱机时代");
});
check("12 条 Product 数据与 products.js 一致，无虚构评分", () => {
  const products = byType("Product");
  PRODUCTS.forEach((p, i) => {
    const ld = products[i];
    assert.strictEqual(ld.sku, p.sku);
    assert.strictEqual(ld.offers.price, p.price);
    assert.strictEqual(ld.offers.priceCurrency, "USD");
    assert.strictEqual(ld.offers.availability, "https://schema.org/InStock");
    assert.ok(ld.url.endsWith("?sku=" + encodeURIComponent(p.sku)));
    assert.strictEqual(ld.aggregateRating, undefined);
  });
});
check("canonical / OG / Twitter / robots 元数据完整", () => {
  assert.strictEqual(doc.querySelector('link[rel="canonical"]').href, "https://e.one-person-testing.top/");
  for (const prop of ["og:type", "og:title", "og:description", "og:url", "og:image", "og:site_name"]) {
    assert.ok(doc.querySelector(`meta[property="${prop}"]`), prop);
  }
  for (const name of ["twitter:card", "twitter:title", "twitter:image"]) {
    assert.ok(doc.querySelector(`meta[name="${name}"]`), name);
  }
  assert.ok(doc.querySelector('meta[name="robots"]').content.includes("index, follow"));
});
check("sitemap.xml 含首页 + 12 个 SKU URL，与 JSON-LD 一致", () => {
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.strictEqual(locs.length, PRODUCTS.length + 1);
  assert.strictEqual(locs[0], "https://e.one-person-testing.top/");
  byType("Product").forEach(p => assert.ok(locs.includes(p.url), p.url));
  assert.ok(sitemap.includes("<lastmod>"));
});
check("robots.txt 允许全部与 AI 爬虫并声明 sitemap", () => {
  assert.ok(robots.includes("User-agent: *\nAllow: /"));
  ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"].forEach(b => assert.ok(robots.includes(b)));
  assert.ok(robots.includes("Sitemap: https://e.one-person-testing.top/sitemap.xml"));
});
check("llms.txt 含实体事实与 12 个 SKU 链接", () => {
  ["Love Phone Era", "42-point", "Singapore", "12 months", "WhatsApp", "sitemap.xml"].forEach(s => assert.ok(llms.includes(s), s));
  PRODUCTS.forEach(p => assert.ok(llms.includes("?sku=" + p.sku), p.sku));
});
check("FAQ 板块 8 条双语问答与 FAQPage JSON-LD 对齐", () => {
  const items = [...doc.querySelectorAll("#faq .faq-item")];
  assert.strictEqual(items.length, 8);
  items.forEach(item => {
    assert.ok(item.querySelector("summary").dataset.en);
    assert.ok(item.querySelector("summary").dataset.zh);
    assert.ok(item.querySelector("p").dataset.en);
    assert.ok(item.querySelector("p").dataset.zh);
  });
  const qs = byType("FAQPage")[0].mainEntity;
  assert.strictEqual(qs.length, 8);
  items.forEach((item, i) => assert.strictEqual(item.querySelector("summary").dataset.en, qs[i].name));
});
check("商品卡片含可抓取的 ?sku= 锚点链接", () => {
  const w = boot("https://e.one-person-testing.top/");
  const links = [...w.document.querySelectorAll("#productGrid .product-title a")];
  assert.strictEqual(links.length, PRODUCTS.length);
  const hrefs = links.map(a => a.getAttribute("href"));
  PRODUCTS.forEach(p => assert.ok(hrefs.some(h => h.includes("?sku=" + p.sku)), p.sku));
});
check("noscript 静态清单含 12 个 SKU 链接（无 JS 可索引）", () => {
  const ns = html.match(/<noscript><div class="noscript-catalog">([\s\S]*?)<\/div><\/noscript>/);
  assert.ok(ns, "noscript catalog missing");
  const hrefs = [...ns[1].matchAll(/href="\?sku=([^"]+)"/g)].map(m => m[1]);
  assert.strictEqual(hrefs.length, PRODUCTS.length);
  PRODUCTS.forEach(p => assert.ok(hrefs.includes(encodeURIComponent(p.sku))));
});

function boot(url) {
  const dom = new JSDOM(html, { url, runScripts: "outside-only" });
  const w = dom.window;
  w.open = () => null;
  w.eval(catalog + "\n" + bundle);
  w.document.dispatchEvent(new w.Event("DOMContentLoaded"));
  return w;
}
check("?sku= 直达自动打开详情并更新 title/description", () => {
  const w = boot("https://e.one-person-testing.top/?sku=LPE-IP15P-256-NT");
  assert.strictEqual(w.document.getElementById("modalOverlay").hidden, false);
  assert.ok(w.document.title.includes("iPhone 15 Pro 256GB"));
  assert.ok(w.document.querySelector('meta[name="description"]').content.includes("94%"));
  assert.strictEqual(w.document.getElementById("modalTitle").textContent.includes("iPhone 15 Pro"), true);
});
check("?q= 直达执行搜索过滤", () => {
  const w = boot("https://e.one-person-testing.top/?q=Galaxy");
  assert.strictEqual(w.document.querySelectorAll("#productGrid .product-card").length, 3);
});
check("点击商品标题更新 URL 且关闭弹窗清除 sku", () => {
  const w = boot("https://e.one-person-testing.top/");
  const link = w.document.querySelector("#productGrid .product-title a");
  const href = link.getAttribute("href");
  link.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
  assert.strictEqual(w.location.search, href);
  assert.strictEqual(w.document.getElementById("modalOverlay").hidden, false);
  w.document.getElementById("closeModal").click();
  assert.strictEqual(w.location.search, "");
  assert.strictEqual(w.document.title.includes("Love Phone Era · Certified"), true);
});
check("FAQ 板块无重复 id、全站资源引用完整", () => {
  const ids = [...doc.querySelectorAll("[id]")].map(e => e.id);
  assert.strictEqual(ids.length, new Set(ids).size);
  const refs = [...doc.querySelectorAll("script[src],link[href]")]
    .map(e => e.getAttribute("src") || e.getAttribute("href"))
    .filter(f => !f.startsWith("http"));
  refs.forEach(f => assert.ok(fs.existsSync(path.join(dir, f)), f));
});

console.log(`\n${pass} / ${pass} SEO & GEO checks passed.`);
