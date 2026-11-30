// ======================================
// ЕДИНАЯ ЭКОНОМИКА ЗДАНИЙ И ГОРОДА.
// Здание описывает свою экономику блоком `eco` прямо в data.js, всё остальное (статистика, бюджет,
// меню, инспектор) читает только его. Менять формулы при добавлении здания НЕ нужно.
//
// Пример нового здания (data.js, внутри buildingTypes):
//
//   cafe: {
//     name: "Кафе", w: 20, h: 16, color: "#c9b79c", roof: "#8a6f4a", shape: "rect", detail: "awning",
//     cat: "com",                 // res | com | ind  (в какое меню попадёт)
//     eco: {
//       cost: 300,                // цена постройки
//       upkeep: 5,                // содержание в день (итоговое)
//       pop: 0,                   // сколько жителей вмещает
//       jobs: 12,                 // сколько рабочих мест даёт
//       income: 25,               // налог в день при стандартной ставке
//       needs: { power: 8, water: 6, trash: 5, comfort: 0 },   // потребление
//       gives: { comfort: 0 },    // что даёт городу (свет/вода/мусор/уют)
//       cover: {}                 // покрытие служб: { med: 480 } / { fire: .. } / { police: .. }
//     }
//   }
//
// Всё, что не указано в eco, берётся по умолчанию из категории (cat) и площади — как раньше.
// Если указываешь needs / gives / cover / upkeep / income — они берутся ровно такими, без скрытых надбавок.
// Коммунальные: util: "power" | "water" | "trash" + eco.gives: { power: 360 }.
// Службы:       srv: "med" | "fire" | "police" + eco.cover: { med: 480 }.
// Добыча и НПЗ (isResourceFacility) этим модулем НЕ меняются — у них своя механика в economy.js.
// ======================================

const NEED_KEYS = ["power", "water", "trash", "comfort"];
const SRV_KEYS = ["med", "fire", "police"];
const CAT_COEF = {
    res: { needs: [0.45, 0.45, 0.35, 0.55], per: "pop", income: 1.15, staff: 0.22 },
    com: { needs: [1.1, 0.7, 0.65, 0],      per: "jobs", income: 1.9, staff: 0.35 },
    ind: { needs: [1.8, 1.3, 1.1, 0.6],     per: "jobs", income: 3.4, staff: 0.30 }
};

function areaOf(t) {
    return t.w * t.h * ((window.SHAPE_FILL && window.SHAPE_FILL[t.shape || "rect"]) || 0.85);
}

function pick(raw, key, fallback) {
    return raw[key] !== undefined ? raw[key] : fallback;
}

function resolveEco(t) {
    const raw = t.eco || {};
    const a = areaOf(t);
    const cat = t.cat || "res";
    const e = { pop: 0, jobs: 0, income: 0, upkeep: 1, needs: {}, gives: {}, cover: {}, taxGroup: null, expGroup: "park" };
    const baseUp = t.upkeep || 1;
    let defNeeds = [0, 0, 0, 0];
    let defIncome = 0;
    let defUpkeep = baseUp;
    let defGives = {};
    let defCover = {};

    if (t.util) {
        defGives[t.util] = t.out || Math.round(a * 0.45);
        e.expGroup = "util";
    } else if (t.srv) {
        defCover[t.srv] = t.cov || 180;
        e.expGroup = "srv";
    } else if (t.railStation) {
        e.pop = pick(raw, "pop", t.popCap || (t.railStation === "pax" ? 20 : 0));
        e.jobs = pick(raw, "jobs", t.jobsCap || (t.railStation === "pax" ? 18 : 45));
        if (t.railStation === "pax") defGives.comfort = 18;
        defIncome = t.railStation === "cargo" ? 85 : 55;
        e.taxGroup = "tr";
        e.expGroup = "tr";
    } else if (CAT_COEF[cat]) {
        const c = CAT_COEF[cat];
        if (c.per === "pop") {
            e.pop = pick(raw, "pop", t.popCap || Math.max(4, Math.round(Math.pow(a, 0.75) * 0.65)));
            e.jobs = pick(raw, "jobs", 0);
        } else {
            e.jobs = pick(raw, "jobs", t.jobsCap || Math.max(cat === "ind" ? 5 : 4, Math.round(Math.pow(a, cat === "ind" ? 0.74 : 0.72) * (cat === "ind" ? 0.45 : 0.4))));
            e.pop = pick(raw, "pop", 0);
        }
        const cap = c.per === "pop" ? e.pop : e.jobs;
        defNeeds = c.needs.map(k => k * cap);
        defIncome = cap * c.income;
        defUpkeep = baseUp + Math.round(cap * c.staff);
        e.taxGroup = cat;
        e.expGroup = "park";
    } else {
        e.pop = pick(raw, "pop", t.popCap || 0);
        e.jobs = pick(raw, "jobs", t.jobsCap || 0);
    }

    e.needs = raw.needs ? Object.assign({}, raw.needs) : NEED_KEYS.reduce((o, k, i) => (o[k] = defNeeds[i], o), {});
    e.gives = raw.gives ? Object.assign({}, raw.gives) : defGives;
    e.cover = raw.cover ? Object.assign({}, raw.cover) : defCover;
    e.income = pick(raw, "income", defIncome);
    e.upkeep = pick(raw, "upkeep", defUpkeep);
    if (raw.taxGroup) e.taxGroup = raw.taxGroup;
    if (raw.expGroup) e.expGroup = raw.expGroup;
    if (e.income && !e.taxGroup) e.taxGroup = CAT_COEF[cat] ? cat : "com";
    e.cost = pick(raw, "cost", t.cost || Math.max(80, Math.round(a * (cat === "ind" ? 0.35 : cat === "com" ? 0.32 : 0.25))));
    return e;
}

