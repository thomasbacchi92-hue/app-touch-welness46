/* Mobile_Agenda.js - Drag & Drop Avanzato (Zoom, Autoscroll, Scudo Globale) */

let mRowHeight = 75; 
let tTimer = null, isDrag = false, jDrag = false, dAppId = null, dEl = null, oX = 0, oY = 0;
let lastDropTarget = null;
let scrollInt = null;

// Variabili per Motore di Zoom
let startCab = null;
let hoverCab = null;
let isZoomedOut = false;
let zoomOutTimer = null;
let zoomInTimer = null;

// ==================== INIZIALIZZAZIONE UI E PROTEZIONI GLOBALI ====================
document.addEventListener('DOMContentLoaded', () => {
    const grid = document.getElementById("agendaGrid");
    if(grid) {
        grid.style.webkitUserSelect = "none";
        grid.style.userSelect = "none";
        grid.style.webkitTouchCallout = "none";
        grid.style.transition = "transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)";
        grid.style.transformOrigin = "top left";
        grid.oncontextmenu = (e) => { e.preventDefault(); return false; };
    }

    // Iniezione degli spazi laterali per i "corridoi" di trascinamento e blocchi selezione
    const style = document.createElement('style');
    style.innerHTML = `
        .colonna { margin: 0 15px !important; min-width: 280px; }
        body.is-dragging { -webkit-user-select: none !important; user-select: none !important; -webkit-touch-callout: none !important; }
        .drag-patina { position: fixed; inset: 0; z-index: 9998; touch-action: none; background: transparent; }
    `;
    document.head.appendChild(style);

    m_injectTopButtons();
    m_injectSearchModal();
});

function m_injectTopButtons() {
    const dateCtrl = document.querySelector('.date-controls') || document.body;
    const btnContainer = document.createElement('div');
    btnContainer.style.cssText = "display:flex; justify-content:center; gap:10px; padding:10px; background:#fff; border-bottom:1px solid var(--border-line);";
    
    btnContainer.innerHTML = `
        <button onclick="m_openSearchEngine(false)" style="flex:1; padding:12px; border-radius:8px; border:2px solid var(--accent); background:var(--bg-panel); color:var(--accent); font-weight:900; font-size:12px; display:flex; align-items:center; justify-content:center; gap:5px; cursor:pointer;">
            <i class="material-icons-round" style="font-size:18px;">search</i> TROVA POSTO
        </button>
        <button onclick="m_openForm(null, '', 1, '10:00')" style="flex:1; padding:12px; border-radius:8px; border:none; background:var(--accent); color:#fff; font-weight:900; font-size:12px; display:flex; align-items:center; justify-content:center; gap:5px; cursor:pointer;">
            <i class="material-icons-round" style="font-size:18px;">add</i> NUOVO APP.
        </button>
    `;
    
    if(dateCtrl !== document.body) {
        dateCtrl.parentNode.insertBefore(btnContainer, dateCtrl.nextSibling);
    } else {
        document.body.prepend(btnContainer);
    }
}

