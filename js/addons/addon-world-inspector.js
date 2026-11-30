// ======================================
// ES-модуль дополнений 3: улучшенная отрисовка воды и рельефа, синхронизация сейвов,
// логистика, подсказки строительства, легенда теплокарт и инспектор объектов.
// ======================================

(function(){
/* ---- ровная вода без вихрей ---- */
drawTerrain=function(){
 const W=terr.filter(s=>s.kind==='water');
 terr.forEach(s=>{if(s.kind==='sand')strokeTerr(s,s.r*2,s.color)});
 terr.forEach(s=>{if(s.kind==='beach')strokeTerr(s,s.r*2,'#d8c58c')});
 terr.forEach(s=>{if(s.kind==='beach')drawBeachDetails(s)});
 W.forEach(s=>strokeTerr(s,s.r*2+10,'#b9a56f'));
 W.forEach(s=>strokeTerr(s,s.r*2+4,'rgba(225,244,252,.78)'));
 W.forEach(s=>strokeTerr(s,s.r*2,'#3c8ec2'));
 W.forEach(s=>strokeTerr(s,Math.max(4,s.r*1.35),'#2b73a6'));
};
/* ---- лучшая генерация мира ---- */
const _b=buildWorldTerrain;
buildWorldTerrain=function(Wd,Ht,biome,seed,wl,rl,bl){
 let out=_b(Wd,Ht,biome,seed,wl,rl,bl);const rng=seededRng(seed+777),M=Math.min(Wd,Ht),bS=1+bl*.38;
 if(biome==='sea'||biome==='green'||biome==='archipelago')return out;
 const closed=p=>Math.hypot(p[0].x-p[p.length-1].x,p[0].y-p[p.length-1].y)<2;
 const res=[];
 out.forEach(s=>{if(s.pts.length<12||closed(s.pts)||s.r>M*.08){res.push(s);return}
  const p=s.pts.map((q,i)=>(i===0||i===s.pts.length-1)?q:{x:q.x+Math.sin(i*1.7+seed)*s.r*.45,y:q.y+Math.cos(i*1.3+seed)*s.r*.45}),n=p.length;
  for(let i=0;i<n-2;i+=2){const t=(i+1)/n,f=.6+.8*t+Math.sin(i*.9+seed)*.12;res.push(makeTerrStroke(s.kind,s.r*f,s.color,p.slice(i,Math.min(n,i+3))))}});
 out=res;
 if(biome==='river'||biome==='delta'||biome==='bay_river'){
  const main=out.filter(s=>s.kind==='water').sort((a,b)=>b.r-a.r)[0];if(!main)return out;
  const mp=[];out.filter(s=>s.kind==='water'&&Math.abs(s.r-main.r)<main.r*.9).forEach(s=>mp.push(...s.pts));
  const rr=Math.max(10,M*.034*(.55+wl*1.15)*.3),cnt=2+Math.floor(rng()*3);
  for(let k=0;k<cnt&&mp.length>6;k++){const i=Math.floor(mp.length*(.15+rng()*.7)),p0=mp[i],p1=Math.min(mp.length-1,i+2);
   const ang=Math.atan2(mp[p1].y-p0.y,mp[p1].x-p0.x)+(k%2?1:-1)*(Math.PI/2+(rng()-.5)*.8),len=M*(.18+rng()*.25),pts=[];
   for(let j=0;j<=12;j++){const u=j/12,w=Math.sin(u*5+k*2)*M*.03*(.4+rl);pts.push({x:Math.max(0,Math.min(Wd,p0.x+Math.cos(ang)*len*u-Math.sin(ang)*w)),y:Math.max(0,Math.min(Ht,p0.y+Math.sin(ang)*len*u+Math.cos(ang)*w))})}
   for(let j=0;j<pts.length-2;j+=2){const r=rr*(1.25-j/pts.length*.7);if(bl>.05){out.push(makeTerrStroke('sand',r*(bS+.14),'#c2ab74',pts.slice(j,j+3)));out.push(makeTerrStroke('beach',r*bS,'#ccb67e',pts.slice(j,j+3)))}out.push(makeTerrStroke('water',r,'#2d6e9e',pts.slice(j,j+3)))}}
  if(rng()<.8)for(let k=0;k<2;k++){const q=mp[Math.floor(rng()*mp.length)];if(!q)continue;const a=rng()*6.28,d=M*(.09+rng()*.06),cx=q.x+Math.cos(a)*d,cy=q.y+Math.sin(a)*d,r=M*(.014+rng()*.012),pts=[];
   for(let j=0;j<=18;j++){const u=j/18*6.2832,w=1+Math.sin(u*3+k)*.18;pts.push({x:cx+Math.cos(u)*r*1.6*w,y:cy+Math.sin(u)*r*w})}
   if(bl>.05)out.push(makeTerrStroke('beach',r*.8*bS,'#ccb67e',pts));out.push(makeTerrStroke('water',r*.8,'#2d6e9e',pts))}}
 return out};
})();

