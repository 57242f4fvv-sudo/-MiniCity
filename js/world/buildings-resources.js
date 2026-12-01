// ======================================
// Здания и объекты: форма, размещение, порт, трубы, провода, зоны добычи, удаление.
// ======================================

function normalizeRot(rot) {
    if (typeof rot === "number" && Number.isFinite(rot)) {
        return ((Math.round(rot) % 4) + 4) % 4;
    }
    return rot ? 1 : 0;
}

function getRotatedDims(w, h, rot) {
    const r = normalizeRot(rot);
    return (r % 2 === 1) ? { w: h, h: w } : { w, h };
}

function isWaterOverlayActive() {
    return activeFilter === "pipes" || activeFilter === "water";
}

function isPowerOverlayActive() {
    return activeFilter === "power" || activeFilter === "electricity";
}

function isWasteOverlayActive() {
    return activeFilter === "waste" || activeFilter === "sewage" || activeFilter === "trash";
}

function startLineSegment(listKey, currentKey, pt) {
    const st = (typeof state !== "undefined") ? state : window.gameState;
    const seg = { points: [pt] };
    st[currentKey] = seg;
    st[listKey].push(seg);
    render();
}

function continueLineSegment(listKey, currentKey, pt, segCost = 6) {
    const st = (typeof state !== "undefined") ? state : window.gameState;
    const cur = st[currentKey];
    if (!cur) return;
    const pts = cur.points;
    const last = pts[pts.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 4) return;
    if (budget < segCost) {
        showToast("Недостаточно средств ($" + segCost + ")");
        st[currentKey] = null;
        return;
    }
    budget -= segCost;
    pts.push(pt);
    updateSimBar();
    render();
}

function startPipe(pt) {
    startLineSegment("pipes", "currentPipe", pt);
}

function continuePipe(pt) {
    continueLineSegment("pipes", "currentPipe", pt, 6);
}

function startPowerLine(pt) {
    const st = (typeof state !== "undefined") ? state : window.gameState;
    if (!Array.isArray(st.powerLines)) st.powerLines = [];
    startLineSegment("powerLines", "currentPowerLine", pt);
}

function continuePowerLine(pt) {
    continueLineSegment("powerLines", "currentPowerLine", pt, 5);
}

function startWastePipe(pt) {
    const st = (typeof state !== "undefined") ? state : window.gameState;
    if (!Array.isArray(st.wastePipes)) st.wastePipes = [];
    startLineSegment("wastePipes", "currentWastePipe", pt);
}

function continueWastePipe(pt) {
    continueLineSegment("wastePipes", "currentWastePipe", pt, 6);
}

function pointTouchesRect(px, py, rect, pad) {
    const p = pad || 4;
    return px >= rect.x0 - p && px <= rect.x1 + p && py >= rect.y0 - p && py <= rect.y1 + p;
}

function segmentTouchesRect(a, b, rect, pad) {
    const p = pad || 4;
    const x0 = rect.x0 - p, y0 = rect.y0 - p, x1 = rect.x1 + p, y1 = rect.y1 + p;
    if (pointTouchesRect(a.x, a.y, rect, p) || pointTouchesRect(b.x, b.y, rect, p)) return true;
    const cx = (rect.x0 + rect.x1) / 2, cy = (rect.y0 + rect.y1) / 2;
    if (distanceToSegment({ x: cx, y: cy }, a, b) <= Math.max(rect.x1 - rect.x0, rect.y1 - rect.y0) * 0.55 + p) {
        const steps = Math.max(4, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const px = a.x + (b.x - a.x) * t;
            const py = a.y + (b.y - a.y) * t;
            if (px >= x0 && px <= x1 && py >= y0 && py <= y1) return true;
        }
    }
    return false;
}

function pipeTouchesBuilding(pipe, b, pad) {
    const rect = buildingRect(b.x, b.y, b.type, b.rotated);
    const pts = pipe.points || [];
    if (pts.length === 0) return false;
    if (pts.length === 1) return pointTouchesRect(pts[0].x, pts[0].y, rect, pad);
    for (let i = 0; i < pts.length - 1; i++) {
        if (segmentTouchesRect(pts[i], pts[i + 1], rect, pad)) return true;
    }
    return false;
}

function pipesConnect(p1, p2, tol) {
    const dTol = tol || 7;
    const a1 = p1.points || [], a2 = p2.points || [];
    if (!a1.length || !a2.length) return false;
    for (let i = 0; i < a1.length; i++) {
        for (let j = 0; j < a2.length; j++) {
            if (Math.hypot(a1[i].x - a2[j].x, a1[i].y - a2[j].y) <= dTol) return true;
        }
    }
    for (let i = 0; i < a1.length - 1; i++) {
        for (let j = 0; j < a2.length; j++) {
            if (distanceToSegment(a2[j], a1[i], a1[i + 1]) <= dTol) return true;
        }
    }
    for (let i = 0; i < a2.length - 1; i++) {
        for (let j = 0; j < a1.length; j++) {
            if (distanceToSegment(a1[j], a2[i], a2[i + 1]) <= dTol) return true;
        }
    }
    return false;
}

