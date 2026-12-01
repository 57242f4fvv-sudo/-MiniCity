// ======================================
// Дороги, перекрёстки, парковки и железная дорога: создание и отрисовка.
// ======================================

function cellsBetween(a, b) {
    const out = [];
    let x = a.x, y = a.y;
    const dx = Math.abs(b.x - x);
    const dy = Math.abs(b.y - y);
    const sx = x < b.x ? 1 : -1;
    const sy = y < b.y ? 1 : -1;
    let err = dx - dy;

    while (x !== b.x || y !== b.y) {
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x += sx; }
        if (e2 < dx)  { err += dx; y += sy; }
        out.push({ x, y });
    }
    return out;
}

// ======================================
// 5. СОЗДАНИЕ ДОРОГИ
// ======================================


const BASE_ROAD_COLOR = "#535864";
const BASE_ROAD_CURB = "#7c8392";
const BIKE_ROAD_COLOR = "#3b6e7c";
const BIKE_ROAD_CURB = "#689aa8";

const EXTRA_ROAD_SETTINGS = {
    lane_1: {
        name: "Переулок",
        width: 10,
        cost: 8,
        color: BASE_ROAD_COLOR,
        curb: BASE_ROAD_CURB,
        cw: false,
        marks: []
    },
    lane_2: {
        name: "Двухполосная дорога",
        width: 14,
        cost: 12,
        color: BASE_ROAD_COLOR,
        curb: BASE_ROAD_CURB,
        cw: true,
        marks: [
            { f: 0, c: "rgba(232, 238, 245, 0.78)", d: [5, 5], w: 1.25 }
        ]
    },
    lane_3: {
        name: "Трёхполосная дорога",
        width: 19,
        cost: 18,
        color: BASE_ROAD_COLOR,
        curb: BASE_ROAD_CURB,
        cw: true,
        marks: [
            { f: -0.34, c: "rgba(232, 238, 245, 0.74)", d: [5, 5], w: 1.15 },
            { f:  0.34, c: "rgba(232, 238, 245, 0.74)", d: [5, 5], w: 1.15 }
        ]
    },
    lane_4: {
        name: "Четырёхполосная дорога",
        width: 24,
        cost: 24,
        color: BASE_ROAD_COLOR,
        curb: BASE_ROAD_CURB,
        cw: true,
        marks: [
            { f: -0.5, c: "rgba(232, 238, 245, 0.72)", d: [5, 5], w: 1.1 },
            { f:  0.0, c: "rgba(241, 245, 249, 0.88)", d: [],     w: 1.35 },
            { f:  0.5, c: "rgba(232, 238, 245, 0.72)", d: [5, 5], w: 1.1 }
        ]
    },
    bike: {
        name: "Велодорожка",
        width: 4.5,
        cost: 6,
        color: BIKE_ROAD_COLOR,
        curb: BIKE_ROAD_CURB,
        cw: false,
        marks: [
            { f: 0, c: "rgba(224, 242, 254, 0.80)", d: [4, 4], w: 1.0 }
        ]
    },
    turn_lane: {
        name: "Полоса съезда / поворота",
        width: 4.5,
        cost: 7,
        color: BASE_ROAD_COLOR,
        curb: "rgba(0,0,0,0)",
        cw: false,
        marks: [
            { f: 0, c: "rgba(232, 238, 245, 0.78)", d: [4, 4], w: 1.0 }
        ]
    }
};

