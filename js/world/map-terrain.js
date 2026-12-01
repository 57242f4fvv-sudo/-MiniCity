// ======================================
// Карта: отрисовка кадра, ландшафт, парки, генерация мира, фильтры-слои.
// ======================================

function drawFilterOverlay(width, height) {
    if (activeFilter === "none") return;

    if (activeFilter === "water") {
        // Единое наложение «Вода»: где воды нет — красный, где есть вода — зелёный
        const net = computeWaterNetwork();
        ctx.save();
        ctx.fillStyle = "rgba(220, 38, 38, 0.34)";
        ctx.fillRect(0, 0, mapWidth * CELL, mapHeight * CELL);

        {
            const g = ensureTerrainGrid();
            const cs = g.cellSize;
            const c0 = Math.max(0, Math.floor(view.x0 / cs) - 1);
            const c1 = Math.min(g.cols - 1, Math.ceil(view.x1 / cs) + 1);
            const r0 = Math.max(0, Math.floor(view.y0 / cs) - 1);
            const r1 = Math.min(g.rows - 1, Math.ceil(view.y1 / cs) + 1);
            ctx.fillStyle = "rgba(34, 197, 94, 0.68)";
            for (let row = r0; row <= r1; row++) {
                for (let col = c0; col <= c1; col++) {
                    if (g.data[row * g.cols + col] === 1) {
                        ctx.fillRect(col * cs, row * cs, cs + 0.25, cs + 0.25);
                    }
                }
            }
        }

        // Подсветка зданий и водокачек, соединённых с водопроводом
        for (let bIdx = 0; bIdx < buildings.length; bIdx++) {
            const b = buildings[bIdx];
            const rect = buildingRect(b.x, b.y, b.type, b.rotated);
            const hasSupply = net.suppliedBuildings.has(bIdx);
            ctx.lineWidth = Math.max(2, 2.2 / zoom);
            ctx.strokeStyle = hasSupply ? "#22c55e" : "#ef4444";
            ctx.fillStyle = hasSupply ? "rgba(34, 197, 94, 0.25)" : "rgba(239, 68, 68, 0.25)";
            ctx.fillRect(rect.x0 - 1, rect.y0 - 1, (rect.x1 - rect.x0) + 2, (rect.y1 - rect.y0) + 2);
            ctx.strokeRect(rect.x0 - 1, rect.y0 - 1, (rect.x1 - rect.x0) + 2, (rect.y1 - rect.y0) + 2);
        }
        ctx.restore();
        return;
    }

    if (activeFilter === "pipes") {
        // В режиме труб подсвечиваем контуры зданий и водокачек, чтобы было чётко видно касание трубы
        const net = computeWaterNetwork();
        ctx.save();
        for (let bIdx = 0; bIdx < buildings.length; bIdx++) {
            const b = buildings[bIdx];
            const t = buildingTypes[b.type];
            const rect = buildingRect(b.x, b.y, b.type, b.rotated);
            const isPump = !!(t && t.util === "water");
            const connected = net.suppliedBuildings.has(bIdx);
            ctx.lineWidth = Math.max(1.8, 2 / zoom);
            ctx.strokeStyle = isPump ? "#38bdf8" : (connected ? "#22c55e" : "rgba(248, 113, 113, 0.7)");
            ctx.strokeRect(rect.x0 - 1, rect.y0 - 1, (rect.x1 - rect.x0) + 2, (rect.y1 - rect.y0) + 2);
        }
        ctx.restore();
        return;
    }

    if (activeFilter === "srv_med" || activeFilter === "srv_fire" || activeFilter === "srv_police") {
        const srvMap = {
            srv_med:    { key: "med",    stroke: "#ef5350", fill: "rgba(239, 83, 80, 0.24)" },
            srv_fire:   { key: "fire",   stroke: "#ff8a3d", fill: "rgba(255, 138, 61, 0.24)" },
            srv_police: { key: "police", stroke: "#42a5f5", fill: "rgba(66, 165, 245, 0.24)" }
        };
        const cfg = srvMap[activeFilter];
        ctx.save();
        ctx.fillStyle = "rgba(18, 20, 26, 0.34)";
        ctx.fillRect(0, 0, mapWidth * CELL, mapHeight * CELL);
        for (const b of buildings) {
            const t = buildingTypes[b.type];
            if (!t || t.srv !== cfg.key || !t.radius) continue;
            ctx.beginPath();
            ctx.arc(b.x, b.y, t.radius, 0, Math.PI * 2);
            ctx.fillStyle = cfg.fill;
            ctx.fill();
            ctx.lineWidth = Math.max(2, 2.2 / zoom);
            ctx.strokeStyle = cfg.stroke;
            ctx.stroke();
        }
        ctx.restore();
    }
}

// ======================================
// 8.46 ЛАНДШАФТ И ПАРКИ
// ======================================





function isPointNearWaterOrBeach(x, y, extraPad = 6) {
    if (!Array.isArray(terr)) return false;
    for (const s of terr) {
        if (s.kind !== "water" && s.kind !== "sand" && s.kind !== "beach") continue;
        const pad = s.r + extraPad;
        if (x < s.x0 - pad || x > s.x1 + pad || y < s.y0 - pad || y > s.y1 + pad) continue;
        const pts = s.pts;
        if (!pts || pts.length === 0) continue;
        if (pts.length === 1 && Math.hypot(x - pts[0].x, y - pts[0].y) < pad) return true;
        for (let i = 0; i < pts.length - 1; i++) {
            if (distanceToSegment({ x, y }, pts[i], pts[i + 1]) < pad) return true;
        }
    }
    return false;
}


