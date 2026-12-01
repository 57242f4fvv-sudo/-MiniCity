// ======================================
// Глобальное состояние игры (ES-модуль): холст, камера, списки объектов, склады и экономика.
// ======================================

export const state = {
    canvas: document.getElementById("map"),
    ctx: null,
    CELL: 32,
    mapWidth: 128,
    mapHeight: 128,
    minZoom: 0.35,
    zoom: 1,
    cameraX: 0,
    cameraY: 0,
    gridVisible: true,
    hudVisible: true,
    selectedTool: "road",
    roads: [],
    rails: [],
    currentRail: null,
    drawingRail: false,
    railMode: "track",
    intersections: [],
    buildings: [],
    selectedBuilding: "house",
    buildingCat: "res",
    selectedRoad: "normal",
    roadMode: "road",
    buildingRotated: false,
    placing: false,
    ghost: null,
    lots: [],
    parks: [],
    currentPark: null,
    parking: false,
    parkLast: null,
    lotStart: null,
    lotGhost: null,
    roadsSorted: [],
    roadNodes: [],
    roadSig: "",
    roadBreak: false,
    driveSegs: [],
    greens: [],
    terr: [],
    currentTerr: null,
    selectedGreen: "park",
    selectedTerr: 0,
    brushRadius: 22,
    hoverWorld: null,
    view: { x0: 0, y0: 0, x1: 0, y1: 0 },
    PARK_W: 6,
    pointers: new Map(),
    drawing: false,
    erasing: false,
    lastCell: null,
    lastErase: null,
    currentRoad: null,
    ships: [],
    selectedPortItem: "ship_cargo",
    activeFilter: "none",
    pipes: [],
    currentPipe: null,
    drawingPipe: false,
    powerLines: [],
    currentPowerLine: null,
    drawingPowerLine: false,
    wastePipes: [],
    currentWastePipe: null,
    drawingWastePipe: false,
    selectedResCategory: "extract",
    selectedResItem: "mine_iron",
    selectedOreType: "iron",
    resActionMode: "zone",
    oreZones: [],
    oreZoneStart: null,
    oreZoneGhost: null,
    totalMarketSales: 0,
    cityStock: {
        oil: 0, coal: 0, gold: 0, copper: 0, iron: 0, uranium: 0, diamond: 0,
        oil_ingot: 0, coal_ingot: 0, gold_ingot: 0, copper_ingot: 0, iron_ingot: 0, uranium_ingot: 0, diamond_ingot: 0
    },
    lastResourceEconomics: {
        extractOpex: 0,
        refineOpex: 0,
        netResDelta: 0,
        activeExtractUnits: 0,
        activeRefineUnits: 0,
        idleRefineUnits: 0,
        bottleneckInfo: ""
    },
    budget: 25000,
    day: 1,
    simSpeed: 1,
    simAccum: 0,
    lastIncomeDelta: 0,
    selectedServiceKind: "med",
    stats: null,
    statsSig: -1,
    calViewYear: 1,
    calViewMonthIdx: 0,
    calViewSyncedToDay: -1,
    menu: document.getElementById("menu"),
    saveModal: document.getElementById("saveModal"),
    selectedWorldBiome: "river",
    worldWaterLevel: 0.5,
    worldRoughness: 0.55,
    worldBeachLevel: 0.6,
    worldSeed: 482910,
    pinchStartDistance: 0,
    pinchStartZoom: 1,
    pinchWorldX: 0,
    pinchWorldY: 0,
    multiTouchGesture: false
};

state.ctx = state.canvas.getContext("2d");

