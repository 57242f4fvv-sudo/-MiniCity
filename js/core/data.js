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
    res_cross_xl: { name: "Крылатый ЖК-комплекс",    w:  88, h: 88, color: "#9097a4", roof: "#4e5560", shape: "cross", detail: "windows", popCap: 350, cost: 3080 },
    res_oct_xl:   { name: "Башня-октагон ЖК",        w:  82, h: 82, color: "#949ba8", roof: "#535a66", shape: "oct", detail: "windows", popCap: 295, cost: 3010 },
    res_u_xl:     { name: "Дворцовый каре ЖК",       w:  92, h: 76, color: "#9299a6", roof: "#515864", shape: "U", detail: "windows", popCap: 330, cost: 2940 },
    res_l_xl:     { name: "Гранд-угловой дом",       w:  84, h: 54, color: "#969eab", roof: "#555c68", shape: "L", detail: "windows", popCap: 260, cost: 1880 },
    res_hex_l:    { name: "Шестигранный ЖК",         w:  62, h: 56, color: "#9ea5b2", roof: "#5e6572", shape: "hex", detail: "windows", popCap: 185, cost: 1460 },
    res_tri_l:    { name: "Треугольный ЖК",          w:  76, h: 66, color: "#9ba2ae", roof: "#5a616d", shape: "triangle", detail: "windows", popCap: 240, cost: 1410 },
    panel_mega:   { name: "Дом-лента",               w: 108, h: 20, color: "#969eab", roof: "#565d69", shape: "rect", detail: "windows", popCap: 250, cost: 1230 },
    bigsq:        { name: "Жилой комплекс",          w:  72, h: 24, color: "#9ea5b3", roof: "#5e6572", shape: "rect", detail: "bays", popCap: 220, cost: 1010 },
    res_l_long2:  { name: "Протяжённый Г-корпус",    w:  78, h: 28, color: "#9ea5b2", roof: "#5e6572", shape: "L", detail: "windows", popCap: 160, cost:  960 },
    panel_long:   { name: "Дом-панель",              w:  84, h: 18, color: "#9ea6b3", roof: "#5f6673", shape: "rect", detail: "windows", popCap: 190, cost:  900 },
    courtyard:    { name: "Дом с двором",            w:  46, h: 42, color: "#a8afb9", roof: "#686f7c", shape: "U", detail: "roofline", popCap: 130, cost:  890 },
    res_diag_p4:  { name: "Диагональный дом-лента",  w: 112, h: 22, color: "#9ca3b0", roof: "#5b626e", shape: "diag_panel", detail: "windows", popCap: 150, cost:  830 },
    res_l_long3:  { name: "Вытянутый Г-дом",         w:  72, h: 24, color: "#a2a9b6", roof: "#616874", shape: "L", detail: "windows", popCap: 138, cost:  780 },
    res_l_long1:  { name: "Длиннокрылый Г-дом",      w:  66, h: 26, color: "#a4abb8", roof: "#646b77", shape: "L", detail: "windows", popCap: 125, cost:  780 },
    block:        { name: "Панельный дом",           w:  64, h: 18, color: "#a4abb8", roof: "#656c78", shape: "rect", detail: "windows", popCap: 145, cost:  710 },
    res_diag_p3:  { name: "Диагональная секция ЖК",  w:  94, h: 20, color: "#a2a9b6", roof: "#626975", shape: "diag_panel", detail: "windows", popCap: 115, cost:  660 },
    tower_res:    { name: "Жилая высотка",           w:  32, h: 32, color: "#9fa6b2", roof: "#5b626e", shape: "rect", detail: "windows", popCap: 210, cost:  640 },
    res_l_m:      { name: "Г-образный особняк",      w:  38, h: 28, color: "#aeb5c1", roof: "#6e7582", shape: "L", detail: "roofline", popCap:  72, cost:  530 },
    lshape:       { name: "Угловой дом",             w:  48, h: 22, color: "#aab1bd", roof: "#6c7380", shape: "L", detail: "roofline", popCap:  90, cost:  520 },
    res_diag_p2:  { name: "Диагональный дом-блок",   w:  78, h: 18, color: "#aab1bd", roof: "#6a717e", shape: "diag_panel", detail: "windows", popCap:  84, cost:  520 },
    round_b:      { name: "Круглый дом-башня",       w:  30, h: 30, color: "#b2b8c4", roof: "#707784", shape: "circle", detail: "dome", popCap:  78, cost:  480 },
    villa:        { name: "Таунхаус",                w:  44, h: 16, color: "#b0b6c2", roof: "#717885", shape: "rect", detail: "terraced", popCap:  52, cost:  480 },
    res_diag_p5:  { name: "Диагональный жилой блок", w:  70, h: 16, color: "#aeb4c0", roof: "#6d7481", shape: "diag_panel", detail: "windows", popCap:  70, cost:  440 },
    res_diag_p1:  { name: "Диагональная панель-дом", w:  62, h: 16, color: "#b2b8c4", roof: "#707784", shape: "diag_panel", detail: "windows", popCap:  58, cost:  400 },
    res_l_xs3:    { name: "Угловой коттедж",         w:  30, h: 24, color: "#b4bac4", roof: "#767d89", shape: "L", detail: "roofline", popCap:  44, cost:  390 },
    round:        { name: "Башня-дом",               w:  26, h: 26, color: "#b8bec8", roof: "#777e8a", shape: "circle", detail: "dome", popCap:  60, cost:  390 },
    res_u_s:      { name: "Малый дворик",            w:  28, h: 24, color: "#b5bbc6", roof: "#767d8a", shape: "U", detail: "roofline", popCap:  46, cost:  380 },
    res_cross_s:  { name: "Крест-коттедж",           w:  26, h: 26, color: "#b6bcc6", roof: "#787f8c", shape: "cross", detail: "gable", popCap:  42, cost:  370 },
    res_l_xs2:    { name: "Компактный Г-дом",        w:  28, h: 22, color: "#b7bdc7", roof: "#79808c", shape: "L", detail: "roofline", popCap:  34, cost:  350 },
    duplex:       { name: "Дуплекс",                 w:  28, h: 16, color: "#b4bac4", roof: "#757c88", shape: "rect", detail: "terraced", popCap:  36, cost:  350 },
    house:        { name: "Жилой дом",               w:  24, h: 18, color: "#b6bcc6", roof: "#79808c", shape: "rect", detail: "roofline", popCap:  28, cost:  340 },
    res_l_xs1:    { name: "Малый Г-домик",           w:  24, h: 20, color: "#bcc2cc", roof: "#7f8692", shape: "L", detail: "gable", popCap:  24, cost:  300 },
    hut:          { name: "Коттедж",                 w:  18, h: 16, color: "#bcc2cc", roof: "#818894", shape: "rect", detail: "gable", popCap:  16, cost:  260 },
    shed_dacha_5: { name: "Компактная дача",         w:  15, h: 14, color: "#bbc1cb", roof: "#808793", shape: "rect", detail: "gable", popCap:  12, cost:  220 },
    shed_dacha_4: { name: "Дачный домик с террасой", w:  16, h: 13, color: "#b9bfc9", roof: "#7e8591", shape: "rect", detail: "roofline", popCap:  12, cost:  220 },
    shed_dacha_3: { name: "Узкий дачный домик",      w:  17, h: 12, color: "#bcc2cc", roof: "#828994", shape: "rect", detail: "gable", popCap:  11, cost:  220 },
    shed_dacha_2: { name: "Летняя дача",             w:  15, h: 13, color: "#c0c5cf", roof: "#878e99", shape: "rect", detail: "gable", popCap:  10, cost:  210 },
    shed_dacha_1: { name: "Садовый домик",           w:  16, h: 12, color: "#bec4ce", roof: "#858c97", shape: "rect", detail: "gable", popCap:  10, cost:  210 },
    res_tri_s:    { name: "Треугольный домик",       w:  20, h: 18, color: "#c0c5ce", roof: "#858c96", shape: "triangle", detail: "gable", popCap:  14, cost:  210 },
    shed:         { name: "Дачный домик",            w:  14, h: 12, color: "#c2c7d0", roof: "#8a919c", shape: "rect", detail: "gable", popCap:   8, cost:  200 },

    // === Коммерция (com) (от большего к меньшему) ===
    com_cross_xl: { name: "Сити-центр «Крест»",       w:  94, h: 94, color: "#8295ac", roof: "#2e4359", shape: "cross", detail: "windows", jobsCap: 165, cost: 3500 },
    com_u_xl:     { name: "П-образный торговый двор", w:  98, h: 82, color: "#8497ae", roof: "#30455c", shape: "U", detail: "skylight", jobsCap: 155, cost: 3360 },
    com_l_xl:     { name: "Г-образный бизнес-молл",   w:  92, h: 64, color: "#889bb2", roof: "#344a61", shape: "L", detail: "windows", jobsCap: 135, cost: 2400 },
    expo_com:     { name: "Деловой квартал",          w:  76, h: 52, color: "#8fa2b8", roof: "#3b5169", shape: "rect", detail: "windows", jobsCap: 110, cost: 2160 },
    com_hex_l:    { name: "Шестигранный сити-молл",   w:  68, h: 62, color: "#8fa2b8", roof: "#3b5169", shape: "hex", detail: "skylight", jobsCap:  88, cost: 1750 },
    mall:         { name: "Торговый центр",           w:  68, h: 44, color: "#8da1b8", roof: "#384e66", shape: "rect", detail: "skylight", jobsCap:  85, cost: 1660 },
    com_tri_l:    { name: "Треугольный молл",         w:  82, h: 70, color: "#8a9db4", roof: "#364c63", shape: "triangle", detail: "skylight", jobsCap: 104, cost: 1600 },
    oct:          { name: "Бизнес-башня",             w:  38, h: 38, color: "#94a7bd", roof: "#3f5670", shape: "rect", detail: "skylight", jobsCap:  52, cost:  860 },
    com_cross_m:  { name: "Торговый крест",           w:  44, h: 44, color: "#9eb0c4", roof: "#49617d", shape: "cross", detail: "skylight", jobsCap:  36, cost:  860 },
    market_hall:  { name: "Рыночный павильон",        w:  48, h: 32, color: "#a6b5c8", roof: "#526a85", shape: "pill", detail: "skylight", jobsCap:  34, cost:  850 },
    office:       { name: "Офис-центр",               w:  44, h: 30, color: "#9badc2", roof: "#465e7a", shape: "rect", detail: "windows", jobsCap:  40, cost:  800 },
    hex:          { name: "Пассаж",                   w:  38, h: 30, color: "#a3b3c7", roof: "#4e6682", shape: "rect", detail: "skylight", jobsCap:  26, cost:  700 },
    com_l_m:      { name: "Угловой магазин",          w:  42, h: 30, color: "#a2b2c6", roof: "#4d6581", shape: "L", detail: "awning", jobsCap:  28, cost:  600 },
    square:       { name: "Бутик-квартал",            w:  32, h: 28, color: "#aab9cc", roof: "#576f8a", shape: "rect", detail: "bays", jobsCap:  18, cost:  580 },
    com_u_m:      { name: "Кафе-дворик",              w:  36, h: 30, color: "#a5b5c8", roof: "#506884", shape: "U", detail: "awning", jobsCap:  22, cost:  550 },
    shop:         { name: "Магазин",                  w:  28, h: 20, color: "#b2c0d1", roof: "#607894", shape: "rect", detail: "awning", jobsCap:  14, cost:  400 },
    cafe:         { name: "Кафе / пекарня",           w:  20, h: 16, color: "#b6c4d4", roof: "#647c96", shape: "rect", detail: "awning", jobsCap:   8, cost:  280 },
    com_diam_s:   { name: "Ромб-киоск",               w:  24, h: 22, color: "#b0c0d3", roof: "#5c7490", shape: "diamond", detail: "awning", jobsCap:  11, cost:  260 },
    com_tri_s:    { name: "Треугольный ларёк",        w:  22, h: 20, color: "#b5c3d4", roof: "#627a96", shape: "triangle", detail: "awning", jobsCap:   9, cost:  230 },
    kiosk:        { name: "Киоск",                    w:  14, h: 12, color: "#bac6d4", roof: "#6b829c", shape: "rect", detail: "awning", jobsCap:   4, cost:  200 },

    // === Промышленность (ind) (от большего к меньшему) ===
    gigaplant:     { name: "Гигафабрика",                   w: 124, h: 76, color: "#a39c79", roof: "#524b2b", shape: "rect", detail: "gigaplant", jobsCap: 240, cost: 5000 },
    ind_cross_xl:  { name: "Мега-хаб «Крест»",              w:  98, h: 98, color: "#a19a77", roof: "#514a29", shape: "cross", detail: "gigaplant", jobsCap: 220, cost: 3800 },
    ind_u_xl:      { name: "П-образный логистический двор", w: 108, h: 84, color: "#a29b78", roof: "#534c2b", shape: "U", detail: "bays", jobsCap: 210, cost: 3780 },
    logistics_hub: { name: "Логистический хаб",             w:  96, h: 64, color: "#aba482", roof: "#5e5633", shape: "rect", detail: "bays", jobsCap: 135, cost: 3300 },
    ind_l_xl:      { name: "Г-образный промкомплекс",       w: 104, h: 72, color: "#a59e7b", roof: "#564f2d", shape: "L", detail: "chimney", jobsCap: 185, cost: 3030 },
    complex:       { name: "Промкомбинат",                  w:  84, h: 54, color: "#b3ad8e", roof: "#6b623d", shape: "rect", detail: "chimney", jobsCap:  88, cost: 2470 },
    ind_oct_l:     { name: "Восьмигранный цех",             w:  68, h: 64, color: "#b1ab8b", roof: "#675e39", shape: "oct", detail: "bays", jobsCap:  78, cost: 1990 },
    ind_tri_l:     { name: "Треугольный завод",             w:  86, h: 74, color: "#aba482", roof: "#5e5633", shape: "triangle", detail: "chimney", jobsCap: 105, cost: 1760 },
    factory:       { name: "Завод",                         w:  68, h: 44, color: "#b8b395", roof: "#736a44", shape: "rect", detail: "chimney", jobsCap:  54, cost: 1660 },
    chem_plant:    { name: "Химзавод",                      w:  78, h: 50, color: "#b5af8e", roof: "#6c633c", shape: "hex", detail: "chimney", jobsCap:  76, cost: 1630 },
    ind_l_long3:   { name: "Протяжённый Г-завод",           w: 102, h: 34, color: "#a69f7c", roof: "#58502e", shape: "L", detail: "chimney", jobsCap: 128, cost: 1460 },
    foundry:       { name: "Литейный цех",                  w:  58, h: 42, color: "#bcb697", roof: "#786f47", shape: "rect", detail: "chimney", jobsCap:  46, cost: 1380 },
    ind_l_mid2:    { name: "Угловой Г-терминал",            w:  64, h: 46, color: "#b0aa89", roof: "#665d38", shape: "L", detail: "bays", jobsCap:  74, cost: 1260 },
    cech:          { name: "Сборочный цех",                 w:  54, h: 38, color: "#beb99c", roof: "#7c734c", shape: "rect", detail: "skylight", jobsCap:  36, cost: 1180 },
    ind_l_long2:   { name: "Вытянутый Г-склад",             w:  88, h: 30, color: "#aba482", roof: "#5f5734", shape: "L", detail: "bays", jobsCap:  96, cost: 1140 },
    ind_cross_m:   { name: "Цех-крест",                     w:  48, h: 48, color: "#bab495", roof: "#756c45", shape: "cross", detail: "skylight", jobsCap:  34, cost: 1000 },
    ind_l_long1:   { name: "Длиннокрылый Г-цех",            w:  74, h: 28, color: "#b2ac8c", roof: "#69603b", shape: "L", detail: "bays", jobsCap:  78, cost:  920 },
    ind_l_mid1:    { name: "Средний Г-цех",                 w:  52, h: 38, color: "#b9b394", roof: "#756c46", shape: "L", detail: "skylight", jobsCap:  48, cost:  880 },
    ind_u_m:       { name: "П-образный склад",              w:  46, h: 36, color: "#bdb798", roof: "#797048", shape: "U", detail: "bays", jobsCap:  28, cost:  780 },
    warehouse:     { name: "Склад",                         w:  44, h: 28, color: "#c4bfa3", roof: "#857c54", shape: "rect", detail: "bays", jobsCap:  22, cost:  750 },
    ind_l_m:       { name: "Угловая мастерская",            w:  40, h: 28, color: "#c0ba9b", roof: "#7e754c", shape: "L", detail: "bays", jobsCap:  20, cost:  550 },
    ind_diam_m:    { name: "Ромб-склад",                    w:  36, h: 34, color: "#c2bc9d", roof: "#80774e", shape: "diamond", detail: "bays", jobsCap:  18, cost:  460 },
    ind_l_s2:      { name: "Компактный Г-склад",            w:  34, h: 24, color: "#c3bda0", roof: "#827950", shape: "L", detail: "bays", jobsCap:  22, cost:  430 },
    ind_l_s1:      { name: "Малый Г-цех",                   w:  28, h: 22, color: "#c8c2a5", roof: "#8a8158", shape: "L", detail: "skylight", jobsCap:  15, cost:  350 },
    workshop:      { name: "Мастерская",                    w:  22, h: 18, color: "#cfcab0", roof: "#968d64", shape: "rect", detail: "skylight", jobsCap:   9, cost:  320 },
    ind_tri_s:     { name: "Треугольный цех",               w:  24, h: 22, color: "#ccc7ac", roof: "#91885f", shape: "triangle", detail: "skylight", jobsCap:  12, cost:  250 },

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
    res_cross_xl: "res",
    res_oct_xl: "res",
    res_u_xl: "res",
    res_l_xl: "res",
    res_hex_l: "res",
    res_tri_l: "res",
    panel_mega: "res",
    bigsq: "res",
    res_l_long2: "res",
    panel_long: "res",
    courtyard: "res",
    res_diag_p4: "res",
    res_l_long3: "res",
    res_l_long1: "res",
    block: "res",
    res_diag_p3: "res",
    tower_res: "res",
    res_l_m: "res",
    lshape: "res",
    res_diag_p2: "res",
    round_b: "res",
    villa: "res",
    res_diag_p5: "res",
    res_diag_p1: "res",
    res_l_xs3: "res",
    round: "res",
    res_u_s: "res",
    res_cross_s: "res",
    res_l_xs2: "res",
    duplex: "res",
    house: "res",
    res_l_xs1: "res",
    hut: "res",
    shed_dacha_5: "res",
    shed_dacha_4: "res",
    shed_dacha_3: "res",
    shed_dacha_2: "res",
    shed_dacha_1: "res",
    res_tri_s: "res",
    shed: "res",
    com_cross_xl: "com",
    com_u_xl: "com",
    com_l_xl: "com",
    expo_com: "com",
    com_hex_l: "com",
    mall: "com",
    com_tri_l: "com",
    oct: "com",
    com_cross_m: "com",
    market_hall: "com",
    office: "com",
    hex: "com",
    com_l_m: "com",
    square: "com",
    com_u_m: "com",
    shop: "com",
    cafe: "com",
    com_diam_s: "com",
    com_tri_s: "com",
    kiosk: "com",
    gigaplant: "ind",
    ind_cross_xl: "ind",
    ind_u_xl: "ind",
    logistics_hub: "ind",
    ind_l_xl: "ind",
    complex: "ind",
    ind_oct_l: "ind",
    ind_tri_l: "ind",
    factory: "ind",
    chem_plant: "ind",
    ind_l_long3: "ind",
    foundry: "ind",
    ind_l_mid2: "ind",
    cech: "ind",
    ind_l_long2: "ind",
    ind_cross_m: "ind",
    ind_l_long1: "ind",
    ind_l_mid1: "ind",
    ind_u_m: "ind",
    warehouse: "ind",
    ind_l_m: "ind",
    ind_diam_m: "ind",
    ind_l_s2: "ind",
    ind_l_s1: "ind",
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
    diag_panel: 0.56,
    triangle: 0.5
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
    { id: "power",      label: "Электричество" },
    { id: "waste",      label: "Утилизация" },
    { id: "srv_med",    label: "Скорая" },
    { id: "srv_fire",   label: "Пожарная" },
    { id: "srv_police", label: "Милиция" }
];