// ==================== MOTORE DI RICERCA & SPOSTAMENTO RAPIDO ====================
function m_injectSearchModal() {
    const modal = document.createElement('div');
    modal.id = "searchEngineModal";
    modal.style.cssText = "display:none; position:fixed; inset:0; background:rgba(0,0,0,0.8); z-index:10000; flex-direction:column; justify-content:flex-end;";
    
    const today = new Date().toISOString().split('T')[0];

    modal.innerHTML = `
        <div style="background:#fff; width:100%; height:85vh; border-radius:20px 20px 0 0; display:flex; flex-direction:column; overflow:hidden;">
            <div style="padding:15px; border-bottom:1px solid #eee; display:flex; justify-content:space-between; align-items:center;">
                <h3 style="margin:0; font-size:16px; color:var(--accent);" id="searchModalTitle"><i class="material-icons-round" style="vertical-align:middle;">radar</i> Trova Disponibilità</h3>
                <i class="material-icons-round" style="font-size:24px; color:#999; cursor:pointer;" onclick="document.getElementById('searchEngineModal').style.display='none'">close</i>
            </div>
            
            <div style="padding:15px; overflow-y:auto; flex:1; background:#f8fafc;" id="searchFormArea">
                <div id="searchSimpleDateBox" style="margin-bottom:15px;">
                    <label style="font-size:11px; font-weight:bold; color:#666;">DATA RICERCA</label>
                    <input type="date" id="searchDate" value="${today}" style="width:100%; padding:12px; border:1px solid #ccc; border-radius:8px; margin-top:5px; font-size:14px;">
                </div>

                <div style="margin-bottom:15px; text-align:right;">
                    <span onclick="m_toggleAdvancedSearch()" style="font-size:11px; font-weight:bold; color:var(--accent); text-decoration:underline; cursor:pointer;">+ Filtri Avanzati (Data da/a)</span>
                </div>

                <div id="searchAdvancedDateBox" style="display:none; margin-bottom:15px; gap:10px;">
                    <div style="flex:1;">
                        <label style="font-size:11px; font-weight:bold; color:#666;">DA DATA</label>
                        <input type="date" id="searchDateFrom" value="${today}" style="width:100%; padding:12px; border:1px solid #ccc; border-radius:8px; margin-top:5px; font-size:14px;">
                    </div>
                    <div style="flex:1;">
                        <label style="font-size:11px; font-weight:bold; color:#666;">A DATA</label>
                        <input type="date" id="searchDateTo" value="${today}" style="width:100%; padding:12px; border:1px solid #ccc; border-radius:8px; margin-top:5px; font-size:14px;">
                    </div>
                </div>

                <div style="margin-bottom:15px;">
                    <label style="font-size:11px; font-weight:bold; color:#666;">DURATA TRATTAMENTO (MINUTI)</label>
                    <select id="searchDur" style="width:100%; padding:12px; border:1px solid #ccc; border-radius:8px; margin-top:5px; font-size:14px; background:#fff;">
                        <option value="15">15 Minuti</option>
                        <option value="30" selected>30 Minuti</option>
                        <option value="45">45 Minuti</option>
                        <option value="50">50 Minuti</option>
                        <option value="60">60 Minuti</option>
                        <option value="80">80 Minuti</option>
                        <option value="90">90 Minuti</option>
                        <option value="120">120 Minuti</option>
                    </select>
                </div>

                <div style="display:flex; gap:10px; margin-bottom:15px;">
                    <div style="flex:1;">
                        <label style="font-size:11px; font-weight:bold; color:#666;">SESSO OPERATORE</label>
                        <select id="searchGender" style="width:100%; padding:12px; border:1px solid #ccc; border-radius:8px; margin-top:5px; font-size:13px; background:#fff;">
                            <option value="ALL">Indifferente</option>
                            <option value="M">Solo Maschile</option>
                            <option value="F">Solo Femminile</option>
                        </select>
                    </div>
                </div>

                <div style="margin-bottom:20px; display:flex; align-items:center; gap:10px; background:#fff; padding:12px; border-radius:8px; border:1px solid #e2e8f0;">
                    <input type="checkbox" id="searchOmitCleaning" style="width:20px; height:20px;">
                    <label for="searchOmitCleaning" style="font-size:13px; font-weight:bold; color:#333;">Ometti tempi di pulizia (Ignora i +10 min)</label>
                </div>

                <button onclick="m_executeSearch()" style="width:100%; padding:15px; border-radius:8px; background:var(--accent); color:#fff; border:none; font-weight:900; font-size:14px; cursor:pointer;">
                    CERCA DISPONIBILITÀ
                </button>

                <div id="searchResultsArea" style="margin-top:20px; display:none;">
                    <h4 style="margin:0 0 10px 0; font-size:13px; color:#666;">RISULTATI TROVATI:</h4>
                    <div id="searchResultsList" style="display:flex; flex-direction:column; gap:8px;"></div>
                </div>
            </div>

            <div id="searchFinalActions" style="display:none; padding:15px; border-top:1px solid #eee; background:#fff; gap:10px;">
                <button onclick="document.getElementById('searchEngineModal').style.display='none'" style="flex:1; padding:14px; border-radius:8px; background:#e2e8f0; color:#000; border:none; font-weight:900;">ANNULLA</button>
                <button onclick="m_confirmSearchSelection()" id="btnConfirmSearch" style="flex:2; padding:14px; border-radius:8px; background:var(--green, #15803d); color:#fff; border:none; font-weight:900;" disabled>CONFERMA</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function m_openSearchEngine(isQuickMove = false) {
    if (isQuickMove) {
        const currentIdEl = document.getElementById("fId");
        window.searchContextAppId = currentIdEl ? currentIdEl.value : null;
        document.getElementById("searchModalTitle").innerHTML = `<i class="material-icons-round" style="vertical-align:middle; color:var(--gold);">event_note</i> Spostamento Rapido`;
    } else {
        window.searchContextAppId = null;
        document.getElementById("searchModalTitle").innerHTML = `<i class="material-icons-round" style="vertical-align:middle;">radar</i> Trova Disponibilità`;
    }

    document.getElementById('searchEngineModal').style.display = 'flex';
    document.getElementById('searchResultsArea').style.display = 'none';
    document.getElementById('searchFinalActions').style.display = 'none';
    window.selectedSearchResult = null;
}

let isAdvancedSearch = false;
function m_toggleAdvancedSearch() {
    isAdvancedSearch = !isAdvancedSearch;
    document.getElementById('searchSimpleDateBox').style.display = isAdvancedSearch ? 'none' : 'block';
    document.getElementById('searchAdvancedDateBox').style.display = isAdvancedSearch ? 'flex' : 'none';
}

function m_executeSearch() {
    const listUI = document.getElementById('searchResultsList');
    listUI.innerHTML = "<div style='text-align:center; padding:20px; color:#999;'>Ricerca in corso...</div>";
    document.getElementById('searchResultsArea').style.display = 'block';
    document.getElementById('searchFinalActions').style.display = 'none';
    window.selectedSearchResult = null;

    setTimeout(() => {
        const dur = parseInt(document.getElementById('searchDur').value) || 30;
        const omitCleaning = document.getElementById('searchOmitCleaning').checked;
        const requiredTime = omitCleaning ? dur : dur + 10;
        const nCabine = (db.settings && db.settings.cabine) ? parseInt(db.settings.cabine) : 5;

        let datesToCheck = [];
        if(isAdvancedSearch) {
            let start = new Date(document.getElementById('searchDateFrom').value);
            let end = new Date(document.getElementById('searchDateTo').value);
            while(start <= end && datesToCheck.length < 30) {
                datesToCheck.push(start.toISOString().split('T')[0]);
                start.setDate(start.getDate() + 1);
            }
        } else {
            datesToCheck.push(document.getElementById('searchDate').value);
        }

        let results = [];
        let count = 0;

        datesToCheck.forEach(dStr => {
            if(count >= 20) return; 
            let dayApps = normalizeFbArray(db.app[dStr]);
            let dayReqs = normalizeFbArray(db.requests[dStr]);
            let combined = [...dayApps, ...dayReqs.filter(r => r.status === 'pending')];

            for(let c = 1; c <= nCabine; c++) {
                for(let m = 9*60; m <= 20*60; m += 15) {
                    if(count >= 20) break;
                    
                    const slotStart = m;
                    const slotEnd = m + requiredTime;

                    let isCollision = combined.some(a => {
                        if(window.searchContextAppId && String(a.id) === String(window.searchContextAppId)) return false;
                        if(parseInt(a.cab) !== c) return false;
                        const aStart = tToM(a.ora);
                        const aEnd = aStart + (parseInt(a.dur) || 30);
                        return (slotStart < aEnd && slotEnd > aStart);
                    });

                    let genderOk = true; 

                    if(!isCollision && genderOk) {
                        results.push({ date: dStr, cab: c, time: mToT(m), dur: dur, omit: omitCleaning });
                        count++;
                        m += (requiredTime - 15); 
                    }
                }
            }
        });

        if(results.length === 0) {
            listUI.innerHTML = "<div style='text-align:center; padding:20px; color:#b91c1c; font-weight:bold;'>Nessun posto trovato.</div>";
        } else {
            listUI.innerHTML = results.map((r, idx) => {
                const dateObj = new Date(r.date);
                const dateStr = dateObj.toLocaleDateString('it-IT', { weekday: 'short', day: '2-digit', month: 'long' });
                const cleanTag = r.omit ? `<span style="background:#fef08a; color:#854d0e; padding:2px 6px; border-radius:4px; font-size:9px;">Senza Pulizia</span>` : '';
                
                return `
                <div class="search-res-item" id="sr_${idx}" onclick="m_selectSearchResult(${idx}, '${r.date}', '${r.time}', ${r.cab}, ${r.dur})" style="background:#fff; border:2px solid #e2e8f0; border-radius:8px; padding:12px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">
                    <div>
                        <div style="font-size:14px; font-weight:900; color:#0f172a; text-transform:uppercase;">${dateStr} - ORE ${r.time}</div>
                        <div style="font-size:11px; color:#64748b; margin-top:4px;">Cabina ${r.cab} • ${r.dur} min ${cleanTag}</div>
                    </div>
                    <i class="material-icons-round check-icon" style="color:var(--green, #15803d); opacity:0;">check_circle</i>
                </div>`;
            }).join('');
            document.getElementById('searchFinalActions').style.display = 'flex';
        }
    }, 150);
}

function m_selectSearchResult(idx, date, time, cab, dur) {
    document.querySelectorAll('.search-res-item').forEach(el => {
        el.style.borderColor = '#e2e8f0'; el.style.background = '#fff';
        el.querySelector('.check-icon').style.opacity = '0';
    });
    const selected = document.getElementById('sr_' + idx);
    selected.style.borderColor = 'var(--green, #15803d)';
    selected.style.background = '#f0fdf4';
    selected.querySelector('.check-icon').style.opacity = '1';

    window.selectedSearchResult = { date, time, cab, dur };
    document.getElementById('btnConfirmSearch').disabled = false;
}

function m_confirmSearchSelection() {
    if(!window.selectedSearchResult) return;
    const res = window.selectedSearchResult;
    
    document.getElementById('searchEngineModal').style.display = 'none';
    
    const p = document.getElementById("mainDate");
    if(p) { p.value = res.date; m_renderAll(); }

    setTimeout(() => {
        if (window.searchContextAppId) {
            const fDate = document.getElementById("fDate");
            const fOra = document.getElementById("fOra");
            const fCab = document.getElementById("fCab");
            
            if(fDate) fDate.value = res.date;
            if(fOra) fOra.value = res.time;
            if(fCab) fCab.value = res.cab;
            
            document.getElementById("appFormSheet").classList.add("active");
            if(typeof showToast === 'function') showToast("Orario aggiornato! Clicca SALVA per confermare.");
            
        } else {
            m_openForm(null, '', res.cab, res.time);
            setTimeout(() => {
                const durInput = document.getElementById("fDur");
                if(durInput) durInput.value = res.dur;
                if(typeof m_renderServiceBox === 'function') m_renderServiceBox();
            }, 100);
        }
    }, 300);
}


// ==================== RENDERING AGENDA E LOGICA BASE ====================
function m_changeDate(offset) {
    const p = document.getElementById("mainDate");
    if(!p) return;
    const d = new Date(p.value); d.setDate(d.getDate() + offset);
    p.value = d.toISOString().split('T')[0]; m_renderAll();
}
function tToM(t) { if(!t) return 0; const p = String(t).split(':'); return (parseInt(p[0])||0)*60 + (parseInt(p[1])||0); }
function mToT(m) { return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`; }

