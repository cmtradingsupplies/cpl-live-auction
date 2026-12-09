'use strict';
const hostApi='https://cpl-live-auction.leafykangaroo4.chatgpt.site';
const apiBase=location.hostname==='cmtradingsupplies.github.io'?hostApi:location.origin;
const roomId=new URLSearchParams(location.search).get('room')||'';
const isAudience=document.body.classList.contains('broadcast');
const savedRoomsKey='cpl-live-my-rooms-v1';
const validRoom=s=>/^[a-f0-9]{32}$/.test(s);
const validKey=s=>/^[a-f0-9]{64}$/.test(s);
function storedRooms(){try{return JSON.parse(localStorage.getItem(savedRoomsKey)||'{}')}catch{return {}}}
let operatorKey='';
if(!isAudience&&validRoom(roomId)){
 const key=new URLSearchParams(location.hash.slice(1)).get('key')||'';
 operatorKey=validKey(key)?key:storedRooms()[roomId]||'';
 if(validKey(key)){
  try{localStorage.setItem(savedRoomsKey,JSON.stringify({...storedRooms(),[roomId]:key}));history.replaceState(null,'',location.pathname+location.search)}catch{}
 }
}
function viewLink(view,id=roomId,key=''){
 const link=new URL(view+'.html',location.href);
 link.searchParams.set('room',id);
 if(key)link.hash='key='+key;
 return link.href;
}
const roomPage=()=>viewLink('room');
const audiencePage=()=>viewLink('audience');
const endpoint=(path,id=roomId)=>apiBase+'/api/rooms'+(id?'/'+id:'')+path;
async function apiFetch(path,options={}){
 if(!validRoom(roomId))throw Error('Open or create an auction room first.');
 const headers=new Headers(options.headers||{});
 if(!isAudience&&validKey(operatorKey))headers.set('Authorization','Bearer '+operatorKey);
 return fetch(endpoint(path),{...options,headers,cache:'no-store'});
}
let imageCache=new Map();
function imageAttr(path){
 if(!/^\/media\/[a-f0-9]{64}$/.test(path))return '';
 if(isAudience)return 'src="'+endpoint(path)+'"';
 return 'data-room-image="'+path+'"';
}
if(!isAudience&&validRoom(roomId)){
 const loadImages=()=>{
  for(const img of document.querySelectorAll('img[data-room-image]')){
   const path=img.dataset.roomImage;delete img.dataset.roomImage;
   if(!imageCache.has(path))imageCache.set(path,apiFetch(path).then(r=>{if(!r.ok)throw Error();return r.blob()}).then(URL.createObjectURL).catch(()=>{imageCache.delete(path);return ''}));
   imageCache.get(path).then(src=>{if(src&&img.isConnected)img.src=src});
  }
 };
 new MutationObserver(loadImages).observe(document.body,{subtree:true,childList:true});
}
