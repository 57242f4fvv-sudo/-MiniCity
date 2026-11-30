// ======================================
// Экономика города: статистика, рынок ресурсов, календарь и дневной тик.
// ======================================

let __lastProcessedEconomyDay = typeof day !== "undefined" ? day : 1;

function invalidateCityStats() {
    stats = null;
    statsSig = -1;
}

function cityStats() {
    const sig = buildings.length + ":" + greens.length + ":" + roads.length + ":" + lots.length;
    if (stats && statsSig === sig) return stats;
    const s = { pop: 0, jobs: 0, need: [0, 0, 0, 0], have: [0, 0, 0, 0], srvNeed: { med: 0, fire: 0, police: 0 }, srvHave: { med: 0, fire: 0, police: 0 }, upkeep: 0, tax: 0 };
    const kind = { power: 0, water: 1, trash: 2 };

    for (const b of buildings) {
        const t = buildingTypes[b.type];
        if (!t) continue;
        const a = typeArea(t);
        s.upkeep += t.upkeep || 1;
        if (t.isResourceFacility) {
            // Добыча, переработка и НПЗ не приносят автоматического налога:
            // они дают расход (минус в экономике), а плюс даёт ручная продажа на рынке.
            s.need[0] += 12;
            s.need[2] += 8;
            continue;
        }
        if (t.util) {
            s.have[kind[t.util]] += t.out || Math.round(a * 0.45);
            continue;
        }
        if (t.srv) {
            s.srvHave[t.srv] = (s.srvHave[t.srv] || 0) + (t.cov || 180);
            continue;
        }
        if (t.railStation === "pax") {
            s.pop += t.popCap || 20;
            s.jobs += t.jobsCap || 18;
            s.have[3] += 18;
            s.tax += 45;
            continue;
        }
        if (t.railStation === "cargo") {
            s.jobs += t.jobsCap || 45;
            s.tax += 75;
            continue;
        }
        const cat = b.cat || "res";
        if (cat === "res") {
            const cap = t.popCap || Math.max(4, Math.round(Math.pow(a, 0.75) * 0.65));
            s.pop += cap;
            s.need[0] += cap * 0.45;
            s.need[1] += cap * 0.45;
            s.need[2] += cap * 0.35;
            s.need[3] += cap * 0.55;
            s.upkeep += Math.round(cap * 0.35);
        } else if (cat === "com") {
            const cap = t.jobsCap || Math.max(4, Math.round(Math.pow(a, 0.72) * 0.4));
            s.jobs += cap;
            s.need[0] += cap * 1.1;
            s.need[1] += cap * 0.7;
            s.need[2] += cap * 0.65;
            s.upkeep += Math.round(cap * 0.6);
            s.tax += cap * 1.1;
        } else {
            const cap = t.jobsCap || Math.max(5, Math.round(Math.pow(a, 0.74) * 0.45));
            s.jobs += cap;
            s.need[0] += cap * 1.8;
            s.need[1] += cap * 1.3;
            s.need[2] += cap * 1.1;
            s.need[3] += cap * 0.6;
            s.upkeep += Math.round(cap * 0.85);
            s.tax += cap * 2.4;
        }
    }

    let satisfiedRatio = 1;
    for (let i = 0; i < 4; i++) {
        if (s.need[i] > 0 && s.have[i] < s.need[i]) {
            satisfiedRatio -= (1 - s.have[i] / s.need[i]) * 0.25;
        }
    }
    satisfiedRatio = Math.max(0.2, satisfiedRatio);
    s.tax += s.pop * 0.65 * satisfiedRatio;

    greens.forEach(g => {
        const st = GREEN[g.style];
        if (!st) return;
        s.have[3] += (g.x1 - g.x0) * (g.y1 - g.y0) * st.rate;
        s.upkeep += (g.x1 - g.x0) * (g.y1 - g.y0) * (st.upkeepPerPx || 0.001);
    });
    terr.forEach(tr => {
        if (tr.kind === "beach") s.have[3] += tr.pts.length * 2.5;
    });
    roads.forEach(r => {
        const rs = roadSettings[r.type];
        if (!rs) return;
        s.upkeep += Math.max(1, r.points.length - 1) * (rs.upkeep || 0.5);
    });

    const srvBase = Math.round((s.pop + s.jobs) * 0.4);
    s.srvNeed = { med: srvBase, fire: srvBase, police: srvBase };
    s.have[3] = Math.round(s.have[3]);
    s.need = s.need.map(Math.round);
    s.tax = Math.round(s.tax);
    s.upkeep = Math.round(s.upkeep);
    stats = s;
    statsSig = sig;
    return s;
}

