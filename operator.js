'use strict';
const pages={'Live auction':'radio','Players':'users','Teams':'shield','Results':'trophy','Settings & backup':'settings'};
let page='Live auction',busy=false,query='',roleFilter='',timer,formRev=0;
let registryCategory='', queueCategory='', queueSearch='', queueRole='', returnQuery='';
const categories=new Map([[200000,'A'],[150000,'B'],[100000,'C'],[50000,'D'],[30000,'E']]);
const categoryOf=p=>categories.get(p.base)||'Other';
const playerRoles=['Batter','Bowler','All-rounder','Wicketkeeper','Wicketkeeper / Batter'];
const playerUsed=id=>S.historyLocks?.players.includes(id)||S.rounds.some(r=>r.player===id);
const teamUsed=id=>S.historyLocks?.teams.includes(id)||S.rounds.some(r=>r.bids.some(b=>b.team===id));
function filterPool(q,role){const needle=q.trim().toLowerCase();return S.players.filter(p=>(!role||p.role===role)&&p.name.toLowerCase().includes(needle))}
function filterBar(prefix,q,role,category,pool){
 const counts=p=>pool.filter(x=>categoryOf(x)===p).length;
 const categoriesHTML=opt('','All categories ('+pool.length+')',category)+[...categories].map(([price,key])=>opt(key,key+' · '+fmt(price)+' PTS ('+counts(key)+')',category)).join('')+opt('Other','Other base prices ('+counts('Other')+')',category);
 const [searchId,roleId,catId]=prefix==='queue'?['queueSearch','queueRole','queueCategory']:['search','roleFilter','registryCategory'];
 return '<div class="filters rosterFilters"><input id="'+searchId+'" value="'+esc(q)+'" aria-label="Search players" placeholder="Search by player name"><select id="'+roleId+'" aria-label="Filter by role">'+opt('','All roles',role)+playerRoles.map(v=>opt(v,v,role)).join('')+'</select><label>Base-price category <select id="'+catId+'">'+categoriesHTML+'</select></label></div>';
}
const modal=$('#modal'),main=$('#main');
const btn=(label,action,cls='',extra='')=>'<button class="'+cls+'" data-action="'+action+'" '+extra+'>'+label+'</button>';
const opt=(v,label=v,sel='')=>'<option value="'+esc(v)+'" '+(v===sel?'selected':'')+'>'+esc(label)+'</option>';
const field=(label,html)=>'<label>'+label+html+'</label>';
const inp=(name,val='',type='text',extra='')=>'<input name="'+name+'" type="'+type+'" value="'+esc(val)+'" '+extra+'>';
const select=(name,values,sel)=>'<select name="'+name+'">'+values.map(v=>opt(v,v,sel)).join('')+'</select>';
const round=()=>S.rounds.at(-1),teamBy=id=>S.teams.find(t=>t.id===id),playerBy=id=>S.players.find(p=>p.id===id),stateOf=id=>S.rounds.findLast(r=>r.player===id)?.status||'available';
const saleRows=t=>S.rounds.filter(r=>r.status==='sold'&&bids(r).at(-1).team===t.id);
const undoSaleButton=r=>r?.status==='sold'?btn('Undo sale','undoSale','danger','data-id="'+esc(r.id)+'"'):'';
const used=t=>saleRows(t).reduce((n,r)=>n+bids(r).at(-1).amount,0);
const next=()=>{let r=round(),lead=bids(r).at(-1);return lead?nextPrice(lead.amount,r):r?.base};
const table=(heads,rows)=>'<div class="tablewrap"><table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function toast(msg,error=false){
 clearTimeout(timer);
 if(error&&modal.open){
  let warning=modal.querySelector('.formError');
  if(!warning){warning=document.createElement('p');warning.className='formError';warning.setAttribute('role','alert');modal.querySelector('.modalhead').after(warning)}
  warning.textContent=msg;
 }
 let el=$('#notice');el.hidden=false;el.className=error?'error':'';el.textContent=msg;
 if(!error)timer=setTimeout(()=>el.hidden=true,3500)
}
function show(title,body){formRev=revision;$('#modalBody').innerHTML='<div class="modalhead"><h2>'+title+'</h2>'+btn(ic('x'),'close','','aria-label="Close"')+'</div>'+body;if(!modal.open)modal.showModal()}
function form(title,body,submit,caption){show(title,'<form data-submit="'+submit+'"><div class="fields">'+body+'</div><div class="formfoot">'+btn('Cancel','close','','type="button"')+'<button class="gold" type="submit">'+caption+'</button></div></form>')}
function openReset(){
 const confirmField=field('Type Reset to confirm',inp('confirm','','text','required pattern="[Rr][Ee][Ss][Ee][Tt]" placeholder="Type Reset here" autocomplete="off" spellcheck="false"'));
 form('Reset auction','<p class="wide">This clears all bids and results and restores team purses. Your saved players, photos, teams and logos stay in place. <a href="#" data-backup>Download a backup</a></p>'+confirmField,'reset','Confirm reset');
 modal.querySelector('[name="confirm"]').focus();
}
async function post(path,payload){let r=await apiFetch(path,{method:'POST',signal:AbortSignal.timeout(45000),headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});let result=await r.json();if(!r.ok)throw Error(result.error||'Save failed');return result}
async function act(action,rev=revision){
 if(busy)return false;if(!online){toast('Connection lost. Wait for the auction to reconnect before bidding.',true);return false}
 busy=true;document.body.classList.add('pending');
 try{acceptSnapshot(await post('/action',{rev,action}),render);$('#notice').hidden=true;return true}catch(e){toast('Action unconfirmed. '+e.message+' Check the saved state before retrying.',true);await sync();return false}finally{busy=false;document.body.classList.remove('pending')}}
