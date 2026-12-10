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
let S,revision=0,online=false;
function connection(ok){online=ok;let el=$('#connection');el.classList.toggle('offline',!ok);el.textContent=ok?'System online':'Connection lost · bidding paused';if(document.body.classList.contains('broadcast')){el.hidden=ok;el.textContent='SIGNAL LOST · LAST SAVED STATE'}}
function acceptSnapshot(snap,render){
 if(snap.rev<revision)return;
 let changed=snap.rev!==revision||!online;connection(true);
 if(changed){revision=snap.rev;S=snap.state;render()}
}
function connect(path,render){
 let running=false,halt=false;
 async function sync(){
  if(running||halt)return;running=true;
  try{
   let r=await apiFetch(path,{signal:AbortSignal.timeout(6000)});
   if(r.status===401||r.status===404){halt=true;throw Error(r.status===401?'Open your private operator link to control this auction.':'This auction room was not found. Check the link.')}
   if(!r.ok)throw Error('Connection lost');
   acceptSnapshot(await r.json(),render);
  }catch(e){
   connection(false);
   if(!S){const el=isAudience?$('#screen'):$('#main');if(el)el.textContent=halt?e.message:'Connecting to the live auction…'}
  }finally{running=false}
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
 const tick=async()=>{await sync();if(!halt)timer=setTimeout(tick,document.hidden?4500:1100)};
 window.addEventListener('focus',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden){clearTimeout(timer);tick()}});
 tick();return sync;
}

function headerBrand(state){
 if(!state.sponsorLogo&&!state.sponsor)return '<strong>CPL</strong><span>CAPTAIN’S<br>PREMIERE LEAGUE</span>';
 const logo=state.sponsorLogo?'<img class="headerLogo" '+imageAttr(state.sponsorLogo)+' alt="Company logo">':'';
 const name=state.sponsor?'<b class="headerName">'+esc(state.sponsor)+'</b>':'';
 return logo+name;
}
