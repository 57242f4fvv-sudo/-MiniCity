// ======================================
// Камера: размер холста, координаты экран<->мир, масштабирование.
// ======================================

// ======================================
// 3. РАЗМЕР ЭКРАНА
// ======================================

function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    canvas.width = rect.width * devicePixelRatio;
    canvas.height = rect.height * devicePixelRatio;

    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    render();
}

window.addEventListener("resize", resize);

new ResizeObserver(resize).observe(canvas);

// ======================================
// 4. КООРДИНАТЫ
// ======================================

function screenToWorld(x, y) {
    return {
        x: (x - cameraX) / zoom,
        y: (y - cameraY) / zoom
    };
}

function getCell(x, y) {
    const world = screenToWorld(x, y);
    return {
        x: Math.floor(world.x / CELL),
        y: Math.floor(world.y / CELL)
    };
}

function inBounds(cell) {
    return cell.x >= 0 && cell.y >= 0 &&
           cell.x < mapWidth && cell.y < mapHeight;
}

function cellCenter(cell) {
    return {
        x: cell.x * CELL + CELL / 2,
        y: cell.y * CELL + CELL / 2
    };
}

function localXY(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

// ======================================
// 14. МАСШТАБИРОВАНИЕ
// ======================================

function changeZoom(value) {
    const centerX = canvas.clientWidth / 2;
    const centerY = canvas.clientHeight / 2;

    const worldX = (centerX - cameraX) / zoom;
    const worldY = (centerY - cameraY) / zoom;

    zoom = Math.max(minZoom, Math.min(3, zoom * value));

    cameraX = centerX - worldX * zoom;
    cameraY = centerY - worldY * zoom;

    render();
}

document.getElementById("zoomIn").onclick = () => changeZoom(1.2);

canvas.addEventListener("wheel", e => {
    if (placing && ghost) {
        e.preventDefault();
        buildingRotated = !buildingRotated;
        rotateBtn.classList.toggle("active", buildingRotated);
        updateGhost(ghost);
        render();
    }
}, { passive: false });

document.getElementById("zoomOut").onclick = () => changeZoom(0.8);

window.resize = resize;
window.screenToWorld = screenToWorld;
window.getCell = getCell;
window.inBounds = inBounds;
window.cellCenter = cellCenter;
window.localXY = localXY;
window.changeZoom = changeZoom;
export { resize, screenToWorld, getCell, inBounds, cellCenter, localXY, changeZoom };
