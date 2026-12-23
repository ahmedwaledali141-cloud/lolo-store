const STORAGE_TOKEN_KEY = "lolo_store_gh_token";
const STORAGE_REPO_KEY = "lolo_store_gh_repo";
const STORAGE_BRANCH_KEY = "lolo_store_gh_branch";

const DEFAULT_REPO = "ahmedwaledali141-cloud/lolo-store";
const DEFAULT_BRANCH = "main";
const UNMATCHED_OPTION_VALUE = "__keep__";

const state = {
  token: localStorage.getItem(STORAGE_TOKEN_KEY) || "",
  repo: localStorage.getItem(STORAGE_REPO_KEY) || DEFAULT_REPO,
  branch: localStorage.getItem(STORAGE_BRANCH_KEY) || DEFAULT_BRANCH,
  connected: false,
  categories: [],
  products: [],
  whatsappNumber: "",
  editingId: null,
  pendingImageDataUrl: null,
  pendingImageRemoved: false,
  busy: false,
};

// Elements
const connectionStatusEl = document.getElementById("connection-status");
const tokenFormWrapEl = document.getElementById("token-form-wrap");
const connectedBarEl = document.getElementById("connected-bar");
const connectedInfoEl = document.getElementById("connected-info");
const ghTokenInput = document.getElementById("gh-token-input");
const ghRepoInput = document.getElementById("gh-repo-input");
const ghBranchInput = document.getElementById("gh-branch-input");
const toggleTokenVisBtn = document.getElementById("toggle-token-vis");
const saveTokenBtn = document.getElementById("save-token-btn");
const refreshDataBtn = document.getElementById("refresh-data-btn");
const logoutTokenBtn = document.getElementById("logout-token-btn");

const adminTabs = document.querySelectorAll(".admin-tab");
const tabPanels = {
  products: document.getElementById("tab-products"),
  categories: document.getElementById("tab-categories"),
  settings: document.getElementById("tab-settings"),
};

const formHeadingEl = document.getElementById("form-heading");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const productForm = document.getElementById("product-form");
const productImageInput = document.getElementById("product-image-input");
const imagePreviewImg = document.getElementById("image-preview-img");
const imagePreviewPlaceholder = document.getElementById("image-preview-placeholder");
const clearImageBtn = document.getElementById("clear-image-btn");
const productNameInput = document.getElementById("product-name-input");
const productPriceInput = document.getElementById("product-price-input");
const productCategorySelect = document.getElementById("product-category-select");
const submitProductBtn = document.getElementById("submit-product-btn");

const adminProductsCountEl = document.getElementById("admin-products-count");
const searchProductsInput = document.getElementById("search-products-input");
const adminProductsListEl = document.getElementById("admin-products-list");
const productsEmptyMsgEl = document.getElementById("products-empty-msg");
const downloadJsonBtn = document.getElementById("download-json-btn");

const addCategoryForm = document.getElementById("add-category-form");
const newCategoryInput = document.getElementById("new-category-input");
const adminCategoriesListEl = document.getElementById("admin-categories-list");

const whatsappForm = document.getElementById("whatsapp-form");
const whatsappNumberInput = document.getElementById("whatsapp-number-input");
const saveWhatsappBtn = document.getElementById("save-whatsapp-btn");

const toastEl = document.getElementById("toast");
let toastTimer = null;

// UTF-8 safe Base64 helpers (handles Arabic JSON cleanly)
function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const clean = b64.replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function dataUrlToBase64(dataUrl) {
  const idx = dataUrl.indexOf(",");
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

function showToast(message, type = "info", durationMs = 4000) {
  clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.className = "toast" + (type === "success" ? " is-success" : type === "error" ? " is-error" : "");
  toastEl.hidden = false;
  if (durationMs > 0) {
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, durationMs);
  }
}

function setBusy(isBusy, label) {
  state.busy = isBusy;
  submitProductBtn.disabled = isBusy;
  saveWhatsappBtn.disabled = isBusy;
  if (label) {
    submitProductBtn.textContent = label;
  } else {
    submitProductBtn.textContent = state.editingId !== null ? "حفظ التعديل ونشره" : "حفظ ونشر على المتجر";
  }
}

