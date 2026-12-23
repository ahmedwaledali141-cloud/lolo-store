// حط رقم الواتساب هنا بكود الدولة من غير + أو مسافات (مثال: "201001234567")
// لو سيبته فاضي ""، زرار «اطلب على واتساب» هيكون معطّل
const WHATSAPP_NUMBER = "+201044976724";

const ALL_CATEGORY = "الكل";

const headerWhatsappEl = document.getElementById("header-whatsapp");
const headerWhatsappTextEl = document.getElementById("header-whatsapp-text");
const categoryTabsEl = document.getElementById("category-tabs");
const productsGridEl = document.getElementById("products-grid");
const resultsTitleEl = document.getElementById("results-title");
const resultsCountEl = document.getElementById("results-count");
const statusMessageEl = document.getElementById("status-message");

const state = {
  categories: [],
  products: [],
  activeCategory: ALL_CATEGORY,
};

function getSanitizedWhatsappNumber() {
  return String(WHATSAPP_NUMBER || "").replace(/\D/g, "");
}

function updateHeaderWhatsapp() {
  const displayNumber = String(WHATSAPP_NUMBER || "").trim();
  const digits = getSanitizedWhatsappNumber();

  if (!digits) {
    headerWhatsappEl.classList.add("is-empty");
    headerWhatsappTextEl.removeAttribute("dir");
    headerWhatsappTextEl.textContent = "لم يُضف الرقم بعد";
    return;
  }

  headerWhatsappEl.classList.remove("is-empty");
  headerWhatsappTextEl.setAttribute("dir", "ltr");
  headerWhatsappTextEl.textContent = displayNumber;
}

function createWhatsappIcon() {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const path = document.createElementNS(svgNS, "path");
  path.setAttribute(
    "d",
    "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
  );
  svg.appendChild(path);
  return svg;
}

function createImagePlaceholder() {
  const fallback = document.createElement("div");
  fallback.className = "product-img-fallback";
  fallback.setAttribute("role", "img");
  fallback.setAttribute("aria-label", "الصورة مش متوفرة");

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.5");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const rect = document.createElementNS(svgNS, "rect");
  rect.setAttribute("x", "3");
  rect.setAttribute("y", "3");
  rect.setAttribute("width", "18");
  rect.setAttribute("height", "18");
  rect.setAttribute("rx", "2");

  const circle = document.createElementNS(svgNS, "circle");
  circle.setAttribute("cx", "8.5");
  circle.setAttribute("cy", "8.5");
  circle.setAttribute("r", "1.5");

  const polyline = document.createElementNS(svgNS, "polyline");
  polyline.setAttribute("points", "21 15 16 10 5 21");

  svg.append(rect, circle, polyline);
  fallback.appendChild(svg);
  return fallback;
}

function buildWhatsappUrl(productName, productPrice) {
  const digits = getSanitizedWhatsappNumber();
  const message = `عايز أطلب: ${productName} - السعر: ${productPrice} جنيه`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function formatProductCount(count) {
  if (count === 0) return "مفيش منتجات";
  if (count === 1) return "منتج واحد";
  if (count === 2) return "منتجين";
  if (count <= 10) return `${count} منتجات`;
  return `${count} منتج`;
}

function renderCategoryTabs() {
  categoryTabsEl.innerHTML = "";

  const tabs = [ALL_CATEGORY, ...state.categories];

  tabs.forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.role = "tab";
    button.className = "category-tab";
    button.textContent = category;

    const isActive = state.activeCategory === category;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-selected", isActive ? "true" : "false");

    button.addEventListener("click", () => {
      if (state.activeCategory === category) return;
      state.activeCategory = category;
      renderCategoryTabs();
      renderProducts();
    });

    categoryTabsEl.appendChild(button);
  });
}