function computeUtilityNetwork(segmentsList, utilKind, contactKind) {
    const segs = Array.isArray(segmentsList) ? segmentsList : [];
    const sources = [];
    const connectedSegments = new Set();
    const suppliedBuildings = new Set();
    const contacts = [];

    for (let idx = 0; idx < buildings.length; idx++) {
        const b = buildings[idx];
        const t = buildingTypes[b.type];
        if (t && t.util === utilKind) {
            sources.push({ idx, b, rect: buildingRect(b.x, b.y, b.type, b.rotated) });
            suppliedBuildings.add(idx);
        }
    }

    const queue = [];
    for (let sIdx = 0; sIdx < segs.length; sIdx++) {
        const seg = segs[sIdx];
        let touchesSource = false;
        for (const src of sources) {
            if (pipeTouchesBuilding(seg, src.b, 5)) {
                touchesSource = true;
                contacts.push({ x: src.b.x, y: src.b.y, kind: contactKind });
            }
        }
        if (touchesSource) {
            connectedSegments.add(sIdx);
            queue.push(sIdx);
        }
    }

    while (queue.length > 0) {
        const curIdx = queue.shift();
        for (let nextIdx = 0; nextIdx < segs.length; nextIdx++) {
            if (connectedSegments.has(nextIdx)) continue;
            if (pipesConnect(segs[curIdx], segs[nextIdx], 8)) {
                connectedSegments.add(nextIdx);
                queue.push(nextIdx);
            }
        }
    }

    for (let bIdx = 0; bIdx < buildings.length; bIdx++) {
        const b = buildings[bIdx];
        for (const sIdx of connectedSegments) {
            if (pipeTouchesBuilding(segs[sIdx], b, 5)) {
                suppliedBuildings.add(bIdx);
                contacts.push({ x: b.x, y: b.y, kind: "building" });
                break;
            }
        }
    }

    return { sources, connectedSegments, suppliedBuildings, contacts };
}

function computeWaterNetwork() {
    const net = computeUtilityNetwork(pipes, "water", "pump");
    return {
        waterSources: net.sources,
        connectedPipes: net.connectedSegments,
        suppliedBuildings: net.suppliedBuildings,
        pipeContacts: net.contacts
    };
}

function computePowerNetwork() {
    return computeUtilityNetwork(powerLines, "power", "plant");
}

function computeWasteNetwork() {
    return computeUtilityNetwork(wastePipes, "trash", "sewage");
}

function renderUtilitySegments(segmentsList, connectedSet, contacts, activeHex, idleHex, dashHex, contactSourceHex) {
    const segs = Array.isArray(segmentsList) ? segmentsList : [];
    ctx.save();
    for (let idx = 0; idx < segs.length; idx++) {
        const seg = segs[idx];
        const p = seg.points;
        if (!p || p.length === 0) continue;
        const isConnected = connectedSet.has(idx);
        ctx.strokeStyle = isConnected ? "#22c55e" : activeHex;
        ctx.fillStyle = isConnected ? "#22c55e" : activeHex;
        ctx.lineWidth = Math.max(4, 5 / zoom);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (p.length === 1) {
            ctx.beginPath();
            ctx.arc(p[0].x, p[0].y, 3.2, 0, Math.PI * 2);
            ctx.fill();
            continue;
        }
        tracePath(p);
        ctx.stroke();

        ctx.strokeStyle = isConnected ? "#dcfce7" : (dashHex || idleHex);
        ctx.lineWidth = Math.max(1.2, 1.5 / zoom);
        ctx.setLineDash([5, 5]);
        tracePath(p);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    for (const c of contacts) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, Math.max(4.5, 5 / zoom), 0, Math.PI * 2);
        ctx.fillStyle = c.kind === "building" ? "#22c55e" : contactSourceHex;
        ctx.fill();
        ctx.lineWidth = Math.max(1.4, 1.6 / zoom);
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
    }
    ctx.restore();
}

function drawPipes() {
    if (isWaterOverlayActive()) {
        const net = computeWaterNetwork();
        renderUtilitySegments(pipes, net.connectedPipes, net.pipeContacts, "#38bdf8", "#0284c7", "#e0f2fe", "#38bdf8");
    }
    if (isPowerOverlayActive()) {
        const pNet = computePowerNetwork();
        renderUtilitySegments(powerLines, pNet.connectedSegments, pNet.contacts, "#facc15", "#ca8a04", "#fef9c3", "#facc15");
    }
    if (isWasteOverlayActive()) {
        const wNet = computeWasteNetwork();
        renderUtilitySegments(wastePipes, wNet.connectedSegments, wNet.contacts, "#c08457", "#7c5233", "#ffedd5", "#c08457");
    }
}

