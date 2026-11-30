// ======================================
// Здания и объекты: форма, размещение, порт, трубы, зоны добычи, удаление.
// ======================================

function startPipe(pt) {
    currentPipe = { points: [pt] };
    pipes.push(currentPipe);
    render();
}

function continuePipe(pt) {
    if (!currentPipe) return;
    const pts = currentPipe.points;
    const last = pts[pts.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 4) return;
    const segCost = 6;
    if (budget < segCost) {
        showToast("Недостаточно средств ($" + segCost + ")");
        currentPipe = null;
        return;
    }
    budget -= segCost;
    pts.push(pt);
    updateSimBar();
    render();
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

function computeWaterNetwork() {
    const waterSources = [];
    const connectedPipes = new Set();
    const suppliedBuildings = new Set();
    const pipeContacts = []; // { x, y, kind: "pump" | "building" }

    for (let idx = 0; idx < buildings.length; idx++) {
        const b = buildings[idx];
        const t = buildingTypes[b.type];
        if (t && t.util === "water") {
            waterSources.push({ idx, b, rect: buildingRect(b.x, b.y, b.type, b.rotated) });
            suppliedBuildings.add(idx);
        }
    }

    const queue = [];
    for (let pIdx = 0; pIdx < pipes.length; pIdx++) {
        const pipe = pipes[pIdx];
        let touchesPump = false;
        for (const src of waterSources) {
            if (pipeTouchesBuilding(pipe, src.b, 5)) {
                touchesPump = true;
                pipeContacts.push({ x: src.b.x, y: src.b.y, kind: "pump" });
            }
        }
        if (touchesPump) {
            connectedPipes.add(pIdx);
            queue.push(pIdx);
        }
    }

    while (queue.length > 0) {
        const curIdx = queue.shift();
        for (let nextIdx = 0; nextIdx < pipes.length; nextIdx++) {
            if (connectedPipes.has(nextIdx)) continue;
            if (pipesConnect(pipes[curIdx], pipes[nextIdx], 8)) {
                connectedPipes.add(nextIdx);
                queue.push(nextIdx);
            }
        }
    }

    for (let bIdx = 0; bIdx < buildings.length; bIdx++) {
        const b = buildings[bIdx];
        for (const pIdx of connectedPipes) {
            if (pipeTouchesBuilding(pipes[pIdx], b, 5)) {
                suppliedBuildings.add(bIdx);
                pipeContacts.push({ x: b.x, y: b.y, kind: "building" });
                break;
            }
        }
    }

    return { waterSources, connectedPipes, suppliedBuildings, pipeContacts };
}

function drawPipes() {
    if (activeFilter !== "pipes" && activeFilter !== "water") return;
    const net = computeWaterNetwork();
    ctx.save();
    for (let idx = 0; idx < pipes.length; idx++) {
        const pipe = pipes[idx];
        const p = pipe.points;
        if (!p || p.length === 0) continue;
        const hasWater = net.connectedPipes.has(idx);
        ctx.strokeStyle = hasWater ? "#22c55e" : "#38bdf8";
        ctx.fillStyle = hasWater ? "#22c55e" : "#38bdf8";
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

        // Пунктирная ось подземной магистрали
        ctx.strokeStyle = hasWater ? "#dcfce7" : "#e0f2fe";
        ctx.lineWidth = Math.max(1.2, 1.5 / zoom);
        ctx.setLineDash([5, 5]);
        tracePath(p);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    // Точки соприкосновения труб с водокачками и зданиями
    for (const c of net.pipeContacts) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, Math.max(4.5, 5 / zoom), 0, Math.PI * 2);
        ctx.fillStyle = c.kind === "pump" ? "#38bdf8" : "#22c55e";
        ctx.fill();
        ctx.lineWidth = Math.max(1.4, 1.6 / zoom);
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
    }
    ctx.restore();
}

