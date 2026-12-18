const STORAGE_KEYS = { data: "PricesData", index: "PricesIndex" };
const EXPORT_FILE_NAME = "precios-tienda.txt";

const elements = {
    askView: document.getElementById("askView"),
    finishView: document.getElementById("finishView"),
    productBlock: document.getElementById("productBlock"),
    productName: document.getElementById("productName"),
    productOptions: document.getElementById("productOptions"),
    priceInput: document.getElementById("priceInput"),
    prevButton: document.getElementById("prevButton"),
    nextButton: document.getElementById("nextButton"),
    progressText: document.getElementById("progressText"),
    positionText: document.getElementById("positionText"),
    progressBar: document.getElementById("progressBar"),
    finishText: document.getElementById("finishText"),
    reviewButton: document.getElementById("reviewButton"),
    backButton: document.getElementById("backButton"),
    finishShareButton: document.getElementById("finishShareButton"),
    shareToggle: document.getElementById("shareToggle"),
    sharePanel: document.getElementById("sharePanel"),
    shareButton: document.getElementById("shareButton"),
    copyButton: document.getElementById("copyButton"),
    downloadButton: document.getElementById("downloadButton"),
    shareStatus: document.getElementById("shareStatus")
};

const readJson = (key) => {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch (error) {
        return null;
    }
};

const formatPrice = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

const parsePrice = (text) => Number(String(text).replace(/\D/g, "")) || 0;

const loadProducts = () => {
    const defaults = DEFAULT_PRODUCTS.map((product) => ({
        name: product.name,
        price: product.price,
        type: product.type,
        unit: product.unit,
        options: product.options,
        needsPrice: product.price === 0 && product.type !== 2
    }));

    const saved = readJson(STORAGE_KEYS.data);
    if (!Array.isArray(saved)) return defaults;

    const savedByName = new Map(saved.map((product) => [product.name, product]));
    return defaults.map((product) => {
        const savedProduct = savedByName.get(product.name);
        if (savedProduct && product.needsPrice && savedProduct.price > 0)
            return { ...product, price: savedProduct.price };
        return product;
    });
};

const products = loadProducts();
let index = 0;

const saveProducts = () => localStorage.setItem(STORAGE_KEYS.data, JSON.stringify(products));
const saveIndex = () => localStorage.setItem(STORAGE_KEYS.index, String(index));

const findNext = (from) => {
    for (let i = from + 1; i < products.length; i++)
        if (products[i].needsPrice) return i;
    return -1;
};

const findPrevious = (from) => {
    for (let i = from - 1; i >= 0; i--)
        if (products[i].needsPrice) return i;
    return -1;
};

const findFirstPending = (from) => {
    for (let i = from; i < products.length; i++)
        if (products[i].needsPrice && products[i].price === 0) return i;
    return -1;
};

const countPending = () =>
    products.filter((product) => product.needsPrice && product.price === 0).length;

const resolveStartIndex = () => {
    const stored = localStorage.getItem(STORAGE_KEYS.index);
    const savedIndex = stored === null ? NaN : Number(stored);

    if (Number.isInteger(savedIndex) && savedIndex >= 0 && savedIndex < products.length) {
        if (products[savedIndex].needsPrice) return savedIndex;
        const next = findNext(savedIndex);
        return next === -1 ? findPrevious(savedIndex) : next;
    }

    const firstPending = findFirstPending(0);
    return firstPending === -1 ? findNext(-1) : firstPending;
};

const updateProgress = () => {
    const total = products.filter((product) => product.needsPrice).length;
    const done = total - countPending();
    elements.progressText.textContent = `Van ${done} de ${total} precios`;
    elements.positionText.textContent = `Producto ${index + 1} de ${products.length}`;
    elements.progressBar.style.width = total ? `${(done / total) * 100}%` : "0";
};