function stepResourceEconomyDay() {
    // Постоянное содержание (upkeep) добычи и переработки списывается через cityStats().upkeep.
    // Здесь за сутки добываем сырьё из выделенных участков (в пределах мин..макс/д) и переводим его в слитки
    // на заводах/НПЗ (в пределах мин..макс слитков/д). Продажа на рынке — ручная через окно «Рынок».
    let extractOpex = 0;
    let refineOpex = 0;
    let activeExtractUnits = 0;
    let activeRefineUnits = 0;
    let idleRefineUnits = 0;
    const bottlenecks = [];

    for (const b of buildings) {
        const t = buildingTypes[b.type];
        if (!t || !t.isResourceFacility) continue;

        if (t.resCat === "extract") {
            const zone = findMatchingOreZone(b, t.oreType);
            if (!zone || (zone.oreRemaining || 0) <= 0) {
                bottlenecks.push(t.name + ": нет запасов руды рядом");
                continue;
            }
            const fullness = zone.oreInitial > 0 ? Math.max(0.25, zone.oreRemaining / zone.oreInitial) : 0.5;
            const targetExtract = Math.round(t.minPerDay + (t.maxPerDay - t.minPerDay) * fullness);
            const actualExtract = Math.min(zone.oreRemaining, targetExtract);
            if (actualExtract > 0) {
                zone.oreRemaining -= actualExtract;
                cityStock[t.oreType] = (cityStock[t.oreType] || 0) + actualExtract;
                activeExtractUnits += actualExtract;
            }
        } else if (t.resCat === "refine") {
            const availRaw = cityStock[t.oreType] || 0;
            const rawPerIngot = t.rawPerUnit || 1.2;
            const minRawNeeded = Math.ceil((t.minPerDay || 2) * rawPerIngot);
            const maxRawCapacity = (t.maxPerDay || 10) * rawPerIngot;

            if (availRaw < minRawNeeded) {
                idleRefineUnits += 1;
                bottlenecks.push(t.name + ": не хватает сырья (нужно ≥" + minRawNeeded + ")");
                continue;
            }
            const usedRaw = Math.min(availRaw, maxRawCapacity);
            const ingotsMade = Math.max(1, Math.floor(usedRaw / rawPerIngot));
            const actualRawSpent = Math.min(availRaw, Math.round(ingotsMade * rawPerIngot * 10) / 10);
            const ingotKey = t.oreType + "_ingot";

            cityStock[t.oreType] = Math.max(0, Math.round((availRaw - actualRawSpent) * 10) / 10);
            cityStock[ingotKey] = (cityStock[ingotKey] || 0) + ingotsMade;
            activeRefineUnits += ingotsMade;
        }
    }

    const netResDelta = -(extractOpex + refineOpex);
    lastResourceEconomics = {
        extractOpex,
        refineOpex,
        netResDelta,
        activeExtractUnits,
        activeRefineUnits,
        idleRefineUnits,
        bottleneckInfo: bottlenecks.slice(0, 2).join(" · ")
    };
    return netResDelta;
}

function totalRawStock() {
    return Object.keys(ORE_TYPES).reduce((sum, k) => sum + (cityStock[k] || 0), 0);
}

function totalIngotStock() {
    return Object.keys(ORE_TYPES).reduce((sum, k) => sum + (cityStock[k + "_ingot"] || 0), 0);
}

function sellMarketResource(kind, qty) {
    // kind: "raw" | "ingot", qty: integer or "all"
    const info = ORE_TYPES[selectedOreType];
    if (!info) return;
    const stockKey = kind === "ingot" ? (selectedOreType + "_ingot") : selectedOreType;
    const have = Math.floor(cityStock[stockKey] || 0);
    if (have <= 0) {
        showToast("На складе нет этого ресурса");
        return;
    }
    const sellQty = qty === "all" ? have : Math.min(have, Math.max(1, Math.floor(qty)));
    const unitPrice = kind === "ingot" ? info.ingotPrice : info.rawPrice;
    const revenue = sellQty * unitPrice;

    cityStock[stockKey] = Math.max(0, Math.round((cityStock[stockKey] - sellQty) * 10) / 10);
    budget += revenue;
    totalMarketSales += revenue;
    updateSimBar();
    renderMarketModal();
    render();
    showToast("Продано " + sellQty + " ед. за +$" + revenue);
}

