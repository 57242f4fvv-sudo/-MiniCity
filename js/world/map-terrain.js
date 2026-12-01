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

        for (const s of terr) {
            if (s.kind !== "water" || !s.pts || s.pts.length === 0) continue;
            ctx.strokeStyle = "rgba(34, 197, 94, 0.68)";
            ctx.fillStyle = "rgba(34, 197, 94, 0.68)";
            ctx.lineWidth = Math.max(s.r * 2 + 6, 4 / zoom);
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            if (s.pts.length === 1) {
                ctx.beginPath();
                ctx.arc(s.pts[0].x, s.pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
                ctx.fill();
            } else {
                tracePath(s.pts);
                ctx.stroke();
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

function strokeTerr(s, w, color, dash) {
    if (s.x1 < view.x0 || s.x0 > view.x1 || s.y1 < view.y0 || s.y0 > view.y1) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(w, 2.5 / zoom);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (dash) ctx.setLineDash(dash);
    if (s.pts.length === 1) {
        ctx.beginPath();
        ctx.arc(s.pts[0].x, s.pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
    }
    tracePath(s.pts);
    ctx.stroke();
    ctx.restore();
}

function drawBeachDetails(s) {
    if (s.x1 < view.x0 || s.x0 > view.x1 || s.y1 < view.y0 || s.y0 > view.y1) return;
    strokeTerr(s, s.r * 1.15, "#b8a06a");
    if (zoom < 0.45) return;
    const p = s.pts;
    for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (segLen < 12) continue;
        const nx = -(b.y - a.y) / segLen;
        const ny = (b.x - a.x) / segLen;
        const steps = Math.floor(segLen / 18);
        for (let k = 1; k <= steps; k++) {
            const t = k / (steps + 1);
            const px = a.x + (b.x - a.x) * t;
            const py = a.y + (b.y - a.y) * t;
            const side = ((i + k) % 2 === 0 ? 1 : -1);
            const ox = px + nx * side * (s.r * 0.35);
            const oy = py + ny * side * (s.r * 0.35);
            ctx.fillStyle = "rgba(255,255,255,0.75)";
            ctx.beginPath();
            ctx.arc(ox, oy, 2.1, 0, Math.PI * 2);
            ctx.fill();
            if (k % 2 === 0) {
                ctx.fillStyle = (i + k) % 4 === 0 ? "#b84a4e" : "#386fa4";
                ctx.beginPath();
                ctx.arc(ox + nx * side * 3, oy + ny * side * 3, 3.4, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
}

function drawWaterShimmers(s) {
    if (s.x1 < view.x0 || s.x0 > view.x1 || s.y1 < view.y0 || s.y0 > view.y1) return;
    if (zoom < 0.35 || !s.pts || s.pts.length < 2) return;
    const tNow = (typeof performance !== "undefined" ? performance.now() : 0) * 0.0012;
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 0; i < s.pts.length - 1; i++) {
        const a = s.pts[i], b = s.pts[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (len < 16) continue;
        const tx = dx / len, ty = dy / len;
        const nx = -ty, ny = tx;
        const steps = Math.min(4, Math.floor(len / 28));
        for (let k = 1; k <= steps; k++) {
            const u = k / (steps + 1);
            const wave = Math.sin(tNow + i * 0.85 + k * 1.7) * (s.r * 0.26);
            const cx = a.x + dx * u + nx * wave;
            const cy = a.y + dy * u + ny * wave;
            const hl = Math.min(11, Math.max(4.5, s.r * 0.42));
            ctx.strokeStyle = "rgba(186, 230, 253, 0.24)";
            ctx.lineWidth = Math.max(1.1, 1.4 / zoom);
            ctx.beginPath();
            ctx.moveTo(cx - tx * hl, cy - ty * hl);
            ctx.lineTo(cx + tx * hl, cy + ty * hl);
            ctx.stroke();
        }
    }
    ctx.restore();
}

function drawTerrain() {
    terr.forEach(s => { if (s.kind === "sand") strokeTerr(s, s.r * 2 + 4, "#c8b37e"); });
    terr.forEach(s => { if (s.kind === "beach") strokeTerr(s, s.r * 2 + 2, "#d4be87"); });
    terr.forEach(s => { if (s.kind === "beach") drawBeachDetails(s); });
    terr.forEach(s => { if (s.kind === "water") strokeTerr(s, s.r * 2 + 10, "#cbb57c"); });
    terr.forEach(s => { if (s.kind === "water") strokeTerr(s, s.r * 2 + 3, "#67b7e3"); });
    terr.forEach(s => { if (s.kind === "water") strokeTerr(s, s.r * 2, "#3b8ec2"); });
    terr.forEach(s => { if (s.kind === "water") strokeTerr(s, Math.max(4, s.r * 1.45), "#266c9e"); });
    terr.forEach(s => { if (s.kind === "water") strokeTerr(s, Math.max(2, s.r * 0.82), "#18466b"); });
    terr.forEach(s => { if (s.kind === "water") drawWaterShimmers(s); });
}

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

function distRectToPoint(r, px, py) {
    const dx = Math.max(r.x0 - px, 0, px - r.x1);
    const dy = Math.max(r.y0 - py, 0, py - r.y1);
    return Math.hypot(dx, dy);
}

function hitsWater(r) {
    for (const s of terr) {
        if (s.kind !== "water") continue;
        const pad = s.r;
        if (s.x1 < r.x0 - pad || s.x0 > r.x1 + pad || s.y1 < r.y0 - pad || s.y0 > r.y1 + pad) continue;
        const p = s.pts;
        if (p.length === 1) {
            if (distRectToPoint(r, p[0].x, p[0].y) < s.r) return true;
            continue;
        }
        for (let i = 0; i < p.length - 1; i++) {
            const a = p[i], b = p[i + 1];
            const segLen = Math.hypot(b.x - a.x, b.y - a.y);
            const steps = Math.max(1, Math.ceil(segLen / 5));
            for (let k = 0; k <= steps; k++) {
                const t = k / steps;
                const px = a.x + (b.x - a.x) * t;
                const py = a.y + (b.y - a.y) * t;
                if (distRectToPoint(r, px, py) < s.r) return true;
            }
        }
    }
    return false;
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

function fillLandAt(pt, r) {
    let changed = false;
    const pushIfDistinct = (arr, q) => {
        if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return;
        const last = arr[arr.length - 1];
        if (!last || Math.hypot(q.x - last.x, q.y - last.y) >= 2.5) {
            arr.push({ x: q.x, y: q.y });
        }
    };

    for (let i = terr.length - 1; i >= 0; i--) {
        const s = terr[i];
        if (s.kind !== "water" && s.kind !== "sand" && s.kind !== "beach") continue;
        const limit = Math.max(2, s.r + r);
        if (s.x1 < pt.x - limit || s.x0 > pt.x + limit || s.y1 < pt.y - limit || s.y0 > pt.y + limit) continue;
        const p = s.pts;
        if (!p || p.length === 0) continue;

        if (p.length === 1) {
            if (Math.hypot(pt.x - p[0].x, pt.y - p[0].y) < limit) {
                terr.splice(i, 1);
                changed = true;
            }
            continue;
        }

        const chunks = [];
        let cur = [];
        const m = s.r + 8;
        const pushChunk = arr => {
            if (arr.length < 2) return;
            let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
            for (const q of arr) {
                x0 = Math.min(x0, q.x - m); y0 = Math.min(y0, q.y - m);
                x1 = Math.max(x1, q.x + m); y1 = Math.max(y1, q.y + m);
            }
            chunks.push({ kind: s.kind, r: s.r, color: s.color, pts: arr, x0, y0, x1, y1 });
        };

        let touched = false;
        for (let j = 0; j < p.length - 1; j++) {
            const a = p[j];
            const b = p[j + 1];
            const da = Math.hypot(a.x - pt.x, a.y - pt.y);
            const db = Math.hypot(b.x - pt.x, b.y - pt.y);
            const aIn = da < limit;
            const bIn = db < limit;
            const segHit = distanceToSegment(pt, a, b) < limit;

            if (!aIn && !bIn && !segHit) {
                pushIfDistinct(cur, a);
                if (j === p.length - 2) pushIfDistinct(cur, b);
                continue;
            }

            touched = true;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const fx = a.x - pt.x;
            const fy = a.y - pt.y;
            const segLen2 = dx * dx + dy * dy || 1e-6;
            const projB = Math.max(0, Math.min(1, (-fx * dx - fy * dy) / segLen2));
            const closest = { x: a.x + dx * projB, y: a.y + dy * projB };
            const edgePt = projectOutOfCircle(closest, pt, limit);

            if (!aIn && bIn) {
                pushIfDistinct(cur, a);
                pushIfDistinct(cur, edgePt);
                pushChunk(cur);
                cur = [];
            } else if (aIn && !bIn) {
                if (cur.length > 0) {
                    pushChunk(cur);
                    cur = [];
                }
                pushIfDistinct(cur, edgePt);
                pushIfDistinct(cur, b);
            } else if (!aIn && !bIn && segHit) {
                // Сегмент проходит касательно/через круг, но оба конца снаружи
                pushIfDistinct(cur, a);
                pushIfDistinct(cur, edgePt);
                pushIfDistinct(cur, b);
            } else {
                // Оба конца внутри круга — рвём текущий фрагмент
                if (cur.length > 0) {
                    pushChunk(cur);
                    cur = [];
                }
            }
        }

        if (touched) {
            if (cur.length >= 2) pushChunk(cur);
            terr.splice(i, 1, ...chunks);
            changed = true;
        }
    }
    return changed;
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

function eraseTerrain(point) {
    for (let i = greens.length - 1; i >= 0; i--) {
        const g = greens[i];
        if (point.x >= g.x0 && point.x <= g.x1 && point.y >= g.y0 && point.y <= g.y1) {
            greens.splice(i, 1);
            return;
        }
    }
    for (let i = terr.length - 1; i >= 0; i--) {
        const s = terr[i], p = s.pts;
        for (let j = 0; j < p.length; j++) {
            const d = j < p.length - 1
                ? distanceToSegment(point, p[j], p[j + 1])
                : Math.hypot(point.x - p[j].x, point.y - p[j].y);
            if (d < s.r) { terr.splice(i, 1); return; }
        }
    }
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
    window.worldTrees = buildWorldTrees(W, H, b, worldSeed, worldRoughness);
}

window.drawFilterOverlay = drawFilterOverlay;
window.strokeTerr = strokeTerr;
window.drawBeachDetails = drawBeachDetails;
window.drawTerrain = drawTerrain;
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
export { drawFilterOverlay, strokeTerr, drawBeachDetails, drawTerrain, distRectToPoint, hitsWater, fillLandAt, terrainBlockedAt, eraseTerrain, makeGreen, drawGreen, render, seededRng, hashSeedStr, makeTerrStroke, buildWorldTerrain, renderWorldPreview, generateWorld };