function isYellowColorString(col) {
    if (!col || typeof col !== "string") return false;
    const low = col.toLowerCase().replace(/\s+/g, "");
    if (
        low.includes("yellow") ||
        low.includes("amber") ||
        low.includes("gold") ||
        low === "#ff0" ||
        low.startsWith("#ffff00") ||
        low.includes("eab308") ||
        low.includes("facc15") ||
        low.includes("fde047") ||
        low.includes("f59e0b") ||
        low.includes("fbbf24") ||
        low.includes("d97706") ||
        low.includes("ffc107") ||
        low.includes("ffca28") ||
        low.includes("ffd54f") ||
        low.includes("ffe082") ||
        low.includes("fff176") ||
        low.includes("ffee58") ||
        low.includes("ffeb3b") ||
        low.includes("fdd835") ||
        low.includes("fbc02d") ||
        low.includes("f9a825") ||
        low.includes("f57f17") ||
        low.includes("ffd700")
    ) {
        return true;
    }
    const rgbMatch = low.match(/rgba?\((\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)/);
    if (rgbMatch) {
        const r = Number(rgbMatch[1]);
        const g = Number(rgbMatch[2]);
        const b = Number(rgbMatch[3]);
        if (r > 165 && g > 130 && b < 110) return true;
    }
    return false;
}

function sanitizeNoYellowColor(col, fallback) {
    if (!col || typeof col !== "string") return fallback;
    return isYellowColorString(col) ? fallback : col;
}

function normalizeAsphaltColor(col, type) {
    if (type === "bike") return BIKE_ROAD_COLOR;
    if (type === "dirt") return col || "#8c6d46";
    return BASE_ROAD_COLOR;
}

function normalizeCurbColor(col, type) {
    if (type === "turn_lane") return "rgba(0,0,0,0)";
    if (type === "bike") return BIKE_ROAD_CURB;
    if (type === "dirt") return col || "#5e472c";
    return BASE_ROAD_CURB;
}

function sanitizeMarksNoYellow(marks) {
    if (!Array.isArray(marks)) return [];
    return marks.map(m => ({
        ...m,
        c: sanitizeNoYellowColor(m.c, "rgba(232, 238, 245, 0.82)")
    }));
}

function registerCustomRoads(customMap) {
    if (!customMap || typeof customMap !== "object") return;
    Object.entries(customMap).forEach(([id, cfg]) => {
        if (!id || !cfg || id === "boulevard") return;
        const width = Math.min(cfg.width || 14, 26);
        const marks = sanitizeMarksNoYellow(cfg.marks);
        EXTRA_ROAD_SETTINGS[id] = {
            name: cfg.name || id,
            width,
            cost: cfg.cost || 12,
            color: normalizeAsphaltColor(cfg.color, id),
            curb: normalizeCurbColor(cfg.curb, id),
            cw: Boolean(cfg.cw || marks.length > 0),
            marks
        };
        if (typeof roadSettings === "object" && roadSettings) {
            roadSettings[id] = { ...EXTRA_ROAD_SETTINGS[id] };
        }
        if (typeof roadNames === "object" && roadNames) {
            roadNames[id] = EXTRA_ROAD_SETTINGS[id].name;
        }
    });
}

function ensureExtraRoadTypes() {
    if (typeof roadSettings === "object" && roadSettings) {
        if ("boulevard" in roadSettings) delete roadSettings.boulevard;
        Object.entries(EXTRA_ROAD_SETTINGS).forEach(([id, cfg]) => {
            roadSettings[id] = {
                width: cfg.width,
                cost: cfg.cost,
                color: cfg.color,
                curb: cfg.curb,
                cw: cfg.cw,
                marks: sanitizeMarksNoYellow(cfg.marks)
            };
            if (typeof roadNames === "object" && roadNames) {
                if ("boulevard" in roadNames) delete roadNames.boulevard;
                roadNames[id] = cfg.name;
            }
        });
        Object.keys(roadSettings).forEach(k => {
            if (k === "boulevard") {
                delete roadSettings[k];
                return;
            }
            const item = roadSettings[k];
            if (!item || typeof item !== "object") return;
            item.color = normalizeAsphaltColor(item.color, k);
            item.curb = normalizeCurbColor(item.curb, k);
            item.marks = sanitizeMarksNoYellow(item.marks);
            if (typeof item.width === "number" && item.width > 26 && k !== "bike" && k !== "turn_lane") {
                item.width = 24;
            }
        });
    }
}

function resolvePointerWorld(fallbackPt) {
    if (typeof lastWorld === "object" && lastWorld && Number.isFinite(lastWorld.x)) return lastWorld;
    if (typeof mouseWorld === "object" && mouseWorld && Number.isFinite(mouseWorld.x)) return mouseWorld;
    if (typeof pointerWorld === "object" && pointerWorld && Number.isFinite(pointerWorld.x)) return pointerWorld;
    if (typeof hoverWorld === "object" && hoverWorld && Number.isFinite(hoverWorld.x)) return hoverWorld;
    return fallbackPt;
}

function findClosestRoadSegmentForSideLane(point, preferredRoad) {
    let best = null;
    let bestScore = Infinity;

    for (const road of roads) {
        if (!road || !road.points || road.points.length < 2) continue;
        if (road.type === "bike" || road.type === "turn_lane" || road.type === "driveway" || road.type === "boulevard") continue;
        const rCfg = getRoadCfg(road.type);
        const rHalf = (rCfg.width || 14) / 2;

        for (let i = 0; i < road.points.length - 1; i++) {
            const a = road.points[i];
            const b = road.points[i + 1];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len2 = dx * dx + dy * dy;
            if (len2 === 0) continue;

            let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / len2;
            t = Math.max(0, Math.min(1, t));
            const px = a.x + t * dx;
            const py = a.y + t * dy;
            const d = Math.hypot(point.x - px, point.y - py);

            const maxSnapDist = rHalf + 15;
            if (d <= maxSnapDist) {
                const endPenalty = (t <= 0.001 || t >= 0.999) ? 4 : 0;
                const roadBonus = (preferredRoad && road === preferredRoad) ? -5 : 0;
                const score = d + endPenalty + roadBonus;
                if (score < bestScore) {
                    const len = Math.hypot(dx, dy) || 1;
                    const nx = -dy / len;
                    const ny = dx / len;
                    bestScore = score;
                    best = { road, segIndex: i, px, py, dx, dy, nx, ny, rHalf, dist: d };
                }
            }
        }
    }
    return best;
}

function hasExistingSideLaneAt(x, y, laneType) {
    for (const r of roads) {
        if (!r || r === currentRoad || r.type !== laneType) continue;
        for (let i = 0; i < r.points.length - 1; i++) {
            if (distanceToSegment({ x, y }, r.points[i], r.points[i + 1]) < 3.5) return true;
        }
    }
    return false;
}

// Для полосы съезда/поворота и велодорожки:
// - Если пользователь начал строить сбоку от дороги — закрепляем сторону (side) и базовую дорогу (anchoredRoad),
//   чтобы полоса не проваливалась под середину основной дороги при лёгком смещении курсора.
// - Если начал вдали от дороги (посередине свободной клетки) — строим свободно как обычную дорогу для перекрёстков.
function snapSideLaneAlongsideRoad(point, laneType, roadState) {
    const cfg = EXTRA_ROAD_SETTINGS[laneType] || EXTRA_ROAD_SETTINGS.bike;
    const laneW = cfg.width || 4.5;
    const rawPt = resolvePointerWorld(point);
    const preferredRoad = roadState ? roadState.anchoredRoad : null;
    const hit = findClosestRoadSegmentForSideLane(rawPt, preferredRoad) || findClosestRoadSegmentForSideLane(point, preferredRoad);

    if (!hit) {
        if (roadState && roadState.anchoredRoad) {
            // Если пользователь увёл съезд/велодорожку от края дороги вбок — отпускаем привязку к обочине
            roadState.anchoredRoad = null;
            roadState.sideLocked = 0;
        }
        return point;
    }

    const gap = laneType === "turn_lane" ? 0.3 : 1.4;
    const laneOffset = hit.rHalf + gap + laneW / 2;

    const dotRaw = (rawPt.x - hit.px) * hit.nx + (rawPt.y - hit.py) * hit.ny;
    const dotGrid = (point.x - hit.px) * hit.nx + (point.y - hit.py) * hit.ny;

    let side = 0;
    if (roadState && roadState.sideLocked && roadState.anchoredRoad === hit.road) {
        // Уже ведём полосу с конкретной стороны дороги — держим выбранную сторону,
        // если курсор не переведён явно на противоположную сторону за пределы осевой.
        side = roadState.sideLocked;
    } else if (Math.abs(dotRaw) >= 1.0) {
        side = dotRaw > 0 ? 1 : -1;
    } else if (Math.abs(dotGrid) >= 1.0) {
        side = dotGrid > 0 ? 1 : -1;
    } else if (roadState && roadState.points && roadState.points.length > 0) {
        const prev = roadState.points[roadState.points.length - 1];
        const dotPrev = (prev.x - hit.px) * hit.nx + (prev.y - hit.py) * hit.ny;
        if (Math.abs(dotPrev) >= 0.5) {
            side = dotPrev > 0 ? 1 : -1;
        }
    }

    if (side === 0) {
        // Если клик пришёлся ровно на центр дороги (dot ≈ 0), не притягиваем внутрь дороги,
        // а выбираем свободную сторону сбоку.
        const posCand = { x: hit.px + hit.nx * laneOffset, y: hit.py + hit.ny * laneOffset };
        const negCand = { x: hit.px - hit.nx * laneOffset, y: hit.py - hit.ny * laneOffset };
        const posBusy = hasExistingSideLaneAt(posCand.x, posCand.y, laneType);
        const negBusy = hasExistingSideLaneAt(negCand.x, negCand.y, laneType);
        if (posBusy && !negBusy) side = -1;
        else side = 1;
    }

    if (roadState) {
        roadState.anchoredRoad = hit.road;
        roadState.sideLocked = side;
    }

    const snapped = {
        x: hit.px + hit.nx * side * laneOffset,
        y: hit.py + hit.ny * side * laneOffset
    };

    if (roadState && !roadState.anchoredRoad) {
        roadState.anchoredRoad = hit.road;
        roadState.sideLocked = side;
    }

    return snapped;
}

function startRoad(point, type) {
    ensureExtraRoadTypes();
    const resolvedType = (type && type !== "boulevard" && roadSettings && roadSettings[type])
        ? type
        : (Object.keys(roadSettings || {})[0] || "lane_2");
    const isSideLane = resolvedType === "bike" || resolvedType === "turn_lane";
    const tempState = { points: [], anchoredRoad: null, sideLocked: 0 };
    const startPt = isSideLane ? snapSideLaneAlongsideRoad(point, resolvedType, tempState) : point;
    roadBreak = false;
    currentRoad = {
        type: resolvedType,
        points: [startPt],
        anchoredRoad: tempState.anchoredRoad,
        sideLocked: tempState.sideLocked,
        markPhaseOffset: (Math.random() * 9.7) + 1.1
    };
    roads.push(currentRoad);
    render();
}

function isRoadSegmentDuplicate(a, b) {
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    for (const road of roads) {
        if (currentRoad && (currentRoad.type === "bike" || currentRoad.type === "turn_lane") &&
            road.type !== currentRoad.type) continue;
        const pts = road.points;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i], p1 = pts[i + 1];
            const sameDir = Math.hypot(p0.x - a.x, p0.y - a.y) < 1 && Math.hypot(p1.x - b.x, p1.y - b.y) < 1;
            const revDir  = Math.hypot(p0.x - b.x, p0.y - b.y) < 1 && Math.hypot(p1.x - a.x, p1.y - a.y) < 1;
            if (sameDir || revDir) return true;
            if (road !== currentRoad && distanceToSegment({ x: midX, y: midY }, p0, p1) < 2.5) {
                const dA = distanceToSegment(a, p0, p1);
                const dB = distanceToSegment(b, p0, p1);
                if (dA < 2.5 && dB < 2.5) return true;
            }
        }
    }
    return false;
}