// ======================================
// ПИКСЕЛЬНАЯ / КЛЕТОЧНАЯ СЕТКА ЛАНДШАФТА (ВОДА, СУША, ПЕСОК, ПЛЯЖ)
// ======================================
const TERRAIN_CELL_SIZE = 8; // 1 независимая ячейка ландшафта (в мировых координатах)
window.TERRAIN_CELL_SIZE = TERRAIN_CELL_SIZE;

function ensureTerrainGrid() {
    const W = (typeof mapWidth === "number" ? mapWidth : 100) * (typeof CELL === "number" ? CELL : 24);
    const H = (typeof mapHeight === "number" ? mapHeight : 100) * (typeof CELL === "number" ? CELL : 24);
    const cols = Math.max(1, Math.ceil(W / TERRAIN_CELL_SIZE));
    const rows = Math.max(1, Math.ceil(H / TERRAIN_CELL_SIZE));

    if (!window.terrainGrid || window.terrainGrid.cols !== cols || window.terrainGrid.rows !== rows) {
        window.terrainGrid = {
            cols,
            rows,
            cellSize: TERRAIN_CELL_SIZE,
            // 0 = суша/трава, 1 = вода, 2 = песок, 3 = пляж
            data: new Uint8Array(cols * rows)
        };
        if (Array.isArray(typeof terr !== "undefined" ? terr : window.terr)) {
            const list = typeof terr !== "undefined" ? terr : window.terr;
            if (list.length > 0) {
                rasterizeStrokesToGrid(list);
            }
        }
    }
    return window.terrainGrid;
}

function kindToCode(kind) {
    if (kind === "water") return 1;
    if (kind === "sand") return 2;
    if (kind === "beach") return 3;
    return 0;
}

function rasterizeStrokesToGrid(strokes) {
    const g = ensureTerrainGrid();
    g.data.fill(0);
    if (!Array.isArray(strokes)) return g;

    const order = ["sand", "beach", "water"];
    for (const targetKind of order) {
        const code = kindToCode(targetKind);
        for (const s of strokes) {
            if (!s || s.kind !== targetKind || !Array.isArray(s.pts) || s.pts.length === 0) continue;
            const rad = s.r || 12;
            const c0 = Math.max(0, Math.floor((s.x0 - rad) / g.cellSize));
            const c1 = Math.min(g.cols - 1, Math.ceil((s.x1 + rad) / g.cellSize));
            const r0 = Math.max(0, Math.floor((s.y0 - rad) / g.cellSize));
            const r1 = Math.min(g.rows - 1, Math.ceil((s.y1 + rad) / g.cellSize));

            for (let row = r0; row <= r1; row++) {
                const py = (row + 0.5) * g.cellSize;
                for (let col = c0; col <= c1; col++) {
                    const px = (col + 0.5) * g.cellSize;
                    let hit = false;
                    if (s.pts.length === 1) {
                        hit = Math.hypot(px - s.pts[0].x, py - s.pts[0].y) <= rad;
                    } else {
                        for (let i = 0; i < s.pts.length - 1; i++) {
                            if (distanceToSegment({ x: px, y: py }, s.pts[i], s.pts[i + 1]) <= rad) {
                                hit = true;
                                break;
                            }
                        }
                    }
                    if (hit) {
                        g.data[row * g.cols + col] = code;
                    }
                }
            }
        }
    }
    return g;
}

function paintTerrainBrush(pt, radius, kind) {
    const g = ensureTerrainGrid();
    const rad = Math.max(g.cellSize * 0.5, Number(radius) || 16);
    const code = kind === "land" ? 0 : kindToCode(kind);

    const c0 = Math.max(0, Math.floor((pt.x - rad) / g.cellSize));
    const c1 = Math.min(g.cols - 1, Math.floor((pt.x + rad) / g.cellSize));
    const r0 = Math.max(0, Math.floor((pt.y - rad) / g.cellSize));
    const r1 = Math.min(g.rows - 1, Math.floor((pt.y + rad) / g.cellSize));

    let changed = false;
    for (let row = r0; row <= r1; row++) {
        const py = (row + 0.5) * g.cellSize;
        for (let col = c0; col <= c1; col++) {
            const px = (col + 0.5) * g.cellSize;
            if (Math.hypot(px - pt.x, py - pt.y) <= rad) {
                const idx = row * g.cols + col;
                if (g.data[idx] !== code) {
                    g.data[idx] = code;
                    changed = true;
                }
            }
        }
    }
    return changed;
}

function fillLandAt(pt, r) {
    return paintTerrainBrush(pt, r, "land");
}

function eraseTerrain(point) {
    const rad = Math.max(TERRAIN_CELL_SIZE, (typeof brushRadius === "number" ? brushRadius : 16) * 0.75);
    removeWorldTreesAt(point, rad);
    for (let i = greens.length - 1; i >= 0; i--) {
        const g = greens[i];
        if (point.x >= g.x0 && point.x <= g.x1 && point.y >= g.y0 && point.y <= g.y1) {
            greens.splice(i, 1);
            return;
        }
    }
    paintTerrainBrush(point, rad, "land");
}

