// ======================================
// Интерфейс: панели инструментов, меню, календарь, рынок, сводка, скорость.
// ======================================

function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2000);
}

function renderMarketModal() {
    const listEl = document.getElementById("marketList");
    const sumEl = document.getElementById("marketSummaryLine");
    if (!listEl || !sumEl) return;

    sumEl.textContent = "Склады: сырьё " + Math.round(totalRawStock()) + " · слитки " + Math.round(totalIngotStock()) + " · Продано всего: $" + Math.round(totalMarketSales).toLocaleString("ru-RU");
    listEl.innerHTML = "";

    Object.entries(ORE_TYPES).forEach(([oreId, info]) => {
        const rawQty = Math.floor(cityStock[oreId] || 0);
        const ingotQty = Math.floor(cityStock[oreId + "_ingot"] || 0);
        const refCfg = Object.values(RESOURCE_BUILDINGS).find(c => c.resCat === "refine" && c.oreType === oreId);
        const peakGross = info.ingotPrice * (refCfg ? refCfg.maxPerDay : 10);
        const peakCost = info.rawPrice * 1.2 * (refCfg ? refCfg.maxPerDay : 10) + (refCfg ? refCfg.upkeep : 0);
        const marginPct = Math.round(((peakGross - peakCost) / Math.max(1, peakGross)) * 100);

        const card = document.createElement("div");
        card.className = "market-item";
        card.innerHTML = `
            <div class="market-item-top">
                <span style="color:${info.stroke}">${info.name}</span>
                <span>Сырьё: <b>${rawQty}</b> ($${info.rawPrice}/ед) · Слитки: <b>${ingotQty}</b> ($${info.ingotPrice}/ед)</span>
            </div>
            <div class="market-item-sub">
                <span>${info.ingotName} · Маржа завода при пике: ~${Math.max(0, Math.min(15, marginPct))}%</span>
                <span>Завод/д: -$${refCfg ? refCfg.upkeep : 0}</span>
            </div>
            <div class="market-item-actions" data-ore="${oreId}"></div>
        `;

        const actions = card.querySelector(".market-item-actions");

        const mkBtn = (label, disabled, onClick) => {
            const btn = document.createElement("button");
            btn.textContent = label;
            btn.disabled = disabled;
            if (disabled) btn.style.opacity = "0.45";
            btn.onclick = () => {
                selectedOreType = oreId;
                onClick();
            };
            return btn;
        };

        actions.appendChild(mkBtn("Прод. сырьё 10 ($" + (info.rawPrice * 10) + ")", rawQty < 10, () => sellMarketResource("raw", 10)));
        actions.appendChild(mkBtn("Всё сырьё (" + rawQty + ")", rawQty <= 0, () => sellMarketResource("raw", "all")));
        actions.appendChild(mkBtn("Прод. слитки 5 ($" + (info.ingotPrice * 5) + ")", ingotQty < 5, () => sellMarketResource("ingot", 5)));
        actions.appendChild(mkBtn("Все слитки (" + ingotQty + ")", ingotQty <= 0, () => sellMarketResource("ingot", "all")));

        listEl.appendChild(card);
    });
}

function drawNeeds(r, b) {
    const bt = buildingTypes[b.type];
    if (!bt || bt.util || bt.srv || zoom < 0.6) return;
    const s = cityStats();
    const cols = ["#ffd23f", "#4aa3ff", "#b5835a", "#c77dff"];
    let k = 0;
    for (let i = 0; i < 4; i++) {
        if (s.have[i] >= s.need[i]) continue;
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.arc(r.x0 + 2.5 + k * 4.5, r.y0 - 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
        k++;
    }
}

function isCityInspectionActive() {
    return Boolean(window.cityInspectMode) || activeFilter === "inspect";
}

function getTopBarsBottomY() {
    let maxBottom = 0;
    const ids = [
        "hdr", "topBar", "topHud", "simBar", "speedBar",
        "filterbar", "roadbar", "railbar", "utilbar", "srvbar",
        "terrbar", "parkbar", "portbar", "resbar", "buildbar"
    ];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el || el.classList.contains("hidden")) return;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") return;
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.bottom < window.innerHeight * 0.65) {
            if (rect.bottom > maxBottom) maxBottom = rect.bottom;
        }
    });
    return maxBottom > 0 ? Math.round(maxBottom + 8) : 8;
}