function continueRoad(point) {
    if (!currentRoad) return;
    const isSideLane = currentRoad.type === "bike" || currentRoad.type === "turn_lane";
    const targetPt = isSideLane ? snapSideLaneAlongsideRoad(point, currentRoad.type, currentRoad) : point;

    const points = currentRoad.points;
    const last = points[points.length - 1];

    if (roadBlocked(targetPt, currentRoad.type) || (last && segmentBlockedByLots(last, targetPt, currentRoad.type))) {
        roadBreak = true;
        return;
    }
    if (roadBreak) {
        startRoad(targetPt, currentRoad.type);
        return;
    }

    if (Math.hypot(targetPt.x - last.x, targetPt.y - last.y) < 4) return;
    if (isRoadSegmentDuplicate(last, targetPt)) return;

    const segCost = (roadSettings[currentRoad.type] && roadSettings[currentRoad.type].cost) || 12;
    if (budget < segCost) {
        showToast("Недостаточно средств ($" + segCost + ")");
        roadBreak = true;
        return;
    }
    budget -= segCost;
    points.push(targetPt);
    updateSimBar();
}

function pointHitsWater(px, py, pad) {
    const rad = pad || 0;
    for (const s of terr) {
        if (s.kind !== "water") continue;
        const limit = s.r + rad;
        if (s.x1 < px - limit || s.x0 > px + limit || s.y1 < py - limit || s.y0 > py + limit) continue;
        const pts = s.pts;
        if (!pts || pts.length === 0) continue;
        if (pts.length === 1) {
            if (Math.hypot(px - pts[0].x, py - pts[0].y) < limit) return true;
            continue;
        }
        for (let i = 0; i < pts.length - 1; i++) {
            if (distanceToSegment({ x: px, y: py }, pts[i], pts[i + 1]) < limit) return true;
        }
    }
    return false;
}