function m_renderAgenda() {
    const grid = document.getElementById("agendaGrid");
    const d = document.getElementById("mainDate").value; 
    if(!grid || !db) return;
    const nCabine = (db.settings && db.settings.cabine) ? parseInt(db.settings.cabine) : 2;
    
    let dayApps = normalizeFbArray(db.app[d]);
    let dayReqs = normalizeFbArray(db.requests[d]);

    let h = "";
    for(let c = 1; c <= nCabine; c++) {
        h += `<div class="colonna" data-cab-index="${c}"><div class="col-head">CABINA ${c}</div>`;
        for(let i=10*60; i<=20*60; i+=15) {
            const s = mToT(i); const sMin = i;
            const startApp = dayApps.find(x => { const xM = tToM(x.ora); return parseInt(x.cab) === c && xM >= sMin && xM < (sMin + 15); });
            const busyApp = dayApps.find(x => { const start = tToM(x.ora); return parseInt(x.cab) === c && sMin >= start && sMin < start + (parseInt(x.dur) || 30) && !startApp; });
            const shadowApp = dayApps.find(x => { const aStart = tToM(x.ora); const aEnd = aStart + (parseInt(x.dur) || 30); return parseInt(x.cab) === c && sMin >= aEnd && sMin < (aEnd + 10); });
            const startReq = dayReqs.find(x => { if(x.status !== 'pending') return false; const xM = tToM(x.ora); return parseInt(x.cab) === c && xM >= sMin && xM < (sMin + 15); });
            const busyReq = dayReqs.find(x => { if(x.status !== 'pending') return false; const start = tToM(x.ora); return parseInt(x.cab) === c && sMin >= start && sMin < start + (parseInt(x.dur) || 30) && !startReq; });

            if(startApp) {
                const isEseg = startApp.eseguito ? "eseguito-style" : "";
                const slotsCount = Math.ceil((parseInt(startApp.dur) || 30) / 15);
                const hCss = `height: calc(${slotsCount * 100}% + ${slotsCount - 1}px - 6px); top: 3px;`;
                
                h += `<div class="time-row"><div class="time-lbl">${s}</div>
                      <div class="slot" data-ora="${s}" data-cab="${c}">
                        <div class="app-base ${isEseg}" style="${hCss}" 
                             ontouchstart="m_touchStart(event, '${startApp.id}')" 
                             ontouchmove="m_touchMove(event)" ontouchend="m_touchEnd(event)" ontouchcancel="m_touchEnd(event)"
                             onclick="m_openForm(event, '${startApp.id}')">
                            <div class="app-info-col" style="pointer-events:none;">
                                <b>Cam ${startApp.cam || '?'} - ${startApp.cog || 'N.D.'}</b>
                                <span style="font-size:11px; opacity:0.9; margin-top:2px; display:block;"><i class="material-icons-round" style="font-size:11px; vertical-align:middle;">person</i> ${startApp.op || 'Nessun Op.'}</span>
                                <span style="font-size:10px; opacity:0.8; margin-top:1px; display:block;">${startApp.serv || '-'} (${startApp.dur||30}m)</span>
                            </div>
                        </div>
                      </div></div>`;
            } else if(busyApp) {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot" data-ora="${s}" data-cab="${c}"><div class="app-busy" data-id="${busyApp.id}" onclick="m_openForm(event, '${busyApp.id}')"></div></div></div>`;
            } else if(shadowApp && !startReq && !busyReq) {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot shadow-block" data-ora="${s}" data-cab="${c}" onclick="m_openForm(event, '', ${c}, '${s}')"><i class="material-icons-round" style="font-size:12px; margin-right:4px;">cleaning_services</i> 10m</div></div>`;
            } else if(startReq) {
                const slotsCount = Math.ceil((parseInt(startReq.dur) || 30) / 15);
                const hCss = `height: calc(${slotsCount * 100}% + ${slotsCount - 1}px - 6px); top: 3px;`;
                h += `<div class="time-row"><div class="time-lbl">${s}</div>
                      <div class="slot" data-ora="${s}" data-cab="${c}">
                        <div class="app-base req-style" style="${hCss}" onclick="m_openRequest(event, '${startReq.id}')">
                            <div class="app-info-col" style="pointer-events:none;">
                                <b><i class="material-icons-round" style="font-size:12px">notifications_active</i> RICHIESTA SPA</b>
                                <span style="font-size:10px; opacity:0.9;">Cam ${startReq.cam || '?'} - ${startReq.serv || '-'}</span>
                            </div>
                        </div>
                      </div></div>`;
            } else if(busyReq) {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot" data-ora="${s}" data-cab="${c}"><div class="app-busy req-busy" onclick="m_openRequest(event, '${busyReq.id}')"></div></div></div>`;
            } else {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot" data-ora="${s}" data-cab="${c}" onclick="m_openForm(event, '', ${c}, '${s}')"></div></div>`;
            }
        }
        h += `</div>`;
    }
    grid.innerHTML = h;
}


