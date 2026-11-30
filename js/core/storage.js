// ======================================
// Сохранение и загрузка: слоты, автосейв, экспорт/импорт JSON.
// ======================================

const SAVE_KEY_PREFIX = "mini_city_2_save_slot_";

const memoryStorage = {};

function storageGet(key) {
    try {
        const v = window.localStorage.getItem(key);
        if (v !== null) return v;
    } catch (e) {}
    return Object.prototype.hasOwnProperty.call(memoryStorage, key) ? memoryStorage[key] : null;
}

function storageSet(key, val) {
    memoryStorage[key] = val;
    try {
        window.localStorage.setItem(key, val);
        return true;
    } catch (e) {
        return true;
    }
}

function storageRemove(key) {
    delete memoryStorage[key];
    try {
        window.localStorage.removeItem(key);
    } catch (e) {}
}

function slotKey(slot) { return SAVE_KEY_PREFIX + (slot || 1); }

const legacySave = storageGet("mini_city_2_save_v1");

if (legacySave && !storageGet(slotKey(1))) {
    storageSet(slotKey(1), legacySave);
}

function getSaveData() {
    return {
        version: 2,
        savedAt: Date.now(),
        mapWidth, mapHeight, zoom, cameraX, cameraY,
        budget, day, cityStock,
        roads, rails, pipes, intersections, buildings, lots, parks, greens, terr, ships, oreZones
    };
}

function applySaveData(data) {
    if (!data || typeof data !== "object") return false;
    mapWidth = Number(data.mapWidth) || 128;
    mapHeight = Number(data.mapHeight) || 128;
    zoom = Number(data.zoom) || 1;
    cameraX = Number(data.cameraX) || 0;
    cameraY = Number(data.cameraY) || 0;
    budget = typeof data.budget === "number" ? data.budget : 25000;
    day = typeof data.day === "number" ? data.day : 1;
    roads = Array.isArray(data.roads) ? data.roads : [];
    rails = Array.isArray(data.rails) ? data.rails : [];
    pipes = Array.isArray(data.pipes) ? data.pipes : [];
    intersections = Array.isArray(data.intersections) ? data.intersections : [];
    buildings = Array.isArray(data.buildings) ? data.buildings : [];
    lots = Array.isArray(data.lots) ? data.lots : [];
    parks = Array.isArray(data.parks) ? data.parks : [];
    greens = Array.isArray(data.greens) ? data.greens : [];
    terr = Array.isArray(data.terr) ? data.terr : [];
    ships = Array.isArray(data.ships) ? data.ships : [];
    oreZones = Array.isArray(data.oreZones) ? data.oreZones : [];
    if (data.cityStock && typeof data.cityStock === "object") {
        cityStock = { ...cityStock, ...data.cityStock };
    }
    roadSig = "";
    statsSig = -1;
    const w = canvas.clientWidth || 390;
    const h = canvas.clientHeight || 600;
    minZoom = Math.min(0.35, 0.9 * Math.min(w, h) / (mapWidth * CELL));
    menu.classList.add("hidden");
    saveModal.classList.add("hidden");
    updateSimBar();
    resize();
    return true;
}

function updateSlotLabels() {
    for (let s = 1; s <= 3; s++) {
        let label = "Слот " + s + ": пусто";
        const raw = storageGet(slotKey(s));
        if (raw) {
            try {
                const d = JSON.parse(raw);
                const sz = (d.mapWidth || "?") + "×" + (d.mapHeight || "?");
                const dy = d.day || 1;
                const bCount = Array.isArray(d.buildings) ? d.buildings.length : 0;
                label = "Слот " + s + " · " + sz + " · Д." + dy + " · Зд:" + bCount;
            } catch (e) {}
        }
        const mBtn = document.querySelector('.menu-slot-btn[data-slot="' + s + '"]');
        if (mBtn) mBtn.textContent = label;
        const modalInfo = document.getElementById("slotInfo" + s);
        if (modalInfo) modalInfo.textContent = label;
    }
}

function saveCity(slot) {
    const s = slot || 1;
    try {
        const payload = JSON.stringify(getSaveData());
        storageSet(slotKey(s), payload);
        updateSlotLabels();
        showToast("Сохранено в Слот " + s);
    } catch (e) {
        showToast("Ошибка сохранения");
    }
}

function loadCity(slot) {
    const s = slot || 1;
    const raw = storageGet(slotKey(s));
    if (!raw) {
        showToast("Слот " + s + " пуст");
        return;
    }
    try {
        const parsed = JSON.parse(raw);
        if (applySaveData(parsed)) {
            showToast("Загружен Слот " + s);
        } else {
            showToast("Повреждённое сохранение");
        }
    } catch (e) {
        showToast("Ошибка чтения сохранения");
    }
}

function deleteCitySave(slot) {
    const s = slot || 1;
    if (!storageGet(slotKey(s))) {
        showToast("Слот " + s + " уже пуст");
        return;
    }
    if (!confirm("Удалить сохранение из Слота " + s + "?")) return;
    storageRemove(slotKey(s));
    updateSlotLabels();
    showToast("Слот " + s + " удалён");
}

document.getElementById("openSaveModalBtn").onclick = () => {
    updateSlotLabels();
    saveModal.classList.remove("hidden");
};

document.getElementById("closeSaveModalBtn").onclick = () => saveModal.classList.add("hidden");

saveModal.addEventListener("click", e => {
    if (e.target === saveModal) saveModal.classList.add("hidden");
});

document.querySelectorAll(".menu-slot-btn").forEach(btn => {
    btn.addEventListener("click", () => loadCity(Number(btn.dataset.slot)));
});

document.querySelectorAll("[data-del-slot]").forEach(btn => {
    btn.addEventListener("click", () => deleteCitySave(Number(btn.dataset.delSlot)));
});

updateSlotLabels();

document.getElementById("exportBtn").onclick = () => {
    const blob = new Blob([JSON.stringify(getSaveData(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "mini-city-day-" + day + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
    showToast("Экспортировано в JSON");
};

const importFileInput = document.getElementById("importFile");

document.getElementById("importBtn").onclick = () => importFileInput.click();

importFileInput.onchange = e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            if (applySaveData(JSON.parse(reader.result))) showToast("Импортировано из JSON");
            else showToast("Неверный формат файла");
        } catch {
            showToast("Ошибка чтения JSON");
        }
    };
    reader.readAsText(file);
    importFileInput.value = "";
};

document.querySelectorAll('[data-save-slot]').forEach(b => b.addEventListener('click', () => saveCity(Number(b.dataset.saveSlot))));
document.querySelectorAll('[data-load-slot]').forEach(b => b.addEventListener('click', () => loadCity(Number(b.dataset.loadSlot))));
document.querySelectorAll('[data-clear-slot]').forEach(b => b.addEventListener('click', () => deleteCitySave(Number(b.dataset.clearSlot))));

window.storageGet = storageGet;
window.storageSet = storageSet;
window.storageRemove = storageRemove;
window.slotKey = slotKey;
window.getSaveData = getSaveData;
window.applySaveData = applySaveData;
window.updateSlotLabels = updateSlotLabels;
window.saveCity = saveCity;
window.loadCity = loadCity;
window.deleteCitySave = deleteCitySave;
export { storageGet, storageSet, storageRemove, slotKey, getSaveData, applySaveData, updateSlotLabels, saveCity, loadCity, deleteCitySave };