function render(){
 $('#brandingControl').disabled=false;$('#headerBrand').innerHTML=headerBrand(S);
 $('#nav').innerHTML=Object.entries(pages).map(([name,icon])=>btn(ic(icon)+name,'page',name===page?'selected':'','data-page="'+name+'"')).join('');
 const count=S.rounds.filter(r=>r.status==='sold').length;
 const returnButton=btn(ic('undo-2')+'Return sold player','returnPicker','danger');
 const right='<div class="toolbar">'+returnButton+(page==='Live auction'?'<span class="save">'+ic('circle-check',15)+' Saved online</span>'+btn('Reset auction','reset','danger'):'')+'</div>';
 main.innerHTML='<div class="eyebrow"><span class="goldline"></span>AUCTION OPERATIONS</div><div class="titlebar"><h1>'+({Players:'Player registry',Teams:'Team management',Results:'Auction results'}[page]||page)+'</h1>'+right+'</div><div id="content"></div>';
 let c=$('#content');if(page==='Live auction')c.innerHTML=live();if(page==='Players')playersView();if(page==='Teams')c.innerHTML=teamsView();if(page==='Results')c.innerHTML=resultsView();if(page==='Settings & backup')c.innerHTML=settingsView();
 $('.sidefoot').innerHTML='<i></i> Local workspace<br><small>'+count+' sold / '+S.players.length+' registered</small>'
 const entry=new URL(location.href);
 const view=entry.searchParams.get('view');
 if(view==='reset'||view==='branding'){
  entry.searchParams.delete('view');
  window.history.replaceState(null,'',entry);
  if(view==='reset')openReset();else openBranding();
 }
}
function live(){
 let r=round(),p=playerBy(r?.player),lead=r?.status==='returned'?null:bids(r).at(-1),t=lead&&teamBy(lead.team),isLive=r?.status==='live';
 let profile=p?'<div class="hero"><div class="photo">'+portrait(p)+'<span class="photoid">'+esc(p.id)+'</span></div><div class="profile"><div class="kicker"><b class="dot"></b>'+({live:'ON THE BLOCK',sold:'SOLD',unsold:'UNSOLD',returned:'RETURNED TO QUEUE'}[r.status])+'</div><h2>'+esc(p.name)+'</h2><div class="meta"><span>'+esc(p.role)+'</span> <b>·</b> '+([p.age?p.age+' years':'',p.batting].filter(Boolean).map(esc).join(' · '))+'</div><div class="profilefoot">Base price <strong>'+qty(r.base)+'</strong></div></div><div class="bidbox"><div class="mutedlabel">CURRENT BID</div><div class="bignum">'+(lead?fmt(lead.amount):'—')+' <small>PTS</small></div><div class="leader">'+(t?'<i style="background:'+t.color+'"></i>'+esc(t.name):r.status==='returned'?'Sale reversed':'Awaiting first paddle')+'</div></div></div>':'<div class="empty">Select a player to open the next lot.</div>';
 let controls=isLive?btn(ic('undo-2')+'Undo bid','undo','',' '+(!lead?'disabled':''))+btn('Mark unsold','unsold','',lead?'disabled':'')+btn(ic('gavel')+'Mark sold','sold','gold',!lead?'disabled':''):undoSaleButton(r)+btn(ic('play')+'Select next player','choose','gold');
 let cards=S.teams.map((team,i)=>{let count=saleRows(team).length,balance=team.purse-used(team),leading=t?.id===team.id&&isLive,amount=next(),reason=!isLive?'Lot closed':leading?'Leading bid':count>=team.limit?'Squad full':balance<amount?'Insufficient purse':'';
 return '<button class="teamcard '+(leading?'leading':'')+'" style="--team:'+team.color+'" data-action="bid" data-id="'+team.id+'" '+(reason?'disabled':'')+'><span class="teamtop">'+mark(team)+'<span class="teamtitle"><small>PADDLE 0'+(i+1)+'</small><strong>'+esc(team.name)+'</strong></span></span><span class="teamdata"><span><small>Remaining purse</small><b>'+qty(balance)+'</b></span><span><small>Squad</small><b>'+count+' <small>/ '+team.limit+'</small></b></span></span><span class="bidstrip">'+(leading?ic('flag'):ic('gavel'))+(reason||'Place bid')+'<strong>'+(reason?'':qty(amount))+'</strong></span></button>'}).join('');
 return '<div class="lothead"><span class="sectioncap">PLAYER SPOTLIGHT</span><span class="lotnum">LOT '+String(S.rounds.length).padStart(2,'0')+'</span></div>'+profile+'<div class="lotcontrols"><div>'+btn(ic('users')+(isLive&&!r.bids.length?'Switch player':'Player queue'),'choose')+'</div><div>'+controls+'</div></div><div class="sectionhead"><div><div class="eyebrow"><span class="goldline"></span>PADDLE CONTROL</div><h2>Bidding floor</h2></div>'+btn(ic('square-pen')+'Manual bid','manual','',!isLive?'disabled':'')+'</div><div class="teamgrid">'+cards+'</div><div class="sectionhead"><h2>Recent bids</h2><span class="muted">Current lot</span></div>'+bidHistory(r)
}
function bidHistory(r){return r?.bids.length?table(['Time','Team','Bid','Status'],r.bids.slice().reverse().map(b=>[clockTime(b.time),esc(teamBy(b.team).name),qty(b.amount),b.undone?'Undone':'Registered'])):'<div class="empty compact">'+ic('history')+' Waiting for the first bid</div>'}
function playersView(){
 const pool=filterPool(query,roleFilter),visible=pool.filter(p=>!registryCategory||categoryOf(p)===registryCategory);
 const rows=visible.map(p=>[esc(p.id),'<strong>'+esc(p.name)+'</strong>',esc(p.role),p.age==null?'—':esc(p.age),categoryOf(p),(p.base==null?'Not set':qty(p.base)),esc(stateOf(p.id)),btn(ic('pencil',15)+'Edit','edit','','data-id="'+esc(p.id)+'" aria-label="Edit '+esc(p.name)+'"')+' '+btn('Delete player','delete','danger','data-id="'+esc(p.id)+'" aria-label="Delete player '+esc(p.name)+'" '+(playerUsed(p.id)?'disabled title="This player has appeared in an auction round"':''))+' '+undoSaleButton(S.rounds.findLast(r=>r.player===p.id))]);
 $('#content').innerHTML='<div class="toolbar">'+btn(ic('plus')+'Add player','add','gold')+btn(ic('upload')+'Import','import')+btn(ic('download')+'Export','expPlayers')+'</div>'+
 filterBar('registry',query,roleFilter,registryCategory,pool)+(rows.length?table(['Player ID','Name','Role','Age','Category','Base price','Status','Actions'],rows):'<div class="empty compact">No players match these filters.</div>');
}
function teamsView(){return '<div class="toolbar">'+btn(ic('plus')+'Add team','addTeam','gold')+'</div>'+(S.teams.length?'':'<p class="empty compact">No teams registered yet.</p>')+'<div class="teamgrid">'+S.teams.map(t=>{let rows=saleRows(t);return '<article class="panel teamreport" style="--team:'+t.color+'"><div class="teamtop">'+mark(t)+'<h2>'+esc(t.name)+'</h2></div><p>Starting purse <b>'+qty(t.purse)+'</b> · Spent <b>'+qty(used(t))+'</b></p><h3>'+qty(t.purse-used(t))+' remaining</h3><p>'+rows.length+' purchased / '+t.limit+' squad limit · '+(t.limit-rows.length)+' slots open</p>'+table(['Player','Price'],rows.map(r=>[esc(playerBy(r.player).name),qty(bids(r).at(-1).amount)]))+'<div class="toolbar">'+btn(ic('pencil')+'Edit team','team','','data-id="'+esc(t.id)+'"')+btn('Delete team','deleteTeam','danger','data-id="'+esc(t.id)+'" '+(teamUsed(t.id)?'disabled title="This team has bidding history"':''))+'</div>'+'</article>'}).join('')+'</div>'}
function resultsView(){return '<div class="toolbar">'+btn(ic('download')+'Results','expResults')+btn(ic('download')+'Squads','expSquads')+btn(ic('download')+'Bid history','expHistory')+'</div>'+table(['Team','Purchased','Spent','Remaining'],S.teams.map(t=>[esc(t.name),saleRows(t).length,qty(used(t)),qty(t.purse-used(t))]))+'<h2 class="space">Lot results</h2>'+table(['Lot','Player','Status','Winning team','Price','Actions'],resultRows().slice(1).map((row,i)=>[...row.map(esc),undoSaleButton(S.rounds[i])]))+'<h2 class="space">Team squads</h2>'+table(['Team','Player ID','Player','Price'],squadRows().slice(1).map(r=>r.map(esc)))+'<h2 class="space">Complete bidding history</h2>'+table(historyRows()[0],historyRows().slice(1).reverse().map(r=>r.map(esc)))}
function resultRows(){return [['Lot','Player','Status','Winning team','Final bid (PTS)'],...S.rounds.map((r,i)=>{let b=['sold','returned'].includes(r.status)&&bids(r).at(-1);return [i+1,playerBy(r.player).name,r.status==='returned'?'Sale reversed':r.status,b?teamBy(b.team).name:'',b?b.amount:'']})]}
function squadRows(){return [['Team','Player ID','Player','Price (PTS)'],...S.teams.flatMap(t=>saleRows(t).map(r=>[t.name,r.player,playerBy(r.player).name,bids(r).at(-1).amount]))]}
function historyRows(){return [['Lot','Player','Time','Team','Bid (PTS)','Status'],...S.rounds.flatMap((r,i)=>r.bids.map(b=>[i+1,playerBy(r.player).name,new Date(b.time).toISOString(),teamBy(b.team).name,b.amount,b.undone?'Undone':'Registered']))]}
function bidTierLimits(s){return s.lakhBidLadder?['1,00,000','5,00,000']:['100','500']}
function settingsView(){const [low,mid]=bidTierLimits(S);return '<section class="panel"><h2>Auction settings</h2><p>Bid steps: <b>+'+fmt(S.increment)+'</b> below '+low+' PTS, <b>+'+fmt(S.middleStep??20)+'</b> from '+low+' PTS, and <b>+'+fmt(S.upperStep??25)+'</b> from '+mid+' PTS. A lot keeps its steps once bidding has started.</p>'+btn('Edit increment','settings')+'</section><section class="panel"><h2>Backup & recovery</h2><p>Download all teams, players, photographs, lots and bids in one JSON file.</p><div class="toolbar"><a class="button" href="#" data-backup>'+ic('download')+'Back up auction</a>'+btn(ic('upload')+'Restore backup','restore')+'</div></section><section class="panel"><h2>Reset auction</h2><p>Clear all rounds and purchases. Keep registered players, teams and configuration.</p>'+btn('Reset auction','reset','danger')+'</section>'}
function choose(){
 const lot=round(),active=lot?.status==='live',canSwitch=active&&!lot.bids.length,pool=filterPool(queueSearch,queueRole);
 const visible=pool.filter(p=>!queueCategory||categoryOf(p)===queueCategory);
 const rows=visible.map(p=>{const st=stateOf(p.id),c=categoryOf(p);
  return '<div><span><strong>'+esc(p.name)+'</strong><small>'+esc(p.id)+' · '+esc(p.role)+' · '+(c==='Other'?'Other base price':'Category '+c)+' · '+(p.base==null?'Set base price first':qty(p.base))+'</small></span>'+btn(p.id===lot?.player&&active?'On the block':canSwitch&&['available','unsold','returned'].includes(st)?'Switch to player':st==='available'?'Open lot':['unsold','returned'].includes(st)?'Re-auction':st,canSwitch?'switchPlayer':'open','','data-id="'+esc(p.id)+'" '+(canSwitch?'data-from="'+esc(lot.id)+'" ':'')+(p.base==null||active&&!canSwitch||!['available','unsold','returned'].includes(st)?'disabled':''))+'</div>'}).join('');
 const hint=canSwitch?'<p>Switch before the first bid. The current player returns to the queue without being marked unsold.</p>':active?'<p>Bidding has started. Finish the current lot before opening another player.</p>':'';
 show(canSwitch?'Switch player':'Player queue',hint+filterBar('queue',queueSearch,queueRole,queueCategory,pool)+'<div class="queue">'+(rows||'<p>No players match these filters.</p>')+'</div>');
}
function returnPicker(){
 const needle=returnQuery.trim().toLowerCase();
 const sales=S.rounds.map((lot,i)=>({lot,number:i+1})).filter(({lot})=>lot.status==='sold').reverse();
 const rows=sales.map(({lot,number})=>{
  const player=playerBy(lot.player), bid=bids(lot).at(-1), team=bid&&teamBy(bid.team);
  if(!player||!team||![player.name,player.id,team.name,'lot '+number].some(v=>String(v).toLowerCase().includes(needle)))return '';
  return '<div><span><strong>'+esc(player.name)+'</strong><small>Lot '+number+' · '+esc(player.id)+' · '+esc(team.name)+' · '+qty(bid.amount)+'</small></span>'+btn('Select','undoSale','','data-id="'+esc(lot.id)+'" aria-label="Select '+esc(player.name)+' to return"')+'</div>';
 }).join('');
 show('Return sold player','<p>Choose any sold player. You’ll review the refund before confirming.</p>'+field('Search sold players',inp('returnQuery',returnQuery,'search','id="returnQuery" placeholder="Player name, ID or team"'))+'<div class="queue">'+(rows||'<p>'+(sales.length?'No sold players match your search.':'No sold players to return yet.')+'</p>')+'</div>');
}
function playerForm(p){let locked=p&&S.rounds.some(r=>r.player===p.id);form(p?'Edit player':'Add player',field('Player ID',inp('id',p?.id,'text','required maxlength="40" '+(p?'readonly':'')))+field('Player name',inp('name',p?.name,'text','required maxlength="100"'))+field('Age',inp('age',p?.age??'','number','min="1" max="110"'))+field('Base price (PTS)',inp('base',p?.base??'','number','min="1" '+(locked?'readonly':'')))+field('Role',select('role',playerRoles,p?.role))+field('Batting style',select('batting',['','Right-hand','Left-hand'],p?.batting))+field('Bowling style',select('bowling',['','Right-arm leg-spin','Off-spin','Left-arm spin','Fast','Medium','Other'],p?.bowling))+field('Photograph',inp('image','','file','accept="image/jpeg,image/png,image/webp"'))+['batStats','bowlStats','bio'].map((k,i)=>field(['Batting statistics','Bowling statistics','Experience / description'][i],inp(k,p?.[k],'text','maxlength="'+(i===2?500:300)+'"'))).join('')+(p&&!playerUsed(p.id)?btn('Delete player','delete','danger','type="button" data-id="'+esc(p.id)+'"'):''),p?'edit':'add','Save player')}
function openBranding(){
 const name=field('Company or auction name',inp('name',S.sponsor||'','text','maxlength="64" placeholder="Name to show in the header"'));
 const logo=field('Company logo',inp('image','','file','accept="image/png,image/jpeg,image/webp"'));
 const remove=S.sponsorLogo?field('Remove current logo',inp('removeLogo','yes','checkbox')):'';
 form('Edit logo and name',name+logo+remove+'<p class="wide">A logo, a name, or both will replace the CPL header on both screens. Clear both to restore CPL.</p>','sponsor','Save branding');
}
async function imageFile(file,keepAlpha=false){if(!file?.size)return '';if(file.size>20*1024*1024)throw Error('Choose an image under 20 MB');let bm=await createImageBitmap(file),scale=Math.min(1,(keepAlpha?640:900)/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*scale));c.height=Math.max(1,Math.round(bm.height*scale));let ctx=c.getContext('2d');if(!keepAlpha){ctx.fillStyle='#142235';ctx.fillRect(0,0,c.width,c.height)}ctx.drawImage(bm,0,0,c.width,c.height);bm.close();const mime=keepAlpha?'image/png':'image/jpeg';return (await post('/image',{mime,bytes:c.toDataURL(mime,.88).split(',')[1]})).url}
let exportKind;
function exportDialog(kind){exportKind=kind;show('Export '+({expPlayers:'players',expResults:'results',expSquads:'squads',expHistory:'bid history'}[kind]),'<div class="toolbar">'+btn('CSV file','csv')+btn('Excel workbook','xlsx','gold')+'</div>')}
document.addEventListener('input',e=>{
 const id=e.target.id;
 if(id!=='search'&&id!=='queueSearch'&&id!=='returnQuery')return;
 const {value,selectionStart,selectionEnd}=e.target;
 if(id==='search'){query=value;playersView()}else if(id==='returnQuery'){returnQuery=value;returnPicker()}else{queueSearch=value;choose()}
 const input=$('#'+id);input.focus();input.setSelectionRange(selectionStart,selectionEnd);
});
document.addEventListener('change',e=>{
 const {id,value}=e.target;
 if(id==='roleFilter'){roleFilter=value;playersView()}
 else if(id==='registryCategory'){registryCategory=value;playersView()}
 else if(id==='queueRole'){queueRole=value;choose()}
 else if(id==='queueCategory'){queueCategory=value;choose()}
 else return;
 $('#'+id).focus();
});
document.addEventListener('click',async e=>{
 let el=e.target.closest('[data-action]');if(!el||el.disabled||busy)return;let a=el.dataset.action,id=el.dataset.id;
 try{
 if(a==='page'){page=el.dataset.page;render();window.scrollTo(0,0);return}
 if(a==='close'){modal.close();return}if(a==='choose'){choose();return}
 if(a==='returnPicker'){returnQuery='';returnPicker();return}
 if(a==='open'||a==='switchPlayer'){if(await act({type:a,id,...(a==='switchPlayer'?{from:el.dataset.from}:{})},formRev))modal.close();return}
 if(a==='bid'||a==='undo'){await act({type:a,team:id});return}
 if(a==='sold'||a==='unsold'){let b=bids(round()).at(-1);form(a==='sold'?'Confirm sale':'Confirm unsold','<p class="wide">'+esc(playerBy(round().player).name)+(b?' to <strong>'+esc(teamBy(b.team).name)+'</strong> for '+qty(b.amount):' will return to the queue for possible re-auction.')+'</p>',a,a==='sold'?'Confirm sold':'Confirm unsold');return}
 if(a==='undoSale'){
  const sale=S.rounds.find(r=>r.id===id), bid=sale?.status==='sold'&&bids(sale).at(-1);
  if(!bid)throw Error('That sale is no longer active');
  form('Undo sale','<p class="wide">Return <strong>'+esc(playerBy(sale.player).name)+'</strong> to the player queue and refund <strong>'+qty(bid.amount)+'</strong> to <strong>'+esc(teamBy(bid.team).name)+'</strong>? Other sales and bids stay unchanged.</p>'+inp('id',id,'hidden'),'undoSale','Refund and return player');return
 }
 if(a==='manual'){let options=S.teams.filter(t=>t.id!==bids(round()).at(-1)?.team&&saleRows(t).length<t.limit&&t.purse-used(t)>=next());if(!options.length)throw Error('No eligible teams');form('Manual bid',field('Bidding team','<select name="team">'+options.map(t=>opt(t.id,t.name)).join('')+'</select>')+field('Bid (PTS)',inp('amount',next(),'number','min="'+next()+'" step="1" required')),'manual','Register bid');return}
 if(a==='add'||a==='edit'){playerForm(a==='edit'?playerBy(id):null);return}
 if(a==='delete'){form('Delete player','<p class="wide">Remove '+esc(playerBy(id).name)+' from registration?</p>'+inp('id',id,'hidden'),'delete','Confirm delete player');return}
 if(a==='deleteTeam'){const t=teamBy(id);if(!t||teamUsed(id))throw Error('Teams with bidding history cannot be deleted');form('Delete team','<p class="wide">Remove '+esc(t.name)+' from this auction?</p>'+inp('id',id,'hidden'),'deleteTeam','Confirm delete team');return}
 if(a==='team'||a==='addTeam'){let t=teamBy(id)||{name:'',color:'#62bfe6',purse:10000000,limit:12};form(a==='team'?'Edit team':'Add team',inp('id',id,'hidden')+field('Team name',inp('name',t.name,'text','required maxlength="40"'))+field('Team colour',inp('color',t.color,'color'))+field('Starting purse',inp('purse',t.purse,'number','min="0" required'))+field('Squad limit',inp('limit',t.limit,'number','min="1" max="500" required'))+field('Team emblem',inp('image','','file','accept="image/*"')),a,'Save team');return}
 if(a==='sponsor'){openBranding();return}
 if(a==='settings'){const [low,mid]=bidTierLimits(S);form('Edit bid increment',field('Step below '+low+' PTS',inp('increment',S.increment,'number','min="1" required'))+field('Step from '+low+' PTS',inp('middleStep',S.middleStep??20,'number','min="1" required'))+field('Step from '+mid+' PTS',inp('upperStep',S.upperStep??25,'number','min="1" required')),'settings','Save increment');return}
 if(a.startsWith('exp')){exportDialog(a);return}
 if(a==='csv'||a==='xlsx'){let rows=exportKind==='expPlayers'?[playerColumns,...S.players.map(p=>playerColumns.map(k=>p[k]))]:exportKind==='expResults'?resultRows():exportKind==='expSquads'?squadRows():historyRows();await exportTable('CPL-'+exportKind.slice(3),rows,a);modal.close();return}
 if(a==='import'){form('Import players','<p class="wide">Use the player export as a template. Supply new IDs and place the player table on the first worksheet. Upload photographs after import.</p>'+field('CSV or Excel (.xlsx)',inp('file','','file','accept=".csv,.xlsx" required')),'import','Import players');return}
 if(a==='reset'){openReset();return}
 if(a==='restore'){form('Restore auction','<p class="wide">This replaces auction progress. <a href="#" data-backup>Download a backup first.</a></p>'+field('Backup JSON',inp('file','','file','accept=".json" required'))+field('Type RESTORE',inp('confirm','','text','required pattern="RESTORE"')),'restore','RESTORE');return}
 }catch(err){toast(err.message,true)}
});
document.addEventListener('submit',async e=>{let f=e.target;if(!f.dataset.submit)return;e.preventDefault();if(f.dataset.wait)return;f.dataset.wait='1';let kind=f.dataset.submit,rev=formRev,d=Object.fromEntries(new FormData(f)),action={type:kind};
 try{
 if(kind==='add'||kind==='edit'){let photo=await imageFile(d.image)||playerBy(d.id)?.photo||'';delete d.image;let p={...d,age:d.age===''?null:Number(d.age),base:d.base===''?null:Number(d.base),photo};action=kind==='add'?{type:'players',rows:[p]}:{type:'edit',player:p}}
 if(kind==='team'||kind==='addTeam'){let logo=await imageFile(d.image,true)||teamBy(d.id)?.logo||'';delete d.image;action.team={...d,purse:Number(d.purse),limit:Number(d.limit),logo}}
 if(kind==='manual')action={type:'bid',team:d.team,amount:Number(d.amount)};
 if(kind==='sponsor'){action.name=d.name;action.logo=await imageFile(d.image,true)||(d.removeLogo?'':S.sponsorLogo||'')}
 if(kind==='settings')Object.assign(action,{increment:Number(d.increment),middleStep:Number(d.middleStep),upperStep:Number(d.upperStep)});
 if(kind==='import')action={type:'players',rows:await importPlayers(d.file)};
 if(kind==='delete'||kind==='deleteTeam')action.id=d.id;
 if(kind==='undoSale'){action.id=d.id;action.confirm=true}
 if(kind==='restore'){action.backup=JSON.parse(await d.file.text());action.confirm=d.confirm}
 if(kind==='reset'){action.confirm=d.confirm.toUpperCase()}
 if(await act(action,rev)){modal.close();toast(kind==='undoSale'?'Sale reversed. Team points refunded.':'Saved online')}else if(revision!==rev)modal.close()
 }catch(err){toast(err.message,true)}finally{delete f.dataset.wait}
});
document.addEventListener('input',e=>{
 let f=e.target.closest('dialog form');
 if(!f||!['edit','add','settings','team','addTeam','sponsor'].includes(f.dataset.submit))return;
 f.dataset.dirty='true';
 if(!f.querySelector('.unsaved')){
  let note=document.createElement('small');note.className='unsaved';note.setAttribute('role','status');note.textContent='Unsaved changes';
  f.querySelector('.formfoot').prepend(note)
 }
});
window.addEventListener('beforeunload',e=>{
 if(busy||modal.open&&modal.querySelector('form[data-dirty]')){e.preventDefault();e.returnValue=''}
});
if(validRoom(roomId)){
 $('#projector').href=audiencePage();
 $('#copyAudience').onclick=async()=>{try{await navigator.clipboard.writeText(audiencePage());toast('Audience link copied. It cannot place bids.')}catch{toast('Open Projector view and copy its address.',true)}};
}else $('#copyAudience').hidden=true;
document.addEventListener('click',async e=>{
 if(!e.target.closest('[data-backup]'))return;e.preventDefault();
 try{const r=await apiFetch('/backup',{signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error((await r.json()).error);const url=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=url;a.download='CPL-backup-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}catch(e){toast(e.message,true)}
});
const sync=connect('/state',render);
