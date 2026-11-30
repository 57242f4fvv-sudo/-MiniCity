// ======================================
// Управление: касания, жесты, перетаскивание, горячие клавиши.
// ======================================

const DRAG_THRESHOLD_PX = 12;
const MIN_PINCH_DIST_PX = 8;
const MAX_GESTURE_ZOOM = 3;

let pointerStartScreen = null;
let pointerDragged = false;
let gestureMode = "none"; // "none" | "pan" | "pinch" | "tool"
let pendingToolEvent = null;

canvas.style.touchAction = "none";

function getSafeMinGestureZoom() {
    if (typeof minZoom === "number" && Number.isFinite(minZoom) && minZoom > 0) {
        return Math.max(0.35, minZoom);
    }
    return 0.35;
}

function getPinchData() {
    const pts = Array.from(pointers.values());
    const a = pts[0];
    const b = pts[1];
    const rect = canvas.getBoundingClientRect();

    return {
        x: (a.x + b.x) / 2 - rect.left,
        y: (a.y + b.y) / 2 - rect.top,
        distance: Math.hypot(b.x - a.x, b.y - a.y)
    };
}

function cancelActiveToolState() {
    drawing = false;
    erasing = false;
    placing = false;
    parking = false;
    drawingRail = false;
    drawingPipe = false;
    lotStart = null;
    lotGhost = null;
    oreZoneStart = null;
    oreZoneGhost = null;
    currentTerr = null;
    window.__pendingPortWorld = null;
    ghost = null;
    lastCell = null;
    lastErase = null;
    pendingToolEvent = null;

    if (typeof syncQuickRotate === "function") syncQuickRotate();
    if (typeof finishPark === "function") finishPark();

    if (typeof currentRoad !== "undefined" && currentRoad && currentRoad.points.length <= 1) {
        const index = roads.indexOf(currentRoad);
        if (index !== -1) roads.splice(index, 1);
    }
    if (typeof finishRoad === "function") finishRoad();

    if (typeof currentPipe !== "undefined" && currentPipe && currentPipe.points.length < 2) {
        const idx = pipes.indexOf(currentPipe);
        if (idx !== -1) pipes.splice(idx, 1);
    }
    currentPipe = null;

    if (typeof currentRail !== "undefined" && currentRail && currentRail.points.length < 2) {
        const idx = rails.indexOf(currentRail);
        if (idx !== -1) rails.splice(idx, 1);
    }
    currentRail = null;
}

function startPinch() {
    const data = getPinchData();
    if (!Number.isFinite(data.distance) || data.distance < MIN_PINCH_DIST_PX) return;

    cancelActiveToolState();

    pinchStartDistance = data.distance;
    pinchStartZoom = (Number.isFinite(zoom) && zoom > 0) ? zoom : 1;

    const world = screenToWorld(data.x, data.y);
    pinchWorldX = world.x;
    pinchWorldY = world.y;

    multiTouchGesture = true;
    gestureMode = "pinch";
    pointerDragged = true;

    if (typeof render === "function") render();
}