function hitsWater(r) {
    const g = ensureTerrainGrid();
    const c0 = Math.max(0, Math.floor(r.x0 / g.cellSize));
    const c1 = Math.min(g.cols - 1, Math.floor(r.x1 / g.cellSize));
    const r0 = Math.max(0, Math.floor(r.y0 / g.cellSize));
    const r1 = Math.min(g.rows - 1, Math.floor(r.y1 / g.cellSize));

    for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
            if (g.data[row * g.cols + col] === 1) return true;
        }
    }
    return false;
}

function isPointNearWaterOrBeach(x, y, extraPad = 6) {
    const g = ensureTerrainGrid();
    const pad = Math.max(g.cellSize, extraPad);
    const c0 = Math.max(0, Math.floor((x - pad) / g.cellSize));
    const c1 = Math.min(g.cols - 1, Math.floor((x + pad) / g.cellSize));
    const r0 = Math.max(0, Math.floor((y - pad) / g.cellSize));
    const r1 = Math.min(g.rows - 1, Math.floor((y + pad) / g.cellSize));

    for (let row = r0; row <= r1; row++) {
        const py = (row + 0.5) * g.cellSize;
        for (let col = c0; col <= c1; col++) {
            const v = g.data[row * g.cols + col];
            if (v === 0) continue;
            const px = (col + 0.5) * g.cellSize;
            if (Math.hypot(px - x, py - y) <= pad) return true;
        }
    }
    return false;
}

function drawTerrain() {
    const g = ensureTerrainGrid();
    const cs = g.cellSize;
    const c0 = Math.max(0, Math.floor(view.x0 / cs) - 1);
    const c1 = Math.min(g.cols - 1, Math.ceil(view.x1 / cs) + 1);
    const r0 = Math.max(0, Math.floor(view.y0 / cs) - 1);
    const r1 = Math.min(g.rows - 1, Math.ceil(view.y1 / cs) + 1);

    ctx.save();
    // Рисуем независимые пиксели/ячейки: 2 = песок, 3 = пляж, 1 = вода одним ровным цветом
    for (let row = r0; row <= r1; row++) {
        const y = row * cs;
        for (let col = c0; col <= c1; col++) {
            const v = g.data[row * g.cols + col];
            if (v === 0) continue;
            const x = col * cs;
            if (v === 1) ctx.fillStyle = "#2d78ad";
            else if (v === 2) ctx.fillStyle = "#c2ab74";
            else if (v === 3) ctx.fillStyle = "#ccb67e";
            ctx.fillRect(x, y, cs + 0.25, cs + 0.25);
        }
    }
    ctx.restore();
}

function buildWorldTrees(W, H, biome, seedNum, roughLvl) {
    const rng = seededRng((seedNum || 1) * 97 + 13);
    const list = [];
    const densityMap = {
        dry: 0.00004,
        green: 0.00038,
        river: 0.00024,
        delta: 0.00028,
        sea: 0.00018,
        bay_river: 0.00022,
        archipelago: 0.00025
    };
    const baseDensity = (densityMap[biome] || 0.0002) * (0.65 + (roughLvl || 0.5) * 0.7);
    const area = W * H;
    const targetCount = Math.min(1800, Math.max(40, Math.round(area * baseDensity)));

    // Несколько естественных рощ (кластеров) вместо чисто случайного шума
    const groveCount = Math.max(3, Math.min(18, Math.round(targetCount / 75)));
    const groves = [];
    for (let g = 0; g < groveCount; g++) {
        groves.push({
            x: W * (0.08 + rng() * 0.84),
            y: H * (0.08 + rng() * 0.84),
            rad: Math.min(W, H) * (0.06 + rng() * 0.09)
        });
    }

    const palettes = {
        dry: ["#6e7d3b", "#7f8c43", "#8c7a44"],
        green: ["#235924", "#2e732d", "#3d8c37"],
        river: ["#255e28", "#327831", "#448f3a"],
        delta: ["#29662d", "#378237", "#4a963e"],
        sea: ["#245b2b", "#2f7035", "#3d8540"],
        bay_river: ["#255e28", "#327831", "#448f3a"],
        archipelago: ["#23612c", "#307a37", "#419141"]
    };
    const cols = palettes[biome] || palettes.green;

    let attempts = 0;
    while (list.length < targetCount && attempts < targetCount * 5) {
        attempts++;
        let x, y;
        if (rng() < 0.65 && groves.length > 0) {
            const gr = groves[Math.floor(rng() * groves.length)];
            const ang = rng() * Math.PI * 2;
            const dist = Math.pow(rng(), 0.7) * gr.rad;
            x = gr.x + Math.cos(ang) * dist;
            y = gr.y + Math.sin(ang) * dist;
        } else {
            x = 16 + rng() * (W - 32);
            y = 16 + rng() * (H - 32);
        }
        if (x < 8 || y < 8 || x > W - 8 || y > H - 8) continue;
        if (isPointNearWaterOrBeach(x, y, 7)) continue;

        const r = 2.6 + rng() * 3.4;
        const kindRoll = rng();
        const kind = kindRoll < 0.34 ? "pine" : "leafy";
        const col = cols[Math.floor(rng() * cols.length)];
        list.push({ x, y, r, kind, col });
    }
    return list;
}