export const ORE_TYPES = {
    oil:     { name: "Нефть",   short: "Нефть",   ingotName: "Нефтяной слиток",   rawPrice: 18,  ingotPrice: 30,  fill: "rgba(68, 76, 92, 0.42)",   stroke: "#8d99ad", dot: "#3a4252", orePerPx: 0.032 },
    coal:    { name: "Уголь",   short: "Уголь",   ingotName: "Коксовый слиток",   rawPrice: 12,  ingotPrice: 21,  fill: "rgba(82, 86, 94, 0.40)",   stroke: "#9aa1ad", dot: "#34373d", orePerPx: 0.042 },
    gold:    { name: "Золото",  short: "Золото",  ingotName: "Золотой слиток",    rawPrice: 68,  ingotPrice: 108, fill: "rgba(218, 176, 54, 0.36)", stroke: "#f0c84b", dot: "#d4a422", orePerPx: 0.018 },
    copper:  { name: "Медь",    short: "Медь",    ingotName: "Медный слиток",     rawPrice: 21,  ingotPrice: 35,  fill: "rgba(184, 118, 74, 0.34)", stroke: "#d48b59", dot: "#b36734", orePerPx: 0.036 },
    iron:    { name: "Железо",  short: "Железо",  ingotName: "Железный слиток",   rawPrice: 15,  ingotPrice: 26,  fill: "rgba(148, 124, 102, 0.34)",stroke: "#b89b7e", dot: "#8a6d52", orePerPx: 0.045 },
    uranium: { name: "Уран",    short: "Уран",    ingotName: "Урановый слиток",   rawPrice: 83,  ingotPrice: 132, fill: "rgba(76, 175, 110, 0.34)", stroke: "#6ee79a", dot: "#2e8b57", orePerPx: 0.016 },
    diamond: { name: "Алмазы",  short: "Алмазы",  ingotName: "Алмазный слиток",   rawPrice: 105, ingotPrice: 168, fill: "rgba(110, 195, 245, 0.34)",stroke: "#7dd3fc", dot: "#0284c7", orePerPx: 0.014 }
};

export const RESOURCE_BUILDINGS = {
    mine_oil:     { name: "Нефтедобыча",    w: 30, h: 30, color: "#787f8a", roof: "#38414d", shape: "hex",  resCat: "extract", oreType: "oil",     minPerDay: 6, maxPerDay: 24, rawPerUnit: 1, yieldRatio: 1, cost: 950,  upkeep: 80 },
    mine_coal:    { name: "Угольная шахта",  w: 36, h: 28, color: "#686c73", roof: "#3b3e45", shape: "rect", resCat: "extract", oreType: "coal",    minPerDay: 8, maxPerDay: 30, rawPerUnit: 1, yieldRatio: 1, cost: 650,  upkeep: 55 },
    mine_gold:    { name: "Золотой прииск",  w: 34, h: 28, color: "#c9b36b", roof: "#8f7524", shape: "rect", resCat: "extract", oreType: "gold",    minPerDay: 3, maxPerDay: 12, rawPerUnit: 1, yieldRatio: 1, cost: 1200, upkeep: 110 },
    mine_copper:  { name: "Медный рудник",   w: 36, h: 26, color: "#b58b67", roof: "#7d5432", shape: "rect", resCat: "extract", oreType: "copper",  minPerDay: 6, maxPerDay: 24, rawPerUnit: 1, yieldRatio: 1, cost: 800,  upkeep: 70 },
    mine_iron:    { name: "Железный рудник", w: 34, h: 26, color: "#9c8d7a", roof: "#6b5c4b", shape: "rect", resCat: "extract", oreType: "iron",    minPerDay: 8, maxPerDay: 28, rawPerUnit: 1, yieldRatio: 1, cost: 720,  upkeep: 60 },
    mine_uranium: { name: "Урановый рудник", w: 34, h: 28, color: "#76a888", roof: "#2f6b47", shape: "rect", resCat: "extract", oreType: "uranium", minPerDay: 3, maxPerDay: 10, rawPerUnit: 1, yieldRatio: 1, cost: 1400, upkeep: 125 },
    mine_diamond: { name: "Алмазная копь",   w: 34, h: 28, color: "#88bdd6", roof: "#255d7a", shape: "rect", resCat: "extract", oreType: "diamond", minPerDay: 2, maxPerDay: 9,  rawPerUnit: 1, yieldRatio: 1, cost: 1550, upkeep: 140 },

    refinery_oil:     { name: "НПЗ (Слитки нефти)",   w: 66, h: 44, color: "#9ca5b0", roof: "#364557", shape: "rect", resCat: "refine", oreType: "oil",     minPerDay: 4, maxPerDay: 16, rawPerUnit: 1.2, yieldRatio: 1, cost: 1900, upkeep: 50 },
    smelt_coal:       { name: "Коксовый завод",       w: 54, h: 36, color: "#7e848f", roof: "#42464f", shape: "rect", resCat: "refine", oreType: "coal",    minPerDay: 5, maxPerDay: 20, rawPerUnit: 1.2, yieldRatio: 1, cost: 1350, upkeep: 53 },
    smelt_gold:       { name: "Плавильня золота",     w: 52, h: 36, color: "#cfc188", roof: "#78621c", shape: "rect", resCat: "refine", oreType: "gold",    minPerDay: 2, maxPerDay: 10, rawPerUnit: 1.2, yieldRatio: 1, cost: 1850, upkeep: 90 },
    smelt_copper:     { name: "Медеплавильный з-д",   w: 54, h: 38, color: "#c29b78", roof: "#754f2d", shape: "rect", resCat: "refine", oreType: "copper",  minPerDay: 5, maxPerDay: 18, rawPerUnit: 1.2, yieldRatio: 1, cost: 1450, upkeep: 60 },
    smelt_iron:       { name: "Литейный завод (Fe)",  w: 58, h: 40, color: "#a8b0ba", roof: "#4c5663", shape: "rect", resCat: "refine", oreType: "iron",    minPerDay: 6, maxPerDay: 22, rawPerUnit: 1.2, yieldRatio: 1, cost: 1500, upkeep: 63 },
    smelt_uranium:    { name: "Завод обогащения (U)", w: 56, h: 38, color: "#8cb89c", roof: "#255939", shape: "rect", resCat: "refine", oreType: "uranium", minPerDay: 2, maxPerDay: 8,  rawPerUnit: 1.2, yieldRatio: 1, cost: 2100, upkeep: 88 },
    smelt_diamond:    { name: "Гранильный завод",     w: 52, h: 36, color: "#9ac6db", roof: "#1f4f66", shape: "rect", resCat: "refine", oreType: "diamond", minPerDay: 2, maxPerDay: 8,  rawPerUnit: 1.2, yieldRatio: 1, cost: 2200, upkeep: 112 }
};