function pointInPolygon(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y;
        const xj = poly[j].x, yj = poly[j].y;
        const intersect = ((yi > py) !== (yj > py)) &&
            (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
        if (intersect) inside = !inside;
    }
    return inside;
}

function distToPolygon(px, py, poly) {
    if (!Array.isArray(poly) || poly.length === 0) return Infinity;
    if (poly.length === 1) return Math.hypot(px - poly[0].x, py - poly[0].y);
    let minD = Infinity;
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const d = distanceToSegment({ x: px, y: py }, a, b);
        if (d < minD) minD = d;
    }
    return minD;
}

function getBuildingFootprintPolys(lot) {
    if (!lot || typeof lot !== "object") return [];
    const polys = [];
    if (typeof getLotPolygonPoints === "function") {
        const shapePoly = getLotPolygonPoints(lot);
        if (Array.isArray(shapePoly) && shapePoly.length >= 3) {
            polys.push(shapePoly);
        }
    } else if (
        Number.isFinite(lot.x0) && Number.isFinite(lot.y0) &&
        Number.isFinite(lot.x1) && Number.isFinite(lot.y1) &&
        typeof buildingTypes === "object" && buildingTypes &&
        lot.type && buildingTypes[lot.type] && buildingTypes[lot.type].shape &&
        buildingTypes[lot.type].shape !== "rect" &&
        typeof getShapePolygonPoints === "function"
    ) {
        const sp = getShapePolygonPoints(lot, buildingTypes[lot.type].shape, Boolean(lot.rotated));
        if (Array.isArray(sp) && sp.length >= 3) polys.push(sp);
    }
    if (Array.isArray(lot.parts) && lot.parts.length > 0) {
        for (const part of lot.parts) {
            if (Array.isArray(part.pts) && part.pts.length >= 3) polys.push(part.pts);
            else if (Array.isArray(part.poly) && part.poly.length >= 3) polys.push(part.poly);
            else if (Number.isFinite(part.x0) && Number.isFinite(part.y0) && Number.isFinite(part.x1) && Number.isFinite(part.y1)) {
                polys.push([
                    { x: part.x0, y: part.y0 },
                    { x: part.x1, y: part.y0 },
                    { x: part.x1, y: part.y1 },
                    { x: part.x0, y: part.y1 }
                ]);
            }
        }
    }
    if (Array.isArray(lot.polys) && lot.polys.length > 0) {
        for (const p of lot.polys) {
            if (Array.isArray(p) && p.length >= 3) polys.push(p);
        }
    }
    if (Array.isArray(lot.footprint) && lot.footprint.length >= 3) {
        polys.push(lot.footprint);
    }
    if (Array.isArray(lot.poly) && lot.poly.length >= 3) {
        polys.push(lot.poly);
    }
    if (Array.isArray(lot.wings) && lot.wings.length > 0) {
        for (const w of lot.wings) {
            if (Array.isArray(w.pts) && w.pts.length >= 3) polys.push(w.pts);
            else if (Number.isFinite(w.x0) && Number.isFinite(w.y0) && Number.isFinite(w.x1) && Number.isFinite(w.y1)) {
                polys.push([
                    { x: w.x0, y: w.y0 },
                    { x: w.x1, y: w.y0 },
                    { x: w.x1, y: w.y1 },
                    { x: w.x0, y: w.y1 }
                ]);
            }
        }
    }
    return polys;
}

function getBuildingRectForLot(lot) {
    if (!lot || typeof lot !== "object") return null;
    if (Number.isFinite(lot.x0) && Number.isFinite(lot.y0) && Number.isFinite(lot.x1) && Number.isFinite(lot.y1)) {
        return { x0: lot.x0, y0: lot.y0, x1: lot.x1, y1: lot.y1 };
    }
    const cx = Number.isFinite(lot.cx) ? lot.cx : (Number.isFinite(lot.x) ? lot.x : NaN);
    const cy = Number.isFinite(lot.cy) ? lot.cy : (Number.isFinite(lot.y) ? lot.y : NaN);
    const bMap = (typeof buildingTypes === "object" && buildingTypes)
        ? buildingTypes
        : (typeof window !== "undefined" && window.buildingTypes ? window.buildingTypes : null);
    const tKey = lot.type || lot.kind || lot.bType || lot.buildingType || lot.building;
    const bt = (tKey && bMap && bMap[tKey]) ? bMap[tKey] : null;
    const w = Number.isFinite(lot.w) ? lot.w : (bt && Number.isFinite(bt.w) ? bt.w : NaN);
    const h = Number.isFinite(lot.h) ? lot.h : (bt && Number.isFinite(bt.h) ? bt.h : NaN);
    if (Number.isFinite(cx) && Number.isFinite(cy) && Number.isFinite(w) && Number.isFinite(h)) {
        const rot = lot.rotated ?? lot.rot ?? lot.flip;
        const dims = (typeof getRotatedDims === "function") ? getRotatedDims(w, h, rot) : { w, h };
        return { x0: cx - dims.w / 2, y0: cy - dims.h / 2, x1: cx + dims.w / 2, y1: cy + dims.h / 2 };
    }
    return null;
}