// Возвращает набор под-прямоугольников для точного хитбокса сложной формы внутри bounding rect r
function getShapeSubRects(r, shape, rot, pad = 0) {
    const x0 = r.x0 - pad, y0 = r.y0 - pad, x1 = r.x1 + pad, y1 = r.y1 + pad;
    const w = x1 - x0, h = y1 - y0;
    const d = normalizeRot(rot);

    if (shape === "L") {
        const armX = 0.46, armY = 0.46;
        if (d === 0) {
            return [
                { x0, y0, x1: x0 + w * armX, y1 },
                { x0, y0: y1 - h * armY, x1, y1 }
            ];
        }
        if (d === 1) {
            return [
                { x0, y0, x1, y1: y0 + h * armY },
                { x0: x1 - w * armX, y0, x1, y1 }
            ];
        }
        if (d === 2) {
            return [
                { x0: x1 - w * armX, y0, x1, y1 },
                { x0, y0, x1, y1: y0 + h * armY }
            ];
        }
        return [
            { x0, y0: y1 - h * armY, x1, y1 },
            { x0, y0, x1: x0 + w * armX, y1 }
        ];
    }

    if (shape === "U") {
        if (d === 0) {
            return [
                { x0, y0, x1: x0 + w * 0.28, y1 },
                { x0: x1 - w * 0.28, y0, x1, y1 },
                { x0, y0: y1 - h * 0.35, x1, y1 }
            ];
        }
        if (d === 1) {
            return [
                { x0, y0, x1, y1: y0 + h * 0.28 },
                { x0, y0: y1 - h * 0.28, x1, y1 },
                { x0, y0, x1: x0 + w * 0.35, y1 }
            ];
        }
        if (d === 2) {
            return [
                { x0, y0, x1: x0 + w * 0.28, y1 },
                { x0: x1 - w * 0.28, y0, x1, y1 },
                { x0, y0, x1, y1: y0 + h * 0.35 }
            ];
        }
        return [
            { x0, y0, x1, y1: y0 + h * 0.28 },
            { x0, y0: y1 - h * 0.28, x1, y1 },
            { x0: x1 - w * 0.35, y0, x1, y1 }
        ];
    }

    if (shape === "cross") {
        const a = 0.28, b = 0.72;
        return [
            { x0: x0 + w * a, y0, x1: x0 + w * b, y1 },
            { x0, y0: y0 + h * a, x1, y1: y0 + h * b }
        ];
    }

    return [{ x0, y0, x1, y1 }];
}

function pointInShape(px, py, r, shape, rot, pad = 0) {
    const x0 = r.x0 - pad, y0 = r.y0 - pad, x1 = r.x1 + pad, y1 = r.y1 + pad;
    if (px < x0 || px > x1 || py < y0 || py > y1) return false;
    const w = x1 - x0, h = y1 - y0;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;

    if (shape === "circle" || shape === "pill") {
        const rx = Math.max(0.001, w / 2), ry = Math.max(0.001, h / 2);
        const dx = (px - cx) / rx, dy = (py - cy) / ry;
        return dx * dx + dy * dy <= 1.02;
    }

    if (shape === "diag_panel") {
        const rx = Math.max(0.001, w * 0.56);
        const ry = Math.max(0.001, Math.min(h * 0.34, w * 0.16));
        return Math.abs(px - cx) / rx + Math.abs(py - cy) / ry <= 1.02;
    }

    if (shape === "diamond") {
        const rx = Math.max(0.001, w / 2), ry = Math.max(0.001, h / 2);
        return Math.abs(px - cx) / rx + Math.abs(py - cy) / ry <= 1.02;
    }

    if (shape === "L" || shape === "U" || shape === "cross") {
        const subs = getShapeSubRects(r, shape, rot, pad);
        return subs.some(s => px >= s.x0 && px <= s.x1 && py >= s.y0 && py <= s.y1);
    }

    return true;
}

function shapesOverlap(rA, shapeA, rotA, rB, shapeB, rotB, pad = 1) {
    const ax0 = rA.x0 - pad, ay0 = rA.y0 - pad, ax1 = rA.x1 + pad, ay1 = rA.y1 + pad;
    const bx0 = rB.x0 - pad, by0 = rB.y0 - pad, bx1 = rB.x1 + pad, by1 = rB.y1 + pad;
    if (ax0 >= bx1 || ax1 <= bx0 || ay0 >= by1 || ay1 <= by0) return false;

    const sA = shapeA || "rect";
    const sB = shapeB || "rect";

    if ((sA === "L" || sA === "U" || sA === "cross") && (sB === "L" || sB === "U" || sB === "cross")) {
        const subsA = getShapeSubRects(rA, sA, rotA, pad);
        const subsB = getShapeSubRects(rB, sB, rotB, pad);
        for (const a of subsA) {
            for (const b of subsB) {
                if (a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0) return true;
            }
        }
        return false;
    }

    if (sA === "L" || sA === "U" || sA === "cross") {
        const subsA = getShapeSubRects(rA, sA, rotA, pad);
        for (const sub of subsA) {
            if (shapesOverlap(sub, "rect", 0, rB, sB, rotB, 0)) return true;
        }
        return false;
    }
    if (sB === "L" || sB === "U" || sB === "cross") {
        const subsB = getShapeSubRects(rB, sB, rotB, pad);
        for (const sub of subsB) {
            if (shapesOverlap(rA, sA, rotA, sub, "rect", 0, 0)) return true;
        }
        return false;
    }

    const ix0 = Math.max(ax0, bx0), iy0 = Math.max(ay0, by0);
    const ix1 = Math.min(ax1, bx1), iy1 = Math.min(ay1, by1);
    if (ix0 >= ix1 || iy0 >= iy1) return false;

    const stepsX = Math.max(5, Math.min(18, Math.ceil((ix1 - ix0) / 3)));
    const stepsY = Math.max(5, Math.min(18, Math.ceil((iy1 - iy0) / 3)));
    for (let i = 0; i <= stepsX; i++) {
        const px = ix0 + ((ix1 - ix0) * i) / stepsX;
        for (let j = 0; j <= stepsY; j++) {
            const py = iy0 + ((iy1 - iy0) * j) / stepsY;
            if (pointInShape(px, py, rA, sA, rotA, pad) && pointInShape(px, py, rB, sB, rotB, pad)) {
                return true;
            }
        }
    }
    return false;
}

