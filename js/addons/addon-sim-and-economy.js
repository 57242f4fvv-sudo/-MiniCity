// ======================================
// ES-модуль дополнений 1: настройки, день/ночь, отмена (Undo), автосейв,
// цели, обучение, меню города, бюджет (в стиле TheoTown), статистика, спрос, теплокарты и погода.
// ======================================

(function(){
const LS={g:k=>{try{return localStorage.getItem(k)}catch(e){return null}},s:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const cfg=Object.assign({night:true,autosave:true,sound:true},JSON.parse(LS.g('mc_cfg')||'{}'));
const saveCfg=()=>LS.s('mc_cfg',JSON.stringify(cfg));
const $=id=>document.getElementById(id);
/* --- звук --- */
let AC=null;
function beep(f,d,t){if(!cfg.sound)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.type=t||'sine';o.frequency.value=f;g.gain.value=.05;g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+d);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+d)}catch(e){}}
/* --- модалка --- */
function open(title,html,foot){$('mcTitle').textContent=title;$('mcBody').innerHTML=html;$('mcFoot').innerHTML='';(foot||[]).forEach(b=>{const e=document.createElement('button');e.textContent=b[0];e.style.flex=1;e.onclick=b[1];$('mcFoot').appendChild(e)});$('mcModal').classList.remove('hidden')}
const close=()=>$('mcModal').classList.add('hidden');$('mcClose').onclick=close;
/* --- настройки --- */
function settings(){
 const row=(k,t,d)=>`<div class="mc-row"><div>${t}<small>${d}</small></div><button data-k="${k}" class="${cfg[k]?'active':''}">${cfg[k]?'Вкл':'Выкл'}</button></div>`;
 open('Настройки',row('night','Смена дня и ночи','Затемнение карты ночью')+row('autosave','Автосохранение','Каждые 3 игровых дня')+row('sound','Звуки','Щелчки и сигнал цели')+'<div class="mc-row"><div>Обучение<small>Показать подсказки заново</small></div><button id="tutBtn">Открыть</button></div>');
 $('mcBody').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k;cfg[k]=!cfg[k];saveCfg();b.classList.toggle('active',cfg[k]);b.textContent=cfg[k]?'Вкл':'Выкл';tickNight()});
 $('tutBtn').onclick=tutorial;
}
$('settingsBtn').onclick=settings;
/* --- день/ночь --- */
function tickNight(){const o=$('nightOverlay');if(!cfg.night){o.style.opacity=0;return}
 const p=((day-1)+simAccum/5+.25)%1,sun=-Math.cos(2*Math.PI*p),d=Math.max(0,Math.min(1,(.25-sun)/1.1));o.style.opacity=(d*.72).toFixed(2)}
/* --- отмена --- */
const undo=[];let pre=null;
const vol=()=>{const d=getSaveData();delete d.savedAt;delete d.zoom;delete d.cameraX;delete d.cameraY;delete d.day;delete d.budget;return JSON.stringify(d)};
const small=()=>mapWidth<=1024;
canvas.addEventListener('pointerdown',()=>{if(!pre&&small())try{pre={full:JSON.stringify(getSaveData()),key:vol()}}catch(e){}},true);
window.addEventListener('pointerup',()=>setTimeout(()=>{if(!pre)return;try{if(vol()!==pre.key){undo.push(pre.full);if(undo.length>15)undo.shift();beep(260,.06,'triangle')}}catch(e){}pre=null;$('undoBtn').disabled=!undo.length},30),true);
function doUndo(){if(!undo.length){showToast('Нечего отменять');return}const d=JSON.parse(undo.pop());Object.assign(d,{zoom,cameraX,cameraY,day});applySaveData(d);$('undoBtn').disabled=!undo.length;showToast('Отменено');render()}
$('undoBtn').onclick=doUndo;
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();doUndo()}});
/* --- автосохранение --- */
const AK='minicity_autosave';let lastAuto=0;
function auto(){if(!cfg.autosave||!small()||!buildings)return;try{storageSet(AK,JSON.stringify(getSaveData()));$('continueBtn').style.display='block'}catch(e){}}
$('continueBtn').onclick=()=>{try{if(applySaveData(JSON.parse(storageGet(AK))))showToast('Автосейв загружен')}catch(e){showToast('Ошибка загрузки')}};
if(storageGet(AK))$('continueBtn').style.display='block';
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!$('menu').classList.contains('hidden')===false)auto()});
/* --- спрос --- */
function demand(){const s=cityStats(),t=s.pop+s.jobs+1,r=Math.max(0,Math.min(1,.5+(s.jobs-s.pop)/t)),w=1-r;
 const bar=(n,v,c)=>`<div class="dm"><i><b style="height:${Math.round(v*100)}%;background:${c}"></b></i>${n}</div>`;
 $('demandBox').innerHTML=bar('ЖИЛЬЁ',r,'#4ade80')+bar('РАБОТА',w,'#fbbf24')}