function drawHud() {
    if (!hudVisible) return;
    const s = cityStats();
    const detailed = isCityInspectionActive();
    const topY = getTopBarsBottomY();

    const rows = [
        ["Жителей: " + s.pop, "#eceef2"],
        ["Раб. мест: " + s.jobs, "#e2c778"]
    ];

    if (detailed) {
        const names = ["Свет", "Вода", "Мусор", "Уют"];
        const wNet = (activeFilter === "water" || activeFilter === "pipes") ? computeWaterNetwork() : null;
        rows.push(
            ["Скорая: " + s.srvHave.med + "/" + s.srvNeed.med, s.srvHave.med >= s.srvNeed.med ? "#7ac789" : "#e07a7a"],
            ["Пожарн.: " + s.srvHave.fire + "/" + s.srvNeed.fire, s.srvHave.fire >= s.srvNeed.fire ? "#7ac789" : "#e07a7a"],
            ["Милиция: " + s.srvHave.police + "/" + s.srvNeed.police, s.srvHave.police >= s.srvNeed.police ? "#7ac789" : "#e07a7a"],
            ["Сырьё скл.: " + Math.round(totalRawStock()) + " · Слитки: " + Math.round(totalIngotStock()), "#d8c38a"],
            ["Выручка рынка: $" + Math.round(totalMarketSales), "#8cc8ff"]
        );
        if (wNet) {
            rows.splice(2, 0, [
                "Водопровод: зд. " + wNet.suppliedBuildings.size + "/" + buildings.length + " · труб " + wNet.connectedPipes.size + "/" + pipes.length,
                wNet.connectedPipes.size > 0 ? "#7ac789" : "#e07a7a"
            ]);
        }
        names.forEach((n, i) => rows.push([
            n + ": " + s.have[i] + "/" + s.need[i],
            s.have[i] >= s.need[i] ? "#7ac789" : "#e07a7a"
        ]));
    }

    const W = detailed ? 236 : 166;
    const colW = detailed ? 108 : 142;
    const rowH = 17;
    const padX = 11;
    const placed = [];
    let col = 0, y = 0;

    ctx.save();
    ctx.font = "600 11.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";
    if (!detailed) {
        rows.forEach((r, idx) => {
            placed.push({ r, x: 0, y: idx, wide: true });
        });
        y = rows.length;
    } else {
        rows.forEach(r => {
            const wide = ctx.measureText(r[0]).width > colW - 14;
            if (wide) { if (col === 1) { col = 0; y++; } placed.push({ r, x: 0, y, wide: true }); y++; }
            else { placed.push({ r, x: col, y, wide: false }); if (col === 1) { col = 0; y++; } else col = 1; }
        });
        if (col === 1) y++;
    }

    const H = y * rowH + 26;
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "rgba(18, 19, 23, 0.84)";
    ctx.strokeStyle = "rgba(110, 118, 132, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(8, topY, W, H, 10); else ctx.rect(8, topY, W, H);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "800 9.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";
    ctx.fillStyle = "#7e8594";
    ctx.fillText(detailed ? "ОСМОТР ГОРОДА" : "ЛЮДИ И МЕСТА", 8 + padX, topY + 12);

    ctx.font = "600 11.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";
    placed.forEach(p => {
        const py = topY + 28 + p.y * rowH;
        const px = 8 + padX + p.x * colW;
        ctx.fillStyle = p.r[1];
        ctx.beginPath();
        ctx.arc(px + 2, py, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText(p.r[0], px + 10, py);
    });
    ctx.restore();
}

function layoutTopToolbars() {
    const subBars = [
        "filterbar", "roadbar", "railbar", "utilbar", "srvbar",
        "terrbar", "parkbar", "portbar", "resbar", "buildbar"
    ];

    // Приводим все панели к нормальному блочному/flex-потоку без наслоения и обрезки
    subBars.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.style.position = "relative";
        el.style.top = "auto";
        el.style.left = "auto";
        el.style.right = "auto";
        el.style.bottom = "auto";
        el.style.transform = "none";
        el.style.zIndex = "20";
        el.style.display = el.classList.contains("hidden") ? "none" : "flex";
        el.style.flexWrap = "wrap";
        el.style.alignItems = "center";
        el.style.gap = "5px";
        el.style.maxWidth = "100%";
        el.style.boxSizing = "border-box";
        el.style.overflow = "visible";
        el.style.height = "auto";
        el.style.maxHeight = "none";
        el.style.marginTop = "4px";
    });

    // Если видимые верхние панели находятся в одном контейнере, сдвигаем последующие ниже предыдущих
    subBars.forEach(id => {
        const el = document.getElementById(id);
        if (!el || el.classList.contains("hidden")) return;
        const parent = el.parentElement;
        if (!parent) return;
        parent.style.overflow = "visible";
        parent.style.height = "auto";
        parent.style.maxHeight = "none";

        let prevBottom = 0;
        Array.from(parent.children).forEach(child => {
            if (child === el) return;
            if (child.classList && child.classList.contains("hidden")) return;
            const cs = getComputedStyle(child);
            if (cs.display === "none" || cs.visibility === "hidden") return;
            const r = child.getBoundingClientRect();
            if (r.height > 0 && r.bottom > prevBottom && r.bottom < window.innerHeight * 0.65) {
                prevBottom = r.bottom;
            }
        });

        const curRect = el.getBoundingClientRect();
        if (prevBottom > 0 && curRect.top < prevBottom + 4) {
            const delta = Math.ceil(prevBottom + 4 - curRect.top);
            el.style.marginTop = (parseFloat(el.style.marginTop) || 4) + delta + "px";
        }
    });
}

