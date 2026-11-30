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


const EXTRA_ROAD_SETTINGS = {
    lane_1: {
        name: "Обычная дорога (1 полоса)",
        width: 10,
        cost: 8,
        color: "#434852",
        curb: "#8c95a4",
        cw: false,
        marks: []
    },
    lane_2: {
        name: "Двухполосная дорога",
        width: 16,
        cost: 12,
        color: "#40454f",
        curb: "#929ba8",
        cw: true,
        marks: [
            { f: -0.78, c: "rgba(255,255,255,0.78)", d: [] },
            { f: 0.78,  c: "rgba(255,255,255,0.78)", d: [] },
            { f: 0,     c: "#eab308", d: [5, 5] }
        ]
    },
    lane_3: {
        name: "Трёхполосная дорога",
        width: 22,
        cost: 18,
        color: "#3c414b",
        curb: "#9aa3b2",
        cw: true,
        marks: [
            { f: -0.82, c: "rgba(255,255,255,0.82)", d: [] },
            { f: 0.82,  c: "rgba(255,255,255,0.82)", d: [] },
            { f: -0.25, c: "rgba(255,255,255,0.72)", d: [6, 5] },
            { f: 0.25,  c: "rgba(255,255,255,0.72)", d: [6, 5] }
        ]
    },
    lane_4: {
        name: "Четырёхполосная дорога",
        width: 28,
        cost: 24,
        color: "#373c46",
        curb: "#a3acc0",
        cw: true,
        marks: [
            { f: -0.84, c: "rgba(255,255,255,0.85)", d: [] },
            { f: 0.84,  c: "rgba(255,255,255,0.85)", d: [] },
            { f: -0.42, c: "rgba(255,255,255,0.72)", d: [6, 5] },
            { f: 0.42,  c: "rgba(255,255,255,0.72)", d: [6, 5] },
            { f: -0.04, c: "#eab308", d: [] },
            { f: 0.04,  c: "#eab308", d: [] }
        ]
    },
    dirt: {
        name: "Грунтовка",
        width: 9,
        cost: 5,
        color: "#8c6d46",
        curb: "#5e472c",
        cw: false,
        marks: [
            { f: 0, c: "rgba(62, 45, 25, 0.38)", d: [4, 6] }
        ]
    },
    bike: {
        name: "Велодорожка",
        width: 7,
        cost: 6,
        color: "#3b596b",
        curb: "#253a47",
        cw: false,
        marks: [
            { f: 0, c: "rgba(125, 211, 252, 0.72)", d: [6, 5] }
        ]
    },
    boulevard: {
        name: "Бульвар",
        width: 32,
        cost: 28,
        color: "#434852",
        curb: "#9aa3b2",
        cw: true,
        marks: [
            { f: -0.85, c: "rgba(255,255,255,0.82)", d: [] },
            { f: 0.85,  c: "rgba(255,255,255,0.82)", d: [] },
            { f: 0,     c: "#3d7a3c", d: [] }
        ]
    },
    highway: {
        name: "Шоссе",
        width: 26,
        cost: 25,
        color: "#363b44",
        curb: "#6f7785",
        cw: false,
        marks: [
            { f: -0.82, c: "rgba(248, 250, 252, 0.85)", d: [] },
            { f: 0.82,  c: "rgba(248, 250, 252, 0.85)", d: [] },
            { f: -0.05, c: "#eab308", d: [] },
            { f: 0.05,  c: "#eab308", d: [] }
        ]
    }
};

function registerCustomRoads(customMap) {
    if (!customMap || typeof customMap !== "object") return;
    Object.entries(customMap).forEach(([id, cfg]) => {
        if (!id || !cfg) return;
        EXTRA_ROAD_SETTINGS[id] = {
            name: cfg.name || id,
            width: cfg.width || 16,
            cost: cfg.cost || 12,
            color: cfg.color || "#40454f",
            curb: cfg.curb || "#929ba8",
            cw: Boolean(cfg.cw),
            marks: Array.isArray(cfg.marks) ? cfg.marks : []
        };
        if (typeof roadSettings === "object" && roadSettings) {
            roadSettings[id] = {
                width: EXTRA_ROAD_SETTINGS[id].width,
                cost: EXTRA_ROAD_SETTINGS[id].cost,
                color: EXTRA_ROAD_SETTINGS[id].color,
                curb: EXTRA_ROAD_SETTINGS[id].curb,
                cw: EXTRA_ROAD_SETTINGS[id].cw,
                marks: EXTRA_ROAD_SETTINGS[id].marks
            };
        }
        if (typeof roadNames === "object" && roadNames) {
            roadNames[id] = EXTRA_ROAD_SETTINGS[id].name;
        }
    });
}

