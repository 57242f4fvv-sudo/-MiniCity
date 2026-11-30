// ======================================
// Камера: размер холста, координаты экран<->мир, масштабирование.
// ======================================

const MIN_CAMERA_ZOOM = 0.35;
const MAX_CAMERA_ZOOM = 3;
const CAMERA_OVERSCROLL = 120;

function getSafeMinZoom() {
    if (typeof minZoom === "number" && Number.isFinite(minZoom) && minZoom > 0) {
        return Math.max(MIN_CAMERA_ZOOM, minZoom);
    }
    return MIN_CAMERA_ZOOM;
}

function clampZoomValue(val) {
    const low = getSafeMinZoom();
    if (!Number.isFinite(val)) return low;
    return Math.max(low, Math.min(MAX_CAMERA_ZOOM, val));
}

function clampCamera() {
    if (typeof canvas === "undefined" || !canvas) return;
    if (!Number.isFinite(zoom) || zoom <= 0) {
        zoom = getSafeMinZoom();
    }

    const viewW = canvas.clientWidth || window.innerWidth;
    const viewH = canvas.clientHeight || window.innerHeight;
    const worldW = (typeof mapWidth === "number" && typeof CELL === "number") ? mapWidth * CELL : 2000;
    const worldH = (typeof mapHeight === "number" && typeof CELL === "number") ? mapHeight * CELL : 2000;

    const scaledW = worldW * zoom;
    const scaledH = worldH * zoom;

    if (scaledW <= viewW) {
        cameraX = (viewW - scaledW) / 2;
    } else {
        const minX = viewW - scaledW - CAMERA_OVERSCROLL;
        const maxX = CAMERA_OVERSCROLL;
        cameraX = Math.max(minX, Math.min(maxX, cameraX));
    }

    if (scaledH <= viewH) {
        cameraY = (viewH - scaledH) / 2;
    } else {
        const minY = viewH - scaledH - CAMERA_OVERSCROLL;
        const maxY = CAMERA_OVERSCROLL;
        cameraY = Math.max(minY, Math.min(maxY, cameraY));
    }

    if (!Number.isFinite(cameraX)) cameraX = 0;
    if (!Number.isFinite(cameraY)) cameraY = 0;
}

// ======================================
// 3. РАЗМЕР ЭКРАНА
// ======================================

function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    canvas.width = rect.width * devicePixelRatio;
    canvas.height = rect.height * devicePixelRatio;

    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    clampCamera();
    render();
}

window.addEventListener("resize", resize);

new ResizeObserver(resize).observe(canvas);

// ======================================
// 4. КООРДИНАТЫ
// ======================================

function screenToWorld(x, y) {
    const safeZoom = (Number.isFinite(zoom) && zoom > 0) ? zoom : getSafeMinZoom();
    return {
        x: (x - cameraX) / safeZoom,
        y: (y - cameraY) / safeZoom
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

    zoom = clampZoomValue(zoom * value);

    cameraX = centerX - worldX * zoom;
    cameraY = centerY - worldY * zoom;

    clampCamera();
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
window.clampCamera = clampCamera;
export { resize, screenToWorld, getCell, inBounds, cellCenter, localXY, changeZoom, clampCamera };