/* --- цели --- */
const GOALS=[['Первые жители','Население 50',s=>s.pop>=50,1000],['Деревня','Население 250',s=>s.pop>=250,2500],['Город','Население 1000',s=>s.pop>=1000,8000],
['Есть работа','100 рабочих мест и 100 жителей',s=>s.jobs>=100&&s.pop>=100,1500],['Забота о людях','Скорая, пожарные и милиция',s=>s.srvHave.med>0&&s.srvHave.fire>0&&s.srvHave.police>0,2000],
['В плюсе','Доход выше расходов при 100+ жителях',s=>s.pop>=100&&s.tax-s.upkeep>0,1500],['Миллионер','$100 000 в казне',s=>budget>=1e5,10000],['Старожил','Прожить 365 дней',s=>day>=365,5000]];
let done=JSON.parse(LS.g('mc_goals')||'[]');
function checkGoals(){if(day<2&&!buildings.length)return;const st=cityStats();GOALS.forEach((g,i)=>{if(done.includes(i)||!g[2](st))return;done.push(i);LS.s('mc_goals',JSON.stringify(done));budget+=g[3];showToast('🎯 '+g[0]+'! +$'+g[3]);beep(660,.25);setTimeout(()=>beep(880,.3),160);updateSimBar()})}
$('goalsBtn').onclick=()=>open('Цели · '+done.length+'/'+GOALS.length,GOALS.map((g,i)=>`<div class="mc-row ${done.includes(i)?'done':''}"><div>${done.includes(i)?'✅':'⬜'} <b>${g[0]}</b><small>${g[1]}</small></div><b style="color:#ffd966">$${g[3]}</b></div>`).join(''));
/* --- обучение --- */
const STEPS=[['Дороги','Начни с дорог: выбери «Дороги» и проведи пальцем по карте.'],['Зоны','Вдоль дорог ставь «Жилые», «Коммерцию» и «Промзону». Нужны и жильё, и работа: смотри шкалу спроса на карте.'],['Коммуналка','Жителям нужны свет, вода и вывоз мусора. Дальше добавь скорую, пожарных и милицию в «Услугах».'],['Управление','↶ отменяет действие, ⚙️ — настройки, 🎯 — цели с наградами. Время ускоряется кнопками сверху.']];
function tutorial(i){i=typeof i==='number'?i:0;const st=STEPS[i];open((i+1)+'/'+STEPS.length+' · '+st[0],'<div class="mc-row">'+st[1]+'</div>',[[i<STEPS.length-1?'Далее':'Играть',()=>i<STEPS.length-1?tutorial(i+1):(LS.s('mc_tut','1'),close())]])}
/* --- циклы --- */
setInterval(()=>{tickNight();checkGoals();demand();if(day-lastAuto>=3){lastAuto=day;auto()}},1000);
tickNight();demand();
if(!LS.g('mc_tut'))setTimeout(()=>{if($('menu').classList.contains('hidden'))tutorial(0)},1500);
$('menu').addEventListener('click',e=>{if(e.target.closest('[data-size],.menu-slot-btn,#continueBtn')&&!LS.g('mc_tut'))setTimeout(()=>tutorial(0),600)});
})();