function hitsLotExact(px, py, pad, lot) {
    const rect = getBuildingRectForLot(lot);
    const bMap = (typeof buildingTypes === "object" && buildingTypes)
        ? buildingTypes
        : (typeof window !== "undefined" && window.buildingTypes ? window.buildingTypes : null);
    const tKey = lot && (lot.type || lot.kind || lot.bType || lot.buildingType || lot.building);
    const bt = (tKey && bMap && bMap[tKey]) ? bMap[tKey] : null;
    const shape = (lot && (lot.shape || lot.bShape)) || (bt && bt.shape) || "rect";
    const rot = lot ? (lot.rotated ?? lot.rot ?? lot.flip) : 0;

    // Если в проекте уже есть точная pointInShape из buildings-resources.js — используем её (она учитывает L/U/cross/rot точно!)
    if (rect && typeof window !== "undefined" && typeof window.pointInShape === "function") {
        return window.pointInShape(px, py, rect, shape, rot, pad);
    }

    const polys = getBuildingFootprintPolys(lot);
    if (polys.length > 0) {
        for (const poly of polys) {
            if (pointInPolygon(px, py, poly)) return true;
            if (distToPolygon(px, py, poly) < pad) return true;
        }
        return false;
    }
    if (!rect) return false;
    return px > rect.x0 - pad && px < rect.x1 + pad &&
           py > rect.y0 - pad && py < rect.y1 + pad;
}

function getActiveLotsList() {
    if (typeof lots !== "undefined" && Array.isArray(lots)) return lots;
    if (typeof window !== "undefined" && Array.isArray(window.lots)) return window.lots;
    return [];
}

function getActiveRoadSettings() {
    if (typeof roadSettings !== "undefined" && roadSettings) return roadSettings;
    if (typeof window !== "undefined" && window.roadSettings) return window.roadSettings;
    return EXTRA_ROAD_SETTINGS;
}

function roadBlocked(p, type) {
    const rMap = getActiveRoadSettings();
    const h = ((rMap && rMap[type] && rMap[type].width) || (EXTRA_ROAD_SETTINGS[type] && EXTRA_ROAD_SETTINGS[type].width) || 14) / 2;
    if (pointHitsWater(p.x, p.y, h)) return true;
    if (type === "driveway" || type === "bike" || type === "turn_lane") return false;
    const lotList = getActiveLotsList();
    for (const l of lotList) {
        if (hitsLotExact(p.x, p.y, h, l)) return true;
    }
    return false;
}

function segmentBlockedByLots(a, b, type) {
    const rMap = getActiveRoadSettings();
    const h = ((rMap && rMap[type] && rMap[type].width) || (EXTRA_ROAD_SETTINGS[type] && EXTRA_ROAD_SETTINGS[type].width) || 14) / 2;
    if (type === "driveway" || type === "bike" || type === "turn_lane") return false;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(dist / Math.max(2, h * 0.6)));
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const sx = a.x + (b.x - a.x) * t;
        const sy = a.y + (b.y - a.y) * t;
        if (pointHitsWater(sx, sy, h)) return true;
        const lotList = getActiveLotsList();
        for (const l of lotList) {
            if (hitsLotExact(sx, sy, h, l)) return true;
        }
    }
    return false;
}

function snapDriveway(road) {
    const p = road.points;
    if (p.length < 2) return;

    const snap = q => {
        for (const l of lots) {
            const m = 24;
            if (q.x > l.x0 - m && q.x < l.x1 + m && q.y > l.y0 - m && q.y < l.y1 + m) {
                if (q.x > l.x0 && q.x < l.x1 && q.y > l.y0 && q.y < l.y1) return null;
                return {
                    x: Math.max(l.x0 + 3, Math.min(l.x1 - 3, q.x)),
                    y: Math.max(l.y0 + 3, Math.min(l.y1 - 3, q.y))
                };
            }
        }
        return null;
    };

    const end = snap(p[p.length - 1]);
    if (end) {
        p.push(end);
    } else {
        const start = snap(p[0]);
        if (start) p.unshift(start);
    }
}

function finishRoad() {
    if (currentRoad && currentRoad.type === "driveway") snapDriveway(currentRoad);
    roadBreak = false;
    currentRoad = null;
}

// ======================================
// 6. УДАЛЕНИЕ ОБЪЕКТОВ
// ======================================