function renderCalendarModal() {
    const gridEl = document.getElementById("calGrid");
    const titleEl = document.getElementById("calMonthTitle");
    const sumEl = document.getElementById("calendarSummaryBox");
    if (!gridEl || !titleEl || !sumEl) return;

    const cur = getCalendarDate(day);
    if (calViewSyncedToDay !== day) {
        calViewYear = cur.year;
        calViewMonthIdx = cur.monthIdx;
        calViewSyncedToDay = day;
    }

    const mInfo = GAME_MONTHS[calViewMonthIdx] || GAME_MONTHS[0];
    titleEl.textContent = mInfo.name + " · Год " + calViewYear + " (" + mInfo.season + ")";

    const u = typeof window.getUnifiedDailyBalance === "function" ? window.getUnifiedDailyBalance() : null;
    const s = u ? u.s : cityStats();
    const net = u ? u.net : ((s.tax - s.upkeep) + (lastResourceEconomics.netResDelta || 0));
    sumEl.innerHTML = `
        <div><b>Сегодня:</b> ${cur.weekday}, ${cur.dayOfMonth} ${cur.monthName} · Год ${cur.year} (${cur.season})</div>
        <div><b>Прошло дней:</b> ${cur.totalDays} дн. · <b>Баланс/д:</b> <span style="color:${net >= 0 ? "#7ac789" : "#e07a7a"}">${net >= 0 ? "+" : ""}$${net}</span></div>
    `;

    gridEl.innerHTML = "";
    const startWd = getMonthStartWeekdayIdx(calViewYear, calViewMonthIdx);
    for (let i = 0; i < startWd; i++) {
        const emptyCell = document.createElement("div");
        emptyCell.className = "cal-day-cell empty";
        gridEl.appendChild(emptyCell);
    }

    for (let d = 1; d <= mInfo.days; d++) {
        const wdIdx = (startWd + d - 1) % 7;
        const isToday = (calViewYear === cur.year && calViewMonthIdx === cur.monthIdx && d === cur.dayOfMonth);
        const isPast = (calViewYear < cur.year) ||
            (calViewYear === cur.year && calViewMonthIdx < cur.monthIdx) ||
            (calViewYear === cur.year && calViewMonthIdx === cur.monthIdx && d < cur.dayOfMonth);

        const cell = document.createElement("div");
        cell.className = "cal-day-cell" + (isToday ? " today" : (isPast ? " past" : ""));
        const note = getSpecialDayNote(d, calViewMonthIdx, wdIdx);
        cell.innerHTML = `
            <span class="cal-day-num">${d}</span>
            <span class="cal-day-tag">${isToday ? "Сегодня" : note}</span>
        `;
        gridEl.appendChild(cell);
    }
}

function updateSimBar() {
    const u = typeof window.getUnifiedDailyBalance === "function"
        ? window.getUnifiedDailyBalance()
        : null;
    const s = u ? u.s : cityStats();
    const net = u
        ? u.net
        : ((s.tax - s.upkeep) + (lastResourceEconomics.netResDelta || 0));

    const mEl = document.getElementById("hudMoney");
    const iEl = document.getElementById("hudIncome");
    const wEl = document.getElementById("hudWorldTrade");
    const dEl = document.getElementById("hudDay");
    const hEl = document.getElementById("hdrMapSize");
    if (mEl) mEl.textContent = "$" + Math.round(budget).toLocaleString("ru-RU");
    if (iEl) {
        iEl.textContent = (net >= 0 ? "+" : "") + "$" + net + "/д";
        iEl.style.color = net >= 0 ? "#7ac789" : "#e07a7a";
    }
    if (wEl) {
        wEl.textContent = "Скл: " + Math.round(totalRawStock()) + "/" + Math.round(totalIngotStock()) + " · Рын $" + Math.round(totalMarketSales);
        wEl.style.color = "#8cc8ff";
    }
    if (dEl) {
        const dt = getCalendarDate(day);
        dEl.textContent = "📅 " + dt.dayOfMonth + " " + dt.monthShort + " Г" + dt.year + " · Д." + dt.totalDays;
    }
    if (hEl) hEl.textContent = mapWidth + "×" + mapHeight;
    layoutTopToolbars();
}

// ======================================
// 10. ВЫБОР ИНСТРУМЕНТА
// ======================================