(function(){
const $=id=>document.getElementById(id),LS={g:k=>{try{return localStorage.getItem(k)}catch(e){return null}},s:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const C=Object.assign({weather:true,season:true,mini:true,sandbox:false,diff:1},JSON.parse(LS.g('mc_cfg2')||'{}'));const sv=()=>LS.s('mc_cfg2',JSON.stringify(C));
let loan=+LS.g('mc_loan')||0;
window.__mcLoan = loan;
setInterval(()=>{
    if(typeof window.__syncedLoan==='number'){
        loan=window.__syncedLoan;
        window.__syncedLoan=null;
        window.__mcLoan=loan;
        LS.s('mc_loan',String(loan));
    } else if(typeof window.__mcLoan==='number' && window.__mcLoan!==loan){
        loan=window.__mcLoan;
        LS.s('mc_loan',String(loan));
    }
},300);
const DN=['Лёгкая','Обычная','Жёсткая'],DF=[1.15,1,.85],DE=[.6,1,1.6];
window.__mcDifficultyFactor = () => DF[C.diff] || 1;

function modal(t,h,f){$('mcTitle').textContent=t;$('mcBody').innerHTML=h;$('mcFoot').innerHTML='';(f||[]).forEach(b=>{const e=document.createElement('button');e.textContent=b[0];e.style.flex=1;e.onclick=b[1];$('mcFoot').appendChild(e)});$('mcModal').classList.remove('hidden')}
const log=[],hist=[];function note(m){log.unshift({d:day,m});if(log.length>60)log.pop();showToast(m)}
/* ---- меню города ---- */
const old=$('settingsBtn').onclick;
function hub(){modal('Меню города','<div class="mc-grid"><button id="h1">💰 Бюджет</button><button id="h2">📈 Статистика</button><button id="h3">📰 Журнал</button><button id="h4">📸 Фото города</button><button id="h5">⚙️ Основные</button><button id="h6">🌦 Эффекты</button></div><div class="mc-row"><div>Сложность<small>Влияет на доход и события</small></div><button id="hd">'+DN[C.diff]+'</button></div><div class="mc-row"><div>Песочница<small>Бесконечные деньги, без событий</small></div><button id="hs" class="'+(C.sandbox?'active':'')+'">'+(C.sandbox?'Вкл':'Выкл')+'</button></div>');
$('h1').onclick=budget_;$('h2').onclick=stats_;$('h3').onclick=()=>modal('Журнал',log.map(l=>'<div class="mc-row">День '+l.d+': '+l.m+'</div>').join('')||'<div class="mc-row">Пока пусто</div>');
$('h4').onclick=()=>{canvas.toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='mini-city.png';a.click()})};
$('h5').onclick=old;$('h6').onclick=fx_;$('hd').onclick=()=>{C.diff=(C.diff+1)%3;sv();$('hd').textContent=DN[C.diff];stats=null;statsSig=-1;updateSimBar()};
$('hs').onclick=()=>{C.sandbox=!C.sandbox;sv();$('hs').classList.toggle('active',C.sandbox);$('hs').textContent=C.sandbox?'Вкл':'Выкл'}}
$('settingsBtn').onclick=hub;
function fx_(){const r=(k,t)=>'<div class="mc-row"><div>'+t+'</div><button data-k="'+k+'" class="'+(C[k]?'active':'')+'">'+(C[k]?'Вкл':'Выкл')+'</button></div>';modal('Эффекты',r('weather','Погода (дождь, снег)')+r('season','Цвета сезонов')+r('mini','Мини-карта'));
$('mcBody').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k;C[k]=!C[k];sv();b.classList.toggle('active',C[k]);b.textContent=C[k]?'Вкл':'Выкл'})}

