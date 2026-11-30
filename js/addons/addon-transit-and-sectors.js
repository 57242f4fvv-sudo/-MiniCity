// ======================================
// ES-модуль дополнений 2: метро, слои Ж/Д/метро/шума, уровни зданий,
// сводка, открываемые сектора 128x128 и защита от случайных нажатий.
// ======================================

(function(){
const $=id=>document.getElementById(id);let L='none',draw=false,M=[];
const cv=$('metroCv'),c=cv.getContext('2d');
/* ---- сохранение метро ---- */
const _g=getSaveData;getSaveData=function(){const d=_g();d.metro=M;return d};
const _a=applySaveData;applySaveData=function(d){const r=_a(d);if(r)M=(d&&d.metro)||[];return r};
$('menu').addEventListener('click',e=>{const b=e.target.closest('[data-size]');if(b)setTimeout(()=>{M=[];budget=[40000,25000,12000][JSON.parse(localStorage.getItem('mc_cfg2')||'{}').diff??1];updateSimBar()},80)});
/* ---- расчёт бонусов: Ж/Д, метро, уровни зданий ---- */
let X={railTax:0,railUp:0,metroTax:0,metroUp:0,lvPop:0,lvTax:0,railInd:0,railLen:0,mCov:0,mSt:0,avg:1},sig='',LV=new Map();
const ctr=b=>{const t=buildingTypes[b.type];return t?[b.x+t.w/2,b.y+t.h/2,t]:null};
function recompute(){const sg=buildings.length+':'+rails.length+':'+rails.reduce((a,r)=>a+r.points.length,0)+':'+M.reduce((a,l)=>a+l.points.length,0);if(sg===sig)return;sig=sg;
const R=new Set();let len=0;rails.forEach(r=>{for(let i=0;i<r.points.length;i++){const p=r.points[i],q=r.points[i+1];R.add(Math.floor(p.x/64)+','+Math.floor(p.y/64));if(q){const d=Math.hypot(q.x-p.x,q.y-p.y);len+=d;for(let k=1;k<d/32;k++)R.add(Math.floor((p.x+(q.x-p.x)*k*32/d)/64)+','+Math.floor((p.y+(q.y-p.y)*k*32/d)/64))}}});
const near=(x,y)=>{const a=Math.floor(x/64),b=Math.floor(y/64);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(R.has((a+i)+','+(b+j)))return true;return false};
const st=[];M.forEach(l=>l.points.forEach(p=>st.push(p)));let mLen=0;M.forEach(l=>{for(let i=1;i<l.points.length;i++)mLen+=Math.hypot(l.points[i].x-l.points[i-1].x,l.points[i].y-l.points[i-1].y)});
const RS=[];buildings.forEach(b=>{const o=ctr(b);if(o&&o[2].railStation)RS.push({x:o[0],y:o[1],k:o[2].railStation,ok:near(o[0],o[1])})});const sv=[];buildings.forEach(b=>{const o=ctr(b);if(o&&o[2].srv)sv.push([o[0],o[1],o[2].srv])});
const x={railTax:0,railUp:Math.round(len*.03),metroTax:0,metroUp:st.length*30+Math.round(mLen*.08),lvPop:0,lvTax:0,railInd:0,railLen:Math.round(len/CELL),mCov:0,mSt:st.length,avg:1};let n=0,sum=0;LV=new Map();
buildings.forEach(b=>{const o=ctr(b);if(!o)return;const t=o[2],cat=b.cat||'res',ind=cat==='ind'||t.isResourceFacility;
const mc=st.some(p=>Math.hypot(p.x-o[0],p.y-o[1])<200)||RS.some(q=>q.k==='pax'&&q.ok&&Math.hypot(q.x-o[0],q.y-o[1])<260);if(mc&&!ind&&!t.util&&!t.srv){x.mCov++;x.metroTax+=cat==='com'?16:10}
if(t.util||t.srv||ind||cat==='park')return;
const kinds=new Set(sv.filter(q=>Math.hypot(q[0]-o[0],q[1]-o[1])<200).map(q=>q[2]));let lv=1+(kinds.size>=2)+(kinds.size>=3||(kinds.size>=2&&mc));LV.set(b,lv);n++;sum+=lv;
if(lv>1){if(cat==='res')x.lvPop+=Math.round((t.popCap||20)*.25*(lv-1));x.lvTax+=Math.round(((cat==='com'?(t.jobsCap||45):(t.popCap||20))*.3)*(lv-1))}});
x.avg=n?sum/n:1;x.rsAll=RS.length;x.rsOk=RS.filter(q=>q.ok).length;
RS.filter(q=>q.ok).forEach(q=>{x.railTax+=q.k==='cargo'?100:80;buildings.forEach(b=>{const o=ctr(b);if(!o||Math.hypot(q.x-o[0],q.y-o[1])>(q.k==='cargo'?320:260))return;const cat=b.cat||'res',ind=cat==='ind'||o[2].isResourceFacility;
if(q.k==='cargo'&&ind){x.railTax+=30;x.railInd++}else if(q.k==='pax'&&!ind&&!o[2].util&&!o[2].srv&&!o[2].railStation)x.railTax+=cat==='com'?14:8})});X=x}
const _c=cityStats;cityStats=function(){recompute();const s=_c();const tx=(typeof tax==='undefined')?10:+(localStorage.getItem('mc_tax')||10),f=tx>15?1-(tx-15)*.03:tx<8?1+(8-tx)*.03:1;
return Object.assign({},s,{pop:Math.round((s.pop+X.lvPop)*f),tax:s.tax+X.railTax+X.metroTax+X.lvTax,upkeep:s.upkeep+X.railUp+X.metroUp})};
setInterval(()=>{sig='';stats=null;statsSig=-1},4000);
/* ---- уровни зданий: значки ---- */
const _dn=drawNeeds;drawNeeds=function(r,b){_dn(r,b);const l=LV.get(b);if(l>1&&zoom>=.6){ctx.fillStyle='#ffd23f';for(let i=0;i<l-1;i++)ctx.fillRect(r.x0+2.5+i*5,r.y0-9,3.5,3.5)}};
/* ---- слои: Ж/Д, метро, шум дорог ---- */
const mp=document.createElement('div');mp.style.cssText='position:absolute;left:112px;right:8px;bottom:8px;display:none;gap:5px;z-index:6';$('mapWrap').appendChild(mp);
function mpFill(){mp.innerHTML='';[[draw?'✏️ Рисую':'✏️ Рисовать',()=>{draw=!draw}],['＋ Линия',()=>{M.push({points:[]});draw=true}],['↩ Убрать',()=>{const l=M[M.length-1];if(l){l.points.pop();if(!l.points.length)M.pop()}sig=''}]].forEach(([t,f],i)=>{const b=document.createElement('button');b.textContent=t;b.style.flex=1;if(i===0&&draw)b.classList.add('active');b.onclick=()=>{f();mpFill();render()};mp.appendChild(b)})}
const LAY=[['rail','🚆 Ж/Д'],['metro','🚇 Метро'],['rnoise','🔊 Шум дорог']];
const _ff=fillFilterBar;fillFilterBar=function(){_ff();LAY.forEach(([id,l])=>{const b=document.createElement('button');b.textContent=l;b.className='mc-chip'+(L===id?' active':'');b.onclick=()=>{L=L===id?'none':id;draw=L==='metro';if(draw){showToast('Тапай по карте: каждый тап — станция');mpFill()}if(L==='rail'&&!X.rsAll)showToast('Поставь станции у путей (инструмент Ж/Д)');fillFilterBar();render()};filterbar.appendChild(b)});
mp.style.display=L==='metro'?'flex':'none';};
document.querySelectorAll('#filterbar button').forEach(()=>0);fillFilterBar();
cv.addEventListener('pointerdown',e=>{if(!draw||L!=='metro')return;const r=cv.getBoundingClientRect(),p={x:Math.round((e.clientX-r.left-cameraX)/zoom),y:Math.round((e.clientY-r.top-cameraY)/zoom)};if(!M.length)M.push({points:[]});const l=M[M.length-1],q=l.points[l.points.length-1],cost=400+(q?Math.round(Math.hypot(p.x-q.x,p.y-q.y)*.5):0);
if(budget<cost){showToast('Не хватает $'+cost);return}budget-=cost;l.points.push(p);sig='';updateSimBar();showToast('Станция −$'+cost)});
const COL=['#f87171','#60a5fa','#4ade80','#fbbf24','#c084fc'];
function drawMetro(){const w=cv.clientWidth,h=cv.clientHeight;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}c.clearRect(0,0,w,h);cv.style.pointerEvents=(draw&&L==='metro')?'auto':'none';
if(L==='metro')c.fillStyle='rgba(8,10,20,.22)',c.fillRect(0,0,w,h);
if(L==='rnoise'){c.lineCap='round';c.lineJoin='round';c.strokeStyle='rgba(255,150,30,.22)';c.lineWidth=70*zoom;roads.forEach(r=>{c.beginPath();r.points.forEach((p,i)=>{const x=p.x*zoom+cameraX,y=p.y*zoom+cameraY;i?c.lineTo(x,y):c.moveTo(x,y)});c.stroke()})}
if(L!=='metro')return;M.forEach((l,i)=>{c.strokeStyle=COL[i%5];c.lineWidth=5*zoom+1;c.lineJoin='round';c.beginPath();l.points.forEach((p,k)=>{const x=p.x*zoom+cameraX,y=p.y*zoom+cameraY;k?c.lineTo(x,y):c.moveTo(x,y)});c.stroke();
l.points.forEach(p=>{const x=p.x*zoom+cameraX,y=p.y*zoom+cameraY;c.fillStyle='rgba(96,165,250,.12)';c.beginPath();c.arc(x,y,200*zoom,0,7);c.fill();c.fillStyle='#fff';c.strokeStyle=COL[i%5];c.lineWidth=3;c.beginPath();c.arc(x,y,6*zoom+2,0,7);c.fill();c.stroke()})})}
setInterval(drawMetro,150);
/* ---- сводка: основное, детали по слою ---- */
drawHud=function(){if(!hudVisible)return;const s=cityStats(),ok=(a,b)=>a>=b?'#7ac789':'#e07a7a',nm=['Свет','Вода','Мусор','Уют'];let R=[];
if(L==='rail'){R.push(['Путей: '+X.railLen+' кл. · станций у путей: '+X.rsOk+'/'+X.rsAll,'#eceef2'],['Предприятий на грузовой: '+X.railInd,'#e2c778'],['Доход от Ж/Д: +$'+X.railTax+'/д','#7ac789'],['Содержание: −$'+X.railUp+'/д','#e07a7a'],[X.rsOk?'Пасс. — жильё/торговля':'Ставь станции у путей','#8f96a3'],[X.rsOk?'Товарная — промзона':'','#8f96a3'])}
else if(L==='metro'){R.push(['Станций: '+X.mSt,'#eceef2'],['Охвачено зданий: '+X.mCov,'#60a5fa'],['Доход метро: +$'+X.metroTax+'/д','#7ac789'],['Содержание: −$'+X.metroUp+'/д','#e07a7a'])}
else if(activeFilter==='water'||activeFilter==='pipes'){const w=computeWaterNetwork();R.push(['Вода: '+s.have[1]+'/'+s.need[1],ok(s.have[1],s.need[1])],['Водопровод: зд. '+w.suppliedBuildings.size+'/'+buildings.length,'#8cc8ff'],['Труб: '+w.connectedPipes.size+'/'+pipes.length,'#8cc8ff'])}
else if(activeFilter.startsWith('srv_')){const k=activeFilter.slice(4),n={med:'Скорая',fire:'Пожарные',police:'Милиция'}[k];R.push([n+': '+s.srvHave[k]+'/'+s.srvNeed[k],ok(s.srvHave[k],s.srvNeed[k])])}
else{R.push(['Жителей: '+s.pop,'#eceef2'],['Раб. мест: '+s.jobs,'#e2c778'],['Ср. уровень: '+X.avg.toFixed(1),'#ffd23f']);const bad=nm.filter((n,i)=>s.have[i]<s.need[i]);if(bad.length)R.push(['⚠ '+bad.join(', '),'#e07a7a'])}
R=R.filter(r=>r[0]);const W=206,H=R.length*17+26;ctx.save();ctx.fillStyle='rgba(18,19,23,.84)';ctx.strokeStyle='rgba(110,118,132,.45)';ctx.beginPath();ctx.roundRect?ctx.roundRect(8,8,W,H,10):ctx.rect(8,8,W,H);ctx.fill();ctx.stroke();ctx.textBaseline='middle';ctx.font='800 9.5px sans-serif';ctx.fillStyle='#7e8594';
ctx.fillText(L==='rail'?'ЖЕЛЕЗНАЯ ДОРОГА':L==='metro'?'МЕТРО':activeFilter==='none'?'СВОДКА':'СЛОЙ',20,21);ctx.font='600 12px sans-serif';R.forEach((r,i)=>{ctx.fillStyle=r[1];ctx.fillText(r[0],20,38+i*17)});ctx.restore()};
})();