document.querySelectorAll("[data-tool]").forEach(button => {
    button.addEventListener("click", () => {
        selectedTool = button.dataset.tool;
        const barOf = { road: "roadbar", rail: "railbar", utility: "utilbar", services: "srvbar", terrain: "terrbar",
                        park: "parkbar", port: "portbar", resources: "resbar", res: "buildbar", com: "buildbar", ind: "buildbar" };
        ["roadbar", "railbar", "utilbar", "srvbar", "terrbar", "parkbar", "portbar", "resbar", "buildbar"].forEach(id => {
            document.getElementById(id).classList.toggle("hidden", barOf[selectedTool] !== id);
        });
        if (selectedTool === "resources") {
            fillResBar();
            selectedBuilding = selectedResItem;
        }
        if (selectedTool === "rail") {
            fillRailBar();
            if (railMode !== "track") {
                selectedBuilding = railMode;
            }
        }
        if (selectedTool === "utility" && !buildingTypes[selectedBuilding].util) {
            selectActive("utilbar", "pow_s");
        }
        if (selectedTool === "services") {
            fillSrvBar();
        }
        layoutTopToolbars();
        render();
        if (["res", "com", "ind"].includes(selectedTool)) {
            buildingCat = selectedTool;
            fillBuildBar();
        }
        document.querySelectorAll("[data-tool]")
            .forEach(b => b.classList.remove("active"));
        button.classList.add("active");
        syncQuickRotate();
        layoutTopToolbars();
    });
});

// ======================================
// 15. СЕТКА, СВОДКА И ОЧИСТКА
// ======================================

document.getElementById("grid").onclick = () => {
    gridVisible = !gridVisible;
    render();
};

const hudToggleBtn = document.getElementById("hudToggleBtn");

hudToggleBtn.classList.add("active");

hudToggleBtn.onclick = () => {
    hudVisible = !hudVisible;
    hudToggleBtn.classList.toggle("active", hudVisible);
    render();
};

document.getElementById("clear").onclick = () => {
    if (!confirm("Удалить весь город?")) return;
    roads = [];
    rails = [];
    intersections = [];
    buildings = [];
    lots = [];
    parks = [];
    greens = [];
    terr = [];
    ships = [];
    pipes = [];
    oreZones = [];
    roadSig = "";
    statsSig = -1;
    updateSimBar();
    render();
};

const calendarModal = document.getElementById("calendarModal");

document.getElementById("hudDay").onclick = () => {
    calViewSyncedToDay = -1;
    renderCalendarModal();
    calendarModal.classList.remove("hidden");
};

document.getElementById("closeCalendarModalBtn").onclick = () => calendarModal.classList.add("hidden");

calendarModal.addEventListener("click", e => {
    if (e.target === calendarModal) calendarModal.classList.add("hidden");
});

document.getElementById("calPrevMonthBtn").onclick = () => {
    calViewSyncedToDay = day;
    calViewMonthIdx--;
    if (calViewMonthIdx < 0) {
        calViewMonthIdx = 11;
        calViewYear = Math.max(1, calViewYear - 1);
    }
    renderCalendarModal();
};

document.getElementById("calNextMonthBtn").onclick = () => {
    calViewSyncedToDay = day;
    calViewMonthIdx++;
    if (calViewMonthIdx > 11) {
        calViewMonthIdx = 0;
        calViewYear += 1;
    }
    renderCalendarModal();
};

document.getElementById("calJumpTodayBtn").onclick = () => {
    calViewSyncedToDay = -1;
    renderCalendarModal();
};

document.getElementById("calAdvanceDayBtn").onclick = () => {
    day += 1;
    const u = typeof window.getUnifiedDailyBalance === "function" ? window.getUnifiedDailyBalance() : null;
    const baseCityDelta = u ? (u.income - u.expense) : (cityStats().tax - cityStats().upkeep);
    budget += baseCityDelta;
    const resDelta = stepResourceEconomyDay();
    lastIncomeDelta = baseCityDelta + resDelta;
    calViewSyncedToDay = -1;
    updateSimBar();
    renderCalendarModal();
    render();
};

const marketModal = document.getElementById("marketModal");

document.getElementById("openMarketBtn").onclick = () => {
    renderMarketModal();
    marketModal.classList.remove("hidden");
};

document.getElementById("closeMarketModalBtn").onclick = () => marketModal.classList.add("hidden");

marketModal.addEventListener("click", e => {
    if (e.target === marketModal) marketModal.classList.add("hidden");
});

function setSpeed(spd, btnId) {
    simSpeed = spd;
    ["speedPause", "speed05", "speed1", "speed2", "speed3", "speed10"].forEach(id => {
        const b = document.getElementById(id);
        if (b) b.classList.toggle("active", id === btnId);
    });
}

document.getElementById("speedPause").onclick = () => setSpeed(0, "speedPause");

document.getElementById("speed05").onclick = () => setSpeed(0.5, "speed05");

document.getElementById("speed1").onclick = () => setSpeed(1, "speed1");

document.getElementById("speed2").onclick = () => setSpeed(2, "speed2");

document.getElementById("speed3").onclick = () => setSpeed(3, "speed3");

document.getElementById("speed10").onclick = () => setSpeed(10, "speed10");