function distanceToSegment(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = dx * dx + dy * dy;

    if (length === 0) return Math.hypot(p.x - a.x, p.y - a.y);

    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / length;
    t = Math.max(0, Math.min(1, t));

    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

// ======================================
// 7. РУЧНЫЕ ПЕРЕКРЁСТКИ
// ======================================

function placeIntersection(world) {
    const cell = {
        x: Math.floor(world.x / CELL),
        y: Math.floor(world.y / CELL)
    };
    if (!inBounds(cell)) return;

    const id = `${cell.x},${cell.y}`;
    const existing = intersections.findIndex(item => item.id === id);

    if (existing !== -1) {
        intersections.splice(existing, 1);
    } else {
        const c = cellCenter(cell);
        intersections.push({ id: id, x: c.x, y: c.y });
    }
    render();
}

function drawRailLine(rail) {
    const p = rail.points;
    if (!p || p.length === 0) return;
    if (p.length === 1) {
        ctx.fillStyle = "#5c4938";
        ctx.fillRect(p[0].x - 5, p[0].y - 5, 10, 10);
        return;
    }
    ctx.save();
    // Шпалы
    ctx.strokeStyle = "#5e4936";
    ctx.lineWidth = 7;
    ctx.setLineDash([2.5, 4.5]);
    ctx.lineCap = "butt";
    tracePath(p);
    ctx.stroke();
    ctx.setLineDash([]);

    // Две стальные нити рельсов
    const left = offsetPoints(p, -2.2);
    const right = offsetPoints(p, 2.2);
    ctx.strokeStyle = "#737b87";
    ctx.lineWidth = 1.3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    tracePath(left);
    ctx.stroke();
    tracePath(right);
    ctx.stroke();
    ctx.restore();
}

function startRail(pt) {
    currentRail = { points: [pt] };
    rails.push(currentRail);
    render();
}

function continueRail(pt) {
    if (!currentRail) return;
    const pts = currentRail.points;
    const last = pts[pts.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 4) return;
    const segCost = 12;
    if (budget < segCost) {
        showToast("Недостаточно средств ($" + segCost + ")");
        currentRail = null;
        return;
    }
    budget -= segCost;
    pts.push(pt);
    updateSimBar();
}

// ======================================
// 8. ОТРИСОВКА ДОРОГ И ПАРКОВОК
// ======================================

function getRoadCfg(type) {
    ensureExtraRoadTypes();
    if (type === "boulevard") return EXTRA_ROAD_SETTINGS.lane_2;
    const cfg = (roadSettings && roadSettings[type]) || EXTRA_ROAD_SETTINGS[type] || {};
    const isAlley = type === "lane_1" || type === "alley" || type === "driveway";
    const isBike = type === "bike";
    const isTurnLane = type === "turn_lane";
    const defaultW = isBike || isTurnLane ? 4.5 : 14;
    const width = (typeof cfg.width === "number" && cfg.width > 0)
        ? Math.min(cfg.width, 26)
        : defaultW;
    const marks = isAlley ? [] : sanitizeMarksNoYellow(cfg.marks);
    return {
        width,
        cost: cfg.cost || 12,
        color: normalizeAsphaltColor(cfg.color, type),
        curb: normalizeCurbColor(cfg.curb, type),
        cw: Boolean(cfg.cw || marks.length > 0),
        marks
    };
}

function getCumulativeDistances(pts) {
    const dists = [0];
    for (let i = 1; i < pts.length; i++) {
        dists.push(dists[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    }
    return dists;
}

function samplePointAtDist(pts, dists, targetDist) {
    if (targetDist <= 0 || pts.length === 1) return { x: pts[0].x, y: pts[0].y };
    const total = dists[dists.length - 1];
    if (targetDist >= total) return { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y };
    for (let i = 1; i < dists.length; i++) {
        if (dists[i] >= targetDist) {
            const segLen = dists[i] - dists[i - 1] || 1;
            const t = (targetDist - dists[i - 1]) / segLen;
            return {
                x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
                y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t
            };
        }
    }
    return { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y };
}

function drawDashedAlongPolyline(pts, dashLen, gapLen, color, lineW, phaseShift) {
    if (!pts || pts.length < 2) return;
    const dists = getCumulativeDistances(pts);
    const total = dists[dists.length - 1];
    if (total < dashLen * 0.5) return;
    const period = Math.max(2, dashLen + gapLen);
    const shift = ((phaseShift || 0) % period + period) % period;

    ctx.save();
    ctx.strokeStyle = sanitizeNoYellowColor(color, "rgba(232, 238, 245, 0.82)");
    ctx.lineWidth = lineW;
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";

    for (let k = -1; ; k++) {
        const rawStart = k * period + shift;
        const start = Math.max(1.5, rawStart);
        const end = Math.min(total - 1.5, rawStart + dashLen);
        if (start >= total - 1.5) break;
        if (end - start >= Math.min(2.2, dashLen * 0.45)) {
            const p0 = samplePointAtDist(pts, dists, start);
            const steps = Math.max(1, Math.ceil((end - start) / 3));
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            for (let s = 1; s <= steps; s++) {
                const ps = samplePointAtDist(pts, dists, start + ((end - start) * s) / steps);
                ctx.lineTo(ps.x, ps.y);
            }
            ctx.stroke();
        }
    }
    ctx.restore();
}

function drawRoad(road) {
    if (!road || road.type === "boulevard") return;
    const settings = getRoadCfg(road.type);
    const points = road.points;

    if (!points || points.length === 0) return;

    const w = Math.max(settings.width, 2 / zoom);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (points.length === 1) {
        ctx.fillStyle = settings.color;
        ctx.beginPath();
        ctx.arc(points[0].x, points[0].y, w / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
    }

    ctx.strokeStyle = settings.color;
    ctx.lineWidth = w;
    tracePath(points);
    ctx.stroke();

    ctx.restore();
}

function tracePath(p) {
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
}

function offsetPoints(p, o) {
    const nrm = (a, b) => {
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
    };
    return p.map((q, i) => {
        const n1 = i > 0 ? nrm(p[i - 1], q) : null;
        const n2 = i < p.length - 1 ? nrm(q, p[i + 1]) : null;
        let nx, ny, k = 1;
        if (n1 && n2) {
            nx = n1.x + n2.x; ny = n1.y + n2.y;
            const l = Math.hypot(nx, ny);
            if (l < 0.01) { nx = n1.x; ny = n1.y; }
            else { nx /= l; ny /= l; k = 1 / Math.max(0.5, nx * n1.x + ny * n1.y); }
        } else {
            const n = n1 || n2; nx = n.x; ny = n.y;
        }
        return { x: q.x + nx * o * k, y: q.y + ny * o * k };
    });
}

function roadCache(road) {
    const p = road.points;
    if (road._m && road._m.n === p.length && road._m.type === road.type) return road._m;
    const s = getRoadCfg(road.type);
    const half = s.width / 2;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of p) {
        x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y);
        x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y);
    }
    const marks = Array.isArray(s.marks) ? sanitizeMarksNoYellow(s.marks) : [];
    const lines = p.length > 1 ? marks.map(m => offsetPoints(p, m.f * half)) : [];
    road._m = { n: p.length, type: road.type, x0: x0 - half - 3, y0: y0 - half - 3, x1: x1 + half + 3, y1: y1 + half + 3, lines };
    return road._m;
}

function offView(c) {
    return c.x1 < view.x0 || c.x0 > view.x1 || c.y1 < view.y0 || c.y0 > view.y1;
}

function updateRoadCache() {
    let n = 0;
    for (const r of roads) n += r.points.length;
    const sig = roads.length + ":" + n;
    if (sig === roadSig) return;
    roadSig = sig;

    ensureExtraRoadTypes();
    const activeRoads = roads.filter(r => r && r.type !== "boulevard");
    roadsSorted = activeRoads.slice().sort((a, b) =>
        getRoadCfg(a.type).width - getRoadCfg(b.type).width);

    const nodes = new Map();
    const add = (p, q, road) => {
        const dx = Math.sign(q.x - p.x), dy = Math.sign(q.y - p.y);
        const key = Math.round(p.x / 2) * 2 + "," + Math.round(p.y / 2) * 2;
        const s = getRoadCfg(road.type);
        let node = nodes.get(key);
        if (!node) {
            node = { x: p.x, y: p.y, arms: new Map(), type: road.type };
            nodes.set(key, node);
        }
        const k = dx + "," + dy;
        const arm = node.arms.get(k);
        const hasMarks = Array.isArray(s.marks) && s.marks.length > 0;
        if (!arm || s.width > arm.w) node.arms.set(k, { dx, dy, w: s.width, cw: hasMarks });
        if (s.width > getRoadCfg(node.type).width) node.type = road.type;
    };

    activeRoads.forEach(r => {
        if (r.type === "bike" || r.type === "turn_lane") return;
        const p = r.points;
        for (let i = 0; i < p.length - 1; i++) {
            add(p[i], p[i + 1], r);
            add(p[i + 1], p[i], r);
        }
    });

    roadNodes = [...nodes.values()].filter(n => n.arms.size >= 3);

    driveSegs = [];
    activeRoads.forEach(r => {
        if (r.type !== "driveway") return;
        for (let i = 0; i < r.points.length - 1; i++) {
            driveSegs.push({ a: r.points[i], b: r.points[i + 1] });
        }
    });
}

function drawRoadCurb(road) {
    if (!road || road.type === "boulevard" || road.type === "turn_lane") return;
    if (offView(roadCache(road))) return;
    const s = getRoadCfg(road.type);
    const p = road.points;
    const curbPad = road.type === "bike" ? 2.0 : 3.2;
    ctx.strokeStyle = s.curb;
    ctx.fillStyle = s.curb;
    ctx.lineWidth = s.width + curbPad;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (p.length === 1) {
        ctx.beginPath();
        ctx.arc(p[0].x, p[0].y, (s.width + curbPad) / 2, 0, Math.PI * 2);
        ctx.fill();
        return;
    }
    tracePath(p);
    ctx.stroke();
}

function drawRoadMarks(road) {
    if (!road || road.type === "boulevard") return;
    const c = roadCache(road);
    if (offView(c)) return;
    const s = getRoadCfg(road.type);
    if (!Array.isArray(s.marks) || s.marks.length === 0) return;
    ctx.save();
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";
    const phase = road.markPhaseOffset || 0;
    s.marks.forEach((m, i) => {
        const linePts = c.lines[i];
        if (!linePts || linePts.length < 2) return;
        const lw = m.w || 1.15;
        const markColor = sanitizeNoYellowColor(m.c, "rgba(232, 238, 245, 0.82)");
        const d = m.d || [];
        if (Array.isArray(d) && d.length >= 2 && d[0] > 0) {
            drawDashedAlongPolyline(linePts, d[0], d[1], markColor, lw, phase);
        } else {
            ctx.strokeStyle = markColor;
            ctx.lineWidth = lw;
            ctx.setLineDash([]);
            tracePath(linePts);
            ctx.stroke();
        }
    });
    ctx.restore();
}

function drawNodes() {
    ctx.save();
    roadNodes.forEach(n => {
        if (n.x < view.x0 - 36 || n.x > view.x1 + 36 ||
            n.y < view.y0 - 36 || n.y > view.y1 + 36) return;

        const s = getRoadCfg(n.type);
        const R = s.width / 2;

        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, R, 0, Math.PI * 2);
        ctx.fill();

        n.arms.forEach(a => {
            if (!a.cw) return;
            const len = Math.hypot(a.dx, a.dy) || 1;
            const ux = a.dx / len, uy = a.dy / len;
            const px = -uy, py = ux;
            const hw = Math.max(2.2, a.w / 2 - 1.4);
            const cx = n.x + ux * (R + 3.0);
            const cy = n.y + uy * (R + 3.0);
            const stripes = Math.max(2, Math.min(6, Math.floor((hw * 2) / 3.2)));

            ctx.strokeStyle = "rgba(241, 245, 249, 0.85)";
            ctx.lineWidth = 1.3;
            for (let i = 0; i < stripes; i++) {
                const frac = stripes === 1 ? 0 : (-0.75 + (1.5 * i) / (stripes - 1));
                const off = frac * (hw - 0.9);
                const sx = cx + px * off;
                const sy = cy + py * off;
                ctx.beginPath();
                ctx.moveTo(sx - ux * 1.5, sy - uy * 1.5);
                ctx.lineTo(sx + ux * 1.5, sy + uy * 1.5);
                ctx.stroke();
            }
        });
    });
    ctx.restore();
}

