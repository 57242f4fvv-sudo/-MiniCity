import { RESOURCE_BUILDINGS } from "./state.js";

// ======================================
// Справочники и настройки: дороги, здания, ландшафт, парки, порт, фильтры, календарь.
// ======================================

const roadSettings = {
    dirt:        { width: 10, color: "#9a7b4f", curb: "#755d3b", cw: false, cost: 8,  upkeep: 0.2, marks: [] },
    driveway:    { width: 8,  color: "#525866", curb: "#9aa0a6", cw: false, cost: 10, upkeep: 0.2, marks: [] },
    alley:       { width: 7,  color: "#808285", curb: "#a8aaad", cw: false, cost: 14, upkeep: 0.4, marks: [] },
    residential: { width: 9,  color: "#5c626d", curb: "#9aa0a6", cw: true,  cost: 18, upkeep: 0.6, marks: [] },
    normal:      { width: 14, color: "#434852", curb: "#9aa0a6", cw: true,  cost: 28, upkeep: 1.0,
                   marks: [{ f: 0, c: "rgba(255,255,255,0.85)", d: [6, 6] }] },
    avenue:      { width: 20, color: "#363b45", curb: "#9aa0a6", cw: true,  cost: 45, upkeep: 1.8,
                   marks: [{ f: -0.1, c: "#ffd23f" }, { f: 0.1, c: "#ffd23f" },
                           { f: -0.55, c: "rgba(255,255,255,0.8)", d: [6, 6] },
                           { f: 0.55, c: "rgba(255,255,255,0.8)", d: [6, 6] }] },
    highway:     { width: 28, color: "#2a2f38", curb: "#7e8691", cw: true,  cost: 70, upkeep: 3.0,
                   marks: [{ f: -0.07, c: "#ffd23f" }, { f: 0.07, c: "#ffd23f" },
                           { f: -0.4, c: "rgba(255,255,255,0.8)", d: [6, 6] },
                           { f: 0.4, c: "rgba(255,255,255,0.8)", d: [6, 6] },
                           { f: -0.7, c: "rgba(255,255,255,0.8)", d: [6, 6] },
                           { f: 0.7, c: "rgba(255,255,255,0.8)", d: [6, 6] },
                           { f: -0.93, c: "rgba(255,255,255,0.9)" },
                           { f: 0.93, c: "rgba(255,255,255,0.9)" }] }
};