function getCalendarDate(dayNum) {
    const safeDay = Math.max(1, Math.floor(dayNum || 1));
    let rem = safeDay - 1;
    let year = 1;
    const yearLen = GAME_MONTHS.reduce((acc, m) => acc + m.days, 0); // 365 дней
    year += Math.floor(rem / yearLen);
    rem = rem % yearLen;

    let monthIdx = 0;
    while (monthIdx < GAME_MONTHS.length && rem >= GAME_MONTHS[monthIdx].days) {
        rem -= GAME_MONTHS[monthIdx].days;
        monthIdx++;
    }
    const mInfo = GAME_MONTHS[monthIdx] || GAME_MONTHS[0];
    const dayOfMonth = rem + 1;
    const weekdayIdx = (safeDay - 1) % 7;
    return {
        totalDays: safeDay,
        year,
        monthIdx,
        monthName: mInfo.name,
        monthShort: mInfo.short,
        daysInMonth: mInfo.days,
        season: mInfo.season,
        dayOfMonth,
        weekday: GAME_WEEKDAYS[weekdayIdx],
        weekdayIdx
    };
}

function getMonthStartWeekdayIdx(year, monthIdx) {
    let daysBefore = 0;
    const yearLen = GAME_MONTHS.reduce((acc, m) => acc + m.days, 0);
    daysBefore += (Math.max(1, year) - 1) * yearLen;
    for (let i = 0; i < monthIdx; i++) {
        daysBefore += GAME_MONTHS[i].days;
    }
    return daysBefore % 7;
}

function getSpecialDayNote(dayOfMonth, monthIdx, weekdayIdx) {
    if (monthIdx === 0 && dayOfMonth === 1) return "Новый год";
    if (monthIdx === 4 && dayOfMonth === 1) return "День труда";
    if (monthIdx === 8 && dayOfMonth === 1) return "День города";
    if (dayOfMonth === 15) return "Налоги";
    if (weekdayIdx >= 5) return "Выходной";
    return "";
}

function applyDailyEconomyTick() {
    if (__lastProcessedEconomyDay === day) return;
    __lastProcessedEconomyDay = day;

    invalidateCityStats();
    const resDelta = stepResourceEconomyDay();

    if (typeof window.getUnifiedDailyBalance === "function") {
        const u = window.getUnifiedDailyBalance();
        const cityOnlyDelta = (u.income - u.expense);
        budget += cityOnlyDelta + resDelta;
        lastIncomeDelta = cityOnlyDelta + resDelta;
    } else {
        const s = cityStats();
        const loanFee = (typeof window.__mcLoan === "number" && window.__mcLoan > 0)
            ? Math.round(window.__mcLoan * 0.003)
            : 0;
        const baseCityDelta = (s.tax - s.upkeep) - loanFee;
        budget += baseCityDelta + resDelta;
        lastIncomeDelta = baseCityDelta + resDelta;
    }

    if (typeof window.__mcOnNewDay === "function") {
        window.__mcOnNewDay();
    }
}

setInterval(() => {
    if (simSpeed !== 0) {
        simAccum += 0.25 * simSpeed;
        if (simAccum >= 5) {
            simAccum -= 5;
            day += 1;
        }
    }
    applyDailyEconomyTick();
    updateSimBar();
}, 250);

window.cityStats = cityStats;
window.invalidateCityStats = invalidateCityStats;
window.stepResourceEconomyDay = stepResourceEconomyDay;
window.totalRawStock = totalRawStock;
window.totalIngotStock = totalIngotStock;
window.sellMarketResource = sellMarketResource;
window.getCalendarDate = getCalendarDate;
window.getMonthStartWeekdayIdx = getMonthStartWeekdayIdx;
window.getSpecialDayNote = getSpecialDayNote;
window.applyDailyEconomyTick = applyDailyEconomyTick;
export { cityStats, invalidateCityStats, stepResourceEconomyDay, totalRawStock, totalIngotStock, sellMarketResource, getCalendarDate, getMonthStartWeekdayIdx, getSpecialDayNote, applyDailyEconomyTick };