function snapToRoad(world) {
    let best = null, bestD = Infinity;
    for (const road of roads) {
        if (!road || road.type === "boulevard") continue;
        const p = road.points;
        const half = getRoadCfg(road.type).width / 2;
        for (let i = 0; i < p.length - 1; i++) {
            const a = p[i], b = p[i + 1];
            const dx = b.x - a.x, dy = b.y - a.y;
            const len2 = dx * dx + dy * dy;
            if (len2 === 0) continue;
            let t = ((world.x - a.x) * dx + (world.y - a.y) * dy) / len2;
            t = Math.max(0, Math.min(1, t));
            const px = a.x + t * dx, py = a.y + t * dy;
            const d = Math.hypot(world.x - px, world.y - py);
            if (d < bestD) {
                const cross = -dy * (world.x - px) + dx * (world.y - py);
                best = { px, py, dx, dy, half, side: cross >= 0 ? 1 : -1 };
                bestD = d;
            }
        }
    }
    if (!best || bestD > 40) return null;

    const len = Math.hypot(best.dx, best.dy);
    const off = (best.half + 1.5 + PARK_W / 2) * best.side;
    return {
        x: best.px + (-best.dy / len) * off,
        y: best.py + (best.dx / len) * off
    };
}

function addParkPoint(w) {
    const s = snapToRoad(w);
    if (!s || pointHitsWater(s.x, s.y, PARK_W / 2)) return;
    const pts = currentPark.points;
    const last = pts[pts.length - 1];
    if (Math.hypot(s.x - last.x, s.y - last.y) >= 3) pts.push(s);
}