(function(){
const $ = id => document.getElementById(id);
const LS = {
    g: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    s: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }
};

// 1. Единая синхронизация сохранений и полного сброса города
const _prevGetSave = getSaveData;
getSaveData = function() {
    const d = _prevGetSave();
    d.totalMarketSales = Number(totalMarketSales) || 0;
    d.lastResourceEconomics = { ...lastResourceEconomics };
    d.taxRate = +(LS.g('mc_tax') || 10);
    d.loanAmount = +(LS.g('mc_loan') || 0);
    d.selectedWorldBiome = selectedWorldBiome;
    d.worldSeed = worldSeed;
    return d;
};

const _prevApplySave = applySaveData;
applySaveData = function(data) {
    const ok = _prevApplySave(data);
    if (!ok) return false;
    totalMarketSales = Number(data.totalMarketSales) || 0;
    if (data.lastResourceEconomics && typeof data.lastResourceEconomics === 'object') {
        lastResourceEconomics = { ...lastResourceEconomics, ...data.lastResourceEconomics };
    } else {
        lastResourceEconomics = { extractOpex: 0, refineOpex: 0, netResDelta: 0, activeExtractUnits: 0, activeRefineUnits: 0, idleRefineUnits: 0, bottleneckInfo: '' };
    }
    if (typeof data.taxRate === 'number') LS.s('mc_tax', String(data.taxRate));
    if (typeof data.loanAmount === 'number') {
        LS.s('mc_loan', String(data.loanAmount));
        window.__syncedLoan = data.loanAmount;
    }
    stats = null;
    statsSig = -1;
    updateSimBar();
    render();
    return true;
};

// Полный сброс города (включая бюджет, день, склады и выручку рынка)
const clearBtn = $('clear');
if (clearBtn) {
    clearBtn.onclick = () => {
        if (!confirm('Удалить весь город и сбросить бюджет, день и склады?')) return;
        roads = [];
        rails = [];
        intersections = [];
        buildings = [];
        lots = [];
        parks = [];
        greens = [];
        terr = [];
        ships = [];
        pipes = [];
        oreZones = [];
        budget = 25000;
        day = 1;
        simAccum = 0;
        totalMarketSales = 0;
        Object.keys(cityStock).forEach(k => { cityStock[k] = 0; });
        lastResourceEconomics = { extractOpex: 0, refineOpex: 0, netResDelta: 0, activeExtractUnits: 0, activeRefineUnits: 0, idleRefineUnits: 0, bottleneckInfo: '' };
        roadSig = '';
        stats = null;
        statsSig = -1;
        updateSimBar();
        render();
        showToast('Город полностью сброшен');
    };
}

// 2. Локальная симуляция обеспеченности и уровня развития (T / TT / TTT в духе TheoTown)
function evaluateBuildingSupply(b, bIdx, waterNet) {
    const t = buildingTypes[b.type];
    if (!t) return { power: true, water: true, trash: true, srvCount: 3, portBoost: false, tier: 1, score: 1 };
    const cx = b.x, cy = b.y;
    let hasPower = false, hasTrash = false;
    const srvs = new Set();

    for (const o of buildings) {
        const ot = buildingTypes[o.type];
        if (!ot) continue;
        const d = Math.hypot(o.x - cx, o.y - cy);
        if (ot.util === 'power' && d <= (ot.out ? Math.max(220, ot.out * 0.65) : 260)) hasPower = true;
        if (ot.util === 'trash' && d <= (ot.out ? Math.max(220, ot.out * 0.65) : 260)) hasTrash = true;
        if (ot.srv && d <= (ot.radius || 220)) srvs.add(ot.srv);
    }

    const hasWater = waterNet ? waterNet.suppliedBuildings.has(bIdx) : false;
    const portBoost = ships.some(s => Math.hypot(s.x - cx, s.y - cy) <= 340);

    // Уровень богатства/развития участка (как T / TT / TTT в TheoTown)
    let tier = 1;
    if (hasPower && hasWater && srvs.size >= 1) tier = 2;
    if (hasPower && hasWater && hasTrash && (srvs.size >= 2 || portBoost)) tier = 3;

    let score = 0.8 + (tier - 1) * 0.18;
    if (portBoost && (b.cat === 'ind' || b.cat === 'com')) score += 0.15;

    return {
        power: hasPower,
        water: hasWater,
        trash: hasTrash,
        srvCount: srvs.size,
        portBoost,
        tier,
        score: Math.min(1.4, score)
    };
}

const _prevCityStats = cityStats;
cityStats = function() {
    const s = _prevCityStats();
    const db = typeof calcDetailedBudget === 'function' ? calcDetailedBudget() : { totalInc: s.tax, totalExp: s.upkeep };
    const wNet = computeWaterNetwork();
    let portTradeBonus = 0;
    let suppliedCount = 0;
    let activeConsumers = 0;
    let tierBonusInc = 0;

    for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        const t = buildingTypes[b.type];
        if (!t || t.util || t.srv || t.isResourceFacility) continue;
        activeConsumers++;
        const sup = evaluateBuildingSupply(b, i, wNet);
        if (sup.power && sup.water) suppliedCount++;
        if (sup.tier > 1) {
            tierBonusInc += (sup.tier - 1) * (b.cat === 'ind' ? 14 : (b.cat === 'com' ? 10 : 6));
        }
        if (sup.portBoost && (b.cat === 'ind' || b.cat === 'com')) {
            portTradeBonus += b.cat === 'ind' ? 22 : 14;
        }
    }

    // Портовые суда дают торговый бонус при наличии причалов
    const cargoShips = ships.filter(sh => sh.kind !== 'pier').length;
    const piers = ships.filter(sh => sh.kind === 'pier').length;
    if (cargoShips > 0 && piers > 0) {
        portTradeBonus += Math.min(cargoShips, piers) * 40;
    }

    const rates = window.__mcBudgetRates || { up_util: 100, up_srv: 100 };
    const fundingEff = Math.max(0.65, Math.min(1.15, ((rates.up_util || 100) + (rates.up_srv || 100)) / 200));
    const supplyRatio = activeConsumers > 0 ? (0.85 + 0.15 * (suppliedCount / activeConsumers)) * fundingEff : 1;

    return Object.assign({}, s, {
        tax: Math.round((db.totalInc + tierBonusInc) * supplyRatio + portTradeBonus),
        upkeep: db.totalExp,
        portTradeBonus,
        suppliedCount,
        activeConsumers
    });
};

