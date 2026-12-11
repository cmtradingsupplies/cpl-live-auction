'use strict';
const playerColumns=['id','name','age','role','batting','bowling','base','batStats','bowlStats','bio'];
function download(name,blob){let u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)}
function parseCSV(text){let rows=[],row=[],field='',quoted=false;text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){let c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++}else if(c==='"')quoted=false;else field+=c}
 else if(c==='"'&&!field)quoted=true;else if(c===','){row.push(field);field=''}else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);rows.push(row);row=[];field=''}else field+=c}
 if(quoted)throw Error('Unclosed CSV quote');row.push(field);rows.push(row);return rows.filter(r=>r.some(x=>String(x).trim()))}
const sheetNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',relNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkgNS='http://schemas.openxmlformats.org/package/2006/relationships';
function colName(i){let name='';for(i++;i;i=Math.floor((i-1)/26))name=String.fromCharCode(65+(i-1)%26)+name;return name}
async function exportTable(name,rows,kind){
 if(kind==='csv'){let lines=rows.map(row=>row.map(v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(','));download(name+'.csv',new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/csv'}));return}
 let z=new JSZip();z.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
 function rel(type,target){return '<Relationships xmlns="'+pkgNS+'"><Relationship Id="rId1" Type="'+relNS+'/'+type+'" Target="'+target+'"/></Relationships>'}
 z.file('_rels/.rels',rel('officeDocument','xl/workbook.xml'));z.file('xl/_rels/workbook.xml.rels',rel('worksheet','worksheets/sheet1.xml'));z.file('xl/workbook.xml','<workbook xmlns="'+sheetNS+'" xmlns:r="'+relNS+'"><sheets><sheet name="CPL" sheetId="1" r:id="rId1"/></sheets></workbook>');
 z.file('xl/worksheets/sheet1.xml','<worksheet xmlns="'+sheetNS+'"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+colName(j)+(i+1)+'" '+(typeof v==='number'?'><v>'+v+'</v>':'t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is>')+'</c>').join('')+'</row>').join('')+'</sheetData></worksheet>');
 download(name+'.xlsx',await z.generateAsync({type:'blob',compression:'DEFLATE'}))}
async function readBook(file){
 let z=await JSZip.loadAsync(file);
 async function xml(path){let entry=z.file(path);if(!entry)throw Error('Missing Excel component: '+path);let doc=new DOMParser().parseFromString(await entry.async('string'),'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('Unreadable Excel worksheet');return doc}
 const nodes=(el,name)=>[...el.getElementsByTagNameNS('*',name)];const value=el=>nodes(el,'t').map(n=>n.textContent).join('');
 let book=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels'),rid=nodes(book,'sheet')[0]?.getAttributeNS(relNS,'id');let target=nodes(rels,'Relationship').find(r=>r.getAttribute('Id')===rid)?.getAttribute('Target');if(!target)throw Error('No first worksheet');
 let shared=z.file('xl/sharedStrings.xml')?nodes(await xml('xl/sharedStrings.xml'),'si').map(value):[];
 let doc=await xml(new URL(target,'http://local/xl/workbook.xml').pathname.slice(1));
 return nodes(doc,'row').map(r=>{let row=[];for(let c of nodes(r,'c')){let ref=c.getAttribute('r')||'',letters=ref.match(/^[A-Z]+/)?.[0];if(!letters)continue;let j=[...letters].reduce((n,l)=>n*26+l.charCodeAt(0)-64,0)-1;let v=nodes(c,'v')[0]?.textContent||'';row[j]=c.getAttribute('t')==='s'?shared[Number(v)]:c.getAttribute('t')==='inlineStr'?value(c):v}return row}).filter(r=>r.some(v=>String(v??'').trim()))}
async function importPlayers(file){if(!file||file.size>12*1024*1024)throw Error('Choose a CSV or XLSX under 12 MB');
 let rows=file.name.toLowerCase().endsWith('.xlsx')?await readBook(file):parseCSV(await file.text());if(!rows.length)throw Error('Empty player file');let headers=rows.shift().map(h=>String(h).trim());for(let k of playerColumns.slice(0,7))if(!headers.includes(k))throw Error('Missing column: '+k);
 return rows.map(r=>Object.fromEntries(playerColumns.map(k=>{let v=r[headers.indexOf(k)]??'';return [k,k==='base'||k==='age'?(String(v).trim()?Number(v):null):String(v)]})))}