updateSimBar();

const waterLevelSlider = document.getElementById("waterLevelSlider");

const roughnessSlider = document.getElementById("roughnessSlider");

const beachLevelSlider = document.getElementById("beachLevelSlider");

const worldSeedInput = document.getElementById("worldSeedInput");

const newSeedBtn = document.getElementById("newSeedBtn");

function syncWorldControls() {
    if (waterLevelSlider) {
        worldWaterLevel = Number(waterLevelSlider.value) / 100;
        const el = document.getElementById("waterLevelVal");
        if (el) el.textContent = waterLevelSlider.value + "%";
    }
    if (roughnessSlider) {
        worldRoughness = Number(roughnessSlider.value) / 100;
        const el = document.getElementById("roughnessVal");
        if (el) el.textContent = roughnessSlider.value + "%";
    }
    if (beachLevelSlider) {
        worldBeachLevel = Number(beachLevelSlider.value) / 100;
        const el = document.getElementById("beachLevelVal");
        if (el) el.textContent = beachLevelSlider.value + "%";
    }
    if (worldSeedInput) {
        worldSeed = hashSeedStr(worldSeedInput.value);
    }
    renderWorldPreview();
}

[waterLevelSlider, roughnessSlider, beachLevelSlider].forEach(sl => {
    if (sl) sl.addEventListener("input", syncWorldControls);
});

if (worldSeedInput) {
    worldSeedInput.addEventListener("input", syncWorldControls);
}

if (newSeedBtn) {
    newSeedBtn.addEventListener("click", () => {
        const rndSeed = Math.floor(100000 + Math.random() * 899999);
        if (worldSeedInput) worldSeedInput.value = String(rndSeed);
        syncWorldControls();
    });
}

document.querySelectorAll("[data-biome]").forEach(btn => {
    btn.addEventListener("click", () => {
        selectedWorldBiome = btn.dataset.biome;
        document.querySelectorAll("[data-biome]").forEach(x => x.classList.toggle("active", x === btn));
        syncWorldControls();
    });
});

const regenWorldBtn = document.getElementById("regenWorldBtn");

if (regenWorldBtn) {
    regenWorldBtn.addEventListener("click", () => {
        syncWorldControls();
        generateWorld(selectedWorldBiome);
        menu.classList.add("hidden");
        resize();
        showToast("Мир создан (Seed: " + worldSeed + ")");
    });
}

syncWorldControls();

document.querySelectorAll("[data-size]").forEach(button => {
    button.addEventListener("click", () => {
        startGame(Number(button.dataset.size));
    });
});

document.getElementById("menuBtn").onclick = () => {
    updateSlotLabels();
    menu.classList.remove("hidden");
};

// ======================================
// 17. ПАНЕЛИ ИНСТРУМЕНТОВ
// ======================================

const buildbar = document.getElementById("buildbar");

const rotateBtn = document.getElementById("rotate");

const quickRotateBtn = document.getElementById("quickRotateBtn");

function isBuildToolActive() {
    return ["res", "com", "ind", "resources", "utility", "services"].includes(selectedTool) || (selectedTool === "rail" && railMode !== "track");
}

function getRotIndex() {
    if (typeof normalizeRot === "function") return normalizeRot(buildingRotated);
    if (typeof buildingRotated === "number" && Number.isFinite(buildingRotated)) {
        return ((Math.round(buildingRotated) % 4) + 4) % 4;
    }
    return buildingRotated ? 1 : 0;
}

function applyRotationState() {
    const rotIdx = getRotIndex();
    const hasRot = rotIdx !== 0;
    const deg = rotIdx * 90;
    const setRotBtnVisual = btn => {
        if (!btn) return;
        btn.classList.toggle("active", hasRot);
        btn.dataset.rot = String(rotIdx);
        btn.title = "Повернуть (" + deg + "°)";
    };
    setRotBtnVisual(rotateBtn);
    if (typeof rotate2 !== "undefined") setRotBtnVisual(rotate2);
    if (typeof rotate3 !== "undefined") setRotBtnVisual(rotate3);
    if (typeof rotate4 !== "undefined") setRotBtnVisual(rotate4);
    if (typeof rotate5 !== "undefined") setRotBtnVisual(rotate5);
    if (quickRotateBtn) {
        quickRotateBtn.classList.toggle("hidden", !isBuildToolActive());
        setRotBtnVisual(quickRotateBtn);
    }
}

function syncQuickRotate() {
    applyRotationState();
}

if (quickRotateBtn) {
    quickRotateBtn.addEventListener("pointerdown", e => {
        e.preventDefault();
        e.stopPropagation();
        toggleBuildingRotation();
    });
}

function toggleBuildingRotation() {
    buildingRotated = (getRotIndex() + 1) % 4;
    applyRotationState();
    if (ghost) {
        updateGhost({ x: ghost.x, y: ghost.y });
        render();
    } else if (hoverWorld && isBuildToolActive()) {
        updateGhost(hoverWorld);
        render();
    }
}