// Спокойная, естественная палитра зданий и крыш
const buildingTypes = {
    // Жилые (res) — светло-серая гамма (не белая)
    shed:     { name: "Дачный домик",   w: 14, h: 12, color: "#c2c7d0", roof: "#8a919c", shape: "rect",    detail: "gable",     popCap: 8 },
    hut:      { name: "Коттедж",        w: 18, h: 16, color: "#bcc2cc", roof: "#818894", shape: "rect",    detail: "gable",     popCap: 16 },
    house:    { name: "Жилой дом",      w: 24, h: 18, color: "#b6bcc6", roof: "#79808c", shape: "rect",    detail: "roofline",  popCap: 28 },
    villa:      { name: "Таунхаус",       w: 44, h: 16, color: "#b0b6c2", roof: "#717885", shape: "rect",    detail: "terraced",  popCap: 52 },
    round:      { name: "Башня-дом",      w: 26, h: 26, color: "#b8bec8", roof: "#777e8a", shape: "circle",  detail: "dome",      popCap: 60 },
    lshape:     { name: "Угловой дом",    w: 48, h: 22, color: "#aab1bd", roof: "#6c7380", shape: "L",       detail: "roofline",  popCap: 90 },
    block:      { name: "Панельный дом",  w: 64, h: 18, color: "#a4abb8", roof: "#656c78", shape: "rect",    detail: "windows",   popCap: 145 },
    panel_long: { name: "Дом-панель",     w: 84, h: 18, color: "#9ea6b3", roof: "#5f6673", shape: "rect",    detail: "windows",   popCap: 190 },
    panel_mega: { name: "Дом-лента",      w: 108, h: 20, color: "#969eab", roof: "#565d69", shape: "rect",    detail: "windows",  popCap: 250 },
    bigsq:      { name: "Жилой комплекс", w: 72, h: 24, color: "#9ea5b3", roof: "#5e6572", shape: "rect",    detail: "bays",      popCap: 220 },
    duplex:     { name: "Дуплекс",        w: 28, h: 16, color: "#b4bac4", roof: "#757c88", shape: "rect",    detail: "terraced",  popCap: 36 },
    courtyard:  { name: "Дом с двором",   w: 46, h: 42, color: "#a8afb9", roof: "#686f7c", shape: "U",       detail: "roofline",  popCap: 130 },
    tower_res:  { name: "Жилая высотка",  w: 32, h: 32, color: "#9fa6b2", roof: "#5b626e", shape: "rect",    detail: "windows",   popCap: 210 },

    // Коммерция (com) — серо-синий оттенок
    kiosk:       { name: "Киоск",             w: 14, h: 12, color: "#bac6d4", roof: "#6b829c", shape: "rect", detail: "awning",   jobsCap: 4 },
    shop:        { name: "Магазин",           w: 28, h: 20, color: "#b2c0d1", roof: "#607894", shape: "rect", detail: "awning",   jobsCap: 14 },
    square:      { name: "Бутик-квартал",     w: 32, h: 28, color: "#aab9cc", roof: "#576f8a", shape: "rect", detail: "bays",     jobsCap: 18 },
    hex:         { name: "Пассаж",            w: 38, h: 30, color: "#a3b3c7", roof: "#4e6682", shape: "rect", detail: "skylight", jobsCap: 26 },
    office:      { name: "Офис-центр",        w: 44, h: 30, color: "#9badc2", roof: "#465e7a", shape: "rect", detail: "windows",  jobsCap: 40 },
    oct:         { name: "Бизнес-башня",      w: 38, h: 38, color: "#94a7bd", roof: "#3f5670", shape: "rect", detail: "skylight", jobsCap: 52 },
    mall:        { name: "Торговый центр",    w: 68, h: 44, color: "#8da1b8", roof: "#384e66", shape: "rect", detail: "skylight", jobsCap: 85 },
    cafe:        { name: "Кафе / пекарня",    w: 20, h: 16, color: "#b6c4d4", roof: "#647c96", shape: "rect", detail: "awning",   jobsCap: 8 },
    market_hall: { name: "Рыночный павильон", w: 48, h: 32, color: "#a6b5c8", roof: "#526a85", shape: "pill", detail: "skylight", jobsCap: 34 },
    expo_com:    { name: "Деловой квартал",   w: 76, h: 52, color: "#8fa2b8", roof: "#3b5169", shape: "rect", detail: "windows",  jobsCap: 110 },

    // Промышленность (ind) — серо-жёлтый оттенок + крупные индустриальные объекты
    workshop:      { name: "Мастерская",        w: 22, h: 18, color: "#cfcab0", roof: "#968d64", shape: "rect", detail: "skylight",  jobsCap: 9 },
    warehouse:     { name: "Склад",             w: 44, h: 28, color: "#c4bfa3", roof: "#857c54", shape: "rect", detail: "bays",      jobsCap: 22 },
    cech:          { name: "Сборочный цех",     w: 54, h: 38, color: "#beb99c", roof: "#7c734c", shape: "rect", detail: "skylight",  jobsCap: 36 },
    factory:       { name: "Завод",             w: 68, h: 44, color: "#b8b395", roof: "#736a44", shape: "rect", detail: "chimney",   jobsCap: 54 },
    complex:       { name: "Промкомбинат",      w: 84, h: 54, color: "#b3ad8e", roof: "#6b623d", shape: "rect", detail: "chimney",   jobsCap: 88 },
    gigaplant:     { name: "Гигафабрика",       w: 124, h: 76, color: "#a39c79", roof: "#524b2b", shape: "rect", detail: "gigaplant", jobsCap: 240 },
    foundry:       { name: "Литейный цех",      w: 58, h: 42, color: "#bcb697", roof: "#786f47", shape: "rect", detail: "chimney",   jobsCap: 46 },
    chem_plant:    { name: "Химзавод",          w: 78, h: 50, color: "#b5af8e", roof: "#6c633c", shape: "hex",  detail: "chimney",   jobsCap: 76 },
    logistics_hub: { name: "Логистический хаб", w: 96, h: 64, color: "#aba482", roof: "#5e5633", shape: "rect", detail: "bays",      jobsCap: 135 },

    // Коммуналка (util)
    pow_s: { name: "Генератор",        w: 16, h: 14, color: "#dbd1a7", roof: "#b3861b", util: "power", shape: "diamond", out: 120,  cost: 350,  upkeep: 6 },
    pow_m: { name: "Электростанция",   w: 30, h: 24, color: "#d6cb9c", roof: "#a67914", util: "power", shape: "oct",     out: 360,  cost: 950,  upkeep: 16 },
    pow_l: { name: "Большая ЭС",       w: 56, h: 40, color: "#cfc28e", roof: "#94680c", util: "power", shape: "cross",   out: 980,  cost: 2400, upkeep: 38 },
    wat_s: { name: "Водонасосная",     w: 16, h: 16, color: "#9ebfd9", roof: "#2b689c", util: "water", shape: "circle",  out: 120,  cost: 320,  upkeep: 5 },
    wat_m: { name: "Водокачка",        w: 26, h: 26, color: "#8cb4d4", roof: "#245887", util: "water", shape: "circle",  out: 360,  cost: 900,  upkeep: 14 },
    wat_l: { name: "Водозабор",        w: 44, h: 44, color: "#7aa7cc", roof: "#1d4a73", util: "water", shape: "oct",     out: 980,  cost: 2200, upkeep: 34 },
    tra_s: { name: "Пункт ТБО",        w: 16, h: 14, color: "#b9cca3", roof: "#527824", util: "trash", shape: "hex",     out: 120,  cost: 300,  upkeep: 5 },
    tra_m: { name: "Станция ТБО",      w: 28, h: 24, color: "#acc293", roof: "#486b1d", util: "trash", shape: "hex",     out: 360,  cost: 850,  upkeep: 14 },
    tra_l: { name: "Мусорозавод",     w: 50, h: 42, color: "#9db582", roof: "#355c24", util: "trash", shape: "U",       out: 950,  cost: 2100, upkeep: 32 },

    // Услуги (srv)
    med_s:    { name: "Медпункт (М)",       w: 16, h: 14, color: "#dce0e6", roof: "#b84042", srv: "med",    shape: "cross",   radius: 190, cov: 180,  cost: 400,  upkeep: 7 },
    med_m:    { name: "Поликлиника (С)",     w: 26, h: 20, color: "#d5dae0", roof: "#a33335", srv: "med",    shape: "pill",    radius: 330, cov: 480,  cost: 1100, upkeep: 18 },
    med_l:    { name: "Больница (Б)",        w: 42, h: 30, color: "#ced3db", roof: "#8c2729", srv: "med",    shape: "cross",   radius: 520, cov: 1150, cost: 2600, upkeep: 38 },
    fire_s:   { name: "Пожарный пост (М)",   w: 16, h: 14, color: "#dec7bd", roof: "#b55633", srv: "fire",   shape: "diamond", radius: 200, cov: 180,  cost: 420,  upkeep: 7 },
    fire_m:   { name: "Пожарная часть (С)",  w: 26, h: 22, color: "#d6bcb0", roof: "#a14727", srv: "fire",   shape: "hex",     radius: 350, cov: 480,  cost: 1150, upkeep: 18 },
    fire_l:   { name: "Пожарный центр (Б)",  w: 44, h: 32, color: "#cfb0a3", roof: "#8c391c", srv: "fire",   shape: "oct",     radius: 550, cov: 1150, cost: 2700, upkeep: 40 },
    police_s: { name: "Участок (М)",         w: 16, h: 14, color: "#c2cedc", roof: "#365f96", srv: "police", shape: "oct",     radius: 200, cov: 180,  cost: 400,  upkeep: 7 },
    police_m: { name: "Отдел полиции (С)",   w: 26, h: 20, color: "#b6c4d4", roof: "#2c5082", srv: "police", shape: "U",       radius: 350, cov: 480,  cost: 1100, upkeep: 18 },
    police_l: { name: "Управление (Б)",      w: 42, h: 30, color: "#aab9cc", roof: "#22426e", srv: "police", shape: "cross",   radius: 540, cov: 1150, cost: 2600, upkeep: 38 },

    // Железнодорожные станции (rail)
    rail_pax:   { name: "Пассажирская станция", w: 56, h: 24, color: "#b6c2cf", roof: "#466282", railStation: "pax",   shape: "rect", detail: "paxStation",   popCap: 20, jobsCap: 18, cost: 950,  upkeep: 14 },
    rail_cargo: { name: "Товарная станция",     w: 68, h: 32, color: "#c7c0a4", roof: "#6e6542", railStation: "cargo", shape: "rect", detail: "cargoStation", jobsCap: 45, cost: 1300, upkeep: 20 }
};