// ==================== MOTORE DRAG & DROP: ZOOM 4 FASI E AUTOSCROLL ====================
function m_touchStart(e, appId) {
    if(e.touches.length !== 1) return;
    const touch = e.touches[0]; const target = e.currentTarget;
    
    dAppId = appId; isDrag = false; oX = 28; oY = 28;
    isZoomedOut = false;
    startCab = target.closest('.colonna').getAttribute('data-cab-index');
    hoverCab = startCab;

    tTimer = setTimeout(() => {
        isDrag = true; 
        document.body.classList.add('is-dragging'); // Scudo totale copia-incolla
        
        // Patina per bloccare tocchi accidentali sotto al drag
        let patina = document.createElement('div');
        patina.id = "dragPatinaOverlay"; patina.className = "drag-patina";
        document.body.appendChild(patina);

        // CREAZIONE QUADRATINO BLU
        dEl = target.cloneNode(true);
        dEl.style.position = 'fixed'; dEl.style.zIndex = '9999'; dEl.style.opacity = '1'; 
        dEl.style.width = '56px'; dEl.style.height = '56px'; 
        dEl.style.borderRadius = '14px'; dEl.style.pointerEvents = 'none'; 
        dEl.style.boxShadow = '0 10px 25px rgba(0,0,0,0.6)';
        dEl.style.backgroundColor = 'var(--accent)';
        dEl.style.display = 'flex'; dEl.style.alignItems = 'center'; dEl.style.justifyContent = 'center';
        dEl.innerHTML = '<i class="material-icons-round" style="color:#0f172a; font-size:32px;">touch_app</i>';

        document.body.appendChild(dEl);
        dEl.style.left = (touch.clientX - oX) + 'px'; dEl.style.top = (touch.clientY - oY) + 'px';
        
        if(navigator.vibrate) navigator.vibrate(50);
        
        target.classList.add('is-ghost');
        target.style.opacity = "0.01";
        target.style.pointerEvents = "none"; 
    }, 200); 
}

function doZoomOut() {
    const grid = document.getElementById("agendaGrid");
    if(grid) { grid.style.transform = "scale(0.55)"; isZoomedOut = true; }
}

function doZoomIn(colElement, cabIndex) {
    const grid = document.getElementById("agendaGrid");
    if(grid && colElement) {
        grid.style.transform = "scale(1)";
        isZoomedOut = false;
        startCab = cabIndex; // Aggiorna la cabina base
        colElement.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        if(navigator.vibrate) navigator.vibrate(20);
    }
}

function m_touchMove(e) { 
    if(!isDrag) { clearTimeout(tTimer); return; } 
    e.preventDefault(); 
    const touch = e.touches[0]; 
    if(dEl) { 
        dEl.style.left = (touch.clientX - oX) + 'px'; 
        dEl.style.top = (touch.clientY - oY) + 'px'; 
        
        // AUTOSCROLL VERTICALE (Attivo sia da zoomato che da normale se al limite)
        const y = touch.clientY;
        const h = window.innerHeight;
        clearInterval(scrollInt);
        
        if (y < 60) {
            scrollInt = setInterval(() => window.scrollBy(0, -15), 20); // Velocità media
        } else if (y > h - 60) {
            scrollInt = setInterval(() => window.scrollBy(0, 15), 20);
        }

        // RILEVAMENTO POSIZIONE
        // Nascondiamo momentaneamente la patina e il fantasma per far leggere l'elemento sotto
        dEl.style.display = 'none';
        let patina = document.getElementById("dragPatinaOverlay");
        if(patina) patina.style.display = 'none';

        const dropTarget = document.elementFromPoint(touch.clientX, touch.clientY);
        
        if(patina) patina.style.display = 'block';
        dEl.style.display = 'flex';

        const slot = dropTarget ? dropTarget.closest('.slot') : null;
        const col = dropTarget ? dropTarget.closest('.colonna') : null;
        const currentCab = col ? col.getAttribute('data-cab-index') : null;

        // LOGICA ZOOM 4 FASI
        if (!isZoomedOut) {
            // Stato 1: Normale. Se esci dalla cabina, innesca lo Zoom-Out (300ms delay)
            if (currentCab && currentCab !== startCab) {
                if (!zoomOutTimer) {
                    zoomOutTimer = setTimeout(() => { doZoomOut(); }, 300);
                }
            } else {
                // Rientrato o rimasto nella cabina corretta, cancella l'innesco
                clearTimeout(zoomOutTimer); zoomOutTimer = null;
            }
            
            // Illuminazione Slot (solo se non siamo zoomati)
            if(lastDropTarget && lastDropTarget !== slot) { lastDropTarget.classList.remove('drag-over'); }
            if(slot && slot.hasAttribute('data-ora')) { 
                const busyEl = slot.querySelector('.app-busy');
                if(!busyEl || busyEl.getAttribute('data-id') === String(dAppId)) {
                    slot.classList.add('drag-over'); 
                    lastDropTarget = slot; 
                }
            }
        } else {
            // Stato 2: Zoomato. Rimuovi evidenziatori. 
            if(lastDropTarget) { lastDropTarget.classList.remove('drag-over'); lastDropTarget = null; }

            // Stato 3: Puntamento Cabina. Se ti fermi 1 secondo, Zoom-In.
            if (currentCab) {
                if (hoverCab !== currentCab) {
                    hoverCab = currentCab;
                    clearTimeout(zoomInTimer);
                    zoomInTimer = setTimeout(() => { doZoomIn(col, currentCab); }, 1000);
                }
            } else {
                clearTimeout(zoomInTimer); hoverCab = null;
            }
        }
    } 
}