// 3. Подсказка при строительстве (стоимость и причина запрета) + радиус ластика
function getPlacementBlockReason(world) {
    if (['res', 'com', 'ind', 'resources', 'utility', 'services'].includes(selectedTool) || (selectedTool === 'rail' && railMode !== 'track')) {
        if (selectedTool === 'resources' && resActionMode === 'zone') {
            return { text: 'Выделите область для залежей: ' + (ORE_TYPES[selectedOreType]?.name || 'Руда'), bad: false };
        }
        const bType = selectedTool === 'rail' ? railMode : (selectedTool === 'resources' ? selectedResItem : selectedBuilding);
        const bt = buildingTypes[bType];
        if (!bt) return null;
        const rect = buildingRect(world.x, world.y, bType, buildingRotated);
        if (rect.x0 < 0 || rect.y0 < 0 || rect.x1 > mapWidth * CELL || rect.y1 > mapHeight * CELL) {
            return { text: 'Выход за границы карты', bad: true };
        }
        if (hitsWater(rect)) {
            return { text: 'Нельзя строить на воде', bad: true };
        }
        if (hitsRoad(rect, false)) {
            return { text: 'Мешает дорога', bad: true };
        }
        if (rectIntersectsOreZone(rect) && !isResourceLinkedBuildingType(bType)) {
            return { text: 'На месторождении можно строить только добычу/НПЗ', bad: true };
        }
        for (const b of buildings) {
            const o = buildingRect(b.x, b.y, b.type, b.rotated);
            if (rect.x0 < o.x1 + 1 && rect.x1 > o.x0 - 1 && rect.y0 < o.y1 + 1 && rect.y1 > o.y0 - 1) {
                return { text: 'Занято другим зданием', bad: true };
            }
        }
        if (budget < (bt.cost || 0)) {
            return { text: bt.name + ' · Не хватает средств ($' + bt.cost + ')', bad: true };
        }
        return { text: bt.name + ' · Стоимость: $' + (bt.cost || 0) + ' (R — поворот)', bad: false };
    }
    if (selectedTool === 'port') {
        const item = PORT_ITEMS[selectedPortItem] || PORT_ITEMS.ship_cargo;
        const ok = canPlacePortEntity(world.x, world.y, selectedPortItem, buildingRotated);
        if (!ok) {
            return { text: item.kind === 'pier' ? 'Нельзя поставить причал здесь' : 'Судно можно разместить только на воде', bad: true };
        }
        return { text: item.name + ' · Стоимость: $' + item.cost, bad: false };
    }
    if (selectedTool === 'erase') {
        return { text: 'Режим ластика: нажмите или проведите для удаления', bad: false };
    }
    return null;
}