function formatArabicError(status, fallback) {
  if (status === 401) return "المفتاح السري غلط أو انتهت صلاحيته. اتأكد منه وجرّب تاني.";
  if (status === 403) return "المفتاح ده معندوش صلاحية تعديل الملفات (خلّي Contents على Read and write).";
  if (status === 404) return "مش لاقيين المستودع أو الملف. اتأكد من اسم المستودع والفرع.";
  if (status === 409) return "حصل تضارب بسيط في التحديث، جرّب تضغط حفظ تاني.";
  return fallback || `حصل خطأ غير متوقع (HTTP ${status}).`;
}

// GitHub Contents API helpers
async function githubFetch(endpoint, options = {}) {
  if (!state.token) {
    throw new Error("اربط المفتاح السري (GitHub Token) الأول عشان تقدر تحفظ وتنشر.");
  }
  const url = `https://api.github.com/repos/${state.repo}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${state.token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    let msg = "";
    try {
      const data = await response.json();
      msg = data.message || "";
    } catch {
      msg = "";
    }
    throw new Error(formatArabicError(response.status, msg));
  }

  return response.status === 204 ? null : response.json();
}

async function getRepoFile(path) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const cacheBust = `ref=${encodeURIComponent(state.branch)}&_t=${Date.now()}`;
  const data = await githubFetch(`/contents/${encodedPath}?${cacheBust}`, {
    method: "GET",
    cache: "no-store",
  });
  return {
    sha: data.sha,
    content: base64ToUtf8(data.content || ""),
  };
}

async function putRepoFile(path, contentBase64, commitMessage, sha = null) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const body = {
    message: commitMessage,
    content: contentBase64,
    branch: state.branch,
  };
  if (sha) body.sha = sha;
  return githubFetch(`/contents/${encodedPath}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

async function deleteRepoFile(path, commitMessage, sha) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return githubFetch(`/contents/${encodedPath}`, {
    method: "DELETE",
    body: JSON.stringify({
      message: commitMessage,
      sha,
      branch: state.branch,
    }),
  });
}

function updateWhatsappInScript(scriptText, newNumber) {
  const safe = JSON.stringify(String(newNumber || "").trim());
  const pattern = /^const\s+WHATSAPP_NUMBER\s*=\s*["'][^"']*["'];/m;
  if (!pattern.test(scriptText)) {
    throw new Error("لم يتم العثور على WHATSAPP_NUMBER داخل script.js.");
  }
  return scriptText.replace(pattern, `const WHATSAPP_NUMBER = ${safe};`);
}

function extractWhatsappFromScript(scriptText) {
  const match = scriptText.match(/^const\s+WHATSAPP_NUMBER\s*=\s*["']([^"']*)["'];/m);
  return match ? match[1] : "";
}