function eraseAt(point) {
    for (let i = buildings.length - 1; i >= 0; i--) {
        const b = buildings[i];
        const r = buildingRect(b.x, b.y, b.type, b.rotated);
        const m = 2;
        if (point.x >= r.x0 - m && point.x <= r.x1 + m &&
            point.y >= r.y0 - m && point.y <= r.y1 + m) {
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
    if (activeFilter === "pipes") {
        for (let i = pipes.length - 1; i >= 0; i--) {
            const p = pipes[i].points;
            for (let j = 0; j < p.length - 1; j++) {
                if (distanceToSegment(point, p[j], p[j + 1]) < 8) {
                    pipes.splice(i, 1);
                    return;
                }
            }
        }
    }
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
    } else if (shape === "diamond") {
        ctx.moveTo(cx, r.y0);
        ctx.lineTo(r.x1, cy);
        ctx.lineTo(cx, r.y1);
        ctx.lineTo(r.x0, cy);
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
        const p = rotated
            ? [[0, 0], [1, 0], [1, armY], [armX, armY], [armX, 1], [0, 1]]
            : [[0, 0], [armX, 0], [armX, 1 - armY], [1, 1 - armY], [1, 1], [0, 1]];
        p.forEach(([u, v], i) => {
            const x = r.x0 + u * w, y = r.y0 + v * h;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        });
        ctx.closePath();
    } else if (shape === "U") {
        const p = rotated
            ? [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0.72], [0.65, 0.72], [0.65, 0.28], [0, 0.28]]
            : [[0, 0], [0.28, 0], [0.28, 0.65], [0.72, 0.65], [0.72, 0], [1, 0], [1, 1], [0, 1]];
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
    // Чем больше выделенная площадь месторождения, тем больше руды в нём залегает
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
    // Ищем месторождение нужного типа, которое покрывает здание или находится рядом (в пределах 90 px)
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
    const w = rotated ? t.h : t.w;
    const h = rotated ? t.w : t.h;
    return { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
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

function canPlace(r, isLot, ignoreRoads, placingMode) {
    // placingMode: "zone" | "facility" | undefined
    if (r.x0 < 0 || r.y0 < 0 ||
        r.x1 > mapWidth * CELL || r.y1 > mapHeight * CELL) return false;

    // При выделении области месторождения разрешаем выделять её поверх дорог, парковок и зданий
    if (placingMode === "zone") {
        return !hitsWater(r);
    }

    const onOreZone = rectIntersectsOreZone(r);

    // Если ставим здание на месторождении — разрешаем ТОЛЬКО здания, взаимосвязанные с ресурсами (добыча, переработка, НПЗ)
    if (!isLot && onOreZone && !isResourceLinkedBuildingType(selectedBuilding)) {
        return false;
    }

    for (const b of buildings) {
        const o = buildingRect(b.x, b.y, b.type, b.rotated);
        if (r.x0 < o.x1 + 1 && r.x1 > o.x0 - 1 &&
            r.y0 < o.y1 + 1 && r.y1 > o.y0 - 1) return false;
    }
    for (const l of lots) {
        if (r.x0 < l.x1 && r.x1 > l.x0 && r.y0 < l.y1 && r.y1 > l.y0) return false;
    }
    for (const g of greens) {
        if (r.x0 < g.x1 && r.x1 > g.x0 && r.y0 < g.y1 && r.y1 > g.y0) return false;
    }
    if (hitsWater(r)) return false;
    return ignoreRoads || !hitsRoad(r, isLot);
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

    // Мягкая тень
    ctx.fillStyle = "rgba(10, 18, 12, 0.25)";
    ctx.save();
    ctx.translate(2, 2);
    shapePath(r, shape, rotated);
    ctx.fill();
    ctx.restore();

    // Чистый корпус здания без полосок и узоров
    ctx.fillStyle = state === "bad" ? "#c94a4a" : t.color;
    shapePath(r, shape, rotated);
    ctx.fill();

    // Аккуратный контур
    ctx.strokeStyle = "rgba(25, 30, 36, 0.7)";
    ctx.lineWidth = 1.1;
    shapePath(r, shape, rotated);
    ctx.stroke();

    // Радиус действия услуг показываем только при размещении призрака или в соответствующем фильтре услуги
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

    // Буква-значок (только для коммуналки и служб; у жилых, коммерции и промзоны убрано)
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
        const o = buildingRect(b.x, b.y, b.type, b.rotated);
        if (r.x0 < o.x1 + 2 && r.x1 > o.x0 - 2 &&
            r.y0 < o.y1 + 2 && r.y1 > o.y0 - 2) return false;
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
    const w = rotated ? item.h : item.w;
    const h = rotated ? item.w : item.h;
    return { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
}

function drawPortEntity(x, y, kind, rotated, state) {
    const item = PORT_ITEMS[kind] || PORT_ITEMS.ship_cargo;
    const cx = x, cy = y;
    const angle = rotated ? Math.PI / 2 : 0;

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
    // Лёгкий кильватерный след на воде
    ctx.strokeStyle = "rgba(235, 248, 255, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, -W * 0.25);
    ctx.lineTo(-L * 0.72, -W * 0.55);
    ctx.moveTo(-L * 0.5, W * 0.25);
    ctx.lineTo(-L * 0.72, W * 0.55);
    ctx.stroke();

    // Корпус судна видом сверху (нос справа при angle=0)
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
        // Палуба и контейнеры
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
        // Надстройка / мостик ближе к корме
        ctx.fillStyle = "#d4dae0";
        ctx.fillRect(-L * 0.44, -W * 0.28, 10, W * 0.56);
        ctx.fillStyle = "#24313d";
        ctx.fillRect(-L * 0.42, -W * 0.2, 4, W * 0.4);
    } else {
        // Пассажирское судно: светлые палубы и акцентная полоса
        ctx.fillStyle = "#356699";
        ctx.fillRect(-L * 0.36, -W * 0.32, L * 0.68, W * 0.64);
        ctx.fillStyle = "#eef2f7";
        ctx.fillRect(-L * 0.28, -W * 0.24, L * 0.5, W * 0.48);
        ctx.fillStyle = "#536578";
        ctx.fillRect(-L * 0.14, -W * 0.16, L * 0.24, W * 0.32);
    }

    ctx.restore();
}

window.startPipe = startPipe;
window.continuePipe = continuePipe;
window.pointTouchesRect = pointTouchesRect;
window.segmentTouchesRect = segmentTouchesRect;
window.pipeTouchesBuilding = pipeTouchesBuilding;
window.pipesConnect = pipesConnect;
window.computeWaterNetwork = computeWaterNetwork;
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
window.canPlace = canPlace;
window.updateGhost = updateGhost;
window.drawBuilding = drawBuilding;
window.canPlacePortEntity = canPlacePortEntity;
window.shipRect = shipRect;
window.drawPortEntity = drawPortEntity;
export { startPipe, continuePipe, pointTouchesRect, segmentTouchesRect, pipeTouchesBuilding, pipesConnect, computeWaterNetwork, drawPipes, eraseAt, eraseAlong, shapePath, typeArea, oreZoneArea, makeOreZone, findMatchingOreZone, drawOreZone, updateOreZoneGhost, buildingRect, hitsRoad, isResourceLinkedBuildingType, rectIntersectsOreZone, canPlace, updateGhost, drawBuilding, canPlacePortEntity, shipRect, drawPortEntity };
