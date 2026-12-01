// ======================================
// ES-модуль дополнений 2: метро, слои Ж/Д/метро/шума, значки уровней зданий и сводка.
// Все расчёты бонусов прокидываются в единую экономику (eco.js), без дублирования cityStats.
// ======================================

(function(){
const $=id=>document.getElementById(id);let L='none',draw=false,M=[];
const cv=$('metroCv'),c=cv.getContext('2d');
/* ---- сохранение метро ---- */
const _g=getSaveData;getSaveData=function(){const d=_g();d.metro=M;return d};
const _a=applySaveData;applySaveData=function(d){const r=_a(d);if(r){M=(d&&d.metro)||[];sig='';if(typeof invalidateCityStats==='function')invalidateCityStats();}return r};
$('menu').addEventListener('click',e=>{const b=e.target.closest('[data-size]');if(b)setTimeout(()=>{M=[];sig='';budget=[40000,25000,12000][JSON.parse(localStorage.getItem('mc_cfg2')||'{}').diff??1];if(typeof invalidateCityStats==='function')invalidateCityStats();updateSimBar()},80)});

/* ---- расчёт инфраструктуры Ж/Д и метро (источник данных для eco.js и слоя HUD) ---- */
let X={railTax:0,railUp:0,metroTax:0,metroUp:0,railInd:0,railLen:0,mCov:0,mSt:0,rsAll:0,rsOk:0,railStations:[],metroStations:[]},sig='';
const ctr=b=>{const t=buildingTypes[b.type];return t?[b.x+t.w/2,b.y+t.h/2,t]:null};

function getTransitSig(){
    return buildings.length+':'+rails.length+':'+rails.reduce((a,r)=>a+r.points.length,0)+':'+M.reduce((a,l)=>a+l.points.length,0);
}
window.__mcTransitSig = getTransitSig;

function recomputeTransit(){
    const sg = getTransitSig();
    if (sg === sig) return X;
    sig = sg;

    const R=new Set();let len=0;
    rails.forEach(r=>{for(let i=0;i<r.points.length;i++){const p=r.points[i],q=r.points[i+1];R.add(Math.floor(p.x/64)+','+Math.floor(p.y/64));if(q){const d=Math.hypot(q.x-p.x,q.y-p.y);len+=d;for(let k=1;k<d/32;k++)R.add(Math.floor((p.x+(q.x-p.x)*k*32/d)/64)+','+Math.floor((p.y+(q.y-p.y)*k*32/d)/64))}}});
    const near=(x,y)=>{const a=Math.floor(x/64),b=Math.floor(y/64);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(R.has((a+i)+','+(b+j)))return true;return false};

    const st=[];M.forEach(l=>l.points.forEach(p=>st.push(p)));
    let mLen=0;M.forEach(l=>{for(let i=1;i<l.points.length;i++)mLen+=Math.hypot(l.points[i].x-l.points[i-1].x,l.points[i].y-l.points[i-1].y)});

    const RS=[];
    buildings.forEach(b=>{const o=ctr(b);if(o&&o[2].railStation)RS.push({x:o[0],y:o[1],k:o[2].railStation,ok:near(o[0],o[1])})});

    const x={
        railTax:0,
        railUp:Math.round(len*.03),
        metroTax:0,
        metroUp:st.length*30+Math.round(mLen*.08),
        railInd:0,
        railLen:Math.round(len/CELL),
        mCov:0,
        mSt:st.length,
        rsAll:RS.length,
        rsOk:RS.filter(q=>q.ok).length,
        railStations:RS,
        metroStations:st
    };

    buildings.forEach(b=>{
        const o=ctr(b);if(!o)return;
        const t=o[2],cat=b.cat||'res',ind=cat==='ind'||t.isResourceFacility;
        const mc=st.some(p=>Math.hypot(p.x-o[0],p.y-o[1])<200)||RS.some(q=>q.k==='pax'&&q.ok&&Math.hypot(q.x-o[0],q.y-o[1])<260);
        if(mc&&!ind&&!t.util&&!t.srv){x.mCov++;x.metroTax+=cat==='com'?14:8}
    });

    RS.filter(q=>q.ok).forEach(q=>{
        x.railTax+=q.k==='cargo'?90:70;
        buildings.forEach(b=>{
            const o=ctr(b);if(!o||Math.hypot(q.x-o[0],q.y-o[1])>(q.k==='cargo'?320:260))return;
            const cat=b.cat||'res',ind=cat==='ind'||o[2].isResourceFacility;
            if(q.k==='cargo'&&ind){x.railTax+=25;x.railInd++}
            else if(q.k==='pax'&&!ind&&!o[2].util&&!o[2].srv&&!o[2].railStation)x.railTax+=cat==='com'?12:6;
        });
    });

    X=x;
    return X;
}

window.__mcGetTransitMetrics = function(){
    const t = recomputeTransit();
    return {
        railStations: t.railStations,
        metroStations: t.metroStations,
        railTaxBonus: t.railTax,
        metroTaxBonus: t.metroTax,
        railUpkeep: t.railUp,
        metroUpkeep: t.metroUp
    };
};

/* ---- уровни зданий: значки из единого cityStats().tierMap ---- */
const _dn=drawNeeds;drawNeeds=function(r,b){
    _dn(r,b);
    const s = cityStats();
    const l = s && s.tierMap ? s.tierMap.get(b) : 1;
    if(l>1&&zoom>=.6){ctx.fillStyle='#ffd23f';for(let i=0;i<l-1;i++)ctx.fillRect(r.x0+2.5+i*5,r.y0-9,3.5,3.5)}
};

/* ---- слои: Ж/Д, метро, шум дорог ---- */
const mp=document.createElement('div');mp.style.cssText='position:absolute;left:112px;right:8px;bottom:8px;display:none;gap:5px;z-index:6';$('mapWrap').appendChild(mp);
function mpFill(){mp.innerHTML='';[[draw?'✏️ Рисую':'✏️ Рисовать',()=>{draw=!draw}],['＋ Линия',()=>{M.push({points:[]});draw=true}],['↩ Убрать',()=>{const l=M[M.length-1];if(l){l.points.pop();if(!l.points.length)M.pop()}sig='';if(typeof invalidateCityStats==='function')invalidateCityStats()}]].forEach(([t,f],i)=>{const b=document.createElement('button');b.textContent=t;b.style.flex=1;if(i===0&&draw)b.classList.add('active');b.onclick=()=>{f();mpFill();render()};mp.appendChild(b)})}
const LAY=[['rail','🚆 Ж/Д'],['metro','🚇 Метро'],['rnoise','🔊 Шум дорог']];
const _ff=fillFilterBar;fillFilterBar=function(){_ff();if(!filterbar)return;LAY.forEach(([id,l])=>{if(filterbar.querySelector('[data-addon-layer="'+id+'"]'))return;const b=document.createElement('button');b.textContent=l;b.dataset.addonLayer=id;b.className='mc-chip'+(L===id?' active':'');b.onclick=()=>{L=L===id?'none':id;if(L!=='none')activeFilter='none';draw=L==='metro';if(draw){showToast('Тапай по карте: каждый тап — станция');mpFill()}if(L==='rail'&&!X.rsAll)showToast('Поставь станции у путей (инструмент Ж/Д)');fillFilterBar();render()};filterbar.appendChild(b)});
filterbar.querySelectorAll('button:not([data-addon-layer])').forEach(btn=>{const prevClick=btn.onclick;btn.onclick=ev=>{L='none';draw=false;if(typeof prevClick==='function')prevClick.call(btn,ev);fillFilterBar()}});
mp.style.display=L==='metro'?'flex':'none'};
fillFilterBar();
cv.addEventListener('pointerdown',e=>{if(!draw||L!=='metro')return;const r=cv.getBoundingClientRect(),p={x:Math.round((e.clientX-r.left-cameraX)/zoom),y:Math.round((e.clientY-r.top-cameraY)/zoom)};if(!M.length)M.push({points:[]});const l=M[M.length-1],q=l.points[l.points.length-1],cost=400+(q?Math.round(Math.hypot(p.x-q.x,p.y-q.y)*.5):0);
if(budget<cost){showToast('Не хватает $'+cost);return}budget-=cost;l.points.push(p);sig='';if(typeof invalidateCityStats==='function')invalidateCityStats();updateSimBar();showToast('Станция −$'+cost)});
const COL=['#f87171','#60a5fa','#4ade80','#fbbf24','#c084fc'];
function drawMetro(){const w=cv.clientWidth,h=cv.clientHeight;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}c.clearRect(0,0,w,h);cv.style.pointerEvents=(draw&&L==='metro')?'auto':'none';
if(L==='metro')c.fillStyle='rgba(8,10,20,.22)',c.fillRect(0,0,w,h);
if(L==='rnoise'){c.lineCap='round';c.lineJoin='round';c.strokeStyle='rgba(255,150,30,.22)';c.lineWidth=70*zoom;roads.forEach(r=>{c.beginPath();r.points.forEach((p,i)=>{const x=p.x*zoom+cameraX,y=p.y*zoom+cameraY;i?c.lineTo(x,y):c.moveTo(x,y)});c.stroke()})}
if(L!=='metro')return;M.forEach((l,i)=>{c.strokeStyle=COL[i%5];c.lineWidth=5*zoom+1;c.lineJoin='round';c.beginPath();l.points.forEach((p,k)=>{const x=p.x*zoom+cameraX,y=p.y*zoom+cameraY;k?c.lineTo(x,y):c.moveTo(x,y)});c.stroke();
l.points.forEach(p=>{const x=p.x*zoom+cameraX,y=p.y*zoom+cameraY;c.fillStyle='rgba(96,165,250,.12)';c.beginPath();c.arc(x,y,200*zoom,0,7);c.fill();c.fillStyle='#fff';c.strokeStyle=COL[i%5];c.lineWidth=3;c.beginPath();c.arc(x,y,6*zoom+2,0,7);c.fill();c.stroke()})})}
setInterval(drawMetro,150);

/* ---- сводка: основное, детали по слою ---- */
drawHud=function(){if(!hudVisible)return;recomputeTransit();const s=cityStats(),ok=(a,b)=>a>=b?'#7ac789':'#e07a7a',nm=['Свет','Вода','Мусор','Уют'];let R=[];
if(L==='rail'){R.push(['Путей: '+X.railLen+' кл. · станций у путей: '+X.rsOk+'/'+X.rsAll,'#eceef2'],['Предприятий на грузовой: '+X.railInd,'#e2c778'],['Доход от Ж/Д: +$'+X.railTax+'/д','#7ac789'],['Содержание: −$'+X.railUp+'/д','#e07a7a'],[X.rsOk?'Пасс. — жильё/торговля':'Ставь станции у путей','#8f96a3'],[X.rsOk?'Товарная — промзона':'','#8f96a3'])}
else if(L==='metro'){R.push(['Станций: '+X.mSt,'#eceef2'],['Охвачено зданий: '+X.mCov,'#60a5fa'],['Доход метро: +$'+X.metroTax+'/д','#7ac789'],['Содержание: −$'+X.metroUp+'/д','#e07a7a'])}
else if(activeFilter==='water'||activeFilter==='pipes'){const w=computeWaterNetwork();R.push(['Вода: '+s.have[1]+'/'+s.need[1],ok(s.have[1],s.need[1])],['Водопровод: зд. '+w.suppliedBuildings.size+'/'+buildings.length,'#8cc8ff'],['Труб: '+w.connectedPipes.size+'/'+pipes.length,'#8cc8ff'])}
else if(activeFilter.startsWith('srv_')){const k=activeFilter.slice(4),n={med:'Скорая',fire:'Пожарные',police:'Милиция'}[k];R.push([n+': '+s.srvHave[k]+'/'+s.srvNeed[k],ok(s.srvHave[k],s.srvNeed[k])])}
else{R.push(['Жителей: '+s.pop,'#eceef2'],['Раб. мест: '+s.jobs,'#e2c778'],['Ср. уровень: '+(s.avgTier||1).toFixed(1),'#ffd23f']);const bad=nm.filter((n,i)=>s.have[i]<s.need[i]);if(bad.length)R.push(['⚠ '+bad.join(', '),'#e07a7a'])}
R=R.filter(r=>r[0]);const W=206,H=R.length*17+26;ctx.save();ctx.fillStyle='rgba(18,19,23,.84)';ctx.strokeStyle='rgba(110,118,132,.45)';ctx.beginPath();ctx.roundRect?ctx.roundRect(8,8,W,H,10):ctx.rect(8,8,W,H);ctx.fill();ctx.stroke();ctx.textBaseline='middle';ctx.font='800 9.5px sans-serif';ctx.fillStyle='#7e8594';
ctx.fillText(L==='rail'?'ЖЕЛЕЗНАЯ ДОРОГА':L==='metro'?'МЕТРО':activeFilter==='none'?'СВОДКА':'СЛОЙ',20,21);ctx.font='600 12px sans-serif';R.forEach((r,i)=>{ctx.fillStyle=r[1];ctx.fillText(r[0],20,38+i*17)});ctx.restore()};
})();