function finishPark() {
    if (currentPark && currentPark.points.length < 2) {
        const i = parks.indexOf(currentPark);
        if (i !== -1) parks.splice(i, 1);
    }
    currentPark = null;
    parking = false;
}

function drawPark(park) {
    const p = park.points;
    if (p.length < 2) return;
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#525866";
    ctx.lineWidth = PARK_W;
    tracePath(p);
    ctx.stroke();
    if (zoom >= 0.35) {
        ctx.strokeStyle = "rgba(255,255,255,0.65)";
        ctx.setLineDash([1, 11]);
        ctx.stroke();
        ctx.setLineDash([]);
    }
}

function drawLot(r, state) {
    const w = r.x1 - r.x0, h = r.y1 - r.y0;
    const hor = w >= h;
    const L = hor ? w : h, D = hor ? h : w;
    const depth = Math.min(10, D);

    ctx.save();
    if (state) ctx.globalAlpha = 0.78;
    ctx.fillStyle = state === "bad" ? "#c94a4a" : "#525866";
    ctx.fillRect(r.x0, r.y0, w, h);

    if (zoom >= 0.35) {
        ctx.strokeStyle = "rgba(255,255,255,0.65)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        const seg = (u0, v0, u1, v1) => {
            if (hor) { ctx.moveTo(r.x0 + u0, r.y0 + v0); ctx.lineTo(r.x0 + u1, r.y0 + v1); }
            else { ctx.moveTo(r.x0 + v0, r.y0 + u0); ctx.lineTo(r.x0 + v1, r.y0 + u1); }
        };
        const free = (u, v) => {
            const x = hor ? r.x0 + u : r.x0 + v;
            const y = hor ? r.y0 + v : r.y0 + u;
            return !driveSegs.some(s => distanceToSegment({ x, y }, s.a, s.b) < 7);
        };
        for (let u = 5; u < L - 2; u += 5) {
            if (free(u, depth / 2)) seg(u, 0, u, depth);
            if (D >= 28 && free(u, D - depth / 2)) seg(u, D - depth, u, D);
        }
        ctx.stroke();
    }
    ctx.restore();
}

function updateLotGhost(b) {
    const rect = {
        x0: Math.min(lotStart.x, b.x), y0: Math.min(lotStart.y, b.y),
        x1: Math.max(lotStart.x, b.x), y1: Math.max(lotStart.y, b.y)
    };
    const w = rect.x1 - rect.x0, h = rect.y1 - rect.y0;
    lotGhost = { rect, valid: w >= 10 && h >= 10 && canPlace(rect, true, selectedTool === "park") };
}

window.EXTRA_ROAD_SETTINGS = EXTRA_ROAD_SETTINGS;
window.registerCustomRoads = registerCustomRoads;
window.ensureExtraRoadTypes = ensureExtraRoadTypes;
window.getRoadCfg = getRoadCfg;
window.snapSideLaneAlongsideRoad = snapSideLaneAlongsideRoad;
window.cellsBetween = cellsBetween;
window.startRoad = startRoad;
window.isRoadSegmentDuplicate = isRoadSegmentDuplicate;
window.continueRoad = continueRoad;
window.pointHitsWater = pointHitsWater;
window.pointInPolygon = pointInPolygon;
window.distToPolygon = distToPolygon;
window.getBuildingFootprintPolys = getBuildingFootprintPolys;
window.hitsLotExact = hitsLotExact;
window.roadBlocked = roadBlocked;
window.snapDriveway = snapDriveway;
window.finishRoad = finishRoad;
window.distanceToSegment = distanceToSegment;
window.placeIntersection = placeIntersection;
window.drawRailLine = drawRailLine;
window.startRail = startRail;
window.continueRail = continueRail;
window.drawRoad = drawRoad;
window.tracePath = tracePath;
window.offsetPoints = offsetPoints;
window.roadCache = roadCache;
window.offView = offView;
window.updateRoadCache = updateRoadCache;
window.drawRoadCurb = drawRoadCurb;
window.drawRoadMarks = drawRoadMarks;
window.drawNodes = drawNodes;
window.snapToRoad = snapToRoad;
window.addParkPoint = addParkPoint;
window.finishPark = finishPark;
window.drawPark = drawPark;
window.drawLot = drawLot;
window.updateLotGhost = updateLotGhost;
export { EXTRA_ROAD_SETTINGS, ensureExtraRoadTypes, getRoadCfg, cellsBetween, startRoad, isRoadSegmentDuplicate, continueRoad, pointHitsWater, roadBlocked, snapDriveway, finishRoad, distanceToSegment, placeIntersection, drawRailLine, startRail, continueRail, drawRoad, tracePath, offsetPoints, roadCache, offView, updateRoadCache, drawRoadCurb, drawRoadMarks, drawNodes, snapToRoad, addParkPoint, finishPark, drawPark, drawLot, updateLotGhost };