function beginToolActionAt(e) {
    const { x, y } = localXY(e);
    hoverWorld = screenToWorld(x, y);
    gestureMode = "tool";

    if (selectedTool === "intersection") {
        placeIntersection(hoverWorld);
        return;
    }

    if (selectedTool === "terrain") {
        const b = TERR[selectedTerr];
        const r = brushRadius;
        const w = hoverWorld;
        if (b.kind === "land") {
            currentTerr = { kind: "land", r: r, color: b.color, pts: [w] };
            fillLandAt(w, r);
            render();
            return;
        }
        if (terrainBlockedAt(w, r, b.kind)) {
            showToast(b.kind === "water" ? "Нельзя рисовать воду по дорогам или зданиям" : "Нельзя рисовать по объектам города");
            return;
        }
        if (b.kind === "water") {
            const near = terr.find(s => s.kind === "water" && s.pts.length === 1 && Math.hypot(s.pts[0].x - w.x, s.pts[0].y - w.y) < Math.max(6, r * 0.4));
            if (near) {
                near.r = Math.max(near.r, r);
                const m = near.r + 8;
                near.x0 = near.pts[0].x - m; near.y0 = near.pts[0].y - m;
                near.x1 = near.pts[0].x + m; near.y1 = near.pts[0].y + m;
                currentTerr = near;
                render();
                return;
            }
        }
        const m = r + 8;
        currentTerr = {
            kind: b.kind, r: r, color: b.color, pts: [w],
            x0: w.x - m, y0: w.y - m, x1: w.x + m, y1: w.y + m
        };
        terr.push(currentTerr);
        render();
        return;
    }

    if (selectedTool === "parkroad" || (selectedTool === "road" && roadMode === "parkroad")) {
        const w = hoverWorld;
        const s = snapToRoad(w);
        if (!s || pointHitsWater(s.x, s.y, PARK_W / 2)) return;
        parking = true;
        parkLast = w;
        currentPark = { points: [s] };
        parks.push(currentPark);
        render();
        return;
    }

    if (selectedTool === "parklot" || selectedTool === "park" || (selectedTool === "road" && roadMode === "parklot")) {
        lotStart = hoverWorld;
        updateLotGhost(lotStart);
        render();
        return;
    }

    if (selectedTool === "port") {
        window.__pendingPortWorld = hoverWorld;
        render();
        return;
    }

    if (selectedTool === "rail" && railMode === "track") {
        drawingRail = true;
        startRail(hoverWorld);
        return;
    }

    if (activeFilter === "pipes" && selectedTool !== "erase") {
        drawingPipe = true;
        startPipe(hoverWorld);
        return;
    }

    if (selectedTool === "resources" && resActionMode === "zone") {
        oreZoneStart = hoverWorld;
        updateOreZoneGhost(oreZoneStart);
        render();
        return;
    }

    if (["res", "com", "ind", "resources", "utility", "services"].includes(selectedTool) || (selectedTool === "rail" && railMode !== "track")) {
        selectedBuilding = selectedTool === "rail" ? railMode : (selectedTool === "resources" ? selectedResItem : selectedBuilding);
        placing = true;
        syncQuickRotate();
        updateGhost(hoverWorld);
        render();
        return;
    }

    if (selectedTool === "erase") {
        erasing = true;
        lastErase = { x, y };
        eraseAt(hoverWorld);
        render();
        return;
    }

    const cell = getCell(x, y);
    if (!inBounds(cell)) return;
    const cPt = cellCenter(cell);
    const hRoad = (roadSettings[selectedRoad] ? roadSettings[selectedRoad].width : 14) / 2;
    if (pointHitsWater(cPt.x, cPt.y, hRoad)) {
        showToast("Нельзя строить дорогу на воде");
        return;
    }
    if (roadBlocked(cPt, selectedRoad)) return;

    drawing = true;
    lastCell = cell;
    startRoad(cPt, selectedRoad);
}

// ======================================
// 11. НАЧАЛО ДЕЙСТВИЯ
// ======================================

canvas.addEventListener("pointerdown", e => {
    e.preventDefault();
    try {
        canvas.setPointerCapture(e.pointerId);
    } catch (_) {}

    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1) {
        pointerStartScreen = { x: e.clientX, y: e.clientY };
        pointerDragged = false;
        multiTouchGesture = false;

        if (selectedTool === "move") {
            gestureMode = "pan";
            pendingToolEvent = null;
            return;
        }

        // Для других инструментов сначала ждём: будет это свайп карты или осознанное нажатие/протяжка
        gestureMode = "none";
        pendingToolEvent = {
            pointerId: e.pointerId,
            clientX: e.clientX,
            clientY: e.clientY,
            button: e.button,
            buttons: e.buttons
        };
        return;
    }

    if (pointers.size >= 2) {
        pendingToolEvent = null;
        startPinch();
    }
});

// ======================================
// 12. ДВИЖЕНИЕ ПАЛЬЦА / КУРСОРА
// ======================================