function createProductCard(product) {
  const name = String(product.name || "منتج بدون اسم").trim();
  const price = product.price ?? "";
  const imageSrc = String(product.image || "").trim();
  const whatsappDigits = getSanitizedWhatsappNumber();

  const card = document.createElement("article");
  card.className = "product-card";

  // Square image with clean gray fallback if missing or broken
  const media = document.createElement("div");
  media.className = "product-media";

  if (imageSrc) {
    const img = document.createElement("img");
    img.className = "product-img";
    img.src = imageSrc;
    img.alt = name;
    img.loading = "lazy";
    img.decoding = "async";

    img.addEventListener("error", () => {
      media.replaceChildren(createImagePlaceholder());
    });

    media.appendChild(img);
  } else {
    media.appendChild(createImagePlaceholder());
  }

  // Details
  const body = document.createElement("div");
  body.className = "product-body";

  const title = document.createElement("h2");
  title.className = "product-name";
  title.textContent = name;

  const priceEl = document.createElement("p");
  priceEl.className = "product-price";
  const priceNum = document.createElement("span");
  priceNum.textContent = String(price);
  const currency = document.createElement("span");
  currency.className = "product-currency";
  currency.textContent = " جنيه";
  priceEl.append(priceNum, currency);

  // WhatsApp button (disabled if WHATSAPP_NUMBER is empty)
  let waControl;
  if (whatsappDigits) {
    waControl = document.createElement("a");
    waControl.className = "wa-btn";
    waControl.href = buildWhatsappUrl(name, price);
    waControl.target = "_blank";
    waControl.rel = "noopener noreferrer";
    waControl.setAttribute("aria-label", `اطلب ${name} على واتساب`);
  } else {
    waControl = document.createElement("button");
    waControl.type = "button";
    waControl.className = "wa-btn";
    waControl.disabled = true;
    waControl.setAttribute("aria-disabled", "true");
    waControl.title = "أضف رقم الواتساب في ملف script.js لتفعيل الزرار";
  }

  const btnText = document.createElement("span");
  btnText.textContent = "اطلب على واتساب";
  waControl.append(createWhatsappIcon(), btnText);

  body.append(title, priceEl, waControl);
  card.append(media, body);
  return card;
}

function getFilteredProducts() {
  if (state.activeCategory === ALL_CATEGORY) {
    return state.products;
  }

  // Products with non-matching categories automatically appear in "الكل" only
  return state.products.filter(
    (product) => String(product.category || "").trim() === state.activeCategory
  );
}

function showStatusMessage(text) {
  statusMessageEl.textContent = text;
  statusMessageEl.hidden = false;
}

function hideStatusMessage() {
  statusMessageEl.hidden = true;
  statusMessageEl.textContent = "";
}

function renderProducts() {
  const filtered = getFilteredProducts();

  resultsTitleEl.textContent = state.activeCategory;
  resultsCountEl.textContent = formatProductCount(filtered.length);
  productsGridEl.innerHTML = "";

  if (filtered.length === 0) {
    showStatusMessage("لسه مفيش منتجات في القسم ده دلوقتي.");
    return;
  }

  hideStatusMessage();
  const fragment = document.createDocumentFragment();
  filtered.forEach((product) => {
    fragment.appendChild(createProductCard(product));
  });
  productsGridEl.appendChild(fragment);
}

async function loadJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} while loading ${path}`);
  }
  return response.json();
}

async function init() {
  updateHeaderWhatsapp();

  try {
    const [categoriesData, productsData] = await Promise.all([
      loadJson("categories.json"),
      loadJson("products.json"),
    ]);

    state.categories = Array.isArray(categoriesData)
      ? [...new Set(categoriesData.map((c) => String(c).trim()).filter(Boolean))]
      : [];

    state.products = Array.isArray(productsData) ? productsData : [];

    renderCategoryTabs();
    renderProducts();
  } catch (error) {
    console.error("Failed to load catalog data:", error);
    resultsTitleEl.textContent = "";
    resultsCountEl.textContent = "";
    showStatusMessage(
      "تعذّر تحميل المنتجات. لو فاتح الصفحة مباشرة من الجهاز، جرّب تشغّلها بسيرفر بسيط أو ارفعها على GitHub Pages."
    );
  }
}

init();