Object.entries(RESOURCE_BUILDINGS).forEach(([id, cfg]) => {
    buildingTypes[id] = {
        ...cfg,
        cat: "resource",
        isResourceFacility: true
    };
});

Object.entries({
    shed: "res", hut: "res", house: "res", villa: "res", round: "res",
    lshape: "res", block: "res", panel_long: "res", panel_mega: "res", bigsq: "res",
    duplex: "res", courtyard: "res", tower_res: "res",
    kiosk: "com", shop: "com", square: "com", hex: "com", office: "com", oct: "com", mall: "com",
    cafe: "com", market_hall: "com", expo_com: "com",
    workshop: "ind", warehouse: "ind", cech: "ind", factory: "ind", complex: "ind",
    gigaplant: "ind", foundry: "ind", chem_plant: "ind", logistics_hub: "ind"
}).forEach(([k, c]) => {
    buildingTypes[k].cat = c;
    const area = buildingTypes[k].w * buildingTypes[k].h;
    if (!buildingTypes[k].cost) {
        buildingTypes[k].cost = Math.max(80, Math.round(area * (c === "ind" ? 0.35 : c === "com" ? 0.32 : 0.25)));
    }
    if (!buildingTypes[k].upkeep) {
        buildingTypes[k].upkeep = Math.max(1, Math.round(area * 0.008));
    }
});