canvas.addEventListener("pointermove", e => {
    const { x, y } = localXY(e);
    hoverWorld = screenToWorld(x, y);

    if (!pointers.has(e.pointerId)) {
        if (selectedTool === "terrain") render();
        return;
    }

    const previous = pointers.get(e.pointerId);
    const dx = e.clientX - previous.x;
    const dy = e.clientY - previous.y;

    if (pointerStartScreen && Math.hypot(e.clientX - pointerStartScreen.x, e.clientY - pointerStartScreen.y) > DRAG_THRESHOLD_PX) {
        pointerDragged = true;
    }

    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size > 1) {
        if (!pinchStartDistance || pinchStartDistance < MIN_PINCH_DIST_PX) return;

        const d = getPinchData();
        if (!Number.isFinite(d.distance) || d.distance < MIN_PINCH_DIST_PX) return;

        const low = getSafeMinGestureZoom();
        zoom = Math.max(low, Math.min(MAX_GESTURE_ZOOM,
            pinchStartZoom * (d.distance / pinchStartDistance)));

        cameraX = d.x - pinchWorldX * zoom;
        cameraY = d.y - pinchWorldY * zoom;

        if (typeof clampCamera === "function") clampCamera();

        render();
        return;
    }

    // Если сдвиг превысил порог и инструмент не был активирован — двигаем карту свайпом
    if (gestureMode === "none" && pointerDragged) {
        pendingToolEvent = null;
        gestureMode = "pan";
    }

    if (gestureMode === "pan" || selectedTool === "move") {
        cameraX += dx;
        cameraY += dy;
        if (typeof clampCamera === "function") clampCamera();
        render();
        return;
    }

    if (placing) {
        updateGhost(hoverWorld);
        render();
        return;
    }

    if (currentTerr) {
        const w = hoverWorld;
        const t = currentTerr;
        if (t.kind === "land") {
            const lastL = t.pts[t.pts.length - 1];
            const distL = Math.hypot(w.x - lastL.x, w.y - lastL.y);
            const stepsL = Math.max(1, Math.ceil(distL / Math.max(4, t.r * 0.45)));
            for (let k = 1; k <= stepsL; k++) {
                fillLandAt({
                    x: lastL.x + (w.x - lastL.x) * k / stepsL,
                    y: lastL.y + (w.y - lastL.y) * k / stepsL
                }, t.r);
            }
            t.pts.push(w);
            render();
            return;
        }
        const last = t.pts[t.pts.length - 1];
        if (Math.hypot(w.x - last.x, w.y - last.y) >= Math.max(3, t.r / 3)) {
            if (!terrainBlockedAt(w, t.r, t.kind)) {
                t.pts.push(w);
                const m = t.r + 8;
                t.x0 = Math.min(t.x0, w.x - m); t.y0 = Math.min(t.y0, w.y - m);
                t.x1 = Math.max(t.x1, w.x + m); t.y1 = Math.max(t.y1, w.y + m);
                render();
            }
        }
        return;
    }

    if (parking) {
        const w = hoverWorld;
        const steps = Math.max(1, Math.ceil(Math.hypot(w.x - parkLast.x, w.y - parkLast.y) / 4));
        for (let i = 1; i <= steps; i++) {
            addParkPoint({
                x: parkLast.x + (w.x - parkLast.x) * i / steps,
                y: parkLast.y + (w.y - parkLast.y) * i / steps
            });
        }
        parkLast = w;
        render();
        return;
    }

    if (oreZoneStart) {
        updateOreZoneGhost(hoverWorld);
        render();
        return;
    }

    if (lotStart) {
        updateLotGhost(hoverWorld);
        render();
        return;
    }

    if (drawingPipe && currentPipe) {
        continuePipe(hoverWorld);
        render();
        return;
    }

    if (drawingRail && currentRail) {
        continueRail(hoverWorld);
        render();
        return;
    }

    if (erasing) {
        eraseAlong(lastErase.x, lastErase.y, x, y);
        lastErase = { x, y };
        return;
    }

    if (!drawing) return;

    const cell = getCell(x, y);

    if (!inBounds(cell)) return;

    if (!lastCell || cell.x !== lastCell.x || cell.y !== lastCell.y) {
        const path = lastCell ? cellsBetween(lastCell, cell) : [cell];
        path.forEach(c => continueRoad(cellCenter(c)));

        lastCell = cell;
        render();
    }
});

// ======================================
// 13. ОКОНЧАНИЕ ДЕЙСТВИЯ
// ======================================

