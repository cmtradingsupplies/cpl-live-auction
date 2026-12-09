'use strict';
const at=id=>document.getElementById(id);
const hexKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
function show(id,key){
 at('privateLink').value=viewLink('room',id,key);at('publicLink').value=viewLink('audience',id);
 at('openRoom').href=at('privateLink').value;at('openAudience').href=at('publicLink').value;at('after').hidden=false;
}
for(const [btn,field] of [['copyPrivate','privateLink'],['copyPublic','publicLink']])at(btn).onclick=async()=>{
 try{await navigator.clipboard.writeText(at(field).value);at(btn).textContent='Copied'}catch{at(field).focus();at(field).select()}
};
function recent(){
 const list=at('roomList');list.replaceChildren();
 for(const [id,key] of Object.entries(storedRooms()).reverse()){
  if(!validRoom(id)||!validKey(key))continue;
  const p=document.createElement('p'),a=document.createElement('a');a.href=viewLink('room',id,key);a.textContent='Open room '+id.slice(0,8);p.append(a);list.append(p);
 }
 at('recent').hidden=!list.children.length;
}
recent();
at('create').onclick=async()=>{
 at('create').disabled=true;at('setupStatus').textContent='Creating your auction…';
 const key=hexKey();
 try{
  const r=await fetch(endpoint('', ''),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key}),signal:AbortSignal.timeout(12000)});
  const doc=await r.json();if(!r.ok||!validRoom(doc.room))throw Error(doc.error||'Unable to create a room');
  try{localStorage.setItem(savedRoomsKey,JSON.stringify({...storedRooms(),[doc.room]:key}));}catch{}
  at('setupStatus').textContent='Your room is ready.';show(doc.room,key);recent();
 }catch(e){at('setupStatus').textContent=e.message||'Cannot reach the auction service'}
 finally{at('create').disabled=false}
};