// Один раз при загрузке: достраивает eco у каждого здания и синхронизирует старые поля
// (cost, upkeep, popCap, jobsCap, out, cov), которые читают меню и инспектор.
function normalizeBuildingTypes() {
    if (!window.buildingTypes) return;
    Object.values(window.buildingTypes).forEach(t => {
        if (t.isResourceFacility) return;
        const e = resolveEco(t);
        t.eco = e;
        t.cost = e.cost;
        t.upkeep = e.upkeep;
        if (e.pop > 0) t.popCap = e.pop;
        if (e.jobs > 0) t.jobsCap = e.jobs;
        if (t.util && e.gives[t.util] > 0) t.out = e.gives[t.util];
        if (t.srv && e.cover[t.srv] > 0) t.cov = e.cover[t.srv];
    });
}

// Единый расчёт локального снабжения и уровня развития участка (T1 / T2 / T3).
// Используется и в статистике города, и в инспекторе зданий — исключает рассинхрон.
function evaluateBuildingSupply(b, bIdx, waterNet, activeRailStations, metroStations) {
    const t = buildingTypes[b.type];
    if (!t) return { power: true, water: true, trash: true, srvCount: 3, portBoost: false, transitBoost: false, tier: 1 };
    const cx = b.x + (t.w || 0) / 2;
    const cy = b.y + (t.h || 0) / 2;
    let hasPower = false, hasTrash = false;
    const srvs = new Set();

    for (const o of buildings) {
        const ot = buildingTypes[o.type];
        if (!ot) continue;
        const ox = o.x + (ot.w || 0) / 2;
        const oy = o.y + (ot.h || 0) / 2;
        const d = Math.hypot(ox - cx, oy - cy);
        if (ot.util === "power" && d <= (ot.out ? Math.max(220, ot.out * 0.65) : 260)) hasPower = true;
        if (ot.util === "trash" && d <= (ot.out ? Math.max(220, ot.out * 0.65) : 260)) hasTrash = true;
        if (ot.srv && d <= (ot.radius || 220)) srvs.add(ot.srv);
    }

    const hasWater = waterNet ? waterNet.suppliedBuildings.has(bIdx) : false;
    const portBoost = (typeof ships !== "undefined" && Array.isArray(ships))
        ? ships.some(s => Math.hypot(s.x - cx, s.y - cy) <= 340)
        : false;
    const hasMetro = Array.isArray(metroStations) && metroStations.some(p => Math.hypot(p.x - cx, p.y - cy) < 200);
    const hasPaxRail = Array.isArray(activeRailStations) && activeRailStations.some(q => q.k === "pax" && q.ok && Math.hypot(q.x - cx, q.y - cy) < 260);
    const transitBoost = hasMetro || hasPaxRail;

    // Уровень развития участка (T1 = 1, T2 = 2, T3 = 3)
    let tier = 1;
    if (hasPower && hasWater && (srvs.size >= 1 || transitBoost)) tier = 2;
    if (hasPower && hasWater && hasTrash && (srvs.size >= 2 || (srvs.size >= 1 && (transitBoost || portBoost)))) tier = 3;

    return {
        power: hasPower,
        water: hasWater,
        trash: hasTrash,
        srvCount: srvs.size,
        portBoost,
        transitBoost,
        tier
    };
}