/* ---- бюджет в стиле TheoTown (налоги в % по зонам + финансирование служб в %) ---- */
const DEFAULT_RATES = {
    tax_res: 8,   // норма TheoTown: 7-9%
    tax_com: 9,   // норма TheoTown: 8-10%
    tax_ind: 10,  // норма TheoTown: 9-11%
    tax_tr:  8,
    up_road: 100, // финансирование 50-150%
    up_util: 100,
    up_srv:  100,
    up_tr:   100,
    up_res:  100, // НПЗ и добыча: без вмешательства
    up_park: 100
};
const rawRates = JSON.parse(LS.g('mc_budget_rates') || '{}');
if (rawRates.tax_res > 25) rawRates.tax_res = 8;
if (rawRates.tax_com > 25) rawRates.tax_com = 9;
if (rawRates.tax_ind > 25) rawRates.tax_ind = 10;
if (rawRates.tax_tr  > 25) rawRates.tax_tr  = 8;

const BUDGET_RATES = Object.assign({}, DEFAULT_RATES, rawRates);
window.__mcBudgetRates = BUDGET_RATES;

function saveBudgetRates() {
    LS.s('mc_budget_rates', JSON.stringify(BUDGET_RATES));
    stats = null;
    statsSig = -1;
    updateSimBar();
}

function theoTaxYield(ratePct, comfortMax) {
    const r = Math.max(0, Math.min(20, ratePct));
    if (r <= comfortMax) return r / 8;
    const over = r - comfortMax;
    const penalty = Math.max(0.25, 1 - over * 0.11);
    return (r / 8) * penalty;
}

function calcDetailedBudget() {
    let baseResTax = 0, baseComTax = 0, baseIndTax = 0, baseTrTax = 0;
    let baseRoadUp = 0, baseUtilUp = 0, baseSrvUp = 0, baseTrUp = 0, baseResUp = 0, baseParkUp = 0;

    for (const b of buildings) {
        const t = buildingTypes[b.type];
        if (!t) continue;
        const a = typeArea(t);
        const up = t.upkeep || 1;
        if (t.isResourceFacility) {
            baseResUp += up;
        } else if (t.util) {
            baseUtilUp += up;
        } else if (t.srv) {
            baseSrvUp += up;
        } else if (t.railStation) {
            baseTrUp += up;
            baseTrTax += t.railStation === 'cargo' ? 85 : 55;
        } else {
            const cat = b.cat || 'res';
            if (cat === 'res') {
                const cap = t.popCap || Math.max(4, Math.round(Math.pow(a, 0.75) * 0.65));
                baseResTax += cap * 1.15;
                baseParkUp += up + Math.round(cap * 0.22);
            } else if (cat === 'com') {
                const cap = t.jobsCap || Math.max(4, Math.round(Math.pow(a, 0.72) * 0.4));
                baseComTax += cap * 1.9;
                baseParkUp += up + Math.round(cap * 0.35);
            } else {
                const cap = t.jobsCap || Math.max(5, Math.round(Math.pow(a, 0.74) * 0.45));
                baseIndTax += cap * 3.4;
                baseParkUp += up + Math.round(cap * 0.3);
            }
        }
    }

    roads.forEach(r => {
        const rs = roadSettings[r.type];
        if (rs) baseRoadUp += Math.max(1, r.points.length - 1) * (rs.upkeep || 0.5);
    });
    greens.forEach(g => {
        const st = GREEN[g.style];
        if (st) baseParkUp += (g.x1 - g.x0) * (g.y1 - g.y0) * (st.upkeepPerPx || 0.001);
    });

    const df = DF[C.diff] || 1;
    const inc = {
        res: Math.round(baseResTax * theoTaxYield(BUDGET_RATES.tax_res, 9) * df),
        com: Math.round(baseComTax * theoTaxYield(BUDGET_RATES.tax_com, 10) * df),
        ind: Math.round(baseIndTax * theoTaxYield(BUDGET_RATES.tax_ind, 11) * df),
        tr:  Math.round(baseTrTax  * theoTaxYield(BUDGET_RATES.tax_tr, 10) * df)
    };
    const exp = {
        road: Math.round(baseRoadUp * BUDGET_RATES.up_road / 100),
        util: Math.round(baseUtilUp * BUDGET_RATES.up_util / 100),
        srv:  Math.round(baseSrvUp  * BUDGET_RATES.up_srv  / 100),
        tr:   Math.round(baseTrUp   * BUDGET_RATES.up_tr   / 100),
        res:  Math.round(baseResUp),
        park: Math.round(baseParkUp * BUDGET_RATES.up_park / 100)
    };
    const totalInc = inc.res + inc.com + inc.ind + inc.tr;
    const totalExp = exp.road + exp.util + exp.srv + exp.tr + exp.res + exp.park;
    return { inc, exp, totalInc, totalExp, net: totalInc - totalExp };
}
window.calcDetailedBudget = calcDetailedBudget;