rotateBtn.onclick = toggleBuildingRotation;

function fillBuildBar() {
    buildbar.querySelectorAll("[data-building]").forEach(b => b.remove());
    selectedBuilding = Object.keys(buildingTypes)
        .find(k => !buildingTypes[k].util && !buildingTypes[k].srv && buildingTypes[k].cat === buildingCat);
    Object.entries(buildingTypes).forEach(([id, t]) => {
        if (t.util || t.srv || t.cat !== buildingCat) return;
        const button = document.createElement("button");
        button.dataset.building = id;
        const capTxt = t.popCap ? (" · Жит: " + t.popCap) : (t.jobsCap ? (" · Раб: " + t.jobsCap) : "");
        button.textContent = t.name + capTxt + " ($" + t.cost + ")";
        button.style.borderLeft = "4px solid " + t.roof;
        if (id === selectedBuilding) button.classList.add("active");

        button.addEventListener("click", () => {
            selectedBuilding = id;
            buildbar.querySelectorAll("[data-building]")
                .forEach(b => b.classList.toggle("active", b === button));
        });

        buildbar.appendChild(button);
    });
    layoutTopToolbars();
}

function fillSrvBar() {
    const srvbar = document.getElementById("srvbar");
    if (!srvbar) return;
    srvbar.innerHTML = "";

    srvKinds.forEach(sk => {
        const b = document.createElement("button");
        b.textContent = sk.name;
        if (sk.id === selectedServiceKind) b.classList.add("active");
        b.addEventListener("click", () => {
            selectedServiceKind = sk.id;
            fillSrvBar();
            render();
        });
        srvbar.appendChild(b);
    });

    const sep = document.createElement("span");
    sep.className = "srv-sep";
    sep.textContent = "|";
    srvbar.appendChild(sep);

    const list = Object.entries(buildingTypes).filter(([, t]) => t.srv === selectedServiceKind);
    if (!list.some(([id]) => id === selectedBuilding) && list.length) {
        selectedBuilding = list[0][0];
    }

    list.forEach(([id, t]) => {
        const b = document.createElement("button");
        b.dataset.building = id;
        b.textContent = t.name + " · R:" + t.radius + " ($" + t.cost + ")";
        b.style.borderLeft = "4px solid " + t.roof;
        if (id === selectedBuilding) b.classList.add("active");
        b.addEventListener("click", () => {
            selectedBuilding = id;
            srvbar.querySelectorAll("[data-building]")
                .forEach(x => x.classList.toggle("active", x === b));
            render();
        });
        srvbar.appendChild(b);
    });
    layoutTopToolbars();
}

function selectActive(barId, id) {
    selectedBuilding = id;
    document.getElementById(barId).querySelectorAll("[data-building]")
        .forEach(b => b.classList.toggle("active", b.dataset.building === id));
}

const roadbar = document.getElementById("roadbar");

function fillRoadBar() {
    roadbar.innerHTML = "";
    Object.entries(roadNames).forEach(([id, name]) => {
        const b = document.createElement("button");
        b.textContent = name + " ($" + roadSettings[id].cost + ")";
        b.style.borderLeft = "4px solid " + roadSettings[id].color;
        if (roadMode === "road" && id === selectedRoad) b.classList.add("active");
        b.addEventListener("click", () => {
            roadMode = "road";
            selectedRoad = id;
            fillRoadBar();
        });
        roadbar.appendChild(b);
    });

    const sep = document.createElement("span");
    sep.className = "srv-sep";
    sep.textContent = "|";
    roadbar.appendChild(sep);

    const bParkRoad = document.createElement("button");
    bParkRoad.textContent = "Вдоль дороги";
    bParkRoad.style.borderLeft = "4px solid #525866";
    if (roadMode === "parkroad") bParkRoad.classList.add("active");
    bParkRoad.addEventListener("click", () => {
        roadMode = "parkroad";
        fillRoadBar();
    });
    roadbar.appendChild(bParkRoad);

    const bParkLot = document.createElement("button");
    bParkLot.textContent = "Парковка";
    bParkLot.style.borderLeft = "4px solid #525866";
    if (roadMode === "parklot") bParkLot.classList.add("active");
    bParkLot.addEventListener("click", () => {
        roadMode = "parklot";
        fillRoadBar();
    });
    roadbar.appendChild(bParkLot);
    layoutTopToolbars();
}

fillRoadBar();

const railbar = document.getElementById("railbar");

const rotate3 = rotateBtn.cloneNode(true);

rotate3.id = "rotate3";

rotate3.onclick = toggleBuildingRotation;