function eraseSegmentsAt(segmentsList, point) {
    if (!Array.isArray(segmentsList)) return false;
    for (let i = segmentsList.length - 1; i >= 0; i--) {
        const p = segmentsList[i].points || [];
        for (let j = 0; j < p.length - 1; j++) {
            if (distanceToSegment(point, p[j], p[j + 1]) < 8) {
                segmentsList.splice(i, 1);
                return true;
            }
        }
    }
    return false;
}

function eraseAt(point) {
    for (let i = buildings.length - 1; i >= 0; i--) {
        const b = buildings[i];
        const t = buildingTypes[b.type] || buildingTypes.house;
        const r = buildingRect(b.x, b.y, b.type, b.rotated);
        if (pointInShape(point.x, point.y, r, t.shape || "rect", b.rotated, 2)) {
            buildings.splice(i, 1);
            return;
        }
    }

    for (let i = lots.length - 1; i >= 0; i--) {
        const l = lots[i];
        if (point.x >= l.x0 - 2 && point.x <= l.x1 + 2 &&
            point.y >= l.y0 - 2 && point.y <= l.y1 + 2) {
            lots.splice(i, 1);
            return;
        }
    }

    for (let i = parks.length - 1; i >= 0; i--) {
        const p = parks[i].points;
        for (let j = 0; j < p.length - 1; j++) {
            if (distanceToSegment(point, p[j], p[j + 1]) < PARK_W / 2 + 3) {
                parks.splice(i, 1);
                return;
            }
        }
    }

    let closestRoad = -1;
    let closestDistance = Infinity;

    roads.forEach((road, index) => {
        const limit = roadSettings[road.type].width / 2 + 8;
        const points = road.points;

        if (points.length === 1) {
            const d = Math.hypot(point.x - points[0].x, point.y - points[0].y);
            if (d < limit && d < closestDistance) {
                closestDistance = d;
                closestRoad = index;
            }
            return;
        }

        for (let i = 0; i < points.length - 1; i++) {
            const d = distanceToSegment(point, points[i], points[i + 1]);
            if (d < limit && d < closestDistance) {
                closestDistance = d;
                closestRoad = index;
            }
        }
    });

    if (closestRoad !== -1) {
        roads.splice(closestRoad, 1);
        return;
    }
    for (let i = rails.length - 1; i >= 0; i--) {
        const p = rails[i].points;
        for (let j = 0; j < p.length - 1; j++) {
            if (distanceToSegment(point, p[j], p[j + 1]) < 8) {
                rails.splice(i, 1);
                return;
            }
        }
    }
    for (let i = ships.length - 1; i >= 0; i--) {
        const s = ships[i];
        const r = shipRect(s.x, s.y, s.kind, s.rotated);
        if (point.x >= r.x0 - 3 && point.x <= r.x1 + 3 &&
            point.y >= r.y0 - 3 && point.y <= r.y1 + 3) {
            ships.splice(i, 1);
            return;
        }
    }
    if (isWaterOverlayActive() && eraseSegmentsAt(pipes, point)) return;
    if (isPowerOverlayActive() && eraseSegmentsAt(powerLines, point)) return;
    if (isWasteOverlayActive() && eraseSegmentsAt(wastePipes, point)) return;

    for (let i = oreZones.length - 1; i >= 0; i--) {
        const z = oreZones[i];
        if (point.x >= z.x0 - 2 && point.x <= z.x1 + 2 &&
            point.y >= z.y0 - 2 && point.y <= z.y1 + 2) {
            oreZones.splice(i, 1);
            return;
        }
    }
    eraseTerrain(point);
}

function eraseAlong(x0, y0, x1, y1) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / 6));

    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        eraseAt(screenToWorld(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t));
    }
    render();
}

// ======================================
// 8.45 ФОРМЫ ЗДАНИЙ И СТАТИСТИКА
// ======================================

