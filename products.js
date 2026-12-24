/* Love Phone Era — 商品目录 / Product catalog
 * 所有价格以 USD 为基准，页面按所选货币换算（参考汇率，非实时牌价）。
 * 替换实拍图：给商品增加 image 字段（本地路径或 URL），renderDeviceSVG 会优先使用它。
 */
const PRODUCTS = [
  {
    id: "lpe-1501",
    sku: "LPE-IP15P-256-NT",
    category: "phones",
    brand: "Apple",
    name: { en: "iPhone 15 Pro 256GB", zh: "iPhone 15 Pro 256GB" },
    variant: { en: "Natural Titanium", zh: "原色钛金属" },
    grade: "A+",
    battery: 94,
    price: 689,
    stock: 3,
    warranty: "12 months",
    color: { body: "#8C877E", frame: "#B9B2A6", screen: "#1F2A33" },
    visual: "iphone-pro",
    featured: true,
    addedDaysAgo: 2,
    specs: {
      en: ["6.1\" Super Retina XDR", "A17 Pro chip", "256GB storage", "Unlocked · Dual SIM (eSIM)", "42-point inspected"],
      zh: ["6.1 英寸超视网膜 XDR 屏", "A17 Pro 芯片", "256GB 存储", "无锁版 · 双卡（eSIM）", "通过 42 项验机"]
    },
    note: {
      en: "No visible marks. Screen and camera glass protected with fresh film.",
      zh: "外观无可见痕迹，屏幕与镜头已贴新保护膜。"
    }
  },
  {
    id: "lpe-1402",
    sku: "LPE-IP14-128-MD",
    category: "phones",
    brand: "Apple",
    name: { en: "iPhone 14 128GB", zh: "iPhone 14 128GB" },
    variant: { en: "Midnight", zh: "午夜色" },
    grade: "A",
    battery: 89,
    price: 439,
    stock: 5,
    warranty: "12 months",
    color: { body: "#2E333A", frame: "#4A515B", screen: "#18212A" },
    visual: "iphone-dual",
    featured: true,
    addedDaysAgo: 4,
    specs: {
      en: ["6.1\" Super Retina XDR", "A15 Bionic", "128GB storage", "Unlocked · Dual SIM (nano + eSIM)", "42-point inspected"],
      zh: ["6.1 英寸超视网膜 XDR 屏", "A15 仿生芯片", "128GB 存储", "无锁版 · 双卡（实体 + eSIM）", "通过 42 项验机"]
    },
    note: {
      en: "Faint hairlines on frame only. Battery above 85% threshold.",
      zh: "仅中框有细微发丝纹，电池健康高于 85% 标准。"
    }
  },
  {
    id: "lpe-s24u-03",
    sku: "LPE-S24U-256-TG",
    category: "phones",
    brand: "Samsung",
    name: { en: "Galaxy S24 Ultra 256GB", zh: "Galaxy S24 Ultra 256GB" },
    variant: { en: "Titanium Gray", zh: "钛灰色" },
    grade: "A+",
    battery: 96,
    price: 719,
    stock: 2,
    warranty: "12 months",
    color: { body: "#6E6B66", frame: "#A39E95", screen: "#1B2631" },
    visual: "galaxy-ultra",
    featured: true,
    addedDaysAgo: 1,
    specs: {
      en: ["6.8\" QHD+ Dynamic AMOLED 2X", "Snapdragon 8 Gen 3", "256GB storage", "S Pen built in", "42-point inspected"],
      zh: ["6.8 英寸 QHD+ 动态 AMOLED 2X", "骁龙 8 Gen 3", "256GB 存储", "内置 S Pen", "通过 42 项验机"]
    },
    note: {
      en: "Almost unused, includes original S Pen and box.",
      zh: "近乎全新，附原装 S Pen 与包装盒。"
    }
  },
  {
    id: "lpe-1304",
    sku: "LPE-IP13-128-ST",
    category: "phones",
    brand: "Apple",
    name: { en: "iPhone 13 128GB", zh: "iPhone 13 128GB" },
    variant: { en: "Starlight", zh: "星光色" },
    grade: "A",
    battery: 87,
    price: 329,
    stock: 7,
    warranty: "12 months",
    color: { body: "#E6E0D3", frame: "#CFC7B8", screen: "#222D34" },
    visual: "iphone-dual",
    featured: true,
    addedDaysAgo: 6,
    specs: {
      en: ["6.1\" Super Retina XDR", "A15 Bionic", "128GB storage", "Unlocked · Dual SIM", "42-point inspected"],
      zh: ["6.1 英寸超视网膜 XDR 屏", "A15 仿生芯片", "128GB 存储", "无锁版 · 双卡", "通过 42 项验机"]
    },
    note: {
      en: "Light scuffs on back corners, screen spotless.",
      zh: "背板边角有轻微磨痕，屏幕无划痕。"
    }
  },
  {
    id: "lpe-zflip5-05",
    sku: "LPE-ZF5-256-MT",
    category: "phones",
    brand: "Samsung",
    name: { en: "Galaxy Z Flip5 256GB", zh: "Galaxy Z Flip5 256GB" },
    variant: { en: "Mint · Foldable", zh: "薄荷绿 · 折叠屏" },
    grade: "A",
    battery: 90,
    price: 469,
    stock: 2,
    warranty: "12 months",
    color: { body: "#A8C8B8", frame: "#C8DED1", screen: "#1B2A28" },
    visual: "flip",
    featured: true,
    addedDaysAgo: 3,
    specs: {
      en: ["6.7\" Foldable Dynamic AMOLED 2X", "Snapdragon 8 Gen 2", "256GB storage", "Hinge tested 20k folds", "42-point inspected"],
      zh: ["6.7 英寸折叠动态 AMOLED 2X", "骁龙 8 Gen 2", "256GB 存储", "铰链通过 2 万次折叠测试", "通过 42 项验机"]
    },
    note: {
      en: "Hinge tight, crease minimal, cover screen intact.",
      zh: "铰链紧实，折痕轻微，外屏完好。"
    }
  },
  {
    id: "lpe-app2-06",
    sku: "LPE-APP2-USBC",
    category: "accessories",
    brand: "Apple",
    name: { en: "AirPods Pro 2 (USB-C)", zh: "AirPods Pro 2（USB-C）" },
    variant: { en: "Certified Refurbished", zh: "官方认证翻新" },
    grade: "A+",
    battery: 92,
    price: 139,
    stock: 6,
    warranty: "6 months",
    color: { body: "#F4F2ED", frame: "#D9D4CA", screen: "#2B2B2B" },
    visual: "earbuds",
    featured: true,
    addedDaysAgo: 5,
    specs: {
      en: ["Active Noise Cancellation", "Adaptive Audio", "USB-C MagSafe case", "New ear tips included", "Hygiene cleaned"],
      zh: ["主动降噪", "自适应音频", "USB-C MagSafe 充电盒", "附全新耳塞", "已完成清洁消毒"]
    },
    note: {
      en: "Both buds matched, ANC and spatial audio verified.",
      zh: "左右耳配对正常，降噪与空间音频已实测。"
    }
  },
  {
    id: "lpe-anker65-07",
    sku: "LPE-ANKER-735",
    category: "accessories",
    brand: "Anker",
    name: { en: "Anker 735 Charger 65W", zh: "Anker 735 65W 充电器" },
    variant: { en: "GaN · 3 Ports · New", zh: "氮化镓三口 · 全新" },
    grade: "NEW",
    battery: null,
    price: 39,
    stock: 14,
    warranty: "12 months",
    color: { body: "#2C2D30", frame: "#45464A", screen: "#1A1B1D" },
    visual: "charger",
    featured: true,
    addedDaysAgo: 8,
    specs: {
      en: ["65W total output", "2× USB-C + 1× USB-A", "GaN II technology", "Universal 100–240V", "Brand new sealed"],
      zh: ["总输出 65W", "2× USB-C + 1× USB-A", "GaN II 氮化镓技术", "全球电压 100–240V", "全新未拆封"]
    },
    note: {
      en: "Sealed retail pack, suitable for phone and laptop.",
      zh: "原厂密封包装，手机与笔记本通用。"
    }
  },
  {
    id: "lpe-case-08",
    sku: "LPE-MAGSAFE-LEA",
    category: "accessories",
    brand: "Apple",
    name: { en: "MagSafe Leather Case", zh: "MagSafe 皮革保护壳" },
    variant: { en: "Espresso · Genuine Leather", zh: "浓缩咖啡色 · 真皮" },
    grade: "A+",
    battery: null,
    price: 29,
    stock: 9,
    warranty: "3 months",
    color: { body: "#5A3B2B", frame: "#8A6A54", screen: "#3C271C" },
    visual: "case",
    featured: true,
    addedDaysAgo: 9,
    specs: {
      en: ["Genuine leather exterior", "Built-in MagSafe magnets", "Fits iPhone 15 Pro", "Cleaned & conditioned", "Authenticity checked"],
      zh: ["真皮外覆", "内置 MagSafe 磁吸环", "适配 iPhone 15 Pro", "已清洁养护", "已验证正品"]
    },
    note: {
      en: "Minimal patina, magnetic alignment strong.",
      zh: "轻微自然使用光泽，磁吸力度正常。"
    }
  },
  {
    id: "lpe-15-09",
    sku: "LPE-IP15-128-BL",
    category: "phones",
    brand: "Apple",
    name: { en: "iPhone 15 128GB", zh: "iPhone 15 128GB" },
    variant: { en: "Blue · 蓝色", zh: "蓝色" },
    grade: "B",
    battery: 83,
    price: 499,
    stock: 4,
    warranty: "12 months",
    color: { body: "#A8C0D6", frame: "#C9D8E5", screen: "#1C2833" },
    visual: "iphone-dual",
    featured: false,
    addedDaysAgo: 7,
    specs: {
      en: ["6.1\" Super Retina XDR", "A16 Bionic", "128GB storage", "USB-C", "42-point inspected"],
      zh: ["6.1 英寸超视网膜 XDR 屏", "A16 仿生芯片", "128GB 存储", "USB-C 接口", "通过 42 项验机"]
    },
    note: {
      en: "Visible scratches on back, screen clean. Best value in class.",
      zh: "背板有明显划痕，屏幕干净，性价比高。"
    }
  },
  {
    id: "lpe-s23-10",
    sku: "LPE-S23-256-GR",
    category: "phones",
    brand: "Samsung",
    name: { en: "Galaxy S23 256GB", zh: "Galaxy S23 256GB" },
    variant: { en: "Phantom Green", zh: "幽灵绿" },
    grade: "A",
    battery: 88,
    price: 389,
    stock: 3,
    warranty: "12 months",
    color: { body: "#5B7063", frame: "#869B8D", screen: "#1A2722" },
    visual: "galaxy-ultra",
    featured: false,
    addedDaysAgo: 10,
    specs: {
      en: ["6.1\" Dynamic AMOLED 2X", "Snapdragon 8 Gen 2", "256GB storage", "Unlocked · Dual SIM", "42-point inspected"],
      zh: ["6.1 英寸动态 AMOLED 2X", "骁龙 8 Gen 2", "256GB 存储", "无锁版 · 双卡", "通过 42 项验机"]
    },
    note: {
      en: "Frame shows light wear, cameras and display flawless.",
      zh: "中框轻微磨损，镜头与屏幕表现完美。"
    }
  },
  {
    id: "lpe-pd20-11",
    sku: "LPE-ANKER-PD20",
    category: "accessories",
    brand: "Anker",
    name: { en: "Anker 20W USB-C Adapter", zh: "Anker 20W USB-C 充电头" },
    variant: { en: "Compact · New", zh: "小巧便携 · 全新" },
    grade: "NEW",
    battery: null,
    price: 19,
    stock: 22,
    warranty: "12 months",
    color: { body: "#ECEAE4", frame: "#D4D0C6", screen: "#2A2A2A" },
    visual: "charger",
    featured: false,
    addedDaysAgo: 11,
    specs: {
      en: ["20W PowerIQ 3.0", "1× USB-C port", "Foldable prongs", "Universal 100–240V", "Brand new sealed"],
      zh: ["20W PowerIQ 3.0", "1× USB-C 接口", "可折叠插脚", "全球电压 100–240V", "全新未拆封"]
    },
    note: {
      en: "Ideal add-on with any phone order.",
      zh: "搭配手机一起购买更划算。"
    }
  },
  {
    id: "lpe-12-12",
    sku: "LPE-IP12-128-BK",
    category: "phones",
    brand: "Apple",
    name: { en: "iPhone 12 128GB", zh: "iPhone 12 128GB" },
    variant: { en: "Black · 黑色", zh: "黑色" },
    grade: "B",
    battery: 81,
    price: 259,
    stock: 8,
    warranty: "6 months",
    color: { body: "#24262A", frame: "#3C4046", screen: "#161D24" },
    visual: "iphone-dual",
    featured: false,
    addedDaysAgo: 12,
    specs: {
      en: ["6.1\" Super Retina XDR", "A14 Bionic", "128GB storage", "5G unlocked", "42-point inspected"],
      zh: ["6.1 英寸超视网膜 XDR 屏", "A14 仿生芯片", "128GB 存储", "5G 无锁版", "通过 42 项验机"]
    },
    note: {
      en: "Cosmetic wear on edges, all functions tested and pass.",
      zh: "边框有使用痕迹，全部功能检测通过。"
    }
  }
];