function fillRailBar() {
    railbar.innerHTML = "";
    const bTrack = document.createElement("button");
    bTrack.textContent = "Ж/Д путь ($12/сег)";
    bTrack.style.borderLeft = "4px solid #737b87";
    if (railMode === "track") bTrack.classList.add("active");
    bTrack.onclick = () => {
        railMode = "track";
        fillRailBar();
        syncQuickRotate();
    };
    railbar.appendChild(bTrack);

    ["rail_pax", "rail_cargo"].forEach(id => {
        const t = buildingTypes[id];
        if (!t) return;
        const b = document.createElement("button");
        b.textContent = t.name + " ($" + t.cost + ")";
        b.style.borderLeft = "4px solid " + t.roof;
        if (railMode === id) {
            b.classList.add("active");
            selectedBuilding = id;
        }
        b.onclick = () => {
            railMode = id;
            selectedBuilding = id;
            fillRailBar();
            syncQuickRotate();
        };
        railbar.appendChild(b);
    });

    rotate3.classList.toggle("active", buildingRotated);
    railbar.appendChild(rotate3);
    layoutTopToolbars();
}

fillRailBar();

const utilbar = document.getElementById("utilbar");

const rotate2 = rotateBtn.cloneNode(true);

rotate2.id = "rotate2";

utilbar.appendChild(rotate2);

rotate2.onclick = toggleBuildingRotation;

Object.entries(buildingTypes).forEach(([id, t]) => {
    if (!t.util) return;
    const b = document.createElement("button");
    b.dataset.building = id;
    b.textContent = t.name + " ($" + t.cost + ")";
    b.style.borderLeft = "4px solid " + t.roof;
    b.addEventListener("click", () => selectActive("utilbar", id));
    utilbar.appendChild(b);
});

const terrbar = document.getElementById("terrbar");

function buildTerrBar() {
    terrbar.innerHTML = "";
    TERR.forEach((t, i) => {
        const b = document.createElement("button");
        b.textContent = t.name;
        b.style.borderLeft = "4px solid " + t.color;
        if (i === selectedTerr) b.classList.add("active");
        b.addEventListener("click", () => {
            selectedTerr = i;
            brushRadius = t.defaultR;
            buildTerrBar();
            render();
        });
        terrbar.appendChild(b);
    });

    const wrap = document.createElement("div");
    wrap.className = "brush-wrap";
    wrap.innerHTML = `<span>Кисть: <b id="brushVal">${brushRadius}</b></span>`;
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "6";
    slider.max = "120";
    slider.step = "2";
    slider.value = String(brushRadius);
    slider.addEventListener("input", () => {
        brushRadius = Number(slider.value);
        const valEl = document.getElementById("brushVal");
        if (valEl) valEl.textContent = String(brushRadius);
        render();
    });
    wrap.appendChild(slider);
    terrbar.appendChild(wrap);
    layoutTopToolbars();
}

buildTerrBar();

const parkbar = document.getElementById("parkbar");

Object.entries(GREEN).forEach(([id, g]) => {
    const b = document.createElement("button");
    b.textContent = g.name;
    b.style.borderLeft = "4px solid " + g.lawn;
    if (id === selectedGreen) b.classList.add("active");
    b.addEventListener("click", () => {
        selectedGreen = id;
        parkbar.querySelectorAll("button")
            .forEach(x => x.classList.toggle("active", x === b));
    });
    parkbar.appendChild(b);
});

const portbar = document.getElementById("portbar");

const rotate4 = rotateBtn.cloneNode(true);

rotate4.id = "rotate4";

rotate4.onclick = toggleBuildingRotation;

Object.entries(PORT_ITEMS).forEach(([id, item]) => {
    const b = document.createElement("button");
    b.textContent = item.name + " ($" + item.cost + ")";
    if (id === selectedPortItem) b.classList.add("active");
    b.addEventListener("click", () => {
        selectedPortItem = id;
        portbar.querySelectorAll("[data-port]")
            .forEach(x => x.classList.toggle("active", x === b));
        render();
    });
    b.dataset.port = id;
    portbar.appendChild(b);
});

rotate4.classList.toggle("active", buildingRotated);

portbar.appendChild(rotate4);

const resbar = document.getElementById("resbar");

const rotate5 = rotateBtn.cloneNode(true);

rotate5.id = "rotate5";

rotate5.onclick = toggleBuildingRotation;