(function(){
const $=id=>document.getElementById(id),SEC=128*CELL,BASE=200000;let U=null;
const key=(a,b)=>a+','+b,N=()=>Math.ceil(mapWidth*CELL/SEC);
const cost=()=>Math.round(BASE*Math.pow(1.1,Math.max(0,(U?U.size:1)-1)));
const locked=(x,y)=>{if(!U)return false;const a=Math.floor(x/SEC),b=Math.floor(y/SEC);return a<0||b<0||a>=N()||b>=N()||!U.has(key(a,b))};
function init(){if(mapWidth<=128){U=null;return}const m=Math.floor(N()/2);U=new Set([key(m,m)]);zoom=Math.max(minZoom,.5);cameraX=$('map').clientWidth/2-(m+.5)*SEC*zoom;cameraY=$('map').clientHeight/2-(m+.5)*SEC*zoom;render()}
const _g=getSaveData;getSaveData=function(){const d=_g();if(U)d.unlock=[...U];return d};
const _a=applySaveData;applySaveData=function(d){const r=_a(d);if(r)U=(d&&d.unlock&&mapWidth>128)?new Set(d.unlock):null;return r};
$('menu').addEventListener('click',e=>{if(e.target.closest('[data-size]'))setTimeout(init,120)});

/* ---- защита от случайных нажатий на закрытые территории ---- */
const SAFE_HOLD_MS=420,DRAG_TOL_PX=9,TOAST_CD_MS=1100;
let lastLockToast=0,pendingSectorOffer=null;
function warnLocked(msg){const now=Date.now();if(now-lastLockToast>TOAST_CD_MS){lastLockToast=now;showToast(msg||'🔒 Территория закрыта (удерживайте или выберите «Обзор»)')}}
function isModalOpen(){return !['mcModal','saveModal','marketModal','calendarModal'].every(id=>{const el=$(id);return !el||el.classList.contains('hidden')})}

function offer(x,y){
if(!U||isModalOpen())return;
const a=Math.floor(x/SEC),b=Math.floor(y/SEC);
if(a<0||b<0||a>=N()||b>=N())return;
const c=cost(),adj=[[1,0],[-1,0],[0,1],[0,-1]].some(([i,j])=>U.has(key(a+i,b+j)));
$('mcTitle').textContent='🔒 Закрытый сектор '+(a+1)+':'+(b+1);
$('mcBody').innerHTML='<div class="mc-row"><div>Сектор 128×128 блоков<small>Следующий дороже на 10%</small></div><b style="color:#ffd966">$'+c.toLocaleString('ru-RU')+'</b></div>'+(adj?'':'<div class="mc-row">Открывать можно только соседние с уже открытыми секторами</div>');
$('mcFoot').innerHTML='';
const bt=document.createElement('button');bt.textContent='Открыть';bt.style.flex=1;bt.disabled=!adj||budget<c;
bt.onclick=()=>{if(budget<c||!adj)return;budget-=c;U.add(key(a,b));updateSimBar();$('mcModal').classList.add('hidden');showToast('Сектор открыт −$'+c.toLocaleString('ru-RU'))};
if(adj&&budget<c)bt.textContent='Нужно $'+c.toLocaleString('ru-RU');
$('mcFoot').appendChild(bt);
$('mcModal').classList.remove('hidden');
}

function sectorAt(e){const r=$('map').getBoundingClientRect();return [(e.clientX-r.left-cameraX)/zoom,(e.clientY-r.top-cameraY)/zoom]}
const act=new Map();

function clearHold(rec){if(rec&&rec.holdTimer){clearTimeout(rec.holdTimer);rec.holdTimer=null}}
function cancelAllHolds(){for(const rec of act.values())clearHold(rec);pendingSectorOffer=null}

/* Блокируем случайное рисование/строительство/стирание на закрытых секторах */
$('mapWrap').addEventListener('pointerdown',e=>{
if(!U||e.target.closest('button')||isModalOpen())return;
if(act.size>=1){cancelAllHolds();for(const rec of act.values())rec.multi=true}
const [x,y]=sectorAt(e);
const rec={x:e.clientX,y:e.clientY,wx:x,wy:y,t:Date.now(),multi:act.size>0,moved:false,blocked:false,holdTimer:null};
act.set(e.pointerId,rec);
const build=selectedTool!=='move'||e.target.id==='metroCv';
if(build&&!rec.multi&&locked(x,y)){
e.stopPropagation();
e.stopImmediatePropagation();
rec.blocked=true;
warnLocked('🔒 Закрытая территория: случайное нажатие заблокировано');
}
},true);

$('mapWrap').addEventListener('pointermove',e=>{
const rec=act.get(e.pointerId);
if(!U||!rec)return;
if(Math.hypot(e.clientX-rec.x,e.clientY-rec.y)>DRAG_TOL_PX){rec.moved=true;clearHold(rec)}
if(rec.blocked){e.stopPropagation();e.stopImmediatePropagation();return}
const [x,y]=sectorAt(e);
const build=selectedTool!=='move'||e.target.id==='metroCv';
if(build&&!rec.multi&&locked(x,y)){
e.stopPropagation();
e.stopImmediatePropagation();
rec.blocked=true;
warnLocked('🔒 Закрытая территория: действие прервано');
}
},true);

/* В режиме «Обзор» (move) случайный быстрый тап НЕ открывает окно покупки сразу:
   для открытия окна сектора нужно осознанное удержание (~420 мс) без сдвига и без мультитача */
window.addEventListener('pointerup',e=>{
const rec=act.get(e.pointerId);
clearHold(rec);
act.delete(e.pointerId);
if(!U||!rec||isModalOpen()||e.target.closest('button'))return;
if(rec.blocked){e.stopPropagation();e.stopImmediatePropagation();return}
if(!rec.multi&&!rec.moved&&selectedTool==='move'&&(Date.now()-rec.t)>=SAFE_HOLD_MS){
const [x,y]=sectorAt(e);
if(locked(x,y)){e.stopPropagation();e.stopImmediatePropagation();offer(x,y)}
}
},true);

window.addEventListener('pointercancel',e=>{
const rec=act.get(e.pointerId);
clearHold(rec);
act.delete(e.pointerId);
},true);

/* ---- туман над закрытыми секторами + индикатор безопасного удержания ---- */
const cv=$('lockCv'),c=cv.getContext('2d');
function draw(){const w=cv.clientWidth,h=cv.clientHeight;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}c.clearRect(0,0,w,h);if(!U)return;const n=N(),S=SEC*zoom,cs=cost();
c.textAlign='center';c.textBaseline='middle';
for(let a=Math.max(0,Math.floor(-cameraX/S));a<n&&a*S+cameraX<w;a++)for(let b=Math.max(0,Math.floor(-cameraY/S));b<n&&b*S+cameraY<h;b++){const x=a*S+cameraX,y=b*S+cameraY;
if(U.has(key(a,b))){c.strokeStyle='rgba(74,222,128,.7)';c.lineWidth=2;c.strokeRect(x,y,S,S);continue}
c.fillStyle='rgba(10,12,18,.62)';c.fillRect(x,y,S,S);c.strokeStyle='rgba(200,205,215,.5)';c.lineWidth=2;c.setLineDash([10,8]);c.strokeRect(x,y,S,S);c.setLineDash([]);
const x0=Math.max(x,0),x1=Math.min(x+S,w),y0=Math.max(y,0),y1=Math.min(y+S,h),cx=(x0+x1)/2,cy=(y0+y1)/2;if(x1-x0<70||y1-y0<50)continue;
c.fillStyle='#fff';c.font='28px sans-serif';c.fillText('🔒',cx,cy-14);c.font='700 13px sans-serif';c.fillStyle='#ffd966';c.fillText('$'+cs.toLocaleString('ru-RU'),cx,cy+12);c.font='600 10px sans-serif';c.fillStyle='rgba(226,232,240,.8)';c.fillText('удерживай в «Обзоре»',cx,cy+29)}}
setInterval(draw,120);
})();