function getUnifiedDailyBalance() {
    const s = cityStats();
    const d = calcDetailedBudget();
    const resNet = (typeof lastResourceEconomics !== 'undefined' && lastResourceEconomics)
        ? (Number(lastResourceEconomics.netResDelta) || 0)
        : 0;
    const loanInterest = loan > 0 ? Math.round(loan * 0.003) : 0;
    const income = s.tax;
    const expense = s.upkeep + loanInterest;
    const net = (income - expense) + resNet;
    return { s, d, income, expense, resNet, loanInterest, net };
}
window.getUnifiedDailyBalance = getUnifiedDailyBalance;

function budget_() {
    const u = getUnifiedDailyBalance();
    const d = u.d;
    const taxRow = (key, title, normHint, val) => `
        <div class="mc-row" style="flex-direction:column;align-items:stretch;gap:4px">
            <div style="display:flex;justify-content:space-between;align-items:center">
                <span>${title} (<b id="lbl_${key}">${BUDGET_RATES[key]}%</b>) <small style="display:inline;color:#9ca3af">норма ${normHint}</small></span>
                <b id="val_${key}" style="color:#7ac789">+$${val}</b>
            </div>
            <input type="range" min="0" max="20" step="1" value="${BUDGET_RATES[key]}" data-bkey="${key}" style="width:100%">
        </div>`;

    const expRow = (key, title, val) => `
        <div class="mc-row" style="flex-direction:column;align-items:stretch;gap:4px">
            <div style="display:flex;justify-content:space-between;align-items:center">
                <span>${title} (<b id="lbl_${key}">${BUDGET_RATES[key]}%</b>)</span>
                <b id="val_${key}" style="color:#e07a7a">−$${val}</b>
            </div>
            <input type="range" min="50" max="150" step="5" value="${BUDGET_RATES[key]}" data-bkey="${key}" style="width:100%">
        </div>`;

    const html = `
        <div class="mc-row">
            <div><b>Баланс в день (с учётом бонусов и кредита)</b><small>Совпадает со счётчиком вверху экрана</small></div>
            <b id="bud_net" style="color:${u.net >= 0 ? '#7ac789' : '#e07a7a'}">${u.net >= 0 ? '+' : '−'}$${Math.abs(u.net)}</b>
        </div>
        <div style="font-weight:700;color:#7ac789;margin-top:4px">➕ НАЛОГИ ПО ЗОНАМ · <span id="bud_inc">+$${u.income}</span></div>
        ${taxRow('tax_res', 'Жилые зоны', '7–9%', d.inc.res)}
        ${taxRow('tax_com', 'Коммерция', '8–10%', d.inc.com)}
        ${taxRow('tax_ind', 'Промзона', '9–11%', d.inc.ind)}
        ${taxRow('tax_tr',  'Транспорт и порт', '8–10%', d.inc.tr)}

        <div style="font-weight:700;color:#e07a7a;margin-top:6px">➖ ФИНАНСИРОВАНИЕ СЛУЖБ · <span id="bud_exp">−$${u.expense}</span></div>
        ${expRow('up_road', 'Дороги', d.exp.road)}
        ${expRow('up_util', 'Свет, вода и ТБО', d.exp.util)}
        ${expRow('up_srv',  'Пожарные, медики, полиция', d.exp.srv)}
        ${expRow('up_tr',   'Ж/Д и транспорт', d.exp.tr)}
        ${expRow('up_park', 'Парки и ЖКХ', d.exp.park)}
        <div class="mc-row"><div>Добыча и НПЗ (дельта)<small>Без вмешательства в механику ресурсов</small></div><b id="bud_res" style="color:${u.resNet >= 0 ? '#7ac789' : '#e07a7a'}">${u.resNet >= 0 ? '+' : '−'}$${Math.abs(u.resNet)}</b></div>
        <div class="mc-row" style="margin-top:4px">
            <div>Кредит ($${loan})<small>0.3% в день — списывается раз в сутки</small></div>
            <b id="bud_loan" style="color:#e07a7a">−$${u.loanInterest}</b>
        </div>
    `;

    modal('Бюджет города', html, [
        ['Взять $10 000', () => { loan += 1e4; window.__mcLoan = loan; budget += 1e4; LS.s('mc_loan', String(loan)); if (typeof invalidateCityStats === 'function') invalidateCityStats(); updateSimBar(); budget_(); }],
        ['Вернуть $5 000', () => { const p = Math.min(5000, loan, budget); loan -= p; window.__mcLoan = loan; budget -= p; LS.s('mc_loan', String(loan)); if (typeof invalidateCityStats === 'function') invalidateCityStats(); updateSimBar(); budget_(); }]
    ]);

    $('mcBody').querySelectorAll('input[data-bkey]').forEach(inp => {
        inp.oninput = e => {
            const k = e.target.dataset.bkey;
            BUDGET_RATES[k] = +e.target.value;
            saveBudgetRates();
            const nu = getUnifiedDailyBalance();
            const nd = nu.d;
            $('lbl_' + k).textContent = BUDGET_RATES[k] + '%';
            const mapVal = {
                tax_res: ['+', nd.inc.res], tax_com: ['+', nd.inc.com], tax_ind: ['+', nd.inc.ind], tax_tr: ['+', nd.inc.tr],
                up_road: ['−', nd.exp.road], up_util: ['−', nd.exp.util], up_srv: ['−', nd.exp.srv],
                up_tr: ['−', nd.exp.tr], up_park: ['−', nd.exp.park]
            }[k];
            $('val_' + k).textContent = mapVal[0] + '$' + mapVal[1];
            $('bud_inc').textContent = '+$' + nu.income;
            $('bud_exp').textContent = '−$' + nu.expense;
            $('bud_loan').textContent = '−$' + nu.loanInterest;
            const netEl = $('bud_net');
            netEl.textContent = (nu.net >= 0 ? '+' : '−') + '$' + Math.abs(nu.net);
            netEl.style.color = nu.net >= 0 ? '#7ac789' : '#e07a7a';
        };
    });
}
/* ---- статистика и рейтинг ---- */
function rating(){const s=cityStats(),g=JSON.parse(LS.g('mc_goals')||'[]').length;return Math.min(100,Math.round(s.pop/20+(s.tax>s.upkeep?15:0)+['med','fire','police'].filter(k=>s.srvHave[k]>=s.srvNeed[k]&&s.srvNeed[k]>0).length*8+g*4))}
function stats_(){modal('Статистика · рейтинг '+rating()+'/100','<div class="mc-row">Население — синий, деньги — жёлтый</div><canvas id="gc" width="360" height="150"></canvas>');const c=$('gc').getContext('2d');if(hist.length<2)return;
[['p','#60a5fa'],['m','#fbbf24']].forEach(([k,col])=>{const v=hist.map(h=>h[k]),mx=Math.max(...v,1),mn=Math.min(...v,0);c.strokeStyle=col;c.lineWidth=2;c.beginPath();v.forEach((y,i)=>{const X=i/(v.length-1)*350+5,Y=140-(y-mn)/(mx-mn||1)*125;i?c.lineTo(X,Y):c.moveTo(X,Y)});c.stroke()})}
/* ---- спрос R/C/I (с учётом налогов по зонам, как в TheoTown) ---- */
function demand(){const s=cityStats();let cj=0,ij=0;for(const b of buildings){const t=buildingTypes[b.type];if(!t||t.util||t.srv||t.isResourceFacility)continue;if(b.cat==='com')cj+=t.jobsCap||45;else if(b.cat==='ind')ij+=t.jobsCap||18}
const taxMod=(rate,norm)=>Math.max(-0.35,Math.min(0.25,(norm-rate)*0.06));
const cl=v=>Math.max(.05,Math.min(1,v));
const R=cl(.5+(s.jobs-s.pop)/(s.jobs+s.pop+1)+taxMod(BUDGET_RATES.tax_res,8));
const Co=cl(.5+(s.pop*.25-cj)/(s.pop*.5+50)+taxMod(BUDGET_RATES.tax_com,9));
const I=cl(.5+(s.pop*.3-ij)/(s.pop*.6+50)+taxMod(BUDGET_RATES.tax_ind,10));
const bar=(n,v,c)=>'<div class="dm"><i><b style="height:'+Math.round(v*100)+'%;background:'+c+'"></b></i>'+n+'</div>';$('demandBox2').innerHTML=bar('Ж',R,'#4ade80')+bar('К',Co,'#60a5fa')+bar('П',I,'#f87171')}
/* ---- тепловые карты ---- */
let heat='none';const HM=[['none','Тепло: выкл'],['pol','Загрязнение'],['noise','Шум'],['val','Цена земли']];
const _ff=fillFilterBar;fillFilterBar=function(){_ff();HM.forEach(([id,l])=>{const b=document.createElement('button');b.textContent=l;b.className='mc-chip'+(heat===id?' active':'');b.onclick=()=>{heat=id;fillFilterBar()};filterbar.appendChild(b)})};fillFilterBar();
function drawHeat(){const cv=$('heatCv'),w=cv.clientWidth,h=cv.clientHeight;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}const c=cv.getContext('2d');c.clearRect(0,0,w,h);if(heat==='none')return;
for(const b of buildings){const t=buildingTypes[b.type];if(!t)continue;let col=null,r=0;
if(heat==='pol'&&(b.cat==='ind'||t.isResourceFacility)){col='255,60,40';r=130}else if(heat==='noise'&&(b.cat==='ind'||b.cat==='com')){col='255,170,30';r=b.cat==='ind'?110:70}else if(heat==='val'&&(t.srv||b.cat==='park')){col='60,230,120';r=140}
if(!col)continue;const x=(b.x+t.w/2)*zoom+cameraX,y=(b.y+t.h/2)*zoom+cameraY,R=r*zoom,g=c.createRadialGradient(x,y,0,x,y,R);g.addColorStop(0,'rgba('+col+',.6)');g.addColorStop(1,'rgba('+col+',0)');c.fillStyle=g;c.fillRect(x-R,y-R,2*R,2*R)}}
/* ---- сезоны, погода ---- */
const fx=$('fxCv');let P=[];
function season(){const m=GAME_MONTHS.find(m=>m.short===getCalendarDate(day).monthShort);return m?m.season:'Лето'}
function wx(){const se=season(),h=((day*9301+49297)%233280)/233280;return !C.weather?'':se==='Зима'?(h<.5?'snow':''):(h<.15?'rain':'')}
function drawFx(){const w=fx.clientWidth,h=fx.clientHeight;if(fx.width!==w||fx.height!==h){fx.width=w;fx.height=h}const c=fx.getContext('2d');c.clearRect(0,0,w,h);const k=wx();if(!k){P=[];return}
while(P.length<(k==='rain'?90:70))P.push({x:Math.random()*w,y:Math.random()*h,v:k==='rain'?9+Math.random()*5:1+Math.random()*1.5});
c.strokeStyle='rgba(180,210,255,.55)';c.fillStyle='rgba(255,255,255,.85)';for(const p of P){p.y+=p.v;if(k==='snow')p.x+=Math.sin(p.y/20)*.6;if(p.y>h){p.y=-5;p.x=Math.random()*w}if(k==='rain'){c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-1.5,p.y+9);c.stroke()}else{c.beginPath();c.arc(p.x,p.y,1.8,0,7);c.fill()}}}
const TINT={'Зима':'rgba(215,230,255,.2)','Осень':'rgba(210,120,40,.1)','Лето':'rgba(255,225,110,.05)','Весна':'rgba(120,255,160,.05)'};
function tint(){$('seasonTint').style.background=C.season?TINT[season()]:'transparent'}
/* ---- мини-карта ---- */
const mm=$('miniMap'),mc=mm.getContext('2d');
function drawMini(){const on=C.mini&&mapWidth>=256;mm.style.display=on?'block':'none';if(!on)return;const k=96/(mapWidth*CELL);mc.fillStyle='#2f5a2b';mc.fillRect(0,0,96,96);
for(const b of buildings){mc.fillStyle=b.cat==='ind'?'#f87171':b.cat==='com'?'#60a5fa':'#d1d5db';mc.fillRect(b.x*k,b.y*k,2,2)}
const W=canvas.clientWidth,H=canvas.clientHeight;mc.strokeStyle='#fff';mc.strokeRect(-cameraX/zoom*k,-cameraY/zoom*k,W/zoom*k,H/zoom*k)}
mm.addEventListener('pointerdown',e=>{e.stopPropagation();const r=mm.getBoundingClientRect(),k=(mapWidth*CELL)/96;cameraX=canvas.clientWidth/2-((e.clientX-r.left)*k)*zoom;cameraY=canvas.clientHeight/2-((e.clientY-r.top)*k)*zoom;render()});
/* ---- ежедневные события ---- */
const NAMES = ['Свет', 'Вода', 'Мусор', 'Уют'];
function runAddonDailyEvents() {
    const s = cityStats();
    hist.push({ p: s.pop, m: Math.round(budget) });
    if (hist.length > 150) hist.shift();
    if (C.sandbox) {
        budget = Math.max(budget, 1e7);
        return;
    }
    const highTax = BUDGET_RATES.tax_res > 11 || BUDGET_RATES.tax_com > 12 || BUDGET_RATES.tax_ind > 13;
    if (s.pop > 30 && Math.random() < .04 * DE[C.diff] * (highTax ? 1.6 : 1)) {
        const E = [['🔥 Пожар', 'fire', 1200], ['🚨 Волна преступности', 'police', 900], ['🤒 Вспышка болезни', 'med', 1000]];
        const e = E[Math.floor(Math.random() * 3)];
        if (s.srvHave[e[1]] >= Math.max(1, s.srvNeed[e[1]])) {
            note('✅ ' + e[0] + ' быстро остановлена службами');
        } else {
            const l = Math.round(e[2] * (.6 + Math.random()));
            budget -= l;
            lastIncomeDelta = (lastIncomeDelta || 0) - l;
            note(e[0] + '! Потери $' + l + '. Нужно больше служб');
        }
    }
    if (day % 10 === 0) {
        const i = [0, 1, 2, 3].find(idx => s.have[idx] < s.need[idx]);
        if (i !== undefined) note('💡 Не хватает: ' + NAMES[i].toLowerCase());
        else if (s.jobs < s.pop * .7) note('💡 Мало рабочих мест — строй коммерцию и промзону');
    }
    updateSimBar();
}
window.__mcOnNewDay = runAddonDailyEvents;

setInterval(() => {
    tint();
    drawHeat();
    drawMini();
}, 250);
setInterval(() => {
    demand();
    drawFx();
}, 60);
})();