function ensureExtraRoadTypes() {
    if (typeof roadSettings !== "object" || !roadSettings) return;
    Object.entries(EXTRA_ROAD_SETTINGS).forEach(([id, cfg]) => {
        if (!roadSettings[id]) {
            roadSettings[id] = {
                width: cfg.width,
                cost: cfg.cost,
                color: cfg.color,
                curb: cfg.curb,
                cw: cfg.cw,
                marks: cfg.marks
            };
        }
        if (typeof roadNames === "object" && roadNames && !roadNames[id]) {
            roadNames[id] = cfg.name;
        }
    });
}

function startRoad(point, type) {
    ensureExtraRoadTypes();
    const resolvedType = (roadSettings && roadSettings[type]) ? type : (Object.keys(roadSettings || {})[0] || "lane_2");
    roadBreak = false;
    currentRoad = { type: resolvedType, points: [point] };
    roads.push(currentRoad);
    render();
}

function isRoadSegmentDuplicate(a, b) {
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    for (const road of roads) {
        const pts = road.points;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i], p1 = pts[i + 1];
            const sameDir = Math.hypot(p0.x - a.x, p0.y - a.y) < 1 && Math.hypot(p1.x - b.x, p1.y - b.y) < 1;
            const revDir  = Math.hypot(p0.x - b.x, p0.y - b.y) < 1 && Math.hypot(p1.x - a.x, p1.y - a.y) < 1;
            if (sameDir || revDir) return true;
            if (road !== currentRoad && distanceToSegment({ x: midX, y: midY }, p0, p1) < 3) {
                const dA = distanceToSegment(a, p0, p1);
                const dB = distanceToSegment(b, p0, p1);
                if (dA < 3 && dB < 3) return true;
            }
        }
    }
    return false;
}