function shapePath(r, shape, rotated) {
    const w = r.x1 - r.x0, h = r.y1 - r.y0;
    const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    const d = normalizeRot(rotated);
    ctx.beginPath();
    if (shape === "circle") {
        ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
    } else if (shape === "pill") {
        const rad = Math.min(w, h) * 0.36;
        if (ctx.roundRect) {
            ctx.roundRect(r.x0, r.y0, w, h, rad);
        } else {
            ctx.rect(r.x0, r.y0, w, h);
        }
    } else if (shape === "diag_panel") {
        const rx = w * 0.56;
        const ry = Math.min(h * 0.34, w * 0.16);
        ctx.moveTo(cx, cy - ry);
        ctx.lineTo(cx + rx, cy);
        ctx.lineTo(cx, cy + ry);
        ctx.lineTo(cx - rx, cy);
        ctx.closePath();
    } else if (shape === "diamond") {
        ctx.moveTo(cx, r.y0);
        ctx.lineTo(r.x1, cy);
        ctx.lineTo(cx, r.y1);
        ctx.lineTo(r.x0, cy);
        ctx.closePath();
    } else if (shape === "triangle") {
        const triSets = [
            [[cx, r.y0], [r.x1, r.y1], [r.x0, r.y1]],
            [[r.x0, r.y0], [r.x1, cy], [r.x0, r.y1]],
            [[r.x0, r.y0], [r.x1, r.y0], [cx, r.y1]],
            [[r.x1, r.y0], [r.x1, r.y1], [r.x0, cy]]
        ];
        const pts = triSets[d];
        pts.forEach(([px, py], i) => { if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
        ctx.closePath();
    } else if (shape === "hex" || shape === "oct") {
        const n = shape === "hex" ? 6 : 8;
        const off = shape === "hex" ? 0 : Math.PI / 8;
        for (let i = 0; i < n; i++) {
            const a = off + i * Math.PI * 2 / n;
            const x = cx + Math.cos(a) * w / 2, y = cy + Math.sin(a) * h / 2;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath();
    } else if (shape === "L") {
        const armX = 0.46, armY = 0.46;
        const lSets = [
            [[0, 0], [armX, 0], [armX, 1 - armY], [1, 1 - armY], [1, 1], [0, 1]],
            [[0, 0], [1, 0], [1, armY], [armX, armY], [armX, 1], [0, 1]],
            [[1 - armX, 0], [1, 0], [1, 1], [0, 1], [0, armY], [1 - armX, armY]],
            [[0, 0], [1, 0], [1, 1], [1 - armX, 1], [1 - armX, 1 - armY], [0, 1 - armY]]
        ];
        const p = lSets[d];
        p.forEach(([u, v], i) => {
            const x = r.x0 + u * w, y = r.y0 + v * h;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        });
        ctx.closePath();
    } else if (shape === "U") {
        const uSets = [
            [[0, 0], [0.28, 0], [0.28, 0.65], [0.72, 0.65], [0.72, 0], [1, 0], [1, 1], [0, 1]],
            [[0, 0], [1, 0], [1, 0.28], [0.35, 0.28], [0.35, 0.72], [1, 0.72], [1, 1], [0, 1]],
            [[0, 0], [1, 0], [1, 1], [0.72, 1], [0.72, 0.35], [0.28, 0.35], [0.28, 1], [0, 1]],
            [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0.72], [0.65, 0.72], [0.65, 0.28], [0, 0.28]]
        ];
        const p = uSets[d];
        p.forEach(([u, v], i) => {
            const x = r.x0 + u * w, y = r.y0 + v * h;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        });
        ctx.closePath();
    } else if (shape === "cross") {
        const a = 0.28, b = 0.72;
        const p = [
            [a, 0], [b, 0], [b, a], [1, a], [1, b], [b, b],
            [b, 1], [a, 1], [a, b], [0, b], [0, a], [a, a]
        ];
        p.forEach(([u, v], i) => {
            const x = r.x0 + u * w, y = r.y0 + v * h;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        });
        ctx.closePath();
    } else {
        ctx.rect(r.x0, r.y0, w, h);
    }
}

function typeArea(t) {
    return t.w * t.h * (SHAPE_FILL[t.shape || "rect"] || 0.85);
}

function oreZoneArea(z) {
    return Math.max(0, (z.x1 - z.x0) * (z.y1 - z.y0));
}

function makeOreZone(rect, oreType) {
    const info = ORE_TYPES[oreType] || ORE_TYPES.iron;
    const area = Math.max(100, (rect.x1 - rect.x0) * (rect.y1 - rect.y0));
    const totalOre = Math.round(area * info.orePerPx * 28);
    const specks = [];
    const count = Math.min(90, Math.max(6, Math.round(area / 450)));
    let seed = Math.abs(Math.floor(rect.x0 * 13 + rect.y0 * 29 + area)) % 2147483646 + 1;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
        specks.push({
            dx: (rnd() - 0.5) * Math.max(8, (rect.x1 - rect.x0) - 8),
            dy: (rnd() - 0.5) * Math.max(8, (rect.y1 - rect.y0) - 8),
            r: 1.6 + rnd() * 2.4
        });
    }
    return {
        x0: rect.x0, y0: rect.y0, x1: rect.x1, y1: rect.y1,
        oreType,
        oreRemaining: totalOre,
        oreInitial: totalOre,
        specks
    };
}

function findMatchingOreZone(b, oreType) {
    let best = null;
    let bestDist = Infinity;
    for (const z of oreZones) {
        if (z.oreType !== oreType || (z.oreRemaining || 0) <= 0) continue;
        const cx = (z.x0 + z.x1) / 2, cy = (z.y0 + z.y1) / 2;
        const inside = b.x >= z.x0 - 16 && b.x <= z.x1 + 16 && b.y >= z.y0 - 16 && b.y <= z.y1 + 16;
        const d = inside ? 0 : Math.hypot(b.x - cx, b.y - cy);
        if (inside || d <= 110) {
            if (d < bestDist) {
                bestDist = d;
                best = z;
            }
        }
    }
    return best;
}

function drawOreZone(z, state) {
    if (z.x1 < view.x0 || z.x0 > view.x1 || z.y1 < view.y0 || z.y0 > view.y1) return;
    const info = ORE_TYPES[z.oreType] || ORE_TYPES.iron;
    const w = z.x1 - z.x0, h = z.y1 - z.y0;
    const cx = (z.x0 + z.x1) / 2, cy = (z.y0 + z.y1) / 2;
    const ratio = z.oreInitial > 0 ? Math.max(0, Math.min(1, (z.oreRemaining || 0) / z.oreInitial)) : 0;

    ctx.save();
    if (state) ctx.globalAlpha = 0.82;
    ctx.fillStyle = state === "bad" ? "rgba(201, 74, 74, 0.25)" : info.fill;
    ctx.fillRect(z.x0, z.y0, w, h);

    ctx.strokeStyle = state === "bad" ? "#c94a4a" : info.stroke;
    ctx.lineWidth = Math.max(1.2, 1.5 / zoom);
    ctx.setLineDash([5 / zoom, 3 / zoom]);
    ctx.strokeRect(z.x0, z.y0, w, h);
    ctx.setLineDash([]);

    if (z.specks && zoom >= 0.35) {
        ctx.fillStyle = info.dot;
        for (const sp of z.specks) {
            ctx.beginPath();
            ctx.arc(cx + sp.dx, cy + sp.dy, sp.r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    if (zoom >= 0.45 && w >= 24 && h >= 18) {
        const rem = Math.round(z.oreRemaining || 0);
        ctx.fillStyle = "rgba(18, 20, 24, 0.72)";
        ctx.fillRect(z.x0 + 2, z.y0 + 2, Math.min(w - 4, 88), 13);
        ctx.fillStyle = "#f2f4f8";
        ctx.font = "600 9.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(info.short + " · " + rem + " (" + Math.round(ratio * 100) + "%)", z.x0 + 5, z.y0 + 8.5);
    }
    ctx.restore();
}

function updateOreZoneGhost(b) {
    const rect = {
        x0: Math.min(oreZoneStart.x, b.x), y0: Math.min(oreZoneStart.y, b.y),
        x1: Math.max(oreZoneStart.x, b.x), y1: Math.max(oreZoneStart.y, b.y)
    };
    const w = rect.x1 - rect.x0, h = rect.y1 - rect.y0;
    oreZoneGhost = { rect, valid: w >= 14 && h >= 14 && canPlace(rect, true, true, "zone") };
}

// ======================================
// 8.5 ЗДАНИЯ (СПОКОЙНЫЙ СТИЛЬ)
// ======================================

function buildingRect(x, y, type, rotated) {
    const t = buildingTypes[type] || buildingTypes.house;
    const dims = getRotatedDims(t.w, t.h, rotated);
    return { x0: x - dims.w / 2, y0: y - dims.h / 2, x1: x + dims.w / 2, y1: y + dims.h / 2 };
}

function hitsRoad(r, skipDrive) {
    for (const road of roads) {
        if (skipDrive && road.type === "driveway") continue;
        const half = roadSettings[road.type].width / 2;
        const x0 = r.x0 - half, x1 = r.x1 + half;
        const y0 = r.y0 - half, y1 = r.y1 + half;
        const p = road.points;

        for (let i = 0; i < p.length; i++) {
            const a = p[i];
            const b = p[i + 1] || a;

            if (Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 ||
                Math.max(a.y, b.y) < y0 || Math.min(a.y, b.y) > y1) continue;

            const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
            for (let s = 0; s <= steps; s++) {
                const x = a.x + (b.x - a.x) * s / steps;
                const y = a.y + (b.y - a.y) * s / steps;
                if (x > x0 && x < x1 && y > y0 && y < y1) return true;
            }
        }
    }
    return false;
}

function isResourceLinkedBuildingType(bType) {
    const bt = buildingTypes[bType];
    return !!(bt && bt.isResourceFacility);
}

function rectIntersectsOreZone(r) {
    for (const z of oreZones) {
        if (r.x0 < z.x1 && r.x1 > z.x0 && r.y0 < z.y1 && r.y1 > z.y0) return true;
    }
    return false;
}

function nearRoad(r, maxDist) {
    const distLimit = typeof maxDist === "number" ? maxDist : (typeof CELL === "number" ? CELL : 16);
    if (!Array.isArray(roads) || roads.length === 0) return false;

    for (const road of roads) {
        const halfRoad = (roadSettings[road.type] ? roadSettings[road.type].width : 14) / 2;
        const pts = road.points || [];
        for (let i = 0; i < pts.length; i++) {
            const a = pts[i];
            const b = pts[i + 1] || a;
            const pad = distLimit + halfRoad + Math.max(r.x1 - r.x0, r.y1 - r.y0);
            if (Math.max(a.x, b.x) < r.x0 - pad || Math.min(a.x, b.x) > r.x1 + pad ||
                Math.max(a.y, b.y) < r.y0 - pad || Math.min(a.y, b.y) > r.y1 + pad) continue;

            const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
            for (let s = 0; s <= steps; s++) {
                const px = a.x + (b.x - a.x) * s / steps;
                const py = a.y + (b.y - a.y) * s / steps;
                const dx = px < r.x0 ? r.x0 - px : (px > r.x1 ? px - r.x1 : 0);
                const dy = py < r.y0 ? r.y0 - py : (py > r.y1 ? py - r.y1 : 0);
                const edgeDist = Math.hypot(dx, dy) - halfRoad;
                if (edgeDist <= distLimit) return true;
            }
        }
    }
    return false;
}

function canPlace(r, isLot, ignoreRoads, placingMode) {
    if (r.x0 < 0 || r.y0 < 0 ||
        r.x1 > mapWidth * CELL || r.y1 > mapHeight * CELL) return false;

    if (placingMode === "zone") {
        return !hitsWater(r);
    }

    const onOreZone = rectIntersectsOreZone(r);

    if (!isLot && onOreZone && !isResourceLinkedBuildingType(selectedBuilding)) {
        return false;
    }

    const candType = buildingTypes[selectedBuilding];
    const candShape = isLot ? "rect" : ((candType && candType.shape) || "rect");
    const candRot = isLot ? 0 : buildingRotated;

    for (const b of buildings) {
        const bt = buildingTypes[b.type] || buildingTypes.house;
        const o = buildingRect(b.x, b.y, b.type, b.rotated);
        if (shapesOverlap(r, candShape, candRot, o, bt.shape || "rect", b.rotated, 1)) return false;
    }
    for (const l of lots) {
        if (shapesOverlap(r, candShape, candRot, l, "rect", 0, 0)) return false;
    }
    for (const g of greens) {
        if (shapesOverlap(r, candShape, candRot, g, "rect", 0, 0)) return false;
    }
    if (hitsWater(r)) return false;
    if (!ignoreRoads && hitsRoad(r, isLot)) return false;
    if (!isLot && !ignoreRoads && !nearRoad(r, 48)) return false;
    return true;
}

function updateGhost(world) {
    const rect = buildingRect(world.x, world.y, selectedBuilding, buildingRotated);
    const mode = isResourceLinkedBuildingType(selectedBuilding) ? "facility" : undefined;
    ghost = { x: world.x, y: world.y, rect: rect, valid: canPlace(rect, false, false, mode) };
}

function drawBuilding(r, type, state, cat, rotated) {
    const t = buildingTypes[type];
    if (!t) return;
    const w = r.x1 - r.x0, h = r.y1 - r.y0;
    const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    const shape = t.shape || "rect";

    ctx.save();
    if (state) ctx.globalAlpha = 0.78;

    ctx.fillStyle = "rgba(10, 18, 12, 0.25)";
    ctx.save();
    ctx.translate(2, 2);
    shapePath(r, shape, rotated);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = state === "bad" ? "#c94a4a" : t.color;
    shapePath(r, shape, rotated);
    ctx.fill();

    ctx.strokeStyle = "rgba(25, 30, 36, 0.7)";
    ctx.lineWidth = 1.1;
    shapePath(r, shape, rotated);
    ctx.stroke();

    const showSrvRing = (state === "ghost" || state === "bad") ||
        (t.srv === "med" && activeFilter === "srv_med") ||
        (t.srv === "fire" && activeFilter === "srv_fire") ||
        (t.srv === "police" && activeFilter === "srv_police");
    if (t.srv && t.radius && showSrvRing) {
        const srvCol = t.srv === "med" ? "#d9534f" : (t.srv === "fire" ? "#e07a38" : "#4a89dc");
        ctx.save();
        ctx.strokeStyle = state === "bad" ? "rgba(201,74,74,0.8)" : srvCol;
        ctx.fillStyle = state === "bad" ? "rgba(201,74,74,0.10)" : (srvCol + "18");
        ctx.lineWidth = Math.max(1.2, 1.5 / zoom);
        ctx.setLineDash([7 / zoom, 5 / zoom]);
        ctx.beginPath();
        ctx.arc(cx, cy, t.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    const ch = t.util
        ? { power: "Э", water: "В", trash: "М" }[t.util]
        : (t.srv ? { med: "С", fire: "П", police: "М" }[t.srv] : null);
    if (ch && zoom >= 0.6) {
        ctx.fillStyle = "rgba(255,255,255,0.78)";
        ctx.font = "600 " + Math.max(6, Math.min(10, Math.min(w, h) * 0.4)) + "px -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ch, cx, cy);
    }

    ctx.restore();
}

function canPlacePortEntity(x, y, kind, rotated) {
    const item = PORT_ITEMS[kind] || PORT_ITEMS.ship_cargo;
    const r = shipRect(x, y, kind, rotated);
    if (r.x0 < 0 || r.y0 < 0 || r.x1 > mapWidth * CELL || r.y1 > mapHeight * CELL) return false;
    if (item.kind !== "pier" && !hitsWater(r)) return false;
    for (const s of ships) {
        const o = shipRect(s.x, s.y, s.kind, s.rotated);
        if (r.x0 < o.x1 + 3 && r.x1 > o.x0 - 3 &&
            r.y0 < o.y1 + 3 && r.y1 > o.y0 - 3) return false;
    }
    for (const b of buildings) {
        const bt = buildingTypes[b.type] || buildingTypes.house;
        const o = buildingRect(b.x, b.y, b.type, b.rotated);
        if (shapesOverlap(r, "rect", 0, o, bt.shape || "rect", b.rotated, 2)) return false;
    }
    for (const l of lots) {
        if (r.x0 < l.x1 && r.x1 > l.x0 && r.y0 < l.y1 && r.y1 > l.y0) return false;
    }
    for (const g of greens) {
        if (r.x0 < g.x1 && r.x1 > g.x0 && r.y0 < g.y1 && r.y1 > g.y0) return false;
    }
    if (hitsRoad(r, false)) return false;
    return true;
}

function shipRect(x, y, kind, rotated) {
    const item = PORT_ITEMS[kind] || PORT_ITEMS.ship_cargo;
    const dims = getRotatedDims(item.w, item.h, rotated);
    return { x0: x - dims.w / 2, y0: y - dims.h / 2, x1: x + dims.w / 2, y1: y + dims.h / 2 };
}

function drawPortEntity(x, y, kind, rotated, state) {
    const item = PORT_ITEMS[kind] || PORT_ITEMS.ship_cargo;
    const cx = x, cy = y;
    const d = normalizeRot(rotated);
    const angle = (d * Math.PI) / 2;

    ctx.save();
    if (state) ctx.globalAlpha = state === "bad" ? 0.65 : 0.85;
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    if (item.kind === "pier") {
        const w = item.w, h = item.h;
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w, h);
        ctx.fillStyle = state === "bad" ? "#c94a4a" : "#7c5c3e";
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeStyle = "#4d3724";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        for (let px = -w / 2 + 8; px < w / 2 - 4; px += 10) {
            ctx.beginPath();
            ctx.moveTo(px, -h / 2 + 1);
            ctx.lineTo(px, h / 2 - 1);
            ctx.stroke();
        }
        ctx.restore();
        return;
    }

    const L = item.w, W = item.h;
    ctx.strokeStyle = "rgba(235, 248, 255, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, -W * 0.25);
    ctx.lineTo(-L * 0.72, -W * 0.55);
    ctx.moveTo(-L * 0.5, W * 0.25);
    ctx.lineTo(-L * 0.72, W * 0.55);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-L * 0.48, -W * 0.46);
    ctx.lineTo(L * 0.18, -W * 0.46);
    ctx.quadraticCurveTo(L * 0.52, -W * 0.24, L * 0.54, 0);
    ctx.quadraticCurveTo(L * 0.52, W * 0.24, L * 0.18, W * 0.46);
    ctx.lineTo(-L * 0.48, W * 0.46);
    ctx.closePath();

    ctx.fillStyle = state === "bad" ? "#c94a4a" : (item.kind === "cargo" ? "#2e3d4f" : (item.kind === "cargo_lg" ? "#243447" : (item.kind === "bulk" ? "#3b352c" : "#dce3ec")));
    ctx.fill();
    ctx.strokeStyle = "#141c24";
    ctx.lineWidth = 1.3;
    ctx.stroke();

    if (item.kind === "cargo" || item.kind === "cargo_lg" || item.kind === "bulk") {
        ctx.fillStyle = "#566370";
        ctx.fillRect(-L * 0.38, -W * 0.32, L * 0.48, W * 0.64);
        const cCols = ["#9e4747", "#4f7ba6", "#b58938", "#4d8568"];
        let idx = 0;
        for (let cx0 = -L * 0.35; cx0 < L * 0.02; cx0 += 12) {
            ctx.fillStyle = cCols[idx % cCols.length];
            ctx.fillRect(cx0, -W * 0.26, 9.5, W * 0.22);
            ctx.fillRect(cx0, W * 0.04, 9.5, W * 0.22);
            idx++;
        }
        ctx.fillStyle = "#d4dae0";
        ctx.fillRect(-L * 0.44, -W * 0.28, 10, W * 0.56);
        ctx.fillStyle = "#24313d";
        ctx.fillRect(-L * 0.42, -W * 0.2, 4, W * 0.4);
    } else {
        ctx.fillStyle = "#356699";
        ctx.fillRect(-L * 0.36, -W * 0.32, L * 0.68, W * 0.64);
        ctx.fillStyle = "#eef2f7";
        ctx.fillRect(-L * 0.28, -W * 0.24, L * 0.5, W * 0.48);
        ctx.fillStyle = "#536578";
        ctx.fillRect(-L * 0.14, -W * 0.16, L * 0.24, W * 0.32);
    }

    ctx.restore();
}

window.normalizeRot = normalizeRot;
window.getRotatedDims = getRotatedDims;
window.isWaterOverlayActive = isWaterOverlayActive;
window.isPowerOverlayActive = isPowerOverlayActive;
window.isWasteOverlayActive = isWasteOverlayActive;
window.pointInShape = pointInShape;
window.shapesOverlap = shapesOverlap;
window.startPipe = startPipe;
window.continuePipe = continuePipe;
window.startPowerLine = startPowerLine;
window.continuePowerLine = continuePowerLine;
window.startWastePipe = startWastePipe;
window.continueWastePipe = continueWastePipe;
window.pointTouchesRect = pointTouchesRect;
window.segmentTouchesRect = segmentTouchesRect;
window.pipeTouchesBuilding = pipeTouchesBuilding;
window.pipesConnect = pipesConnect;
window.computeWaterNetwork = computeWaterNetwork;
window.computePowerNetwork = computePowerNetwork;
window.computeWasteNetwork = computeWasteNetwork;
window.drawPipes = drawPipes;
window.eraseAt = eraseAt;
window.eraseAlong = eraseAlong;
window.shapePath = shapePath;
window.typeArea = typeArea;
window.oreZoneArea = oreZoneArea;
window.makeOreZone = makeOreZone;
window.findMatchingOreZone = findMatchingOreZone;
window.drawOreZone = drawOreZone;
window.updateOreZoneGhost = updateOreZoneGhost;
window.buildingRect = buildingRect;
window.hitsRoad = hitsRoad;
window.isResourceLinkedBuildingType = isResourceLinkedBuildingType;
window.rectIntersectsOreZone = rectIntersectsOreZone;
window.nearRoad = nearRoad;
window.canPlace = canPlace;
window.updateGhost = updateGhost;
window.drawBuilding = drawBuilding;
window.canPlacePortEntity = canPlacePortEntity;
window.shipRect = shipRect;
window.drawPortEntity = drawPortEntity;
export {
    normalizeRot, getRotatedDims, isWaterOverlayActive, isPowerOverlayActive, isWasteOverlayActive,
    pointInShape, shapesOverlap, startPipe, continuePipe, startPowerLine, continuePowerLine,
    startWastePipe, continueWastePipe, pointTouchesRect, segmentTouchesRect, pipeTouchesBuilding,
    pipesConnect, computeWaterNetwork, computePowerNetwork, computeWasteNetwork, drawPipes,
    eraseAt, eraseAlong, shapePath, typeArea, oreZoneArea, makeOreZone, findMatchingOreZone,
    drawOreZone, updateOreZoneGhost, buildingRect, hitsRoad, isResourceLinkedBuildingType,
    rectIntersectsOreZone, nearRoad, canPlace, updateGhost, drawBuilding, canPlacePortEntity,
    shipRect, drawPortEntity
};
