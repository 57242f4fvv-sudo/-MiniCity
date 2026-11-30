// ======================================
// Запуск игры: старт новой карты, кнопки размеров карты, первая отрисовка.
// ======================================

function startGame(size) {
    mapWidth = size;
    mapHeight = size;

    roads = [];
    rails = [];
    intersections = [];
    buildings = [];
    lots = [];
    parks = [];
    greens = [];
    ships = [];
    currentTerr = null;
    generateWorld(selectedWorldBiome);
    lotStart = null;
    lotGhost = null;
    currentPark = null;
    parking = false;
    placing = false;
    ghost = null;
    currentRoad = null;
    pointers.clear();
    drawing = false;
    erasing = false;
    multiTouchGesture = false;
    lastCell = null;
    lastErase = null;

    const w = canvas.clientWidth || 390;
    const h = canvas.clientHeight || 600;
    const mapPx = size * CELL;

    minZoom = Math.min(0.35, 0.9 * Math.min(w, h) / mapPx);
    zoom = 1;
    cameraX = w / 2 - mapPx / 2;
    cameraY = h / 2 - mapPx / 2;

    budget = 25000;
    day = 1;
    simAccum = 0;
    statsSig = -1;
    updateSimBar();
    menu.classList.add("hidden");
    resize();
}

resize();

window.startGame = startGame;
export { startGame };