// Image auto-crop (center square) & compression to 800x800 JPEG
function resizeAndCropImageToSquare(file, size = 800, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("فشل قراءة الصورة."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("الملف المختار مش صورة صالحة."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");

        // Warm off-white background in case of transparent PNG cutouts
        ctx.fillStyle = "#f7f5f2";
        ctx.fillRect(0, 0, size, size);

        // Center-crop to square so every product photo fits uniformly
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Render connection state
function renderConnectionUI() {
  if (state.connected) {
    connectionStatusEl.textContent = "متصل وجاهز للنشر";
    connectionStatusEl.className = "status-pill is-connected";
    tokenFormWrapEl.hidden = true;
    connectedBarEl.hidden = false;
    connectedInfoEl.textContent = `${state.repo} (${state.branch})`;
  } else {
    connectionStatusEl.textContent = "غير متصل";
    connectionStatusEl.className = "status-pill is-disconnected";
    tokenFormWrapEl.hidden = false;
    connectedBarEl.hidden = true;
  }
}

// Load store data (from GitHub API if connected, else from local static files for preview)
async function loadData() {
  try {
    if (state.connected && state.token) {
      const [catFile, prodFile, scriptFile] = await Promise.all([
        getRepoFile("categories.json"),
        getRepoFile("products.json"),
        getRepoFile("script.js"),
      ]);
      state.categories = JSON.parse(catFile.content);
      state.products = JSON.parse(prodFile.content);
      state.whatsappNumber = extractWhatsappFromScript(scriptFile.content);
    } else {
      const [catRes, prodRes, scriptRes] = await Promise.all([
        fetch(`categories.json?_t=${Date.now()}`, { cache: "no-store" }),
        fetch(`products.json?_t=${Date.now()}`, { cache: "no-store" }),
        fetch(`script.js?_t=${Date.now()}`, { cache: "no-store" }),
      ]);
      if (catRes.ok) state.categories = await catRes.json();
      if (prodRes.ok) state.products = await prodRes.json();
      if (scriptRes.ok) state.whatsappNumber = extractWhatsappFromScript(await scriptRes.text());
    }

    if (!Array.isArray(state.categories)) state.categories = [];
    if (!Array.isArray(state.products)) state.products = [];

    renderCategorySelect();
    renderProductsList();
    renderCategoriesList();
    whatsappNumberInput.value = state.whatsappNumber || "";
  } catch (err) {
    console.error(err);
    showToast(err.message || "حصل خطأ أثناء تحميل بيانات المتجر.", "error", 5000);
  }
}

async function verifyAndConnect(token, repo, branch) {
  const prev = { token: state.token, repo: state.repo, branch: state.branch };
  state.token = token.trim();
  state.repo = repo.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").replace(/^\/|\/$/g, "");
  state.branch = branch.trim() || DEFAULT_BRANCH;

  if (!state.token || !state.repo.includes("/")) {
    state.token = prev.token;
    state.repo = prev.repo;
    state.branch = prev.branch;
    throw new Error("اتأكد إنك كاتب المفتاح السري واسم المستودع صح.");
  }

  // Test read access to repo
  await githubFetch("", { method: "GET" });

  localStorage.setItem(STORAGE_TOKEN_KEY, state.token);
  localStorage.setItem(STORAGE_REPO_KEY, state.repo);
  localStorage.setItem(STORAGE_BRANCH_KEY, state.branch);
  state.connected = true;
  renderConnectionUI();
  await loadData();
}

// Rendering helpers
function renderCategorySelect(currentValue = null) {
  const target = currentValue !== null ? currentValue : productCategorySelect.value;
  productCategorySelect.innerHTML = "";

  state.categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    productCategorySelect.appendChild(opt);
  });

  if (target && state.categories.includes(target)) {
    productCategorySelect.value = target;
  } else if (target && target !== UNMATCHED_OPTION_VALUE) {
    const unmatched = document.createElement("option");
    unmatched.value = target;
    unmatched.textContent = `${target} (غير مدرج بالأقسام)`;
    productCategorySelect.appendChild(unmatched);
    productCategorySelect.value = target;
  }
}

function setImagePreview(src) {
  if (src) {
    imagePreviewImg.src = src;
    imagePreviewImg.hidden = false;
    imagePreviewPlaceholder.hidden = true;
    clearImageBtn.hidden = false;
  } else {
    imagePreviewImg.removeAttribute("src");
    imagePreviewImg.hidden = true;
    imagePreviewPlaceholder.hidden = false;
    clearImageBtn.hidden = true;
  }
}

function resetProductForm() {
  state.editingId = null;
  state.pendingImageDataUrl = null;
  state.pendingImageRemoved = false;
  productForm.reset();
  setImagePreview(null);
  formHeadingEl.textContent = "إضافة منتج جديد";
  submitProductBtn.textContent = "حفظ ونشر على المتجر";
  cancelEditBtn.hidden = true;
  renderCategorySelect(state.categories[0] || "");
}

function startEditProduct(product) {
  state.editingId = product.id;
  state.pendingImageDataUrl = null;
  state.pendingImageRemoved = false;

  productNameInput.value = product.name || "";
  productPriceInput.value = product.price ?? "";
  renderCategorySelect(product.category || "");
  setImagePreview(product.image ? `${product.image}?_t=${Date.now()}` : null);

  formHeadingEl.textContent = `تعديل: ${product.name}`;
  submitProductBtn.textContent = "حفظ التعديل ونشره";
  cancelEditBtn.hidden = false;

  // Switch to products tab & scroll to form cleanly
  activateTab("products");
  document.getElementById("product-form-panel").scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderProductsList() {
  const query = searchProductsInput.value.trim().toLowerCase();
  const list = query
    ? state.products.filter(
        (p) =>
          String(p.name || "").toLowerCase().includes(query) ||
          String(p.category || "").toLowerCase().includes(query)
      )
    : state.products;

  adminProductsCountEl.textContent = String(state.products.length);
  adminProductsListEl.innerHTML = "";
  productsEmptyMsgEl.hidden = list.length > 0;

  list.forEach((product) => {
    const row = document.createElement("div");
    row.className = "admin-product-row";

    const thumb = document.createElement("div");
    thumb.className = "row-thumb";
    if (product.image) {
      const img = document.createElement("img");
      img.src = product.image;
      img.alt = product.name || "";
      img.loading = "lazy";
      img.addEventListener("error", () => {
        thumb.textContent = "بلا صورة";
      });
      thumb.appendChild(img);
    } else {
      thumb.textContent = "بلا صورة";
    }

    const info = document.createElement("div");
    info.className = "row-info";
    const nameEl = document.createElement("p");
    nameEl.className = "row-name";
    nameEl.textContent = product.name || "بدون اسم";

    const meta = document.createElement("p");
    meta.className = "row-meta";
    const priceEl = document.createElement("span");
    priceEl.className = "row-price";
    priceEl.textContent = `${product.price} جنيه`;
    const catPill = document.createElement("span");
    catPill.className = "row-cat-pill";
    catPill.textContent = product.category || "غير مصنف";
    meta.append(priceEl, catPill);
    info.append(nameEl, meta);

    const actions = document.createElement("div");
    actions.className = "row-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-secondary btn-sm";
    editBtn.textContent = "تعديل";
    editBtn.addEventListener("click", () => startEditProduct(product));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-ghost-danger btn-sm";
    delBtn.textContent = "حذف";
    delBtn.addEventListener("click", () => handleDeleteProduct(product));

    actions.append(editBtn, delBtn);
    row.append(thumb, info, actions);
    adminProductsListEl.appendChild(row);
  });
}

function renderCategoriesList() {
  adminCategoriesListEl.innerHTML = "";
  state.categories.forEach((cat, idx) => {
    const li = document.createElement("li");
    li.className = "category-row";

    const info = document.createElement("div");
    info.className = "category-row-info";
    const label = document.createElement("span");
    label.textContent = cat;
    const count = state.products.filter((p) => String(p.category || "").trim() === cat).length;
    const chip = document.createElement("span");
    chip.className = "count-chip";
    chip.textContent = String(count);
    info.append(label, chip);

    const actions = document.createElement("div");
    actions.className = "category-row-actions";

    const upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "btn btn-secondary btn-sm";
    upBtn.textContent = "↑";
    upBtn.title = "تحريك لأعلى";
    upBtn.disabled = idx === 0;
    upBtn.addEventListener("click", () => moveCategory(idx, -1));

    const downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "btn btn-secondary btn-sm";
    downBtn.textContent = "↓";
    downBtn.title = "تحريك لأسفل";
    downBtn.disabled = idx === state.categories.length - 1;
    downBtn.addEventListener("click", () => moveCategory(idx, 1));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-ghost-danger btn-sm";
    delBtn.textContent = "حذف";
    delBtn.addEventListener("click", () => handleDeleteCategory(cat));

    actions.append(upBtn, downBtn, delBtn);
    li.append(info, actions);
    adminCategoriesListEl.appendChild(li);
  });
}

function activateTab(tabName) {
  adminTabs.forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  Object.entries(tabPanels).forEach(([key, el]) => {
    el.hidden = key !== tabName;
  });
}

// Actions
async function handleProductSubmit(e) {
  e.preventDefault();
  if (state.busy) return;
  if (!state.connected) {
    showToast("اربط المفتاح السري (GitHub Token) فوق الأول عشان تنشر التعديلات.", "error", 5000);
    return;
  }

  const name = productNameInput.value.trim();
  const priceNum = Number(productPriceInput.value);
  const category = productCategorySelect.value.trim();

  if (!name) {
    showToast("اكتب اسم المنتج الأول.", "error");
    productNameInput.focus();
    return;
  }
  if (!Number.isFinite(priceNum) || priceNum < 0 || productPriceInput.value.trim() === "") {
    showToast("اكتب سعر صحيح بالجنيه.", "error");
    productPriceInput.focus();
    return;
  }

  try {
    setBusy(true, "جاري الحفظ...");

    // Always pull latest products.json to avoid stale SHA conflicts
    const prodFile = await getRepoFile("products.json");
    const freshProducts = JSON.parse(prodFile.content);
    const productsArr = Array.isArray(freshProducts) ? freshProducts : [];

    let existingProduct = null;
    if (state.editingId !== null) {
      existingProduct = productsArr.find((p) => p.id === state.editingId) || null;
    }

    let imagePath = existingProduct ? String(existingProduct.image || "") : "";

    // Upload new resized image if user selected one
    if (state.pendingImageDataUrl) {
      setBusy(true, "جاري رفع الصورة...");
      imagePath = `images/item-${Date.now()}.jpg`;
      await putRepoFile(
        imagePath,
        dataUrlToBase64(state.pendingImageDataUrl),
        `Add product image: ${imagePath}`
      );
    } else if (state.pendingImageRemoved) {
      imagePath = "";
    }

    setBusy(true, "جاري تحديث المتجر...");
    const price = Number.isInteger(priceNum) ? priceNum : Number(priceNum.toFixed(2));

    let commitMessage;
    if (existingProduct) {
      existingProduct.name = name;
      existingProduct.price = price;
      existingProduct.image = imagePath;
      existingProduct.category = category;
      commitMessage = `Update product: ${name}`;
    } else {
      const nextId = productsArr.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1;
      productsArr.push({ id: nextId, name, price, image: imagePath, category });
      commitMessage = `Add product: ${name}`;
    }

    const updatedJson = JSON.stringify(productsArr, null, 2) + "\n";
    await putRepoFile("products.json", utf8ToBase64(updatedJson), commitMessage, prodFile.sha);

    state.products = productsArr;
    resetProductForm();
    renderProductsList();
    renderCategoriesList();
    showToast("تم الحفظ والنشر بنجاح! التعديل هيظهر في المتجر خلال دقيقة.", "success", 5500);
  } catch (err) {
    console.error(err);
    showToast(err.message || "حصل خطأ أثناء الحفظ.", "error", 6000);
  } finally {
    setBusy(false);
  }
}

async function handleDeleteProduct(product) {
  if (!state.connected) {
    showToast("اربط المفتاح السري الأول عشان تقدر تحذف منتجات.", "error");
    return;
  }
  const confirmed = window.confirm(`متأكد إنك عايز تحذف «${product.name}» من المتجر؟`);
  if (!confirmed) return;

  try {
    showToast("جاري حذف المنتج...", "info", 0);
    const prodFile = await getRepoFile("products.json");
    const freshProducts = JSON.parse(prodFile.content);
    const updatedProducts = freshProducts.filter((p) => p.id !== product.id);
    const updatedJson = JSON.stringify(updatedProducts, null, 2) + "\n";

    await putRepoFile(
      "products.json",
      utf8ToBase64(updatedJson),
      `Delete product: ${product.name}`,
      prodFile.sha
    );

    // Clean up orphaned image file safely if unused by any other product
    const imgPath = String(product.image || "").trim();
    const stillUsed = updatedProducts.some((p) => String(p.image || "").trim() === imgPath);
    if (imgPath && imgPath.startsWith("images/") && !stillUsed) {
      try {
        const imgFile = await getRepoFile(imgPath);
        await deleteRepoFile(imgPath, `Remove unused image: ${imgPath}`, imgFile.sha);
      } catch {
        // Ignore if image file was already absent
      }
    }

    state.products = updatedProducts;
    if (state.editingId === product.id) resetProductForm();
    renderProductsList();
    renderCategoriesList();
    showToast("تم حذف المنتج وتحديث المتجر بنجاح.", "success", 4500);
  } catch (err) {
    console.error(err);
    showToast(err.message || "فشل حذف المنتج.", "error", 6000);
  }
}

async function saveCategories(newCategories, commitMessage) {
  const catFile = await getRepoFile("categories.json");
  const updatedJson = JSON.stringify(newCategories, null, 2) + "\n";
  await putRepoFile("categories.json", utf8ToBase64(updatedJson), commitMessage, catFile.sha);
  state.categories = newCategories;
  renderCategorySelect();
  renderCategoriesList();
}

async function handleAddCategory(e) {
  e.preventDefault();
  if (!state.connected) {
    showToast("اربط المفتاح السري الأول عشان تضيف أقسام.", "error");
    return;
  }
  const newCat = newCategoryInput.value.trim();
  if (!newCat) return;
  if (state.categories.includes(newCat)) {
    showToast("القسم ده موجود بالفعل.", "error");
    return;
  }

  try {
    showToast("جاري إضافة القسم...", "info", 0);
    const updated = [...state.categories, newCat];
    await saveCategories(updated, `Add category: ${newCat}`);
    newCategoryInput.value = "";
    showToast("تم إضافة القسم ونشره! هيظهر في المتجر خلال دقيقة.", "success", 4500);
  } catch (err) {
    console.error(err);
    showToast(err.message || "فشل إضافة القسم.", "error", 5500);
  }
}

async function handleDeleteCategory(cat) {
  if (!state.connected) {
    showToast("اربط المفتاح السري الأول عشان تحذف أقسام.", "error");
    return;
  }
  const confirmed = window.confirm(
    `متأكد إنك عايز تحذف قسم «${cat}»؟\nالمنتجات اللي جواه مش هتتمسح، هتفضل ظاهرة في تاب «الكل».`
  );
  if (!confirmed) return;

  try {
    showToast("جاري حذف القسم...", "info", 0);
    const updated = state.categories.filter((c) => c !== cat);
    await saveCategories(updated, `Delete category: ${cat}`);
    showToast("تم حذف القسم بنجاح.", "success", 4500);
  } catch (err) {
    console.error(err);
    showToast(err.message || "فشل حذف القسم.", "error", 5500);
  }
}

async function moveCategory(idx, dir) {
  if (!state.connected) {
    showToast("اربط المفتاح السري الأول عشان ترتب الأقسام.", "error");
    return;
  }
  const target = idx + dir;
  if (target < 0 || target >= state.categories.length) return;
  const updated = [...state.categories];
  [updated[idx], updated[target]] = [updated[target], updated[idx]];
  try {
    showToast("جاري حفظ ترتيب الأقسام...", "info", 0);
    await saveCategories(updated, "Reorder categories");
    showToast("تم حفظ الترتيب الجديد.", "success", 3500);
  } catch (err) {
    console.error(err);
    showToast(err.message || "فشل تحديث الترتيب.", "error", 5500);
  }
}

async function handleSaveWhatsapp(e) {
  e.preventDefault();
  if (!state.connected) {
    showToast("اربط المفتاح السري الأول عشان تعدّل رقم الواتساب.", "error");
    return;
  }

  const newNumber = whatsappNumberInput.value.trim();
  if (newNumber && !/^\+?\d[\d\s-]{6,}$/.test(newNumber)) {
    showToast("اكتب رقم واتساب صحيح بكود الدولة (مثال: +201044976724).", "error");
    return;
  }

  try {
    setBusy(true);
    showToast("جاري تحديث رقم الواتساب...", "info", 0);
    const scriptFile = await getRepoFile("script.js");
    const updatedScript = updateWhatsappInScript(scriptFile.content, newNumber);
    await putRepoFile("script.js", utf8ToBase64(updatedScript), "Update WhatsApp number", scriptFile.sha);
    state.whatsappNumber = newNumber;
    showToast("تم تحديث رقم الواتساب! (وهيفضل مخفي عن الصفحة للزوار).", "success", 5000);
  } catch (err) {
    console.error(err);
    showToast(err.message || "فشل تحديث رقم الواتساب.", "error", 5500);
  } finally {
    setBusy(false);
  }
}

// Event Listeners
toggleTokenVisBtn.addEventListener("click", () => {
  ghTokenInput.type = ghTokenInput.type === "password" ? "text" : "password";
});

saveTokenBtn.addEventListener("click", async () => {
  const token = ghTokenInput.value.trim();
  const repo = ghRepoInput.value.trim();
  const branch = ghBranchInput.value.trim();
  try {
    saveTokenBtn.disabled = true;
    saveTokenBtn.textContent = "جاري التجربة...";
    await verifyAndConnect(token, repo, branch);
    ghTokenInput.value = "";
    showToast("اتصل بنجاح! تقدر تضيف وتعدّل منتجاتك براحتك دلوقتي.", "success", 4500);
  } catch (err) {
    console.error(err);
    showToast(err.message || "فشل الاتصال بـ GitHub.", "error", 6000);
  } finally {
    saveTokenBtn.disabled = false;
    saveTokenBtn.textContent = "حفظ وتجربة الاتصال";
  }
});

refreshDataBtn.addEventListener("click", async () => {
  showToast("جاري تحديث البيانات...", "info", 0);
  await loadData();
  showToast("تم تحديث البيانات بنجاح.", "success", 2500);
});

logoutTokenBtn.addEventListener("click", () => {
  const ok = window.confirm("متأكد إنك عايز تمسح المفتاح السري من الجهاز ده؟");
  if (!ok) return;
  localStorage.removeItem(STORAGE_TOKEN_KEY);
  state.token = "";
  state.connected = false;
  renderConnectionUI();
  showToast("تم مسح المفتاح من الجهاز.", "info", 3000);
});

adminTabs.forEach((btn) => {
  btn.addEventListener("click", () => activateTab(btn.dataset.tab));
});

productImageInput.addEventListener("change", async () => {
  const file = productImageInput.files && productImageInput.files[0];
  if (!file) return;
  try {
    showToast("جاري تجهيز الصورة...", "info", 0);
    const dataUrl = await resizeAndCropImageToSquare(file, 800, 0.85);
    state.pendingImageDataUrl = dataUrl;
    state.pendingImageRemoved = false;
    setImagePreview(dataUrl);
    showToast("تم تجهيز الصورة وقصها مربعة!", "success", 2500);
  } catch (err) {
    console.error(err);
    showToast(err.message || "تعذر تجهيز الصورة.", "error");
  } finally {
    productImageInput.value = "";
  }
});

clearImageBtn.addEventListener("click", () => {
  state.pendingImageDataUrl = null;
  state.pendingImageRemoved = true;
  setImagePreview(null);
});

cancelEditBtn.addEventListener("click", resetProductForm);
productForm.addEventListener("submit", handleProductSubmit);
searchProductsInput.addEventListener("input", renderProductsList);
addCategoryForm.addEventListener("submit", handleAddCategory);
whatsappForm.addEventListener("submit", handleSaveWhatsapp);

downloadJsonBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state.products, null, 2) + "\n"], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "products.json";
  a.click();
  URL.revokeObjectURL(url);
});

// Init
async function init() {
  ghRepoInput.value = state.repo;
  ghBranchInput.value = state.branch;
  renderConnectionUI();

  if (state.token) {
    try {
      await verifyAndConnect(state.token, state.repo, state.branch);
      return;
    } catch (err) {
      console.warn("Saved token check failed:", err);
      state.connected = false;
      renderConnectionUI();
      showToast("المفتاح المحفوظ محتاج يتجدد أو فيه مشكلة اتصال.", "error", 5000);
    }
  }
  await loadData();
}

init();
