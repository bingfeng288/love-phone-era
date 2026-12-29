/* Love Phone Era — 功能冒烟测试（jsdom）
 * 运行：node smoke_test.js
 */
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { JSDOM } = require("jsdom");

const dir = __dirname;
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const dom = new JSDOM(html, { url: "https://love-phone-era.test/", runScripts: "outside-only" });
const { window } = dom;
const { document } = window;

const opened = [];
window.open = (url) => { opened.push(url); return null; };
const bundle = [
  fs.readFileSync(path.join(dir, "products.js"), "utf8"),
  fs.readFileSync(path.join(dir, "paypal.js"), "utf8"),
  fs.readFileSync(path.join(dir, "app.js"), "utf8"),
  "window.PRODUCTS = PRODUCTS; window.CURRENCIES = CURRENCIES; window.SEA_COUNTRIES = SEA_COUNTRIES;"
].join("\n");
window.eval(bundle);
document.dispatchEvent(new window.Event("DOMContentLoaded"));

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const cards = () => $$("#productGrid .product-card");
let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("PASS  " + name);
}

check("初始渲染 12 个商品卡片", () => assert.strictEqual(cards().length, 12));
check("商品数据字段完整（双语/价格/成色/SKU）", () => {
  window.PRODUCTS.forEach(p => {
    assert.ok(p.id && p.sku && p.name.en && p.name.zh && p.variant.en && p.variant.zh);
    assert.ok(p.price > 0 && p.stock > 0 && ["A+", "A", "B", "NEW"].includes(p.grade));
    assert.ok(Array.isArray(p.specs.en) && Array.isArray(p.specs.zh));
  });
});
check("分类筛选：Phones = 8, Accessories = 4", () => {
  $('[data-filter="phones"]').click();
  assert.strictEqual(cards().length, 8);
  $('[data-filter="accessories"]').click();
  assert.strictEqual(cards().length, 4);
});
check("Grade A+ 与 Under $300 筛选", () => {
  $('[data-filter="A+"]').click();
  assert.ok(cards().length > 0 && cards().every(c => c.textContent.includes("A+")));
  $('[data-filter="under300"]').click();
  assert.ok(cards().length > 0);
});
check("搜索按机型命中", () => {
  $("#resetFilters").click();
  const input = $("#searchInput");
  input.value = "iPhone 15 Pro";
  input.dispatchEvent(new window.Event("input"));
  assert.strictEqual(cards().length, 1);
  assert.ok(cards()[0].textContent.includes("iPhone 15 Pro 256GB"));
});
check("排序：价格升序", () => {
  $("#resetFilters").click();
  const sel = $("#sortSelect");
  sel.value = "price-asc";
  sel.dispatchEvent(new window.Event("change"));
  const prices = cards().map(c => Number(c.querySelector(".product-price").textContent.replace(/[^0-9.]/g, "")));
  assert.deepStrictEqual(prices, [...prices].sort((a, b) => a - b));
});
check("货币切换 USD -> SGD 价格换算", () => {
  const sel = $("#currencySelect");
  sel.value = "SGD";
  sel.dispatchEvent(new window.Event("change"));
  assert.ok($("#heroPrice").textContent.startsWith("S$"));
  assert.ok(cards()[0].textContent.includes("S$"));
  sel.value = "USD";
  sel.dispatchEvent(new window.Event("change"));
});
check("中英双语切换", () => {
  $('[data-lang="zh"]').click();
  assert.strictEqual(document.documentElement.lang, "zh-CN");
  assert.ok($("#modalShortlist") !== null);
  assert.ok($("#catalogMeta").textContent.includes("当前显示"));
  assert.ok($(".hero h1").textContent.includes("好手机"));
  $('[data-lang="en"]').click();
  assert.ok($(".hero h1").textContent.includes("second life"));
});
check("商品详情弹窗打开与关闭", () => {
  cards()[0].querySelector(".product-media").click();
  assert.strictEqual($("#modalOverlay").hidden, false);
  assert.ok($("#modalSpecs").textContent.includes("SKU"));
  $("#closeModal").click();
  assert.strictEqual($("#modalOverlay").hidden, true);
});
check("询盘清单添加、计数与 WhatsApp 消息", () => {
  const sku = cards()[0].querySelector(".product-meta-row span").textContent;
  cards()[0].querySelector(".fav-btn").click();
  assert.strictEqual($("#shortlistCount").textContent, "1");
  assert.strictEqual($("#shortlistCount").hidden, false);
  $("#openShortlist").click();
  assert.strictEqual($("#shortlistDrawer").hidden, false);
  $("#drawerWa").click();
  assert.ok(opened.some(u => u.includes("wa.me/") && u.includes(sku)));
  $("#clearShortlist").click();
  assert.strictEqual($("#shortlistCount").hidden, true);
  $("#closeDrawer").click();
});
check("询盘表单校验拦截空字段", () => {
  $("#inquiryForm").dispatchEvent(new window.Event("submit", { cancelable: true, bubbles: true }));
  assert.ok($$("#inquiryForm .field.invalid").length >= 3);
  assert.strictEqual(window.JSON.parse(window.localStorage.getItem("lpe_leads") || "[]").length, 0);
});
check("询盘表单提交保存线索并生成 WhatsApp 链接", () => {
  $("#fName").value = "Arif Rahman";
  $("#fPhone").value = "+65 8123 4567";
  $("#fCountry").value = "Singapore";
  $("#fModel").value = "iPhone 15 Pro 256GB";
  $("#fBudget").value = "700";
  $("#fMessage").value = "Grade A+ preferred";
  $("#inquiryForm").dispatchEvent(new window.Event("submit", { cancelable: true, bubbles: true }));
  const leads = window.JSON.parse(window.localStorage.getItem("lpe_leads"));
  assert.strictEqual(leads.length, 1);
  assert.strictEqual(leads[0].name, "Arif Rahman");
  assert.ok(opened.some(u => u.includes("Arif%20Rahman")));
});
check("到货提醒订阅保存", () => {
  $("#alertContact").value = "+65 8123 4567";
  $("#alertModel").value = "iPhone 16 Pro";
  $("#alertForm").dispatchEvent(new window.Event("submit", { cancelable: true, bubbles: true }));
  const alerts = window.JSON.parse(window.localStorage.getItem("lpe_alerts"));
  assert.strictEqual(alerts.length, 1);
  assert.strictEqual(alerts[0].model, "iPhone 16 Pro");
});

console.log("\n" + passed + " / " + passed + " checks passed.");