// Суммарные базовые цифры города (до ставок налогов, финансирования и глобальных бонусов).
function computeEconomyTotals() {
    const T = {
        pop: 0, jobs: 0, need: [0, 0, 0, 0], have: [0, 0, 0, 0],
        srvHave: { med: 0, fire: 0, police: 0 },
        inc: { res: 0, com: 0, ind: 0, tr: 0 },
        exp: { road: 0, util: 0, srv: 0, tr: 0, res: 0, park: 0 },
        tierMap: new Map(),
        avgTier: 1,
        suppliedCount: 0,
        activeConsumers: 0
    };

    const wNet = typeof computeWaterNetwork === "function" ? computeWaterNetwork() : null;
    const transit = (typeof window.__mcGetTransitMetrics === "function")
        ? window.__mcGetTransitMetrics()
        : { railStations: [], metroStations: [], railTaxBonus: 0, metroTaxBonus: 0, railUpkeep: 0, metroUpkeep: 0 };

    let consumerCount = 0;
    let tierSum = 0;

    for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        const t = buildingTypes[b.type];
        if (!t) continue;
        if (t.isResourceFacility) {
            T.need[0] += 12;
            T.need[2] += 8;
            T.exp.res += t.upkeep || 1;
            continue;
        }
        const e = t.eco || resolveEco(t);
        const cat = b.cat || "res";
        const isConsumer = !t.util && !t.srv && !t.railStation && cat !== "park";

        let tier = 1;
        let sup = null;
        if (isConsumer) {
            sup = evaluateBuildingSupply(b, i, wNet, transit.railStations, transit.metroStations);
            tier = sup.tier;
            T.tierMap.set(b, tier);
            consumerCount++;
            tierSum += tier;
            T.activeConsumers++;
            if (sup.power && sup.water) T.suppliedCount++;
        }

        // Бонус уровня участка: +15% к населению (для жилья) и +20% к базовому доходу за каждый уровень выше 1
        const popMult = (isConsumer && cat === "res" && tier > 1) ? (1 + 0.15 * (tier - 1)) : 1;
        const incMult = (isConsumer && tier > 1) ? (1 + 0.20 * (tier - 1)) : 1;

        T.pop += Math.round((e.pop || 0) * popMult);
        T.jobs += e.jobs || 0;
        NEED_KEYS.forEach((k, idx) => {
            T.need[idx] += e.needs[k] || 0;
            T.have[idx] += e.gives[k] || 0;
        });
        SRV_KEYS.forEach(k => { T.srvHave[k] += e.cover[k] || 0; });

        if (e.income && e.taxGroup && T.inc[e.taxGroup] !== undefined) {
            let bInc = e.income * incMult;
            // Прибрежный бонус от порта/судов для коммерции и промышленности
            if (sup && sup.portBoost && (cat === "ind" || cat === "com")) {
                bInc += cat === "ind" ? 18 : 12;
            }
            T.inc[e.taxGroup] += bInc;
        }
        T.exp[T.exp[e.expGroup] !== undefined ? e.expGroup : "park"] += e.upkeep || 0;
    }

    T.avgTier = consumerCount ? (tierSum / consumerCount) : 1;

    // Транспортные доходы и расходы (Ж/Д, метро, порт) в единую группу `tr`
    T.inc.tr += (transit.railTaxBonus || 0) + (transit.metroTaxBonus || 0);
    T.exp.tr += (transit.railUpkeep || 0) + (transit.metroUpkeep || 0);

    if (typeof ships !== "undefined" && Array.isArray(ships)) {
        const cargoShips = ships.filter(sh => sh.kind !== "pier").length;
        const piers = ships.filter(sh => sh.kind === "pier").length;
        if (cargoShips > 0 && piers > 0) {
            T.inc.tr += Math.min(cargoShips, piers) * 40;
        }
    }

    roads.forEach(r => {
        const rs = roadSettings[r.type];
        if (rs) T.exp.road += Math.max(1, r.points.length - 1) * (rs.upkeep || 0.5);
    });
    greens.forEach(g => {
        const st = GREEN[g.style];
        if (!st) return;
        const area = (g.x1 - g.x0) * (g.y1 - g.y0);
        T.have[3] += area * st.rate;
        T.exp.park += area * (st.upkeepPerPx || 0.001);
    });
    terr.forEach(tr => {
        if (tr.kind === "beach") T.have[3] += tr.pts.length * 2.5;
    });
    return T;
}

normalizeBuildingTypes();

window.resolveEco = resolveEco;
window.normalizeBuildingTypes = normalizeBuildingTypes;
window.evaluateBuildingSupply = evaluateBuildingSupply;
window.computeEconomyTotals = computeEconomyTotals;
export { resolveEco, normalizeBuildingTypes, evaluateBuildingSupply, computeEconomyTotals };