function fillResBar() {
    if (!resbar) return;
    resbar.innerHTML = "";

    const bZone = document.createElement("button");
    bZone.textContent = "📐 Площадь руды";
    bZone.style.borderLeft = "4px solid #e0b238";
    if (resActionMode === "zone") bZone.classList.add("active");
    bZone.onclick = () => {
        resActionMode = "zone";
        fillResBar();
        render();
    };
    resbar.appendChild(bZone);

    const bFac = document.createElement("button");
    bFac.textContent = "🏭 Добыча и НПЗ";
    bFac.style.borderLeft = "4px solid #60a5fa";
    if (resActionMode === "facility") bFac.classList.add("active");
    bFac.onclick = () => {
        resActionMode = "facility";
        selectedBuilding = selectedResItem;
        fillResBar();
        render();
    };
    resbar.appendChild(bFac);

    const sep0 = document.createElement("span");
    sep0.className = "srv-sep";
    sep0.textContent = "|";
    resbar.appendChild(sep0);

    if (resActionMode === "zone") {
        Object.entries(ORE_TYPES).forEach(([oreId, info]) => {
            const b = document.createElement("button");
            b.textContent = info.short + " ($" + info.rawPrice + " / слит. $" + info.ingotPrice + ")";
            b.style.borderLeft = "4px solid " + info.stroke;
            if (selectedOreType === oreId) b.classList.add("active");
            b.onclick = () => {
                selectedOreType = oreId;
                fillResBar();
                render();
            };
            resbar.appendChild(b);
        });
        layoutTopToolbars();
        return;
    }

    const cats = [
        { id: "extract", label: "Добыча (расход)" },
        { id: "refine",  label: "НПЗ и заводы (мин/макс)" }
    ];
    cats.forEach(c => {
        const b = document.createElement("button");
        b.textContent = c.label;
        if (selectedResCategory === c.id) b.classList.add("active");
        b.onclick = () => {
            selectedResCategory = c.id;
            const first = Object.entries(RESOURCE_BUILDINGS).find(([, cfg]) => cfg.resCat === c.id);
            if (first) {
                selectedResItem = first[0];
                selectedBuilding = first[0];
            }
            fillResBar();
            render();
        };
        resbar.appendChild(b);
    });

    const sep = document.createElement("span");
    sep.className = "srv-sep";
    sep.textContent = "|";
    resbar.appendChild(sep);

    Object.entries(RESOURCE_BUILDINGS).forEach(([id, cfg]) => {
        if (cfg.resCat !== selectedResCategory) return;
        const b = document.createElement("button");
        const oreMeta = ORE_TYPES[cfg.oreType];
        const limTxt = cfg.resCat === "refine"
            ? ("слитки " + cfg.minPerDay + ".." + cfg.maxPerDay + "/д · $" + (oreMeta ? oreMeta.ingotPrice : 20) + "/шт · -$" + cfg.upkeep + "/д")
            : ("сырьё " + cfg.minPerDay + ".." + cfg.maxPerDay + "/д · -$" + cfg.upkeep + "/д");
        b.textContent = cfg.name + " [" + limTxt + "] ($" + cfg.cost + ")";
        b.style.borderLeft = "4px solid " + cfg.roof;
        if (selectedResItem === id) {
            b.classList.add("active");
            selectedBuilding = id;
        }
        b.onclick = () => {
            selectedResItem = id;
            selectedBuilding = id;
            fillResBar();
            render();
        };
        resbar.appendChild(b);
    });

    applyRotationState();
    resbar.appendChild(rotate5);
    layoutTopToolbars();
}

fillResBar();

const filterbar = document.getElementById("filterbar");

function fillFilterBar() {
    if (!filterbar) return;
    filterbar.innerHTML = "";
    FILTER_DEFS.forEach(f => {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.filter = f.id;
        b.textContent = f.label;
        b.style.flexShrink = "0";
        if (activeFilter === f.id) b.classList.add("active");
        b.onclick = () => {
            activeFilter = f.id;
            if (activeFilter !== "pipes") {
                drawingPipe = false;
                currentPipe = null;
            }
            fillFilterBar();
            render();
        };
        filterbar.appendChild(b);
    });
    layoutTopToolbars();
}

fillFilterBar();
window.addEventListener("resize", layoutTopToolbars);

window.showToast = showToast;
window.renderMarketModal = renderMarketModal;
window.drawNeeds = drawNeeds;
window.drawHud = drawHud;
window.layoutTopToolbars = layoutTopToolbars;
window.renderCalendarModal = renderCalendarModal;
window.updateSimBar = updateSimBar;
window.fillBuildBar = fillBuildBar;
window.fillSrvBar = fillSrvBar;
window.selectActive = selectActive;
window.fillRoadBar = fillRoadBar;
window.fillRailBar = fillRailBar;
window.buildTerrBar = buildTerrBar;
window.fillResBar = fillResBar;
window.fillFilterBar = fillFilterBar;
window.isBuildToolActive = isBuildToolActive;
window.syncQuickRotate = syncQuickRotate;
window.toggleBuildingRotation = toggleBuildingRotation;
window.setSpeed = setSpeed;
window.syncWorldControls = syncWorldControls;
export { showToast, renderMarketModal, drawNeeds, drawHud, renderCalendarModal, updateSimBar, fillBuildBar, fillSrvBar, selectActive, fillRoadBar, fillRailBar, buildTerrBar, fillResBar, fillFilterBar, isBuildToolActive, syncQuickRotate, toggleBuildingRotation, setSpeed, syncWorldControls };