function m_touchEnd(e) {
    clearTimeout(tTimer); 
    clearTimeout(zoomOutTimer);
    clearTimeout(zoomInTimer);
    clearInterval(scrollInt); 
    
    document.body.classList.remove('is-dragging');
    let patina = document.getElementById("dragPatinaOverlay");
    if(patina) patina.remove();

    const grid = document.getElementById("agendaGrid");
    if(grid) grid.style.transform = "scale(1)";

    document.querySelectorAll('.app-base.is-ghost').forEach(el => {
        el.classList.remove('is-ghost'); el.style.opacity = "1"; el.style.pointerEvents = "auto";
    });

    if(!isDrag) { dAppId = null; return; }
    isDrag = false; 

    // Se stiamo rilasciando in modalità Zoom-Out, annulla lo spostamento.
    if (isZoomedOut) {
        if(dEl) { dEl.remove(); dEl = null; }
        if(lastDropTarget) { lastDropTarget.classList.remove('drag-over'); lastDropTarget = null; }
        dAppId = null; isZoomedOut = false;
        showToast("Spostamento annullato.");
        return;
    }
    isZoomedOut = false;

    // Rilascio Corretto (Stato 4)
    let dropTarget = null;
    const touch = e.changedTouches ? e.changedTouches[0] : null; 
    if(dEl && touch) {
        dEl.style.display = 'none'; 
        dropTarget = document.elementFromPoint(touch.clientX, touch.clientY); 
        dEl.remove(); dEl = null;
    }

    if(lastDropTarget) { lastDropTarget.classList.remove('drag-over'); lastDropTarget = null; }
    
    if(dropTarget) {
        const slot = dropTarget.closest('.slot');
        if(slot && slot.hasAttribute('data-ora')) {
            const busyEl = slot.querySelector('.app-busy');
            if(!busyEl || busyEl.getAttribute('data-id') === String(dAppId)) {
                m_moveApp(dAppId, slot.getAttribute('data-ora'), slot.getAttribute('data-cab'));
            }
        }
    }
    dAppId = null;
}

function m_moveApp(appId, newOra, newCab) {
    const d = document.getElementById("mainDate").value; 
    let apps = normalizeFbArray(db.app[d]);
    const idx = apps.findIndex(x => String(x.id) === String(appId));
    if(idx > -1) {
        const startMin = tToM(newOra); const appDur = parseInt(apps[idx].dur) || 30; const endMin = startMin + appDur;
        const currentSId = typeof sId !== 'undefined' ? sId : localStorage.getItem("tw_structure_id");

        let hardColl = apps.some(a => { 
            if(String(a.id) === String(appId) || parseInt(a.cab) !== parseInt(newCab)) return false; 
            const aStart = tToM(a.ora); 
            return (startMin < aStart + (parseInt(a.dur)||30) && endMin > aStart); 
        });
        if(hardColl) return showToast("Orario Occupato!");
        
        let cleaningColl = apps.some(a => { 
            if(String(a.id) === String(appId) || parseInt(a.cab) !== parseInt(newCab)) return false; 
            const aEnd = tToM(a.ora) + (parseInt(a.dur)||30); 
            return (startMin >= aEnd && startMin < aEnd + 10); 
        });

        const executeMove = () => {
            apps[idx].ora = newOra; apps[idx].cab = parseInt(newCab);
            firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + currentSId + '/app').child(d).set(apps).then(() => {
                showToast("Spostato!"); m_renderAll();
            }).catch(e => {
                showToast("Errore di rete nello spostamento"); console.error(e);
            });
        };

        if(cleaningColl) m_showElegantConfirm("Pausa Pulizia", "L'orario rientra nei 10 minuti di pulizia. Vuoi forzare?", () => executeMove());
        else executeMove();
    }
}


// ==================== FORM E GESTIONE PRIVACY ====================
function m_updatePrivacyUI(isSigned, hasDocs = false) {
    const ind = document.getElementById("privacyIndicator");
    const inp = document.getElementById("fPrivacy");
    if(ind && inp) {
        inp.value = isSigned ? "true" : "false";
        ind.style.background = (isSigned || hasDocs) ? "var(--green)" : "var(--red)";
        ind.style.boxShadow = (isSigned || hasDocs) ? "0 0 8px var(--green)" : "0 0 8px var(--red)";
        
        ind.onclick = (e) => {
            if (hasDocs || isSigned) m_viewPrivacyDoc();
            else m_openPrivacySignature(e);
        };

        if(hasDocs || isSigned) { ind.style.cursor = "pointer"; ind.title = "Clicca per visualizzare il PDF firmato"; } 
        else { ind.style.cursor = "pointer"; ind.title = "Clicca per far firmare il cliente"; }
    }
}

function m_viewPrivacyDoc() {
    const nome = document.getElementById("fCog").value.trim();
    if(!nome) return showToast("Nessun cliente inserito.");
    
    let cust = globalCustomersList.find(c => c.nome && String(c.nome).toLowerCase() === String(nome).toLowerCase());
    if(cust && cust.docs) {
        const docsArr = Object.values(cust.docs);
        if(docsArr.length > 0) {
            const docLink = docsArr[docsArr.length-1].link;
            if (docLink && docLink !== "#") {
                window.open(docLink, '_blank');
            } else {
                showToast("PDF in elaborazione. Riprova tra 30 secondi.");
            }
            return;
        }
    }
    showToast("Nessun documento firmato trovato per questo cliente.");
}

function m_openPrivacySignature(e) {
    e.preventDefault();
    const nome = document.getElementById("fCog").value.trim();
    if(!nome) return showToast("Inserisci prima il Nome del Cliente per poterlo far firmare!");
    window.open(`Mobile_Firma.html?cliente=${encodeURIComponent(nome)}`, '_blank');
}

