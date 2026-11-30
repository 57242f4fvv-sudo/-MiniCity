// ======================================
// Экономика города: единая статистика, бюджетные ставки, рынок ресурсов, календарь и дневной тик.
// ======================================

let __lastProcessedEconomyDay = typeof day !== "undefined" ? day : 1;

function invalidateCityStats() {
    stats = null;
    statsSig = -1;
}

function getEconomySignature() {
    const rates = window.__mcBudgetRates || {};
    const ratesSig = [
        rates.tax_res ?? 8, rates.tax_com ?? 9, rates.tax_ind ?? 10, rates.tax_tr ?? 8,
        rates.up_road ?? 100, rates.up_util ?? 100, rates.up_srv ?? 100, rates.up_tr ?? 100, rates.up_park ?? 100
    ].join(",");
    const shipsLen = typeof ships !== "undefined" ? ships.length : 0;
    const railsSig = typeof rails !== "undefined" ? rails.length + ":" + rails.reduce((a, r) => a + r.points.length, 0) : "0";
    const diff = typeof window.__mcDifficultyFactor === "function" ? window.__mcDifficultyFactor() : 1;
    const transitSig = typeof window.__mcTransitSig === "function" ? window.__mcTransitSig() : "0";
    return [
        buildings.length, greens.length, roads.length, lots.length,
        shipsLen, railsSig, transitSig, ratesSig, diff
    ].join("|");
}

function theoTaxYield(ratePct, comfortMax) {
    const r = Math.max(0, Math.min(20, ratePct));
    if (r <= comfortMax) return r / 8;
    const over = r - comfortMax;
    const penalty = Math.max(0.25, 1 - over * 0.11);
    return (r / 8) * penalty;
}

// Единый детальный расчёт бюджета (используется и в cityStats, и в модальном окне бюджета).
function calcDetailedBudget() {
    const E = window.computeEconomyTotals();
    const rates = Object.assign({
        tax_res: 8, tax_com: 9, tax_ind: 10, tax_tr: 8,
        up_road: 100, up_util: 100, up_srv: 100, up_tr: 100, up_res: 100, up_park: 100
    }, window.__mcBudgetRates || {});

    const df = typeof window.__mcDifficultyFactor === "function" ? window.__mcDifficultyFactor() : 1;

    const inc = {
        res: Math.round(E.inc.res * theoTaxYield(rates.tax_res, 9) * df),
        com: Math.round(E.inc.com * theoTaxYield(rates.tax_com, 10) * df),
        ind: Math.round(E.inc.ind * theoTaxYield(rates.tax_ind, 11) * df),
        tr:  Math.round(E.inc.tr  * theoTaxYield(rates.tax_tr, 10) * df)
    };
    const exp = {
        road: Math.round(E.exp.road * rates.up_road / 100),
        util: Math.round(E.exp.util * rates.up_util / 100),
        srv:  Math.round(E.exp.srv  * rates.up_srv  / 100),
        tr:   Math.round(E.exp.tr   * rates.up_tr   / 100),
        res:  Math.round(E.exp.res),
        park: Math.round(E.exp.park * rates.up_park / 100)
    };

    // Мягкий коэффициент эффективности снабжения и финансирования служб (0.85 .. 1.08)
    const fundingEff = Math.max(0.75, Math.min(1.08, ((rates.up_util || 100) + (rates.up_srv || 100)) / 200));
    const supplyRatio = E.activeConsumers > 0
        ? (0.88 + 0.12 * (E.suppliedCount / E.activeConsumers)) * fundingEff
        : 1;

    const rawInc = inc.res + inc.com + inc.ind + inc.tr;
    const totalInc = Math.round(rawInc * supplyRatio);
    const totalExp = exp.road + exp.util + exp.srv + exp.tr + exp.res + exp.park;

    return {
        E,
        inc,
        exp,
        supplyRatio,
        totalInc,
        totalExp,
        net: totalInc - totalExp
    };
}

function cityStats() {
    const sig = getEconomySignature();
    if (stats && statsSig === sig) return stats;

    const db = calcDetailedBudget();
    const E = db.E;

    const s = {
        pop: E.pop,
        jobs: E.jobs,
        need: E.need.map(Math.round),
        have: E.have.map(Math.round),
        srvNeed: { med: 0, fire: 0, police: 0 },
        srvHave: Object.assign({ med: 0, fire: 0, police: 0 }, E.srvHave),
        tax: db.totalInc,
        upkeep: db.totalExp,
        avgTier: E.avgTier,
        tierMap: E.tierMap,
        suppliedCount: E.suppliedCount,
        activeConsumers: E.activeConsumers
    };

    const srvBase = Math.round((s.pop + s.jobs) * 0.4);
    s.srvNeed = { med: srvBase, fire: srvBase, police: srvBase };
    stats = s;
    statsSig = sig;
    return s;
}

function getUnifiedDailyBalance() {
    const s = cityStats();
    const d = calcDetailedBudget();
    const resNet = (typeof lastResourceEconomics !== "undefined" && lastResourceEconomics)
        ? (Number(lastResourceEconomics.netResDelta) || 0)
        : 0;
    const loan = typeof window.__mcLoan === "number" ? window.__mcLoan : 0;
    const loanInterest = loan > 0 ? Math.round(loan * 0.003) : 0;
    const income = s.tax;
    const expense = s.upkeep + loanInterest;
    const net = (income - expense) + resNet;
    return { s, d, income, expense, resNet, loanInterest, net };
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
    const u = getUnifiedDailyBalance();
    const cityOnlyDelta = (u.income - u.expense);
    budget += cityOnlyDelta + resDelta;
    lastIncomeDelta = cityOnlyDelta + resDelta;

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
window.calcDetailedBudget = calcDetailedBudget;
window.getUnifiedDailyBalance = getUnifiedDailyBalance;
window.stepResourceEconomyDay = stepResourceEconomyDay;
window.totalRawStock = totalRawStock;
window.totalIngotStock = totalIngotStock;
window.sellMarketResource = sellMarketResource;
window.getCalendarDate = getCalendarDate;
window.getMonthStartWeekdayIdx = getMonthStartWeekdayIdx;
window.getSpecialDayNote = getSpecialDayNote;
window.applyDailyEconomyTick = applyDailyEconomyTick;
export { cityStats, invalidateCityStats, calcDetailedBudget, getUnifiedDailyBalance, stepResourceEconomyDay, totalRawStock, totalIngotStock, sellMarketResource, getCalendarDate, getMonthStartWeekdayIdx, getSpecialDayNote, applyDailyEconomyTick };