function plantWorldTreesAt(pt, radius, opts = {}) {
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return false;
    if (!Array.isArray(window.worldTrees)) window.worldTrees = [];

    const rad = Math.max(8, Number(radius) || 24);
    const W = (typeof mapWidth === "number" ? mapWidth : 100) * (typeof CELL === "number" ? CELL : 24);
    const H = (typeof mapHeight === "number" ? mapHeight : 100) * (typeof CELL === "number" ? CELL : 24);
    const count = Math.max(1, Math.min(35, Math.round((rad * rad) / 140)));

    const palette = (opts.kind === "pine")
        ? ["#1e5226", "#286931", "#347d3b"]
        : (opts.kind === "leafy")
            ? ["#256127", "#337d31", "#45963b"]
            : ["#235e28", "#2f7831", "#3d8f38", "#47993c"];

    let added = 0;
    let attempts = 0;
    const maxAttempts = count * 6;

    while (added < count && attempts < maxAttempts) {
        attempts++;
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * rad;
        const x = pt.x + Math.cos(ang) * dist;
        const y = pt.y + Math.sin(ang) * dist;

        if (x < 6 || y < 6 || x > W - 6 || y > H - 6) continue;
        if (isPointNearWaterOrBeach(x, y, 5)) continue;
        if (typeof terrainBlockedAt === "function" && terrainBlockedAt({ x, y }, 3, "tree")) continue;

        // Не сажаем вплотную поверх существующих деревьев
        const tooClose = window.worldTrees.some(t => Math.hypot(t.x - x, t.y - y) < (t.r + 3.2));
        if (tooClose) continue;

        const r = 2.6 + Math.random() * 3.2;
        const kind = opts.kind || (Math.random() < 0.35 ? "pine" : "leafy");
        const col = palette[Math.floor(Math.random() * palette.length)];
        window.worldTrees.push({ x, y, r, kind, col });
        added++;
    }

    return added > 0;
}

function removeWorldTreesAt(pt, radius) {
    if (!pt || !Array.isArray(window.worldTrees) || window.worldTrees.length === 0) return false;
    const rad = Math.max(6, Number(radius) || 18);
    const before = window.worldTrees.length;
    window.worldTrees = window.worldTrees.filter(t => Math.hypot(t.x - pt.x, t.y - pt.y) > rad + (t.r || 3));
    return window.worldTrees.length !== before;
}