function m_handleCustomerSearch(val) {
    const sug = document.getElementById("customerSuggestions");
    if(!val || String(val).length < 3) { sug.style.display = 'none'; return; }
    
    const query = String(val).toLowerCase();
    const matches = globalCustomersList.filter(c => c.nome && String(c.nome).toLowerCase().includes(query));
    
    if(matches.length > 0) {
        sug.innerHTML = matches.map(c => {
            let hasDocs = (c.docs && Object.keys(c.docs).length > 0);
            return `<div style="padding:12px; border-bottom:1px solid var(--border-line); color:var(--text-main); cursor:pointer;" onclick="m_selectCustomer('${(c.nome||'').replace(/'/g,"\\\\'")}', '${c.tel||''}', '${(c.patologie||'').replace(/'/g,"\\\\'")}', ${c.privacy||false}, ${hasDocs}, '${c.cam||''}')"><b>${c.nome}</b> <span style="font-size:10px; color:var(--text-muted); float:right;">${c.tel||''}</span></div>`;
        }).join('');
        sug.style.display = 'block';
    } else { sug.style.display = 'none'; }
}

function m_selectCustomer(nome, tel, pat, priv, hasDocs, cam) {
    document.getElementById("fCog").value = nome || ""; document.getElementById("fTel").value = tel || "";
    document.getElementById("fPatologie").value = pat || ""; document.getElementById("fCam").value = cam || "";
    m_updatePrivacyUI(priv === true || priv === 'true', hasDocs);
    document.getElementById("customerSuggestions").style.display = 'none';
}

function m_openForm(e, id = '', cab = 1, ora = "10:00") {
    try {
        if(e) e.stopPropagation(); 
        if(typeof jDrag !== 'undefined' && jDrag) return;
        
        const sel = document.getElementById("fOp"); 
        if(sel) {
            sel.innerHTML = '<option value="">-- Operatore --</option>';
            let rawStaff = db.staff || [];
            let staffArr = Array.isArray(rawStaff) ? rawStaff : Object.values(rawStaff);
            
            // OPERATORI ATTIVI
            staffArr.filter(s => s && s.nome && String(s.nome).trim() !== '' && s.deleted !== true && s.attivo !== false && s.cestinato !== true)
            .forEach(s => { 
                sel.innerHTML += `<option value="${s.nome}">${s.nome}</option>`; 
            });
        }
        document.getElementById("customerSuggestions").style.display = 'none';

        // Pulizia eventuale bottone rapido precedente
        let oldQuickBtn = document.getElementById('btnSpostamentoRapido');
        if (oldQuickBtn) oldQuickBtn.remove();

        if(id) {
            let targetApp = null; let tDate = null;
            Object.keys(db.app || {}).forEach(d => {
                let arr = normalizeFbArray(db.app[d]);
                let found = arr.find(x => String(x.id) === String(id)); if(found) { targetApp = found; tDate = d; }
            });
            if(!targetApp) return;
            document.getElementById("formTitle").innerText = "Modifica Appuntamento"; document.getElementById("formTitle").style.color = "var(--gold)";
            document.getElementById("fId").value = id; document.getElementById("fDate").value = tDate; document.getElementById("fOldDate").value = tDate;
            if(document.getElementById("fReqId")) document.getElementById("fReqId").value = ""; 
            document.getElementById("fOra").value = targetApp.ora; document.getElementById("fCab").value = targetApp.cab;
            document.getElementById("fCam").value = targetApp.cam || ""; document.getElementById("fTel").value = targetApp.tel || "";
            document.getElementById("fCog").value = targetApp.cog || ""; document.getElementById("fOp").value = targetApp.op || "";
            document.getElementById("fNote").value = targetApp.note || ""; document.getElementById("fEseguito").checked = targetApp.eseguito || false;
            document.getElementById("fPatologie").value = targetApp.patologie || ""; document.getElementById("fServ").value = targetApp.serv || ""; document.getElementById("fDur").value = targetApp.dur || 30; document.getElementById("fPrice").value = targetApp.price || 0;
            
            let hasDocs = false;
            let c = globalCustomersList.find(x => x.nome && x.nome.toLowerCase() === (targetApp.cog||'').toLowerCase());
            if(c && c.docs && Object.keys(c.docs).length > 0) hasDocs = true;
            m_updatePrivacyUI(targetApp.privacy || false, hasDocs);
            
            document.getElementById("eseguitoSwitchBox").style.display = "flex"; document.getElementById("btnSaveAppStandard").style.display = "flex"; 
            if(document.getElementById("editActionButtons")) document.getElementById("editActionButtons").style.display = "flex";
            if(document.getElementById("reqActionButtons")) document.getElementById("reqActionButtons").style.display = "none";

            // Iniezione del Tasto Spostamento Rapido ESATTAMENTE sotto Elimina
            setTimeout(() => {
                let delBtn = document.querySelector('button[onclick*="m_delApp"]');
                if (delBtn && delBtn.parentNode) {
                    let spostaBtn = document.createElement('button');
                    spostaBtn.id = 'btnSpostamentoRapido';
                    spostaBtn.className = delBtn.className; 
                    spostaBtn.style.cssText = delBtn.style.cssText; 
                    spostaBtn.style.background = 'var(--accent)'; 
                    spostaBtn.style.marginTop = '10px';
                    spostaBtn.innerHTML = '<i class="material-icons-round" style="vertical-align:middle; margin-right:5px;">open_with</i> SPOSTAMENTO RAPIDO';
                    spostaBtn.onclick = (e) => { e.preventDefault(); m_openSearchEngine(true); };
                    delBtn.parentNode.insertBefore(spostaBtn, delBtn.nextSibling);
                }
            }, 100);

        } else {
            document.getElementById("formTitle").innerText = "Nuovo Appuntamento"; document.getElementById("formTitle").style.color = "var(--gold)";
            document.getElementById("fId").value = ""; if(document.getElementById("fReqId")) document.getElementById("fReqId").value = "";
            let cd = document.getElementById("mainDate") ? document.getElementById("mainDate").value : new Date().toISOString().split('T')[0];
            document.getElementById("fDate").value = cd; document.getElementById("fOldDate").value = cd;
            document.getElementById("fOra").value = ora; document.getElementById("fCab").value = cab;
            ['fCam','fTel','fCog','fOp','fNote','fServ','fPatologie'].forEach(x => { const el = document.getElementById(x); if(el) el.value=""; });
            document.getElementById("fDur").value = "30"; document.getElementById("fPrice").value = "0";
            document.getElementById("fEseguito").checked = false; 
            
            m_updatePrivacyUI(false, false);
            
            document.getElementById("eseguitoSwitchBox").style.display = "flex"; document.getElementById("btnSaveAppStandard").style.display = "flex"; 
            if(document.getElementById("editActionButtons")) document.getElementById("editActionButtons").style.display = "none"; 
            if(document.getElementById("reqActionButtons")) document.getElementById("reqActionButtons").style.display = "none";
        }
        
        m_renderServiceBox(); 
        document.getElementById("appFormSheet").classList.add("active");
    } catch(err) { console.error(err); showToast("Errore caricamento dati"); }
}

