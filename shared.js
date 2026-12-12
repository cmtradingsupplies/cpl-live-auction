'use strict';
const $=q=>document.querySelector(q);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=(k,size=18)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(icons[k]||'')+'</svg>';
const fmt=n=>Number(n).toLocaleString('en-IN');
const qty=(n)=>fmt(n)+' <small>PTS</small>';
const bids=r=>(r?.bids||[]).filter(b=>!b.undone);
const mark=t=>t.logo?'<img class="emblem" alt="" '+imageAttr(t.logo)+'>':'<span class="emblem crest">'+ic(({t1:'bird',t2:'crown',t3:'dog',t4:'flame'})[t.id]||'shield',28)+'</span>';
const portrait=p=>p.photo?'<img '+imageAttr(p.photo)+' alt="'+esc(p.name)+'">':'<span class="initials">'+esc(p.name.split(/\s+/).map(n=>n[0]).slice(0,2).join(''))+'</span>';
const clockTime=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
let S,revision=0,online=false,connectionKnown=false;
function connection(ok){
 if(connectionKnown&&online===ok)return;
 connectionKnown=true;online=ok;
 const el=$('#connection');
 el.classList.toggle('offline',!ok);
 if(isAudience){el.hidden=ok;el.textContent=S?'SIGNAL LOST · LAST SAVED STATE':'Connecting…'}
 else el.textContent=ok?'System online':'Connection lost · actions paused';
}
function acceptSnapshot(snap,render){
 if(!Number.isSafeInteger(snap?.rev)||snap.rev<0||!snap.state||typeof snap.state!=='object'||Array.isArray(snap.state))throw Error('Invalid auction update');
 if(snap.rev<revision)return;
 const changed=!S||snap.rev!==revision;
 connection(true);
 if(changed){revision=snap.rev;S=snap.state;render()}
}
function connect(path,render){
 let inFlight,halt=false;
 function sync(){
  if(inFlight||halt)return inFlight;
  const startingRevision=revision;
  inFlight=(async()=>{
   try{
    const r=await apiFetch(path,{signal:AbortSignal.timeout(6000)});
    if(r.status===401||r.status===404){
     if(revision>startingRevision)return;
     halt=true;
     throw Error(r.status===401?'Open your private operator link to control this auction.':'This auction room was not found. Check the link.');
    }
    if(!r.ok)throw Error('Connection lost');
    acceptSnapshot(await r.json(),render);
   }catch(e){
    // An older read timing out must not override a successful newer save.
    if(revision>startingRevision&&!halt)return;
    connection(false);
    if(!S){const el=isAudience?$('#screen'):$('#main');if(el)el.textContent=halt?e.message:'Connecting to the live auction…'}
   }
  })().finally(()=>{inFlight=undefined});
  return inFlight;
 }
 if(!validRoom(roomId)){
  const el=isAudience?$('#screen'):$('#main');
  el.textContent='Open the audience or operator link for a specific room.';
  const a=document.createElement('a');a.href='./index.html';a.textContent='Go to CPL Live Auction';el.append(' ',a);
  $('#connection').hidden=true;return async()=>{};
 }
 if(!isAudience&&!validKey(operatorKey)){
  const el=$('#main');el.textContent='This is the operator screen. Open your private operator link to enter, or use the audience link to watch.';
  const a=document.createElement('a');a.href=audiencePage();a.textContent='Open audience screen';el.append(' ',a);
  $('#connection').hidden=true;return async()=>{};
 }
 let timer;
 const tick=async()=>{
  clearTimeout(timer);
  await sync();
  clearTimeout(timer);
  if(!halt)timer=setTimeout(tick,document.hidden?4500:1100);
 };
 window.addEventListener('focus',tick);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
 tick();return sync;
}

function headerBrand(state){
 if(!state.sponsorLogo&&!state.sponsor)return '<strong>CPL</strong><span>CAPTAIN’S<br>PREMIERE LEAGUE</span>';
 const logo=state.sponsorLogo?'<img class="headerLogo" '+imageAttr(state.sponsorLogo)+' alt="Company logo">':'';
 const name=state.sponsor?'<b class="headerName">'+esc(state.sponsor)+'</b>':'';
 return logo+name;
}