const showProduct = () => {
    const product = products[index];

    elements.productName.textContent = product.name;
    elements.productOptions.textContent = product.options.length
        ? `Vale igual para: ${product.options.join(", ")}`
        : "";
    elements.priceInput.value = product.price > 0 ? formatPrice(product.price) : "";

    elements.prevButton.disabled = findPrevious(index) === -1;
    elements.nextButton.innerHTML = findNext(index) === -1 ? "Terminar &check;" : "Siguiente &rarr;";

    elements.productBlock.style.animation = "none";
    void elements.productBlock.offsetWidth;
    elements.productBlock.style.animation = "";

    updateProgress();
    elements.askView.hidden = false;
    elements.finishView.hidden = true;
    elements.priceInput.focus();
};

const showFinish = () => {
    const pending = countPending();
    elements.finishText.textContent = pending === 0
        ? "Ya se recorrieron todos los productos. Ahora puede enviar los precios."
        : `Ya se recorrieron los productos, pero ${pending === 1 ? "falta 1 precio" : `faltan ${pending} precios`} por escribir. Los puede revisar o enviar lo que ya hay.`;
    elements.reviewButton.hidden = pending === 0;
    elements.askView.hidden = true;
    elements.finishView.hidden = false;
};

const storeCurrentPrice = () => {
    products[index].price = parsePrice(elements.priceInput.value);
    saveProducts();
    updateProgress();
};

const goTo = (target) => {
    index = target;
    saveIndex();
    showProduct();
};

const goNext = () => {
    storeCurrentPrice();
    const next = findNext(index);
    if (next === -1) showFinish();
    else goTo(next);
};

const goPrevious = () => {
    const previous = findPrevious(index);
    if (previous === -1) return;
    storeCurrentPrice();
    goTo(previous);
};

const goToFirstPending = () => {
    const pending = findFirstPending(0);
    if (pending !== -1) goTo(pending);
};

const buildExportText = () => {
    const lines = products.map((product) => {
        const unit = product.unit ? `, ${JSON.stringify(product.unit)}` : "";
        return `    new Product(${JSON.stringify(product.name)}, ${product.price}, ${product.type}, ${JSON.stringify(product.options)}${unit})`;
    });
    return `this.products = [\n${lines.join(",\n")}\n];\n`;
};

const buildExportFile = () =>
    new File([buildExportText()], EXPORT_FILE_NAME, { type: "text/plain" });

const setShareStatus = (message) => {
    elements.shareStatus.textContent = message;
};

const downloadExport = () => {
    const url = URL.createObjectURL(buildExportFile());
    const link = document.createElement("a");
    link.href = url;
    link.download = EXPORT_FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setShareStatus("Listo, el archivo se descargó.");
};

const canShareFile = () =>
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [buildExportFile()] });

const shareExport = async () => {
    if (!canShareFile()) {
        downloadExport();
        return;
    }
    try {
        await navigator.share({ files: [buildExportFile()], title: "Precios de la tienda" });
        setShareStatus("Listo, los precios se enviaron.");
    } catch (error) {
        if (error.name !== "AbortError") downloadExport();
    }
};

const copyExport = async () => {
    const text = buildExportText();
    try {
        await navigator.clipboard.writeText(text);
    } catch (error) {
        const area = document.createElement("textarea");
        area.value = text;
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
    }
    setShareStatus("Listo, los precios quedaron copiados.");
};

elements.priceInput.addEventListener("input", () => {
    const digits = elements.priceInput.value.replace(/\D/g, "");
    elements.priceInput.value = digits ? formatPrice(Number(digits)) : "";
    storeCurrentPrice();
});

elements.priceInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        goNext();
    }
});

elements.nextButton.addEventListener("click", goNext);
elements.prevButton.addEventListener("click", goPrevious);
elements.reviewButton.addEventListener("click", goToFirstPending);
elements.backButton.addEventListener("click", () => showProduct());
elements.finishShareButton.addEventListener("click", shareExport);
elements.shareButton.addEventListener("click", shareExport);
elements.copyButton.addEventListener("click", copyExport);
elements.downloadButton.addEventListener("click", downloadExport);

elements.shareToggle.addEventListener("click", () => {
    elements.sharePanel.hidden = !elements.sharePanel.hidden;
    setShareStatus("");
});

elements.shareButton.hidden = !canShareFile();

index = resolveStartIndex();
if (index === -1) {
    index = 0;
    showFinish();
} else {
    saveIndex();
    showProduct();
}