const _prevRender = render;
render = function() {
    _prevRender();
    const hintEl = $('buildPreviewHint');
    if (hintEl) {
        if (hoverWorld && $('menu').classList.contains('hidden')) {
            const info = getPlacementBlockReason(hoverWorld);
            if (info) {
                hintEl.textContent = info.text;
                hintEl.classList.toggle('bad', !!info.bad);
                hintEl.classList.remove('hidden');
            } else {
                hintEl.classList.add('hidden');
            }
        } else {
            hintEl.classList.add('hidden');
        }
    }

    // Визуальный индикатор радиуса ластика
    if (selectedTool === 'erase' && hoverWorld) {
        ctx.save();
        ctx.translate(cameraX, cameraY);
        ctx.scale(zoom, zoom);
        ctx.beginPath();
        ctx.arc(hoverWorld.x, hoverWorld.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.5 / zoom;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
};

// 4. Легенда для тепловых карт
function updateHeatLegend() {
    const leg = $('heatLegend');
    if (!leg) return;
    const activeChip = Array.from(document.querySelectorAll('#filterbar .mc-chip.active'))
        .map(b => b.textContent.trim())
        .find(t => ['Загрязнение', 'Шум', 'Цена земли', '🔊 Шум дорог'].includes(t));

    if (!activeChip) {
        leg.classList.add('hidden');
        return;
    }
    const mapCfg = {
        'Загрязнение': { title: 'Загрязнение', grad: 'linear-gradient(90deg, rgba(255,60,40,0.1), rgba(255,60,40,0.85))', lo: 'Чисто', hi: 'Промзона' },
        'Шум':         { title: 'Шум кварталов', grad: 'linear-gradient(90deg, rgba(255,170,30,0.1), rgba(255,170,30,0.85))', lo: 'Тихо', hi: 'Шумно' },
        '🔊 Шум дорог':{ title: 'Шум трафика', grad: 'linear-gradient(90deg, rgba(255,150,30,0.1), rgba(255,150,30,0.8))', lo: 'Тихо', hi: 'Магистраль' },
        'Цена земли':  { title: 'Привлекательность', grad: 'linear-gradient(90deg, rgba(60,230,120,0.1), rgba(60,230,120,0.85))', lo: 'Базовая', hi: 'Высокая' }
    }[activeChip];

    if (!mapCfg) {
        leg.classList.add('hidden');
        return;
    }
    leg.innerHTML = `<b>${mapCfg.title}</b><div class="hl-bar" style="background:${mapCfg.grad}"></div><div style="display:flex;justify-content:space-between;font-size:9.5px;color:#9ca3af"><span>${mapCfg.lo}</span><span>${mapCfg.hi}</span></div>`;
    leg.classList.remove('hidden');
}
setInterval(updateHeatLegend, 300);

// 5. Инспектор объектов при клике/тапе в режиме «Обзор» (move)
function openObjectInspector(worldPt) {
    // 1) Проверяем здания
    for (let i = buildings.length - 1; i >= 0; i--) {
        const b = buildings[i];
        const r = buildingRect(b.x, b.y, b.type, b.rotated);
        if (worldPt.x >= r.x0 - 2 && worldPt.x <= r.x1 + 2 && worldPt.y >= r.y0 - 2 && worldPt.y <= r.y1 + 2) {
            const t = buildingTypes[b.type] || { name: b.type };
            const wNet = computeWaterNetwork();
            const sup = evaluateBuildingSupply(b, i, wNet);
            const refund = Math.round((t.cost || 100) * 0.5);
            const tierLabel = ['T (базовый)', 'TT (развитый)', 'TTT (престижный)'][sup.tier - 1] || 'T';

            let details = `<div class="mc-row"><div>Категория<small>${t.isResourceFacility ? 'Добыча / Переработка' : (t.util ? 'Коммунальная сеть' : (t.srv ? 'Городская служба' : (b.cat === 'res' ? 'Жилая зона' : (b.cat === 'com' ? 'Коммерция' : 'Промышленность'))))}</small></div><b>$${t.cost || 0}</b></div>`;
            if (!t.isResourceFacility && !t.util && !t.srv) {
                details += `<div class="mc-row"><div>Уровень участка</div><b>${tierLabel}</b></div>`;
            }
            if (t.popCap) details += `<div class="mc-row"><div>Вместимость жилья</div><b>${t.popCap} жит.</b></div>`;
            if (t.jobsCap) details += `<div class="mc-row"><div>Рабочие места</div><b>${t.jobsCap} мест</b></div>`;
            if (t.out) details += `<div class="mc-row"><div>Мощность сети</div><b>+${t.out} ед.</b></div>`;
            if (t.radius) details += `<div class="mc-row"><div>Радиус действия</div><b>${t.radius} px</b></div>`;
            if (t.isResourceFacility) {
                const oreInfo = ORE_TYPES[t.oreType];
                details += `<div class="mc-row"><div>Ресурс · Норма/день</div><b>${oreInfo ? oreInfo.name : t.oreType} (${t.minPerDay}..${t.maxPerDay}/д)</b></div>`;
            }
            details += `<div class="mc-row"><div>Снабжение и сервисы<small>Свет: ${sup.power ? '✅' : '❌'} · Вода (труба): ${sup.water ? '✅' : '❌'} · Мусор: ${sup.trash ? '✅' : '❌'} · Службы: ${sup.srvCount}/3${sup.portBoost ? ' · ⚓ Порт рядом' : ''}</small></div></div>`;
            details += `<div class="mc-row"><div>Содержание</div><b style="color:#e07a7a">-$${t.upkeep || 1}/д</b></div>`;

            $('mcTitle').textContent = '🏢 ' + t.name;
            $('mcBody').innerHTML = details;
            $('mcFoot').innerHTML = '';

            const rotBtn = document.createElement('button');
            rotBtn.textContent = '↻ Повернуть';
            rotBtn.style.flex = '1';
            rotBtn.onclick = () => {
                b.rotated = !b.rotated;
                stats = null;
                statsSig = -1;
                render();
                openObjectInspector({ x: b.x, y: b.y });
            };

            const delBtn = document.createElement('button');
            delBtn.textContent = 'Снести (+$' + refund + ')';
            delBtn.style.flex = '1';
            delBtn.style.borderColor = '#6e3535';
            delBtn.style.color = '#f5b7b7';
            delBtn.onclick = () => {
                buildings.splice(i, 1);
                budget += refund;
                stats = null;
                statsSig = -1;
                updateSimBar();
                $('mcModal').classList.add('hidden');
                render();
                showToast('Здание снесено (+$' + refund + ')');
            };

            $('mcFoot').appendChild(rotBtn);
            $('mcFoot').appendChild(delBtn);
            $('mcModal').classList.remove('hidden');
            return true;
        }
    }

    // 2) Проверяем суда и причалы
    for (let i = ships.length - 1; i >= 0; i--) {
        const s = ships[i];
        const r = shipRect(s.x, s.y, s.kind, s.rotated);
        if (worldPt.x >= r.x0 - 3 && worldPt.x <= r.x1 + 3 && worldPt.y >= r.y0 - 3 && worldPt.y <= r.y1 + 3) {
            const item = PORT_ITEMS[s.kind] || PORT_ITEMS.ship_cargo;
            const refund = Math.round((item.cost || 200) * 0.5);
            $('mcTitle').textContent = '⚓ ' + item.name;
            $('mcBody').innerHTML = `<div class="mc-row"><div>Морской объект<small>Увеличивает торговый доход прибрежных районов и причалов</small></div><b>$${item.cost}</b></div>`;
            $('mcFoot').innerHTML = '';
            const delBtn = document.createElement('button');
            delBtn.textContent = 'Убрать (+$' + refund + ')';
            delBtn.style.flex = '1';
            delBtn.onclick = () => {
                ships.splice(i, 1);
                budget += refund;
                stats = null;
                statsSig = -1;
                updateSimBar();
                $('mcModal').classList.add('hidden');
                render();
            };
            $('mcFoot').appendChild(delBtn);
            $('mcModal').classList.remove('hidden');
            return true;
        }
    }

    // 3) Проверяем месторождения руды
    for (let i = oreZones.length - 1; i >= 0; i--) {
        const z = oreZones[i];
        if (worldPt.x >= z.x0 && worldPt.x <= z.x1 && worldPt.y >= z.y0 && worldPt.y <= z.y1) {
            const info = ORE_TYPES[z.oreType] || ORE_TYPES.iron;
            const pct = z.oreInitial > 0 ? Math.round((z.oreRemaining / z.oreInitial) * 100) : 0;
            $('mcTitle').textContent = '⛏️ Месторождение: ' + info.name;
            $('mcBody').innerHTML = `
                <div class="mc-row"><div>Остаток запасов</div><b>${Math.round(z.oreRemaining)} / ${Math.round(z.oreInitial)} (${pct}%)</b></div>
                <div class="mc-row"><div>Рыночная цена</div><b>Сырьё $${info.rawPrice} · Слиток $${info.ingotPrice}</b></div>
            `;
            $('mcFoot').innerHTML = '';
            const delBtn = document.createElement('button');
            delBtn.textContent = 'Удалить разметку';
            delBtn.style.flex = '1';
            delBtn.onclick = () => {
                oreZones.splice(i, 1);
                $('mcModal').classList.add('hidden');
                render();
            };
            $('mcFoot').appendChild(delBtn);
            $('mcModal').classList.remove('hidden');
            return true;
        }
    }
    return false;
}

let tapStart = null;
canvas.addEventListener('pointerdown', e => {
    if (selectedTool === 'move' && pointers.size === 1) {
        tapStart = { x: e.clientX, y: e.clientY, t: Date.now() };
    } else {
        tapStart = null;
    }
});

canvas.addEventListener('pointerup', e => {
    if (tapStart && selectedTool === 'move' && !multiTouchGesture) {
        const dist = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y);
        if (dist < 7 && Date.now() - tapStart.t < 350) {
            const { x, y } = localXY(e);
            openObjectInspector(screenToWorld(x, y));
        }
    }
    tapStart = null;
});

// 6. Масштабирование колесом мыши к курсору (если не размещается здание)
canvas.addEventListener('wheel', e => {
    if (placing && ghost) return;
    e.preventDefault();
    const { x, y } = localXY(e);
    const wx = (x - cameraX) / zoom;
    const wy = (y - cameraY) / zoom;
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    zoom = Math.max(minZoom, Math.min(3, zoom * factor));
    cameraX = x - wx * zoom;
    cameraY = y - wy * zoom;
    render();
}, { passive: false });
})();