function drawWorldTrees() {
    if (!Array.isArray(window.worldTrees) || window.worldTrees.length === 0) return;
    if (zoom < 0.28) return;
    ctx.save();
    for (const tr of window.worldTrees) {
        if (tr.x + tr.r * 2 < view.x0 || tr.x - tr.r * 2 > view.x1 ||
            tr.y + tr.r * 2 < view.y0 || tr.y - tr.r * 2 > view.y1) continue;

        // Мягкая тень
        ctx.fillStyle = "rgba(10, 22, 12, 0.24)";
        ctx.beginPath();
        ctx.arc(tr.x + 1.2, tr.y + 1.4, tr.r, 0, Math.PI * 2);
        ctx.fill();

        if (tr.kind === "pine") {
            ctx.fillStyle = tr.col;
            ctx.beginPath();
            ctx.moveTo(tr.x, tr.y - tr.r * 1.25);
            ctx.lineTo(tr.x + tr.r * 0.95, tr.y + tr.r * 0.85);
            ctx.lineTo(tr.x - tr.r * 0.95, tr.y + tr.r * 0.85);
            ctx.closePath();
            ctx.fill();
        } else {
            ctx.fillStyle = tr.col;
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
            ctx.fill();

            if (zoom >= 0.65) {
                ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
                ctx.beginPath();
                ctx.arc(tr.x - tr.r * 0.28, tr.y - tr.r * 0.28, tr.r * 0.55, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
    ctx.restore();
}



function projectOutOfCircle(q, center, radius) {
    const dx = q.x - center.x;
    const dy = q.y - center.y;
    const d = Math.hypot(dx, dy);
    if (d >= radius) return { x: q.x, y: q.y };
    if (d < 1e-4) return { x: center.x + radius + 0.5, y: center.y };
    const k = (radius + 0.4) / d;
    return { x: center.x + dx * k, y: center.y + dy * k };
}


function terrainBlockedAt(pt, r, kind) {
    const pad = kind === "water" ? r : r * 0.5;
    for (const b of buildings) {
        const rect = buildingRect(b.x, b.y, b.type, b.rotated);
        if (pt.x + pad > rect.x0 && pt.x - pad < rect.x1 &&
            pt.y + pad > rect.y0 && pt.y - pad < rect.y1) return true;
    }
    for (const l of lots) {
        if (pt.x + pad > l.x0 && pt.x - pad < l.x1 &&
            pt.y + pad > l.y0 && pt.y - pad < l.y1) return true;
    }
    for (const g of greens) {
        if (pt.x + pad > g.x0 && pt.x - pad < g.x1 &&
            pt.y + pad > g.y0 && pt.y - pad < g.y1) return true;
    }
    for (const road of roads) {
        const half = roadSettings[road.type].width / 2 + pad;
        const p = road.points;
        if (p.length === 1 && Math.hypot(pt.x - p[0].x, pt.y - p[0].y) < half) return true;
        for (let i = 0; i < p.length - 1; i++) {
            if (distanceToSegment(pt, p[i], p[i + 1]) < half) return true;
        }
    }
    return false;
}


function makeGreen(rect, style) {
    const g = { x0: rect.x0, y0: rect.y0, x1: rect.x1, y1: rect.y1, style: style, trees: [] };
    const st = GREEN[style];
    const w = g.x1 - g.x0, h = g.y1 - g.y0;
    const cx = (g.x0 + g.x1) / 2, cy = (g.y0 + g.y1) / 2;
    let seed = Math.floor(g.x0 * 7 + g.y0 * 13) % 2147483646 + 1;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const n = Math.min(500, Math.round(w * h * st.trees));
    for (let i = 0; i < n; i++) {
        const x = g.x0 + 3 + rnd() * (w - 6);
        const y = g.y0 + 3 + rnd() * (h - 6);
        const r = 2.4 + rnd() * 2.4, c = Math.floor(rnd() * 3);
        if (st.path && (Math.abs(x - cx) < 5 || Math.abs(y - cy) < 5)) continue;
        if (st.pond && ((x - cx) / (w * 0.24)) ** 2 + ((y - cy) / (h * 0.22)) ** 2 < 1) continue;
        if (st.beds && Math.abs(x - cx) < w * 0.4 && Math.abs(y - cy) < h * 0.4) continue;
        g.trees.push({ x, y, r, c });
    }
    return g;
}

function drawGreen(g, state) {
    if (g.x1 < view.x0 || g.x0 > view.x1 || g.y1 < view.y0 || g.y0 > view.y1) return;
    const st = GREEN[g.style] || GREEN.park;
    const w = g.x1 - g.x0, h = g.y1 - g.y0;
    const cx = (g.x0 + g.x1) / 2, cy = (g.y0 + g.y1) / 2;

    ctx.save();
    if (state) ctx.globalAlpha = 0.78;
    ctx.fillStyle = state === "bad" ? "#c94a4a" : st.lawn;
    ctx.fillRect(g.x0, g.y0, w, h);

    if (g.trees && zoom >= 0.3) {
        if (st.path) {
            ctx.fillStyle = "#c9bc9b";
            ctx.fillRect(g.x0, cy - 1.5, w, 3);
            ctx.fillRect(cx - 1.5, g.y0, 3, h);
        }
        if (st.pond) {
            ctx.fillStyle = "#b8a36e";
            ctx.beginPath();
            ctx.ellipse(cx, cy, w * 0.2 + 2, h * 0.18 + 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#2d6e9e";
            ctx.beginPath();
            ctx.ellipse(cx, cy, w * 0.2, h * 0.18, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        if (st.beds) {
            const s = Math.min(w, h) * 0.2;
            [[-1, -1, "#b84a4e"], [1, -1, "#c7a338"], [-1, 1, "#c7a338"], [1, 1, "#b84a4e"]]
                .forEach(([sx, sy, c]) => {
                    ctx.fillStyle = c;
                    ctx.fillRect(cx + sx * w * 0.25 - s / 2, cy + sy * h * 0.25 - s / 2, s, s);
                });
        }
        const cols = ["#245421", "#2f6b2b", "#3d8237"];
        g.trees.forEach(t => {
            ctx.fillStyle = "rgba(0,0,0,0.22)";
            ctx.beginPath();
            ctx.arc(t.x + 1, t.y + 1, t.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = cols[t.c];
            ctx.beginPath();
            ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
            ctx.fill();
        });
    }
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;
    ctx.strokeRect(g.x0, g.y0, w, h);
    ctx.restore();
}

// ======================================
// 9. ОТРИСОВКА КАРТЫ
// ======================================

function render() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(cameraX, cameraY);
    ctx.scale(zoom, zoom);

    // Спокойное зелёное поле
    ctx.fillStyle = "#3d6b35";
    ctx.fillRect(0, 0, mapWidth * CELL, mapHeight * CELL);

    // Сетка
    if (gridVisible && CELL * zoom >= 6) {
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 1 / zoom;

        const x0 = Math.max(0, Math.floor(-cameraX / zoom / CELL));
        const x1 = Math.min(mapWidth, Math.ceil((width - cameraX) / zoom / CELL));
        const y0 = Math.max(0, Math.floor(-cameraY / zoom / CELL));
        const y1 = Math.min(mapHeight, Math.ceil((height - cameraY) / zoom / CELL));

        ctx.beginPath();
        for (let x = x0; x <= x1; x++) {
            ctx.moveTo(x * CELL, y0 * CELL);
            ctx.lineTo(x * CELL, y1 * CELL);
        }
        for (let y = y0; y <= y1; y++) {
            ctx.moveTo(x0 * CELL, y * CELL);
            ctx.lineTo(x1 * CELL, y * CELL);
        }
        ctx.stroke();
    }

    view = {
        x0: -cameraX / zoom, y0: -cameraY / zoom,
        x1: (width - cameraX) / zoom, y1: (height - cameraY) / zoom
    };

    drawTerrain();
    drawWorldTrees();
    greens.forEach(g => drawGreen(g));
    parks.forEach(drawPark);

    // Предпросмотр кисти ландшафта
    if (selectedTool === "terrain" && hoverWorld) {
        const tObj = TERR[selectedTerr];
        const blocked = terrainBlockedAt(hoverWorld, brushRadius, tObj.kind);
        ctx.save();
        ctx.beginPath();
        ctx.arc(hoverWorld.x, hoverWorld.y, brushRadius, 0, Math.PI * 2);
        ctx.fillStyle = blocked ? "rgba(201, 74, 74, 0.25)" : (tObj.color + "44");
        ctx.strokeStyle = blocked ? "#c94a4a" : "rgba(255,255,255,0.8)";
        ctx.lineWidth = 1.4 / zoom;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    updateRoadCache();
    const detail = zoom >= 0.35;
    if (detail) roadsSorted.forEach(r => drawRoadCurb(r));
    roadsSorted.forEach(r => drawRoad(r));
    if (detail) {
        roadsSorted.forEach(r => drawRoadMarks(r));
        drawNodes();
    }

    const vx0 = -cameraX / zoom, vy0 = -cameraY / zoom;
    const vx1 = (width - cameraX) / zoom, vy1 = (height - cameraY) / zoom;

    rails.forEach(r => drawRailLine(r));
    ships.forEach(s => {
        const r = shipRect(s.x, s.y, s.kind, s.rotated);
        if (r.x1 < vx0 || r.x0 > vx1 || r.y1 < vy0 || r.y0 > vy1) return;
        drawPortEntity(s.x, s.y, s.kind, s.rotated);
    });
    if (selectedTool === "port" && hoverWorld) {
        const portValid = canPlacePortEntity(hoverWorld.x, hoverWorld.y, selectedPortItem, buildingRotated);
        drawPortEntity(hoverWorld.x, hoverWorld.y, selectedPortItem, buildingRotated, portValid ? "ghost" : "bad");
    }
    oreZones.forEach(z => drawOreZone(z));
    if (oreZoneGhost) {
        drawOreZone({ ...oreZoneGhost.rect, oreType: selectedOreType, oreRemaining: Math.round(oreZoneArea(oreZoneGhost.rect) * (ORE_TYPES[selectedOreType]?.orePerPx || 0.03) * 28), oreInitial: Math.max(1, Math.round(oreZoneArea(oreZoneGhost.rect) * (ORE_TYPES[selectedOreType]?.orePerPx || 0.03) * 28)), specks: [] }, oreZoneGhost.valid ? "ghost" : "bad");
    }
    lots.forEach(l => drawLot(l));
    if (lotGhost) {
        const st = lotGhost.valid ? "ghost" : "bad";
        if (selectedTool === "park") drawGreen({ ...lotGhost.rect, style: selectedGreen }, st);
        else drawLot(lotGhost.rect, st);
    }

    buildings.forEach(b => {
        const r = buildingRect(b.x, b.y, b.type, b.rotated);
        if (r.x1 < vx0 || r.x0 > vx1 || r.y1 < vy0 || r.y0 > vy1) return;
        drawBuilding(r, b.type, undefined, b.cat, b.rotated);
        drawNeeds(r, b);
    });

    if (ghost) {
        drawBuilding(ghost.rect, selectedBuilding, ghost.valid ? "ghost" : "bad", buildingCat, buildingRotated);
    }

    intersections.forEach(item => {
        ctx.beginPath();
        ctx.arc(item.x, item.y, 5, 0, Math.PI * 2);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2 / zoom;
        ctx.stroke();
    });

    drawFilterOverlay(width, height);
    drawPipes();

    ctx.restore();
    drawHud();
}

function seededRng(seedNum) {
    let s = (Math.abs(Math.floor(seedNum)) % 2147483646) + 1;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

function hashSeedStr(str) {
    const clean = String(str || "").trim();
    if (!clean) return 482910;
    if (/^\d+$/.test(clean)) return Number(clean) || 1;
    let h = 2166136261;
    for (let i = 0; i < clean.length; i++) {
        h ^= clean.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return Math.abs(h % 999999) + 1;
}

function makeTerrStroke(kind, r, color, pts) {
    const m = r + 8;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) {
        x0 = Math.min(x0, p.x - m);
        y0 = Math.min(y0, p.y - m);
        x1 = Math.max(x1, p.x + m);
        y1 = Math.max(y1, p.y + m);
    }
    return { kind, r, color, pts, x0, y0, x1, y1 };
}

function buildWorldTerrain(W, H, biome, seedNum, waterLvl, roughLvl, beachLvl) {
    const out = [];
    const rng = seededRng(seedNum);
    const p1 = rng() * Math.PI * 2;
    const p2 = rng() * Math.PI * 2;
    const p3 = rng() * Math.PI * 2;
    const wScale = 0.55 + waterLvl * 1.15;
    const rScale = 0.35 + roughLvl * 1.25;
    const bScale = 1 + beachLvl * 0.38;

    const addWaterCourse = (pts, baseR, withSand) => {
        if (!pts || pts.length < 2) return;
        const r = Math.max(12, baseR * wScale);
        if (withSand && beachLvl > 0.05) {
            out.push(makeTerrStroke("sand", r * (bScale + 0.14), "#c2ab74", pts));
            out.push(makeTerrStroke("beach", r * bScale, "#ccb67e", pts));
        }
        out.push(makeTerrStroke("water", r, "#2d6e9e", pts));
    };

    const addLake = (cx, cy, rx, ry, rot) => {
        const pts = [];
        const steps = 26;
        for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const wobble = 1 + Math.sin(a * 3 + p1) * 0.16 * rScale + Math.cos(a * 5 + p2) * 0.09 * rScale;
            const lx = Math.cos(a) * rx * wobble;
            const ly = Math.sin(a) * ry * wobble;
            pts.push({
                x: cx + lx * Math.cos(rot) - ly * Math.sin(rot),
                y: cy + lx * Math.sin(rot) + ly * Math.cos(rot)
            });
        }
        const rimR = Math.max(14, Math.min(rx, ry) * 0.55 * wScale);
        if (beachLvl > 0.05) {
            out.push(makeTerrStroke("beach", rimR * bScale, "#ccb67e", pts));
        }
        out.push(makeTerrStroke("water", rimR, "#2d6e9e", pts));
    };

    if (biome === "dry") {
        return out;
    }

    if (biome === "green") {
        // Небольшие живописные пруды и песчаные поляны
        const pondCount = Math.max(1, Math.round(waterLvl * 3));
        for (let k = 0; k < pondCount; k++) {
            addLake(
                W * (0.2 + rng() * 0.6),
                H * (0.2 + rng() * 0.6),
                Math.min(W, H) * (0.035 + rng() * 0.03),
                Math.min(W, H) * (0.025 + rng() * 0.025),
                rng() * Math.PI
            );
        }
        return out;
    }

    if (biome === "river" || biome === "delta" || biome === "bay_river") {
        const horiz = rng() < 0.5;
        const riverR = Math.min(W, H) * 0.034;
        const amp = Math.min(W, H) * 0.15 * rScale;
        const pts = [];
        const steps = 36;
        const endT = biome === "bay_river" ? 0.84 : 1.0;
        for (let i = 0; i <= steps; i++) {
            const t = (i / steps) * endT;
            const wave = Math.sin(t * Math.PI * 2.1 + p1) * amp
                       + Math.cos(t * Math.PI * 4.3 + p2) * (amp * 0.28)
                       + Math.sin(t * Math.PI * 7.5 + p3) * (amp * 0.08);
            if (horiz) {
                pts.push({ x: t * W, y: H * 0.46 + wave });
            } else {
                pts.push({ x: W * 0.48 + wave, y: t * H });
            }
        }
        addWaterCourse(pts, riverR, true);

        if (biome === "delta") {
            // Приток и рукав дельты
            const branch1 = [];
            const branch2 = [];
            for (let i = 0; i <= 22; i++) {
                const u = i / 22;
                const spread = u * Math.min(W, H) * 0.24 * rScale;
                if (horiz) {
                    const bx = W * (0.45 + u * 0.55);
                    const by = H * 0.46 + Math.sin((0.45 + u * 0.55) * Math.PI * 2.1 + p1) * amp;
                    branch1.push({ x: bx, y: by - spread + Math.sin(u * 6 + p2) * 18 });
                    branch2.push({ x: bx, y: by + spread * 0.85 + Math.cos(u * 5 + p3) * 18 });
                } else {
                    const bx = W * 0.48 + Math.sin((0.45 + u * 0.55) * Math.PI * 2.1 + p1) * amp;
                    const by = H * (0.45 + u * 0.55);
                    branch1.push({ x: bx - spread + Math.sin(u * 6 + p2) * 18, y: by });
                    branch2.push({ x: bx + spread * 0.85 + Math.cos(u * 5 + p3) * 18, y: by });
                }
            }
            addWaterCourse(branch1, riverR * 0.68, true);
            addWaterCourse(branch2, riverR * 0.62, true);
        }
    }

    if (biome === "sea" || biome === "bay_river") {
        const side = biome === "bay_river" ? 0 : Math.floor(rng() * 4);
        const seaDepth = Math.min(W, H) * (0.14 + waterLvl * 0.14);
        const strips = 3;
        for (let layer = 0; layer < strips; layer++) {
            const pts = [];
            const steps = 28;
            const offset = seaDepth * (0.35 + layer * 0.38);
            for (let i = 0; i <= steps; i++) {
                const t = i / steps;
                const coves = Math.sin(t * Math.PI * 2.4 + p1) * (Math.min(W, H) * 0.065 * rScale)
                            + Math.cos(t * Math.PI * 5.2 + p2) * (Math.min(W, H) * 0.025 * rScale);
                if (side === 0) pts.push({ x: t * W, y: H - offset + coves });
                else if (side === 1) pts.push({ x: t * W, y: offset + coves });
                else if (side === 2) pts.push({ x: W - offset + coves, y: t * H });
                else pts.push({ x: offset + coves, y: t * H });
            }
            addWaterCourse(pts, seaDepth * 0.48, layer === 0);
        }
    }

    if (biome === "archipelago") {
        // Широкий пролив и каскад озёр/островов
        const mainPts = [];
        for (let i = 0; i <= 26; i++) {
            const t = i / 26;
            mainPts.push({
                x: t * W,
                y: H * 0.52 + Math.sin(t * Math.PI * 1.7 + p1) * (H * 0.22 * rScale)
            });
        }
        addWaterCourse(mainPts, Math.min(W, H) * 0.085, true);

        const lakeCount = 4 + Math.round(roughLvl * 4);
        for (let k = 0; k < lakeCount; k++) {
            addLake(
                W * (0.14 + rng() * 0.72),
                H * (0.14 + rng() * 0.72),
                Math.min(W, H) * (0.05 + rng() * 0.055),
                Math.min(W, H) * (0.035 + rng() * 0.045),
                rng() * Math.PI
            );
        }
    }

    return out;
}

function renderWorldPreview() {
    const prev = document.getElementById("worldPreviewCanvas");
    if (!prev) return;
    const pctx = prev.getContext("2d");
    const pw = prev.width, ph = prev.height;
    pctx.clearRect(0, 0, pw, ph);
    pctx.fillStyle = "#3d6b35";
    pctx.fillRect(0, 0, pw, ph);

    const previewStrokes = buildWorldTerrain(pw, ph, selectedWorldBiome, worldSeed, worldWaterLevel, worldRoughness, worldBeachLevel);
    const drawPrevList = (kind, extraW, col) => {
        for (const s of previewStrokes) {
            if (s.kind !== kind || s.pts.length < 2) continue;
            pctx.save();
            pctx.strokeStyle = col || s.color;
            pctx.lineWidth = Math.max(2, s.r * 2 + extraW);
            pctx.lineCap = "round";
            pctx.lineJoin = "round";
            pctx.beginPath();
            pctx.moveTo(s.pts[0].x, s.pts[0].y);
            for (let i = 1; i < s.pts.length; i++) pctx.lineTo(s.pts[i].x, s.pts[i].y);
            pctx.stroke();
            pctx.restore();
        }
    };
    drawPrevList("sand", 0, "#c2ab74");
    drawPrevList("beach", 0, "#ccb67e");
    drawPrevList("water", 2, "#c2ac74");
    drawPrevList("water", 0, "#4694c4");
    drawPrevList("water", -2, "#2d72a3");
    drawPrevList("water", -4, "#1b496e");
}

function generateWorld(biome) {
    const b = biome || selectedWorldBiome || "river";
    const W = mapWidth * CELL;
    const H = mapHeight * CELL;
    terr = buildWorldTerrain(W, H, b, worldSeed, worldWaterLevel, worldRoughness, worldBeachLevel);
    rasterizeStrokesToGrid(terr);
    window.worldTrees = buildWorldTrees(W, H, b, worldSeed, worldRoughness);
}

function distRectToPoint(r, px, py) {
    const dx = Math.max(r.x0 - px, 0, px - r.x1);
    const dy = Math.max(r.y0 - py, 0, py - r.y1);
    return Math.hypot(dx, dy);
}

window.drawFilterOverlay = drawFilterOverlay;
window.drawTerrain = drawTerrain;
window.ensureTerrainGrid = ensureTerrainGrid;
window.rasterizeStrokesToGrid = rasterizeStrokesToGrid;
window.paintTerrainBrush = paintTerrainBrush;
window.plantWorldTreesAt = plantWorldTreesAt;
window.removeWorldTreesAt = removeWorldTreesAt;
window.distRectToPoint = distRectToPoint;
window.hitsWater = hitsWater;
window.fillLandAt = fillLandAt;
window.terrainBlockedAt = terrainBlockedAt;
window.eraseTerrain = eraseTerrain;
window.makeGreen = makeGreen;
window.drawGreen = drawGreen;
window.render = render;
window.seededRng = seededRng;
window.hashSeedStr = hashSeedStr;
window.makeTerrStroke = makeTerrStroke;
window.buildWorldTerrain = buildWorldTerrain;
window.renderWorldPreview = renderWorldPreview;
window.generateWorld = generateWorld;
export { drawFilterOverlay, ensureTerrainGrid, rasterizeStrokesToGrid, paintTerrainBrush, plantWorldTreesAt, removeWorldTreesAt, drawTerrain, distRectToPoint, hitsWater, fillLandAt, terrainBlockedAt, eraseTerrain, makeGreen, drawGreen, render, seededRng, hashSeedStr, makeTerrStroke, buildWorldTerrain, renderWorldPreview, generateWorld };


window.plantWorldTreesAt = plantWorldTreesAt;
window.removeWorldTreesAt = removeWorldTreesAt;
window.paintTerrainAt = function(pt, radius, terrKey) {
    const tObj = (typeof TERR === "object" && TERR && terrKey && TERR[terrKey]) ? TERR[terrKey] : null;
    const rawKind = tObj ? tObj.kind : (terrKey || "water");
    const r = Math.max(TERRAIN_CELL_SIZE * 0.5, Number(radius) || 16);
    if (rawKind === "trees" || rawKind === "tree" || rawKind === "forest" || rawKind === "pine" || rawKind === "leafy") {
        return plantWorldTreesAt(pt, r, { kind: (rawKind === "pine" || rawKind === "leafy") ? rawKind : undefined });
    }
    if (rawKind === "land" || rawKind === "grass" || rawKind === "green") {
        return paintTerrainBrush(pt, r, "land");
    }
    return paintTerrainBrush(pt, r, rawKind);
};