function shapePath(r, shape, rotated) {
    const targetCtx = typeof ctx !== "undefined" ? ctx : (typeof window !== "undefined" ? window.ctx : null);
    if (!targetCtx) return;
    const w = r.x1 - r.x0, h = r.y1 - r.y0;
    const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    targetCtx.beginPath();
    if (shape === "circle") {
        targetCtx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
    } else if (shape === "pill") {
        const rad = Math.min(w, h) * 0.36;
        if (targetCtx.roundRect) {
            targetCtx.roundRect(r.x0, r.y0, w, h, rad);
        } else {
            targetCtx.rect(r.x0, r.y0, w, h);
        }
    } else if (shape === "diag_panel") {
        // Вытянутый ромб/панель по диагонали (узкая полоса, длинная ось)
        const rx = w * 0.56;
        const ry = Math.min(h * 0.34, w * 0.16);
        targetCtx.moveTo(cx, cy - ry);
        targetCtx.lineTo(cx + rx, cy);
        targetCtx.lineTo(cx, cy + ry);
        targetCtx.lineTo(cx - rx, cy);
        targetCtx.closePath();
    } else if (shape === "diamond") {
        targetCtx.moveTo(cx, r.y0);
        targetCtx.lineTo(r.x1, cy);
        targetCtx.lineTo(cx, r.y1);
        targetCtx.lineTo(r.x0, cy);
        targetCtx.closePath();
    } else if (shape === "triangle") {
        const pts = rotated
            ? [[r.x0, r.y0], [r.x1, cy], [r.x0, r.y1]]
            : [[cx, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
        pts.forEach(([px, py], i) => { if (i) targetCtx.lineTo(px, py); else targetCtx.moveTo(px, py); });
        targetCtx.closePath();
    } else if (shape === "hex" || shape === "oct") {
        const n = shape === "hex" ? 6 : 8;
        const off = shape === "hex" ? 0 : Math.PI / 8;
        for (let i = 0; i < n; i++) {
            const a = off + i * Math.PI * 2 / n;
            const x = cx + Math.cos(a) * w / 2, y = cy + Math.sin(a) * h / 2;
            if (i) targetCtx.lineTo(x, y); else targetCtx.moveTo(x, y);
        }
        targetCtx.closePath();
    } else if (shape === "L") {
        const armX = 0.46, armY = 0.46;
        const p = rotated
            ? [[0, 0], [1, 0], [1, armY], [armX, armY], [armX, 1], [0, 1]]
            : [[0, 0], [armX, 0], [armX, 1 - armY], [1, 1 - armY], [1, 1], [0, 1]];
        p.forEach(([u, v], i) => {
            const x = r.x0 + u * w, y = r.y0 + v * h;
            if (i) targetCtx.lineTo(x, y); else targetCtx.moveTo(x, y);
        });
        targetCtx.closePath();
    } else if (shape === "U") {
        const p = rotated
            ? [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0.72], [0.65, 0.72], [0.65, 0.28], [0, 0.28]]
            : [[0, 0], [0.28, 0], [0.28, 0.65], [0.72, 0.65], [0.72, 0], [1, 0], [1, 1], [0, 1]];
        p.forEach(([u, v], i) => {
            const x = r.x0 + u * w, y = r.y0 + v * h;
            if (i) targetCtx.lineTo(x, y); else targetCtx.moveTo(x, y);
        });
        targetCtx.closePath();
    } else if (shape === "cross") {
        const a = 0.28, b = 0.72;
        const p = [
            [a, 0], [b, 0], [b, a], [1, a], [1, b], [b, b],
            [b, 1], [a, 1], [a, b], [0, b], [0, a], [a, a]
        ];
        p.forEach(([u, v], i) => {
            const x = r.x0 + u * w, y = r.y0 + v * h;
            if (i) targetCtx.lineTo(x, y); else targetCtx.moveTo(x, y);
        });
        targetCtx.closePath();
    } else {
        targetCtx.rect(r.x0, r.y0, w, h);
    }
}

function typeArea(t) {
    return t.w * t.h * (SHAPE_FILL[t.shape || "rect"] || 0.85);
}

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

function getShapePolygonPoints(r, shape, rotated) {
    if (!r || !Number.isFinite(r.x0) || !Number.isFinite(r.y0) || !Number.isFinite(r.x1) || !Number.isFinite(r.y1)) {
        return [];
    }
    const w = r.x1 - r.x0, h = r.y1 - r.y0;
    const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    if (shape === "circle") {
        const pts = [];
        const n = 20;
        for (let i = 0; i < n; i++) {
            const a = (i * Math.PI * 2) / n;
            pts.push({ x: cx + Math.cos(a) * (w / 2), y: cy + Math.sin(a) * (h / 2) });
        }
        return pts;
    }
    if (shape === "pill") {
        const rad = Math.min(w, h) * 0.36;
        const pts = [];
        const steps = 6;
        const corners = [
            { x: r.x1 - rad, y: r.y0 + rad, start: -Math.PI / 2, end: 0 },
            { x: r.x1 - rad, y: r.y1 - rad, start: 0, end: Math.PI / 2 },
            { x: r.x0 + rad, y: r.y1 - rad, start: Math.PI / 2, end: Math.PI },
            { x: r.x0 + rad, y: r.y0 + rad, start: Math.PI, end: Math.PI * 1.5 }
        ];
        for (const c of corners) {
            for (let i = 0; i <= steps; i++) {
                const a = c.start + ((c.end - c.start) * i) / steps;
                pts.push({ x: c.x + Math.cos(a) * rad, y: c.y + Math.sin(a) * rad });
            }
        }
        return pts;
    }
    if (shape === "diag_panel") {
        const rx = w * 0.56;
        const ry = Math.min(h * 0.34, w * 0.16);
        return [
            { x: cx, y: cy - ry },
            { x: cx + rx, y: cy },
            { x: cx, y: cy + ry },
            { x: cx - rx, y: cy }
        ];
    }
    if (shape === "diamond") {
        return [
            { x: cx, y: r.y0 },
            { x: r.x1, y: cy },
            { x: cx, y: r.y1 },
            { x: r.x0, y: cy }
        ];
    }
    if (shape === "triangle") {
        const raw = rotated
            ? [[r.x0, r.y0], [r.x1, cy], [r.x0, r.y1]]
            : [[cx, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
        return raw.map(([px, py]) => ({ x: px, y: py }));
    }
    if (shape === "hex" || shape === "oct") {
        const n = shape === "hex" ? 6 : 8;
        const off = shape === "hex" ? 0 : Math.PI / 8;
        const pts = [];
        for (let i = 0; i < n; i++) {
            const a = off + (i * Math.PI * 2) / n;
            pts.push({ x: cx + Math.cos(a) * (w / 2), y: cy + Math.sin(a) * (h / 2) });
        }
        return pts;
    }
    if (shape === "L") {
        const armX = 0.46, armY = 0.46;
        const p = rotated
            ? [[0, 0], [1, 0], [1, armY], [armX, armY], [armX, 1], [0, 1]]
            : [[0, 0], [armX, 0], [armX, 1 - armY], [1, 1 - armY], [1, 1], [0, 1]];
        return p.map(([u, v]) => ({ x: r.x0 + u * w, y: r.y0 + v * h }));
    }
    if (shape === "U") {
        const p = rotated
            ? [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0.72], [0.65, 0.72], [0.65, 0.28], [0, 0.28]]
            : [[0, 0], [0.28, 0], [0.28, 0.65], [0.72, 0.65], [0.72, 0], [1, 0], [1, 1], [0, 1]];
        return p.map(([u, v]) => ({ x: r.x0 + u * w, y: r.y0 + v * h }));
    }
    if (shape === "cross") {
        const a = 0.28, b = 0.72;
        const p = [
            [a, 0], [b, 0], [b, a], [1, a], [1, b], [b, b],
            [b, 1], [a, 1], [a, b], [0, b], [0, a], [a, a]
        ];
        return p.map(([u, v]) => ({ x: r.x0 + u * w, y: r.y0 + v * h }));
    }
    return [
        { x: r.x0, y: r.y0 },
        { x: r.x1, y: r.y0 },
        { x: r.x1, y: r.y1 },
        { x: r.x0, y: r.y1 }
    ];
}

function resolveBuildingTypeKey(lot) {
    if (!lot || typeof lot !== "object") return null;
    const candidates = [lot.type, lot.kind, lot.bType, lot.buildingType, lot.building, lot.id];
    const map = (typeof buildingTypes === "object" && buildingTypes)
        ? buildingTypes
        : (typeof window !== "undefined" && window.buildingTypes ? window.buildingTypes : null);
    if (!map) return null;
    for (const c of candidates) {
        if (typeof c === "string" && c in map) return c;
    }
    return null;
}

function getLotPolygonPoints(lot) {
    if (!lot || typeof lot !== "object") return [];
    const map = (typeof buildingTypes === "object" && buildingTypes)
        ? buildingTypes
        : (typeof window !== "undefined" && window.buildingTypes ? window.buildingTypes : null);
    const key = resolveBuildingTypeKey(lot);
    const bType = key && map ? map[key] : null;
    const shape = lot.shape || lot.bShape || (bType && bType.shape) || "rect";
    const rotated = Boolean(lot.rotated ?? lot.rot ?? lot.flip);
    let x0 = lot.x0, y0 = lot.y0, x1 = lot.x1, y1 = lot.y1;
    if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) {
        const cx = Number.isFinite(lot.cx) ? lot.cx : (Number.isFinite(lot.x) ? lot.x : NaN);
        const cy = Number.isFinite(lot.cy) ? lot.cy : (Number.isFinite(lot.y) ? lot.y : NaN);
        const w = Number.isFinite(lot.w) ? lot.w : (bType && Number.isFinite(bType.w) ? bType.w : NaN);
        const h = Number.isFinite(lot.h) ? lot.h : (bType && Number.isFinite(bType.h) ? bType.h : NaN);
        if (Number.isFinite(cx) && Number.isFinite(cy) && Number.isFinite(w) && Number.isFinite(h)) {
            x0 = cx - w / 2; y0 = cy - h / 2; x1 = cx + w / 2; y1 = cy + h / 2;
        }
    }
    if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) {
        return [];
    }
    return getShapePolygonPoints({ x0, y0, x1, y1 }, shape, rotated);
}

window.shapePath = shapePath;
window.getShapePolygonPoints = getShapePolygonPoints;
window.getLotPolygonPoints = getLotPolygonPoints;
window.typeArea = typeArea;

export {
    roadSettings,
    buildingTypes,
    TERR,
    GREEN,
    SHAPE_FILL,
    GAME_MONTHS,
    GAME_WEEKDAYS,
    PORT_ITEMS,
    srvKinds,
    roadNames,
    FILTER_DEFS,
    shapePath,
    getShapePolygonPoints,
    getLotPolygonPoints,
    typeArea
};
