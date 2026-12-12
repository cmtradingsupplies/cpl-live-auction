'use strict';
(() => {
  const screen = document.getElementById('screen');
  const warning = document.getElementById('connection');
  const escape = value => String(value ?? '').replace(/[&<>"']/g,
    char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const qty = n => number(n).toLocaleString('en-IN') + ' <small>PTS</small>';
  const color = team => /^#[a-f0-9]{6}$/i.test(team?.color || '') ? team.color : '#f7d982';
  // Keep the team's hue, only darkening colours that are too light for white text.
  function teamFill(hex) {
    const rgb = hex.slice(1).match(/../g).map(c => parseInt(c, 16));
    const linear = x => (x/=255) <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4;
    const readable = ([r,g,b]) => (.2126*linear(r)+.7152*linear(g)+.0722*linear(b)+.05)*4.7 <= 1.05;
    if (readable(rgb)) return hex;
    let dim = 0, bright = 1, best = [0,0,0];
    for(let i=0;i<9;i++){
      const f = (dim+bright)/2, shade = rgb.map(n => Math.round(n*f));
      if(readable(shade)){dim=f;best=shade}else bright=f;
    }
    return '#'+best.map(c => c.toString(16).padStart(2,'0')).join('');
  }
  const initials = name => String(name || '').trim().split(/\s+/).slice(0, 2).map(n => n[0] || '').join('');
  const crest = team => {
    const key = {t1:'bird',t2:'crown',t3:'dog',t4:'flame'}[team.id];
    return key && typeof icons !== 'undefined' && icons[key]
      ? '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>'
      : escape(initials(team.name));
  };
  // Only the local demo uses a relative fixture photo. Live setup replaces this
  // with the existing room media path resolver before a snapshot can render.
  let resolveMedia = path => path === './arjun.jpg' ? path : '';
  const image = (path, name, cls) => {
    const src = resolveMedia(path);
    return src ? '<img class="'+cls+'" src="'+escape(src)+'" alt="'+escape(name)+'">' : '';
  };
  let lastRev = -Infinity, lastStateKey, previousStatus, previousLot, animationLot, animationUntil = 0;
  let roster=[], teamPage=0, teamLeaderId, pageTimer, cards=[];
  function drawTeams() {
    const panel=screen.querySelector('.airTeams');
    if (!panel) return;
    const pages=Math.max(1,Math.ceil(cards.length/4));
    teamPage=Math.min(teamPage,pages-1);
    panel.innerHTML=cards.slice(teamPage*4,teamPage*4+4).join('')||
      '<div class="airEmpty">No teams registered</div>';
    const marker=screen.querySelector('.airTeamPage');
    if(marker){
      marker.hidden=pages===1;
      marker.textContent='TEAMS '+(teamPage+1)+' / '+pages;
    }
    requestAnimationFrame(fit);
  }
  function pageTeams() {
    clearInterval(pageTimer);
    if(cards.length>4)pageTimer=setInterval(()=>{
      if(document.hidden)return;
      teamPage=(teamPage+1)%Math.ceil(cards.length/4);
      drawTeams();
    },8000);
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  let party, partyTimer;
  function clearParty() {
    clearTimeout(partyTimer);
    party?.remove();
    party = undefined;
  }
  function celebrate(team) {
    clearParty();
    party = document.createElement('div');
    party.className = 'saleParty'+(reduce.matches?' salePartyQuiet':'');
    party.setAttribute('aria-hidden','true');
    party.style.setProperty('--winner',color(team));
    if(!reduce.matches) {
      for(let i=0;i<64;i++){
        const piece=document.createElement('i');
        piece.style.setProperty('--x',((i*37)%101)+'%');
        piece.style.setProperty('--y',((i*23)%97)+'%');
        piece.style.setProperty('--drift',((i*13)%25-12)+'vw');
        piece.style.setProperty('--delay',(500+(i*79)%600)+'ms');
        piece.style.setProperty('--duration',(1500+(i*191)%900)+'ms');
        piece.style.setProperty('--spin',((i*67)%720+180)+'deg');
        piece.style.setProperty('--size',(5+i%11)+'px');
        if(i%11===0)piece.className='partyBright';
        party.appendChild(piece);
      }
    }
    document.body.appendChild(party);
    partyTimer=setTimeout(clearParty,reduce.matches?1500:3600);
  }

  function render(input) {
    if (!input || typeof input !== 'object') return;
    const state = input.state || input;
    if (typeof input.rev === 'number') {
      if (input.rev < lastRev) return;
      if (input.rev === lastRev) return; // A reconnect at the same revision keeps the last picture.
      lastRev = input.rev;
    }
    // Some saved operator changes do not affect the broadcast. Keep the
    // existing player photo, cards and celebration instead of repainting them.
    const stateKey = JSON.stringify(state);
    if(stateKey===lastStateKey)return;
    lastStateKey=stateKey;
    const {player:p, round:r, lot} = state;
    const teams = Array.isArray(state.teams) ? state.teams : [];
    const teamBy = id => teams.find(t => t.id === id);
    const bids = (Array.isArray(r?.bids) ? r.bids : []).filter(b => !b.undone);
    const lead = r?.status==='returned'?null:bids.at(-1);
    const status = ['live','sold','unsold','returned'].includes(r?.status) ? r.status : '';
    const leader = teamBy(lead?.team);
    const lotKey = r ? String(r.id ?? lot) + '/' + String(p?.id ?? '') : null;
    const justSold = status === 'sold' && leader && previousStatus === 'live' && previousLot === lotKey;
    if(status!=='sold'||previousLot!==lotKey)clearParty();
    if(justSold)celebrate(leader);
    if (justSold && !reduce.matches) {
      animationLot = lotKey;
      animationUntil = performance.now() + 1500;
    }
    const elapsed = 1500 - (animationUntil - performance.now());
    const animate = status === 'sold' && animationLot === lotKey && elapsed >= 0 && elapsed < 1500 && !reduce.matches;
    const delay = animate ? ' style="animation-delay:-'+Math.round(elapsed)+'ms"' : '';
    previousStatus = status;
    previousLot = lotKey;
    const demo = document.body.dataset.preview === 'true';
    const sponsorLogo = image(state.sponsorLogo, state.sponsor ? '' : 'Sponsor logo', 'headerLogo');
    const brand = sponsorLogo || state.sponsor
      ? sponsorLogo + (state.sponsor ? '<b class="headerName">'+escape(state.sponsor)+'</b>' : '')
      : '<strong>CPL</strong><span>CAPTAIN’S<br>PREMIERE LEAGUE</span>';
    const stamp = status === 'sold' && leader
      ? '<div class="saleSeal'+(animate?' stampIn':'')+'" style="--team:'+color(leader)+(animate?';animation-delay:-'+Math.round(elapsed)+'ms':'')+'"><strong>SOLD</strong><span>TO '+escape(leader.name)+'</span></div>'
      : '';
    const impact = animate
      ? '<div class="saleImpact" aria-hidden="true"'+delay+'></div><div class="hammerStrike" aria-hidden="true"'+delay+'><i class="hammerHandle"></i><i class="hammerHead"></i></div>' : '';
    const photo = p ? image(p.photo, p.name, 'playerPicture') || '<span class="initials">'+escape(initials(p.name))+'</span>' : '';
    const hero = p && r ? '<div class="airHero"><div class="airPhoto">'+photo+stamp+impact+'</div>'+
      '<div class="airProfile"><div class="eyebrow"><span class="goldline"></span>LOT '+escape(String(lot ?? 1).padStart(2,'0'))+' &nbsp; / &nbsp; '+escape(p.id)+'</div>'+
      '<h1>'+escape(p.name)+'</h1><div class="airRole">'+escape(p.role)+(p.age?' · Age '+escape(p.age):'')+'</div>'+
      '<p>'+escape([p.batting ? p.batting+' bat' : '',p.bowling].filter(Boolean).join(' · '))+'</p>'+
      '<div class="airStats"><span><small>BATTING</small>'+escape(p.batStats || '—')+'</span><span><small>BOWLING</small>'+escape(p.bowlStats || '—')+'</span></div>'+
      (p.bio ? '<p class="airBio">'+escape(p.bio)+'</p>' : '')+'</div>'+
      '<div class="airBid"><div class="eyebrow">'+(status==='sold'?'WINNING BID':'CURRENT BID')+'</div>'+
      '<strong>'+(lead ? qty(lead.amount) : '—')+'</strong><h2>'+escape(leader?.name || (status==='returned'?'Sale reversed':status==='unsold'?'No bids received':'Awaiting first bid'))+'</h2>'+
      '<div class="airBase"><span>BASE PRICE</span><b>'+qty(r.base)+'</b></div>'+
      '<div class="verdict '+status+'">'+(status==='live'?'Bidding open':status==='returned'?'Returned to queue':status.toUpperCase())+'</div></div></div>'
      : '<div class="standby"><div class="eyebrow">CPL AUCTION ROOM</div><h1>Awaiting the next player</h1></div>';
    const nextRoster=teams.map(t=>t.id);
    const rosterChanged=nextRoster.join(',')!==roster.join(',');
    if(rosterChanged)teamPage=0;
    if(leader&&(teamLeaderId!==leader.id||rosterChanged||animate)){
      teamPage=Math.floor(nextRoster.indexOf(leader.id)/4);
    }
    if(!leader&&teamLeaderId)teamPage=0;
    teamLeaderId=leader?.id;
    roster=nextRoster;
    cards = teams.map(t => '<div class="airTeam'+(t.id===leader?.id?' ahead':'')+
      (status==='sold' && t.id===leader?.id?' won':'')+'" style="--team:'+color(t)+';--team-fill:'+teamFill(color(t))+'"><div class="airTeamBrand">'+
      (image(t.logo,'','emblem') || '<span class="emblem crest">'+crest(t)+'</span>')+'</div>'+
      '<b class="airTeamName">'+escape(t.name)+'</b><strong>'+qty(number(t.purse)-number(t.spent))+
      '</strong><small>Remaining purse · '+escape(t.count ?? 0)+'/'+escape(t.limit ?? '—')+' players</small></div>');
    const history = bids.slice(-3).reverse().map(b =>
      '<span>'+escape(teamBy(b.team)?.name || 'Team')+' <strong>'+qty(b.amount)+'</strong></span>').join('');
    screen.innerHTML = '<header class="airTop"><div class="brand">'+brand+'</div><div class="airFlag"><b class="dot"></b> '+
      (demo?'REHEARSAL · DEMO':'LIVE AUCTION')+' <small class="airTeamPage" hidden></small></div></header>'+hero+
      '<section class="airTeams" aria-label="Team purses"></section><div class="airTape"><b>BID HISTORY</b>'+
      (history || '<span>Awaiting bids</span>')+'</div>';
    drawTeams();
    if(rosterChanged||animate)pageTeams();
  }

  function fit() {
    for (const el of screen.querySelectorAll('.airProfile,.airBid,.airTeam')) {
      el.style.fontSize = '';
      let size = parseFloat(getComputedStyle(el).fontSize);
      while ((el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) && size > 6) {
        el.style.fontSize = --size + 'px';
      }
    }
  }
  new ResizeObserver(fit).observe(screen);
  window.StadiumSpotlight = Object.freeze({
    render,
    setMediaResolver(fn) { if (typeof fn === 'function') resolveMedia = fn; },
    setConnected(ok) { if (warning) {warning.hidden = !!ok; warning.textContent = ok ? '' : 'SIGNAL LOST · LAST SAVED STATE';} }
  });
})();