// Спокойные цвета ландшафта
const TERR = [
    { name: "Вода",  kind: "water", defaultR: 22, color: "#2d6e9e", cost: 20 },
    { name: "Суша",  kind: "land",  defaultR: 24, color: "#3d6b35", cost: 25 },
    { name: "Песок", kind: "sand",  defaultR: 20, color: "#c2ab74", cost: 15 },
    { name: "Пляж",  kind: "beach", defaultR: 24, color: "#ccb67e", cost: 25 }
];

const GREEN = {
    square: { name: "Сквер",         rate: 0.08, lawn: "#49803f", path: true, trees: 0.004, costPerPx: 0.06, upkeepPerPx: 0.001 },
    park:   { name: "Парк",          rate: 0.07, lawn: "#3a7335", path: true, trees: 0.008, costPerPx: 0.05, upkeepPerPx: 0.001 },
    garden: { name: "Сад",           rate: 0.10, lawn: "#508a46", path: true, beds: true, trees: 0.002, costPerPx: 0.07, upkeepPerPx: 0.0015 },
    pond:   { name: "Парк с прудом", rate: 0.08, lawn: "#3a7335", path: true, pond: true, trees: 0.006, costPerPx: 0.07, upkeepPerPx: 0.0012 },
    grove:  { name: "Роща",          rate: 0.05, lawn: "#32632d", trees: 0.018, costPerPx: 0.04, upkeepPerPx: 0.0006 }
};

const SHAPE_FILL = { rect: 1, pill: 0.92, circle: 0.785, hex: 0.75, oct: 0.83, L: 0.75, U: 0.78, cross: 0.74, diamond: 0.55 };

const GAME_MONTHS = [
    { name: "Январь",    short: "Янв", days: 30, season: "Зима" },
    { name: "Февраль",   short: "Фев", days: 28, season: "Зима" },
    { name: "Март",      short: "Мар", days: 31, season: "Весна" },
    { name: "Апрель",    short: "Апр", days: 30, season: "Весна" },
    { name: "Май",       short: "Май", days: 31, season: "Весна" },
    { name: "Июнь",      short: "Июн", days: 30, season: "Лето" },
    { name: "Июль",      short: "Июл", days: 31, season: "Лето" },
    { name: "Август",    short: "Авг", days: 31, season: "Лето" },
    { name: "Сентябрь",  short: "Сен", days: 30, season: "Осень" },
    { name: "Октябрь",   short: "Окт", days: 31, season: "Осень" },
    { name: "Ноябрь",    short: "Ноя", days: 30, season: "Осень" },
    { name: "Декабрь",   short: "Дек", days: 31, season: "Зима" }
];

const GAME_WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

const PORT_ITEMS = {
    ship_cargo:    { name: "Грузовое судно",      w: 68,  h: 22, cost: 650,  kind: "cargo" },
    ship_cargo_lg: { name: "Крупный контейнеровоз", w: 96,  h: 28, cost: 1150, kind: "cargo_lg" },
    ship_bulk:     { name: "Большой сухогруз",    w: 114, h: 32, cost: 1450, kind: "bulk" },
    ship_liner:    { name: "Пассажирское судно",  w: 62,  h: 18, cost: 550,  kind: "liner" },
    pier:          { name: "Причал / пирс",       w: 54,  h: 16, cost: 180,  kind: "pier" }
};

const srvKinds = [
    { id: "med", name: "Скорая" },
    { id: "fire", name: "Пожарная" },
    { id: "police", name: "Милиция" }
];

const roadNames = {
    normal: "Обычная", residential: "Жилая", highway: "Многополосная",
    avenue: "Проспект", alley: "Переулок", dirt: "Грунтовка", driveway: "Въезд во двор"
};

const FILTER_DEFS = [
    { id: "none",       label: "Обычный" },
    { id: "water",      label: "Вода" },
    { id: "pipes",      label: "Трубы (под землёй)" },
    { id: "srv_med",    label: "Скорая" },
    { id: "srv_fire",   label: "Пожарная" },
    { id: "srv_police", label: "Милиция" }
];

window.roadSettings = roadSettings;
window.buildingTypes = buildingTypes;
window.TERR = TERR;
window.GREEN = GREEN;
window.SHAPE_FILL = SHAPE_FILL;
window.GAME_MONTHS = GAME_MONTHS;
window.GAME_WEEKDAYS = GAME_WEEKDAYS;
window.PORT_ITEMS = PORT_ITEMS;
window.srvKinds = srvKinds;
window.roadNames = roadNames;
window.FILTER_DEFS = FILTER_DEFS;
