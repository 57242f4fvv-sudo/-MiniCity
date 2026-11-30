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

// Спокойная, естественная палитра зданий и крыш (резиденции, коммерция и промзона отсортированы от большего к меньшему; цены от $200 до $5000)
const buildingTypes = {
    // === Жилые (res) (от большего к меньшему) ===
    res_pent_xl: { name: "Пентагон-квартал",    w:  96, h: 88, color: "#959ca8", roof: "#545b66", shape: "pentagon", detail: "windows", popCap: 340, cost: 3090 },
    res_chev_xl: { name: "Мега-шеврон ЖК",      w: 114, h: 68, color: "#9198a5", roof: "#4f5661", shape: "chevron", detail: "windows", popCap: 380, cost: 2730 },
    res_cross_l: { name: "Крестообразный ЖК",   w:  68, h: 68, color: "#9ba2ae", roof: "#5a616d", shape: "cross", detail: "windows", popCap: 245, cost: 1890 },
    res_trap_l:  { name: "Гранд-трапеция",      w:  86, h: 42, color: "#99a0ad", roof: "#59606c", shape: "trapezoid", detail: "windows", popCap: 215, cost: 1650 },
    res_tri_l:   { name: "Треугольный ЖК",      w:  74, h: 64, color: "#9da4b0", roof: "#5d6470", shape: "triangle", detail: "windows", popCap: 235, cost: 1340 },
    panel_mega:  { name: "Дом-лента",           w: 108, h: 20, color: "#969eab", roof: "#565d69", shape: "rect", detail: "windows", popCap: 250, cost: 1230 },
    bigsq:       { name: "Жилой комплекс",      w:  72, h: 24, color: "#9ea5b3", roof: "#5e6572", shape: "rect", detail: "bays", popCap: 220, cost: 1010 },
    panel_long:  { name: "Дом-панель",          w:  84, h: 18, color: "#9ea6b3", roof: "#5f6673", shape: "rect", detail: "windows", popCap: 190, cost:  900 },
    courtyard:   { name: "Дом с двором",        w:  46, h: 42, color: "#a8afb9", roof: "#686f7c", shape: "U", detail: "roofline", popCap: 130, cost:  890 },
    block:       { name: "Панельный дом",       w:  64, h: 18, color: "#a4abb8", roof: "#656c78", shape: "rect", detail: "windows", popCap: 145, cost:  710 },
    tower_res:   { name: "Жилая высотка",       w:  32, h: 32, color: "#9fa6b2", roof: "#5b626e", shape: "rect", detail: "windows", popCap: 210, cost:  640 },
    res_chev_m:  { name: "Шеврон-дом",          w:  46, h: 30, color: "#a9b0bc", roof: "#686f7c", shape: "chevron", detail: "roofline", popCap:  96, cost:  580 },
    res_trap_m:  { name: "Трапеция-резиденция", w:  42, h: 26, color: "#abb2be", roof: "#6b727f", shape: "trapezoid", detail: "terraced", popCap:  76, cost:  580 },
    res_pent_m:  { name: "Пятиугольный дом",    w:  36, h: 34, color: "#aeb4c0", roof: "#6e7582", shape: "pentagon", detail: "roofline", popCap:  85, cost:  540 },
    res_pill_m:  { name: "Капсульный дом",      w:  40, h: 22, color: "#adb4c0", roof: "#6d7481", shape: "pill", detail: "terraced", popCap:  64, cost:  530 },
    lshape:      { name: "Угловой дом",         w:  48, h: 22, color: "#aab1bd", roof: "#6c7380", shape: "L", detail: "roofline", popCap:  90, cost:  520 },
    villa:       { name: "Таунхаус",            w:  44, h: 16, color: "#b0b6c2", roof: "#717885", shape: "rect", detail: "terraced", popCap:  52, cost:  480 },
    round:       { name: "Башня-дом",           w:  26, h: 26, color: "#b8bec8", roof: "#777e8a", shape: "circle", detail: "dome", popCap:  60, cost:  390 },
    duplex:      { name: "Дуплекс",             w:  28, h: 16, color: "#b4bac4", roof: "#757c88", shape: "rect", detail: "terraced", popCap:  36, cost:  350 },
    house:       { name: "Жилой дом",           w:  24, h: 18, color: "#b6bcc6", roof: "#79808c", shape: "rect", detail: "roofline", popCap:  28, cost:  340 },
    hut:         { name: "Коттедж",             w:  18, h: 16, color: "#bcc2cc", roof: "#818894", shape: "rect", detail: "gable", popCap:  16, cost:  260 },
    res_tri_s:   { name: "Треугольный домик",   w:  20, h: 18, color: "#c0c5ce", roof: "#858c96", shape: "triangle", detail: "gable", popCap:  14, cost:  210 },
    shed:        { name: "Дачный домик",        w:  14, h: 12, color: "#c2c7d0", roof: "#8a919c", shape: "rect", detail: "gable", popCap:   8, cost:  200 },

    // === Коммерция (com) (от большего к меньшему) ===
    com_pent_xl: { name: "Экспо-пентагон",     w: 102, h: 92, color: "#8699b0", roof: "#32475e", shape: "pentagon", detail: "windows", jobsCap: 145, cost: 3420 },
    com_chev_xl: { name: "Шеврон-бизнеспарк",  w: 118, h: 72, color: "#8396ad", roof: "#2f445a", shape: "chevron", detail: "windows", jobsCap: 165, cost: 2980 },
    expo_com:    { name: "Деловой квартал",    w:  76, h: 52, color: "#8fa2b8", roof: "#3b5169", shape: "rect", detail: "windows", jobsCap: 110, cost: 2160 },
    com_trap_xl: { name: "Торговая трапеция",  w:  94, h: 48, color: "#899cb2", roof: "#354b62", shape: "trapezoid", detail: "skylight", jobsCap: 112, cost: 2030 },
    mall:        { name: "Торговый центр",     w:  68, h: 44, color: "#8da1b8", roof: "#384e66", shape: "rect", detail: "skylight", jobsCap:  85, cost: 1660 },
    com_hex_l:   { name: "Шестигранный молл",  w:  64, h: 58, color: "#92a4ba", roof: "#3c526a", shape: "hex", detail: "skylight", jobsCap:  78, cost: 1560 },
    com_tri_l:   { name: "Треугольный молл",   w:  78, h: 66, color: "#8c9fb5", roof: "#374d64", shape: "triangle", detail: "skylight", jobsCap:  98, cost: 1450 },
    oct:         { name: "Бизнес-башня",       w:  38, h: 38, color: "#94a7bd", roof: "#3f5670", shape: "rect", detail: "skylight", jobsCap:  52, cost:  860 },
    market_hall: { name: "Рыночный павильон",  w:  48, h: 32, color: "#a6b5c8", roof: "#526a85", shape: "pill", detail: "skylight", jobsCap:  34, cost:  850 },
    office:      { name: "Офис-центр",         w:  44, h: 30, color: "#9badc2", roof: "#465e7a", shape: "rect", detail: "windows", jobsCap:  40, cost:  800 },
    com_trap_m:  { name: "Трапеция-галерея",   w:  50, h: 28, color: "#9eb0c4", roof: "#49617d", shape: "trapezoid", detail: "awning", jobsCap:  36, cost:  710 },
    com_pent_m:  { name: "Пятиугольный центр", w:  42, h: 40, color: "#a0b0c4", roof: "#4b637f", shape: "pentagon", detail: "skylight", jobsCap:  38, cost:  710 },
    hex:         { name: "Пассаж",             w:  38, h: 30, color: "#a3b3c7", roof: "#4e6682", shape: "rect", detail: "skylight", jobsCap:  26, cost:  700 },
    com_chev_m:  { name: "Шеврон-офис",        w:  48, h: 32, color: "#9cb0c4", roof: "#475f7b", shape: "chevron", detail: "windows", jobsCap:  42, cost:  630 },
    square:      { name: "Бутик-квартал",      w:  32, h: 28, color: "#aab9cc", roof: "#576f8a", shape: "rect", detail: "bays", jobsCap:  18, cost:  580 },
    shop:        { name: "Магазин",            w:  28, h: 20, color: "#b2c0d1", roof: "#607894", shape: "rect", detail: "awning", jobsCap:  14, cost:  400 },
    com_diam_s:  { name: "Ромб-павильон",      w:  26, h: 24, color: "#aec0d3", roof: "#5a728e", shape: "diamond", detail: "awning", jobsCap:  13, cost:  290 },
    cafe:        { name: "Кафе / пекарня",     w:  20, h: 16, color: "#b6c4d4", roof: "#647c96", shape: "rect", detail: "awning", jobsCap:   8, cost:  280 },
    com_tri_s:   { name: "Треугольный ларёк",  w:  22, h: 20, color: "#b5c3d4", roof: "#627a96", shape: "triangle", detail: "awning", jobsCap:   9, cost:  230 },
    kiosk:       { name: "Киоск",              w:  14, h: 12, color: "#bac6d4", roof: "#6b829c", shape: "rect", detail: "awning", jobsCap:   4, cost:  200 },

    // === Промышленность (ind) (от большего к меньшему) ===
    gigaplant:     { name: "Гигафабрика",        w: 124, h: 76, color: "#a39c79", roof: "#524b2b", shape: "rect", detail: "gigaplant", jobsCap: 240, cost: 5000 },
    ind_pent_xl:   { name: "Пентагон-завод",     w: 108, h: 98, color: "#a69f7c", roof: "#57502e", shape: "pentagon", detail: "chimney", jobsCap: 195, cost: 3850 },
    ind_chev_xl:   { name: "Шеврон-индустрия",   w: 128, h: 80, color: "#a09976", roof: "#4e4727", shape: "chevron", detail: "gigaplant", jobsCap: 260, cost: 3560 },
    logistics_hub: { name: "Логистический хаб",  w:  96, h: 64, color: "#aba482", roof: "#5e5633", shape: "rect", detail: "bays", jobsCap: 135, cost: 3300 },
    complex:       { name: "Промкомбинат",       w:  84, h: 54, color: "#b3ad8e", roof: "#6b623d", shape: "rect", detail: "chimney", jobsCap:  88, cost: 2470 },
    ind_trap_xl:   { name: "Металлург-трапеция", w: 100, h: 52, color: "#a8a17e", roof: "#595230", shape: "trapezoid", detail: "chimney", jobsCap: 142, cost: 2320 },
    ind_u_l:       { name: "П-образный док",     w:  88, h: 60, color: "#ada787", roof: "#625935", shape: "U", detail: "bays", jobsCap: 115, cost: 2250 },
    ind_oct_l:     { name: "Восьмигранный цех",  w:  66, h: 62, color: "#b2ac8d", roof: "#69603b", shape: "oct", detail: "bays", jobsCap:  72, cost: 1870 },
    factory:       { name: "Завод",              w:  68, h: 44, color: "#b8b395", roof: "#736a44", shape: "rect", detail: "chimney", jobsCap:  54, cost: 1660 },
    chem_plant:    { name: "Химзавод",           w:  78, h: 50, color: "#b5af8e", roof: "#6c633c", shape: "hex", detail: "chimney", jobsCap:  76, cost: 1630 },
    ind_tri_l:     { name: "Треугольный завод",  w:  82, h: 70, color: "#afa989", roof: "#655c38", shape: "triangle", detail: "chimney", jobsCap:  96, cost: 1600 },
    foundry:       { name: "Литейный цех",       w:  58, h: 42, color: "#bcb697", roof: "#786f47", shape: "rect", detail: "chimney", jobsCap:  46, cost: 1380 },
    cech:          { name: "Сборочный цех",      w:  54, h: 38, color: "#beb99c", roof: "#7c734c", shape: "rect", detail: "skylight", jobsCap:  36, cost: 1180 },
    ind_pent_m:    { name: "Пятиугольный цех",   w:  46, h: 44, color: "#bbb596", roof: "#766d46", shape: "pentagon", detail: "bays", jobsCap:  44, cost:  830 },
    ind_trap_m:    { name: "Трапеция-склад",     w:  52, h: 30, color: "#b9b394", roof: "#746b44", shape: "trapezoid", detail: "bays", jobsCap:  38, cost:  780 },
    warehouse:     { name: "Склад",              w:  44, h: 28, color: "#c4bfa3", roof: "#857c54", shape: "rect", detail: "bays", jobsCap:  22, cost:  750 },
    ind_chev_m:    { name: "Шеврон-цех",         w:  50, h: 34, color: "#b7b192", roof: "#716842", shape: "chevron", detail: "skylight", jobsCap:  40, cost:  690 },
    workshop:      { name: "Мастерская",         w:  22, h: 18, color: "#cfcab0", roof: "#968d64", shape: "rect", detail: "skylight", jobsCap:   9, cost:  320 },
    ind_tri_s:     { name: "Треугольный цех",    w:  24, h: 22, color: "#ccc7ac", roof: "#91885f", shape: "triangle", detail: "skylight", jobsCap:  12, cost:  250 },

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
    res_pent_xl: "res",
    res_chev_xl: "res",
    res_cross_l: "res",
    res_trap_l: "res",
    res_tri_l: "res",
    panel_mega: "res",
    bigsq: "res",
    panel_long: "res",
    courtyard: "res",
    block: "res",
    tower_res: "res",
    res_chev_m: "res",
    res_trap_m: "res",
    res_pent_m: "res",
    res_pill_m: "res",
    lshape: "res",
    villa: "res",
    round: "res",
    duplex: "res",
    house: "res",
    hut: "res",
    res_tri_s: "res",
    shed: "res",
    com_pent_xl: "com",
    com_chev_xl: "com",
    expo_com: "com",
    com_trap_xl: "com",
    mall: "com",
    com_hex_l: "com",
    com_tri_l: "com",
    oct: "com",
    market_hall: "com",
    office: "com",
    com_trap_m: "com",
    com_pent_m: "com",
    hex: "com",
    com_chev_m: "com",
    square: "com",
    shop: "com",
    com_diam_s: "com",
    cafe: "com",
    com_tri_s: "com",
    kiosk: "com",
    gigaplant: "ind",
    ind_pent_xl: "ind",
    ind_chev_xl: "ind",
    logistics_hub: "ind",
    complex: "ind",
    ind_trap_xl: "ind",
    ind_u_l: "ind",
    ind_oct_l: "ind",
    factory: "ind",
    chem_plant: "ind",
    ind_tri_l: "ind",
    foundry: "ind",
    cech: "ind",
    ind_pent_m: "ind",
    ind_trap_m: "ind",
    warehouse: "ind",
    ind_chev_m: "ind",
    workshop: "ind",
    ind_tri_s: "ind",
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

const SHAPE_FILL = {
    rect: 1,
    pill: 0.92,
    circle: 0.785,
    hex: 0.75,
    oct: 0.83,
    L: 0.75,
    U: 0.78,
    cross: 0.74,
    diamond: 0.55,
    triangle: 0.5,
    pentagon: 0.68,
    trapezoid: 0.82,
    chevron: 0.65
};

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