function continueRoad(point) {
    if (!currentRoad) return;

    if (roadBlocked(point, currentRoad.type)) {
        roadBreak = true;
        return;
    }
    if (roadBreak) {
        startRoad(point, currentRoad.type);
        return;
    }

    const points = currentRoad.points;
    const last = points[points.length - 1];

    if (last.x === point.x && last.y === point.y) return;
    if (isRoadSegmentDuplicate(last, point)) return;

    const segCost = (roadSettings[currentRoad.type] && roadSettings[currentRoad.type].cost) || 12;
    if (budget < segCost) {
        showToast("Недостаточно средств ($" + segCost + ")");
        roadBreak = true;
        return;
    }
    budget -= segCost;
    points.push(point);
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

function roadBlocked(p, type) {
    const h = (roadSettings[type] ? roadSettings[type].width : 16) / 2;
    if (pointHitsWater(p.x, p.y, h)) return true;
    if (type === "driveway") return false;
    for (const l of lots) {
        if (p.x > l.x0 - h && p.x < l.x1 + h &&
            p.y > l.y0 - h && p.y < l.y1 + h) return true;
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
    return (roadSettings && roadSettings[type]) || {
        width: 16,
        cost: 12,
        color: "#40454f",
        curb: "#929ba8",
        cw: true,
        marks: []
    };
}

function getWorldDashPhase(pts, period) {
    if (!pts || pts.length === 0 || period <= 0) return 0;
    const p0 = pts[0];
    const proj = p0.x * 0.8 + p0.y * 0.6;
    return ((proj % period) + period) % period;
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

function drawDashedAlongPolyline(pts, dashLen, gapLen, color, lineW) {
    if (!pts || pts.length < 2) return;
    const dists = getCumulativeDistances(pts);
    const total = dists[dists.length - 1];
    if (total <= 0.1) return;
    const period = Math.max(2, dashLen + gapLen);
    const phase = getWorldDashPhase(pts, period);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineW;
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";

    for (let k = -1; ; k++) {
        const cycleStart = k * period - phase;
        const start = Math.max(0, cycleStart);
        const end = Math.min(total, cycleStart + dashLen);
        if (start >= total) break;
        if (end > start) {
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

    // Основное полотно (без теней)
    ctx.strokeStyle = settings.color;
    ctx.lineWidth = w;
    tracePath(points);
    ctx.stroke();

    // Колейность для грунтовки
    if (road.type === "dirt" && zoom >= 0.5) {
        ctx.strokeStyle = "rgba(52, 37, 20, 0.34)";
        ctx.lineWidth = Math.max(1.2, w * 0.16);
        [-w * 0.2, w * 0.2].forEach(off => {
            tracePath(offsetPoints(points, off));
            ctx.stroke();
        });
    }

    // Зелёный разделительный газон для бульвара
    if (road.type === "boulevard" && zoom >= 0.35) {
        ctx.strokeStyle = "#3d7a3c";
        ctx.lineWidth = Math.max(3.2, w * 0.18);
        tracePath(points);
        ctx.stroke();
    }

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
    const marks = Array.isArray(s.marks) ? s.marks : [];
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
    roadsSorted = roads.slice().sort((a, b) =>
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
        if (!arm || s.width > arm.w) node.arms.set(k, { dx, dy, w: s.width, cw: s.cw });
        if (s.width > getRoadCfg(node.type).width) node.type = road.type;
    };

    roads.forEach(r => {
        const p = r.points;
        for (let i = 0; i < p.length - 1; i++) {
            add(p[i], p[i + 1], r);
            add(p[i + 1], p[i], r);
        }
    });

    roadNodes = [...nodes.values()].filter(n => n.arms.size >= 3);

    driveSegs = [];
    roads.forEach(r => {
        if (r.type !== "driveway") return;
        for (let i = 0; i < r.points.length - 1; i++) {
            driveSegs.push({ a: r.points[i], b: r.points[i + 1] });
        }
    });
}

function drawRoadCurb(road) {
    if (offView(roadCache(road))) return;
    const s = getRoadCfg(road.type);
    const p = road.points;
    ctx.strokeStyle = s.curb;
    ctx.fillStyle = s.curb;
    ctx.lineWidth = s.width + (road.type === "boulevard" ? 5 : 3.5);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (p.length === 1) {
        ctx.beginPath();
        ctx.arc(p[0].x, p[0].y, s.width / 2 + 1.75, 0, Math.PI * 2);
        ctx.fill();
        return;
    }
    tracePath(p);
    ctx.stroke();
}

function drawRoadMarks(road) {
    const c = roadCache(road);
    if (offView(c)) return;
    const s = getRoadCfg(road.type);
    if (!Array.isArray(s.marks)) return;
    ctx.save();
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";
    s.marks.forEach((m, i) => {
        const linePts = c.lines[i];
        if (!linePts || linePts.length < 2) return;
        const lw = m.w || (road.type === "bike" ? 1.5 : 1.2);
        const d = m.d || [];
        if (Array.isArray(d) && d.length >= 2 && d[0] > 0) {
            drawDashedAlongPolyline(linePts, d[0], d[1], m.c, lw);
        } else {
            ctx.strokeStyle = m.c;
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
    ctx.lineCap = "butt";
    roadNodes.forEach(n => {
        if (n.x < view.x0 - 36 || n.x > view.x1 + 36 ||
            n.y < view.y0 - 36 || n.y > view.y1 + 36) return;

        const s = getRoadCfg(n.type);
        const R = s.width / 2;

        ctx.fillStyle = s.curb || "#8a92a0";
        ctx.beginPath();
        ctx.arc(n.x, n.y, R + 1.75, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, R, 0, Math.PI * 2);
        ctx.fill();

        if (R >= 10) {
            ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(n.x, n.y, Math.max(2.5, R * 0.26), 0, Math.PI * 2);
            ctx.stroke();
        }

        n.arms.forEach(a => {
            const len = Math.hypot(a.dx, a.dy) || 1;
            const ux = a.dx / len, uy = a.dy / len;
            const px = -uy, py = ux;
            const hw = Math.max(2.5, a.w / 2 - 1.5);
            const dist = R + 3.5;
            const cx = n.x + ux * dist;
            const cy = n.y + uy * dist;

            if (a.cw) {
                const stripes = Math.max(2, Math.min(6, Math.floor((hw * 2) / 3.5)));
                ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
                ctx.lineWidth = 1.6;
                for (let i = 0; i < stripes; i++) {
                    const frac = stripes === 1 ? 0 : (-0.75 + (1.5 * i) / (stripes - 1));
                    const off = frac * (hw - 1.2);
                    const sx = cx + px * off;
                    const sy = cy + py * off;
                    ctx.beginPath();
                    ctx.moveTo(sx - ux * 1.8, sy - uy * 1.8);
                    ctx.lineTo(sx + ux * 1.8, sy + uy * 1.8);
                    ctx.stroke();
                }
            } else if (a.w >= 10) {
                ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(cx - px * hw, cy - py * hw);
                ctx.lineTo(cx + px * hw, cy + py * hw);
                ctx.stroke();
            }
        });
    });
    ctx.restore();
}

function snapToRoad(world) {
    let best = null, bestD = Infinity;
    for (const road of roads) {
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
window.cellsBetween = cellsBetween;
window.startRoad = startRoad;
window.isRoadSegmentDuplicate = isRoadSegmentDuplicate;
window.continueRoad = continueRoad;
window.pointHitsWater = pointHitsWater;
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