function m_saveApp() {
    try {
        const id = document.getElementById("fId").value; const date = document.getElementById("fDate").value; const oldDate = document.getElementById("fOldDate").value;
        if(!date || !document.getElementById("fServ").value) return showToast("Mancano dati obbligatori");
        
        const currentSId = typeof sId !== 'undefined' ? sId : localStorage.getItem("tw_structure_id");
        if (!currentSId) return showToast("Errore critico: ID Struttura mancante.");

        const startMin = tToM(document.getElementById("fOra").value);
        let appsCheck = normalizeFbArray(db.app[date]);
        
        let cleaningColl = appsCheck.some(a => { 
            if(String(a.id) === String(id) || parseInt(a.cab) !== parseInt(document.getElementById("fCab").value)) return false; 
            const aEnd = tToM(a.ora) + (parseInt(a.dur)||30); 
            return (startMin >= aEnd && startMin < aEnd + 10); 
        });

        const executeSave = () => {
            const nomeCliente = document.getElementById("fCog").value.trim();
            let privEl = document.getElementById("fPrivacy");
            const privacyChecked = privEl ? (privEl.value === 'true') : false;
            
            if(nomeCliente && typeof globalCustomersList !== 'undefined') {
                let custToUpdate = globalCustomersList.find(c => c.nome && String(c.nome).toLowerCase() === String(nomeCliente).toLowerCase());
                let custId = custToUpdate ? custToUpdate.id : "CUST_" + Date.now();
                firebase.database().ref('MASTER_ADMIN_DB/global_customers/' + custId).update({
                    nome: nomeCliente, tel: document.getElementById("fTel").value, cam: document.getElementById("fCam").value,
                    patologie: document.getElementById("fPatologie").value, privacy: privacyChecked, lastStruct: currentSId
                });
            }

            const obj = sanitizePayload({
                id: id || "APP"+Date.now(), ora: document.getElementById("fOra").value, cab: document.getElementById("fCab").value,
                cam: document.getElementById("fCam").value, tel: document.getElementById("fTel").value, cog: document.getElementById("fCog").value, op: document.getElementById("fOp").value,
                serv: document.getElementById("fServ").value, dur: parseInt(document.getElementById("fDur").value), price: parseFloat(document.getElementById("fPrice").value),
                note: document.getElementById("fNote").value, patologie: document.getElementById("fPatologie").value, privacy: privacyChecked,
                eseguito: document.getElementById("fEseguito").checked, pagato: false
            });

            const dbRefLocal = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + currentSId + '/app');
            if(id && oldDate && oldDate !== date) { 
                let oldApps = normalizeFbArray(db.app[oldDate]); 
                dbRefLocal.child(oldDate).set(oldApps.filter(x => String(x.id) !== String(id))); 
            }
            
            let targetApps = normalizeFbArray(db.app[date]);
            if(id && oldDate === date) { 
                const i = targetApps.findIndex(x => String(x.id) === String(id)); 
                if(i > -1) { obj.pagato = targetApps[i].pagato; obj.fromReception = targetApps[i].fromReception; obj.reqId = targetApps[i].reqId; targetApps[i] = obj; } else targetApps.push(obj); 
            } else { targetApps.push(obj); }
            
            dbRefLocal.child(date).set(targetApps).then(() => { 
                m_closeForm(null, true); showToast("Salvato con successo!"); m_renderAll(); 
            }).catch(e => {
                console.error(e); showToast("Errore di Rete al salvataggio.");
            });
        };

        if(cleaningColl) { m_showElegantConfirm("Pausa Pulizia", "L'orario rientra nei 10 minuti di pulizia. Vuoi forzare?", () => executeSave()); } 
        else { executeSave(); }
    } catch(e) { 
        console.error("Errore Salvataggio:", e); 
        showToast("Errore di Salvataggio: " + e.message); 
    }
}

function m_renderServiceBox() {
    const area = document.getElementById("fServiceArea"); const n = document.getElementById("fServ").value;
    if(!area) return;
    if(n) area.innerHTML = `<div style="background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.3); border-radius:10px; padding:15px; display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><div style="display:flex; flex-direction:column;"><b style="color:var(--green)">${n}</b><span style="font-size:11px; color:var(--text-muted);">${document.getElementById('fDur').value} min | ${document.getElementById('fPrice').value} €</span></div><div style="background:rgba(239,68,68,0.2); color:var(--red); border-radius:50%; width:24px; height:24px; display:flex; align-items:center; justify-content:center; cursor:pointer;" onclick="event.stopPropagation(); document.getElementById('fServ').value=''; m_renderServiceBox()"><i class="material-icons-round" style="font-size:16px;">close</i></div></div>`;
    else area.innerHTML = `<button class="btn-save btn-outline" style="border:1px dashed var(--border-line) !important; color:var(--text-main) !important;" onclick="m_openSrvModal(event)"><i class="material-icons-round" style="color:var(--accent);">add_circle</i> SCEGLI SERVIZIO</button>`;
}
function m_openSrvModal(e) { if(e) e.stopPropagation(); document.getElementById('srvSearchInput').value = ""; m_filterSrv(); document.getElementById('srvModal').style.display='flex'; }
function m_closeSrvModal(e) { if(e) e.stopPropagation(); document.getElementById('srvModal').style.display='none'; }
function m_filterSrv() { const query = document.getElementById('srvSearchInput').value.toLowerCase(); const l = document.getElementById("srvListUI"); l.innerHTML = ""; (db.servizi || []).forEach(s => { if(s && s.nome && (s.nome.toLowerCase().includes(query) || query === "")) { l.innerHTML += `<div style="background:var(--bg-body); border:1px solid var(--border-line); border-radius:8px; padding:12px; display:flex; align-items:center; gap:10px; color:var(--text-main);" onclick="document.getElementById('fServ').value='${s.nome.replace(/'/g,"\\'")}'; document.getElementById('fDur').value='${s.durata||30}'; document.getElementById('fPrice').value='${s.prezzo||0}'; m_renderServiceBox(); m_closeSrvModal(event);"><b>${s.nome}</b> <span style="margin-left:auto; color:var(--accent); font-size:11px;">${s.durata}m - ${s.prezzo}€</span></div>`; } }); if(l.innerHTML === "") l.innerHTML = "<div style='text-align:center; padding:20px; color:var(--text-muted);'>Nessun servizio trovato.</div>"; }