/* 参考汇率：1 USD = ? 本地货币。仅用于展示换算，实际成交以客服报价为准。 */
const CURRENCIES = {
  USD: { symbol: "$", rate: 1, label: { en: "USD $", zh: "美元 $" } },
  SGD: { symbol: "S$", rate: 1.34, label: { en: "SGD S$", zh: "新加坡元 S$" } },
  MYR: { symbol: "RM", rate: 4.45, label: { en: "MYR RM", zh: "马来西亚令吉 RM" } },
  THB: { symbol: "฿", rate: 34.6, label: { en: "THB ฿", zh: "泰铢 ฿" } },
  VND: { symbol: "₫", rate: 25400, label: { en: "VND ₫", zh: "越南盾 ₫" } },
  PHP: { symbol: "₱", rate: 58.2, label: { en: "PHP ₱", zh: "菲律宾比索 ₱" } },
  IDR: { symbol: "Rp", rate: 15900, label: { en: "IDR Rp", zh: "印尼盾 Rp" } }
};

const SEA_COUNTRIES = [
  { code: "SG", en: "Singapore", zh: "新加坡", dial: "+65" },
  { code: "MY", en: "Malaysia", zh: "马来西亚", dial: "+60" },
  { code: "TH", en: "Thailand", zh: "泰国", dial: "+66" },
  { code: "VN", en: "Vietnam", zh: "越南", dial: "+84" },
  { code: "PH", en: "Philippines", zh: "菲律宾", dial: "+63" },
  { code: "ID", en: "Indonesia", zh: "印度尼西亚", dial: "+62" }
];