function stopDrawing(e) {
    // Если был короткий тап без свайпа и инструмент ещё не запускался — запускаем действие на отпускании/касании
    if (gestureMode === "none" && pendingToolEvent && !pointerDragged && e.type === "pointerup") {
        const src = pendingToolEvent;
        pendingToolEvent = null;
        beginToolActionAt({
            clientX: src.clientX,
            clientY: src.clientY,
            pointerId: src.pointerId,
            button: src.button,
            buttons: src.buttons
        });
    } else {
        pendingToolEvent = null;
    }

    pointers.delete(e.pointerId);

    if (pointers.size === 1) {
        const remaining = Array.from(pointers.values())[0];
        if (remaining) {
            pointerStartScreen = { x: remaining.x, y: remaining.y };
            pointerDragged = false;
            gestureMode = "pan";
            const rect = canvas.getBoundingClientRect();
            const rx = remaining.x - rect.left;
            const ry = remaining.y - rect.top;
            const w = screenToWorld(rx, ry);
            pinchStartDistance = 0;
            pinchStartZoom = zoom;
            pinchWorldX = w.x;
            pinchWorldY = w.y;
        }
        multiTouchGesture = false;
        return;
    }

    if (pointers.size === 0) {
        if (window.__pendingPortWorld) {
            const pw = window.__pendingPortWorld;
            window.__pendingPortWorld = null;
            if (!pointerDragged && !multiTouchGesture && e.type === "pointerup" && selectedTool === "port") {
                const item = PORT_ITEMS[selectedPortItem] || PORT_ITEMS.ship_cargo;
                if (!canPlacePortEntity(pw.x, pw.y, selectedPortItem, buildingRotated)) {
                    showToast("Здесь нельзя поставить судно (пересечение или край карты)");
                } else if (budget < item.cost) {
                    showToast("Недостаточно средств ($" + item.cost + ")");
                } else {
                    budget -= item.cost;
                    ships.push({
                        kind: selectedPortItem,
                        rotated: buildingRotated,
                        x: pw.x,
                        y: pw.y
                    });
                    updateSimBar();
                }
            }
        }
        if (placing && ghost && ghost.valid &&
            !multiTouchGesture && e.type === "pointerup") {
            const bt = buildingTypes[selectedBuilding];
            const cost = bt.cost || 100;
            if (budget < cost) {
                showToast("Недостаточно средств ($" + cost + ")");
            } else {
                budget -= cost;
                buildings.push({
                    type: selectedBuilding,
                    cat: buildingCat,
                    rotated: buildingRotated,
                    x: ghost.x,
                    y: ghost.y
                });
                updateSimBar();
            }
        }
        if (lotStart && lotGhost && lotGhost.valid &&
            !multiTouchGesture && e.type === "pointerup") {
            if (selectedTool === "park") {
                const area = (lotGhost.rect.x1 - lotGhost.rect.x0) * (lotGhost.rect.y1 - lotGhost.rect.y0);
                const cost = Math.max(25, Math.round(area * (GREEN[selectedGreen].costPerPx || 0.06)));
                if (budget < cost) {
                    showToast("Недостаточно средств ($" + cost + ")");
                } else {
                    budget -= cost;
                    greens.push(makeGreen(lotGhost.rect, selectedGreen));
                    updateSimBar();
                }
            } else {
                const area = (lotGhost.rect.x1 - lotGhost.rect.x0) * (lotGhost.rect.y1 - lotGhost.rect.y0);
                const cost = Math.max(20, Math.round(area * 0.05));
                if (budget < cost) {
                    showToast("Недостаточно средств ($" + cost + ")");
                } else {
                    budget -= cost;
                    lots.push({ ...lotGhost.rect });
                    updateSimBar();
                }
            }
        }
        if (oreZoneStart && oreZoneGhost && oreZoneGhost.valid &&
            !multiTouchGesture && e.type === "pointerup") {
            const area = oreZoneArea(oreZoneGhost.rect);
            const cost = Math.max(40, Math.round(area * 0.04));
            if (budget < cost) {
                showToast("Недостаточно средств для разметки участка ($" + cost + ")");
            } else {
                budget -= cost;
                const newZone = makeOreZone(oreZoneGhost.rect, selectedOreType);
                oreZones.push(newZone);
                updateSimBar();
                showToast("Выделено месторождение: ~" + newZone.oreRemaining + "т руды");
            }
        }
        oreZoneStart = null;
        oreZoneGhost = null;
        lotStart = null;
        lotGhost = null;
        currentTerr = null;
        finishPark();

        placing = false;
        syncQuickRotate();
        ghost = null;
        render();

        if (currentPipe && currentPipe.points.length < 2) {
            const idx = pipes.indexOf(currentPipe);
            if (idx !== -1) pipes.splice(idx, 1);
        }
        currentPipe = null;
        drawingPipe = false;

        if (currentRail && currentRail.points.length < 2) {
            const idx = rails.indexOf(currentRail);
            if (idx !== -1) rails.splice(idx, 1);
        }
        currentRail = null;
        drawingRail = false;
        drawing = false;
        erasing = false;
        lastErase = null;
        multiTouchGesture = false;
        gestureMode = "none";
        pointerStartScreen = null;
        pointerDragged = false;
        finishRoad();
        lastCell = null;
    }
}

canvas.addEventListener("pointerup", stopDrawing);

canvas.addEventListener("pointercancel", stopDrawing);

canvas.addEventListener("contextmenu", e => {
    if (isBuildToolActive()) {
        e.preventDefault();
        toggleBuildingRotation();
    }
});

window.addEventListener("keydown", e => {
    if (e.code === "KeyR" && isBuildToolActive()) {
        toggleBuildingRotation();
    }
});

window.getPinchData = getPinchData;
window.startPinch = startPinch;
window.stopDrawing = stopDrawing;
export { getPinchData, startPinch, stopDrawing };