function m_closeForm(e, force = false) { if(force || (e && !e.target.closest('.bottom-sheet'))) { document.getElementById("appFormSheet").classList.remove("active"); document.getElementById("customerSuggestions").style.display = 'none'; } }
function m_shareWA() { const t = document.getElementById("fTel").value; if(t) window.open(`https://wa.me/${t}?text=Gentile%20Ospite,%20ti%20aspettiamo%20in%20SPA.`, '_blank'); }

function m_delApp() { 
    const d = document.getElementById("fOldDate").value; const id = document.getElementById("fId").value; 
    let apps = normalizeFbArray(db.app[d]); const appToDel = apps.find(x => String(x.id) === String(id)); 
    m_showElegantPrompt("Elimina Appuntamento", "Inserisci il motivo della cancellazione:", (motivo) => { m_executeDeleteApp(motivo, appToDel, apps, d, id); }); 
}

function m_executeDeleteApp(motivo, appToDel, apps, d, id) { 
    apps = apps.filter(x => String(x.id) !== String(id)); 
    const currentSId = typeof sId !== 'undefined' ? sId : localStorage.getItem("tw_structure_id");
    const dbRefLocal = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + currentSId); 
    
    let promises = [dbRefLocal.child('app').child(d).set(apps)]; 
    if(appToDel) { 
        appToDel.deleteReason = motivo; appToDel.date = d; appToDel.deletedAt = new Date().toLocaleString('it-IT'); appToDel.deletedBy = localStorage.getItem("tw_user") || "Staff"; 
        promises.push(dbRefLocal.child('deleted_apps').push(appToDel)); 
        if(appToDel.fromReception && appToDel.reqId) promises.push(dbRefLocal.child('requests_log').child(appToDel.reqId).update({ type: 'deleted-after', msg: `CANCELLATA. Motivo: ${motivo}`, date: new Date().toLocaleString('it-IT'), timestamp: Date.now() })); 
    } 
    Promise.all(promises).then(() => { m_closeForm(null, true); showToast("Eliminato."); m_renderAll(); }); 
}

function m_showElegantConfirm(title, msg, onConfirm) { let modal = document.getElementById('elegantConfirmModalUI'); if(!modal) { modal = document.createElement('div'); modal.id = 'elegantConfirmModalUI'; modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.85); z-index:9999; display:none; align-items:center; justify-content:center; padding:20px; backdrop-filter: blur(4px);'; modal.innerHTML = `<div style="background:var(--bg-panel); border:1px solid var(--border-line); border-radius:16px; padding:25px; width:100%; max-width:350px; text-align:center; box-shadow: 0 10px 30px rgba(0,0,0,0.5);"><i class="material-icons-round" style="font-size:48px; color:var(--gold); margin-bottom:10px;">warning</i><h3 style="color:var(--text-main); margin-top:0; font-size:18px;" id="elegantConfirmTitle">Titolo</h3><p style="font-size:13px; color:var(--text-muted); margin-bottom:25px;" id="elegantConfirmMsg">Messaggio</p><div style="display:flex; gap:10px;"><button id="elegantConfirmCancel" style="flex:1; padding:14px; border-radius:10px; background:transparent; border:1px solid var(--border-line); color:var(--text-main); font-weight:bold; cursor:pointer;">ANNULLA</button><button id="elegantConfirmOk" style="flex:1; padding:14px; border-radius:10px; background:var(--gold); border:none; color:#000; font-weight:bold; cursor:pointer;">PROCEDI</button></div></div>`; document.body.appendChild(modal); } document.getElementById('elegantConfirmTitle').innerText = title; document.getElementById('elegantConfirmMsg').innerText = msg; modal.style.display = 'flex'; document.getElementById('elegantConfirmCancel').onclick = () => modal.style.display = 'none'; document.getElementById('elegantConfirmOk').onclick = () => { modal.style.display = 'none'; onConfirm(); }; }
function m_showElegantPrompt(title, msg, onConfirm) { let modal = document.getElementById('elegantPromptModal'); if(!modal) { modal = document.createElement('div'); modal.id = 'elegantPromptModal'; modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.85); z-index:9999; display:none; align-items:center; justify-content:center; padding:20px; backdrop-filter: blur(4px);'; modal.innerHTML = `<div style="background:var(--bg-panel); border:1px solid var(--border-line); border-radius:16px; padding:25px; width:100%; max-width:350px; text-align:center; box-shadow: 0 10px 30px rgba(0,0,0,0.5);"><i class="material-icons-round" style="font-size:48px; color:var(--red); margin-bottom:10px;">delete_forever</i><h3 style="color:var(--text-main); margin-top:0; font-size:18px;" id="elegantPromptTitle">Titolo</h3><p style="font-size:13px; color:var(--text-muted); margin-bottom:15px;" id="elegantPromptMsg">Messaggio</p><input type="text" id="elegantPromptInput" style="width:100%; padding:14px; border-radius:10px; border:1px solid var(--border-line); background:var(--bg-body); color:var(--text-main); margin-bottom:25px; outline:none; font-size:14px;" placeholder="Scrivi qui..."><div style="display:flex; gap:10px;"><button id="elegantPromptCancel" style="flex:1; padding:14px; border-radius:10px; background:transparent; border:1px solid var(--border-line); color:var(--text-main); font-weight:bold; cursor:pointer;">ANNULLA</button><button id="elegantPromptOk" style="flex:1; padding:14px; border-radius:10px; background:var(--red); border:none; color:white; font-weight:bold; cursor:pointer;">CONFERMA</button></div></div>`; document.body.appendChild(modal); } document.getElementById('elegantPromptTitle').innerText = title; document.getElementById('elegantPromptMsg').innerText = msg; const input = document.getElementById('elegantPromptInput'); input.value = ''; modal.style.display = 'flex'; input.focus(); document.getElementById('elegantPromptCancel').onclick = () => modal.style.display = 'none'; document.getElementById('elegantPromptOk').onclick = () => { const val = input.value.trim(); if(val === '') { if(typeof showToast === 'function') showToast("Campo obbligatorio."); return; } modal.style.display = 'none'; onConfirm(val); }; }