window.gameState = state;
window.ORE_TYPES = ORE_TYPES;
window.RESOURCE_BUILDINGS = RESOURCE_BUILDINGS;

const syncedKeys = [
    "canvas", "ctx", "CELL", "mapWidth", "mapHeight", "minZoom", "zoom",
    "cameraX", "cameraY", "gridVisible", "hudVisible", "selectedTool",
    "roads", "rails", "currentRail", "drawingRail", "railMode",
    "intersections", "buildings", "selectedBuilding", "buildingCat",
    "selectedRoad", "roadMode", "buildingRotated", "placing", "ghost",
    "lots", "parks", "currentPark", "parking", "parkLast", "lotStart",
    "lotGhost", "roadsSorted", "roadNodes", "roadSig", "roadBreak",
    "driveSegs", "greens", "terr", "currentTerr", "selectedGreen",
    "selectedTerr", "brushRadius", "hoverWorld", "view", "PARK_W",
    "pointers", "drawing", "erasing", "lastCell", "lastErase", "currentRoad",
    "ships", "selectedPortItem", "activeFilter", "pipes", "currentPipe",
    "drawingPipe", "powerLines", "currentPowerLine", "drawingPowerLine",
    "wastePipes", "currentWastePipe", "drawingWastePipe",
    "selectedResCategory", "selectedResItem", "selectedOreType",
    "resActionMode", "oreZones", "oreZoneStart", "oreZoneGhost",
    "totalMarketSales", "cityStock", "lastResourceEconomics",
    "budget", "day", "simSpeed", "simAccum", "lastIncomeDelta",
    "selectedServiceKind", "stats", "statsSig", "calViewYear",
    "calViewMonthIdx", "calViewSyncedToDay", "menu", "saveModal",
    "selectedWorldBiome", "worldWaterLevel", "worldRoughness",
    "worldBeachLevel", "worldSeed", "pinchStartDistance", "pinchStartZoom",
    "pinchWorldX", "pinchWorldY", "multiTouchGesture"
];

for (const k of syncedKeys) {
    if (!(k in window)) {
        Object.defineProperty(window, k, {
            get() { return state[k]; },
            set(v) { state[k] = v; },
            configurable: true
        });
    }
}
