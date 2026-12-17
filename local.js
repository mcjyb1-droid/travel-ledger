// 서버 없이 이 기기에만 저장하는 저장소, 영수증 판독(Gemini), 백업
{
const COL=['base','plans','expenses','meta'],KEY='tl-data',GK='tl-gemini-key';
let D={};try{D=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
for(const c of COL)D[c]??={};
// 일정에서 뺀 기본 항목: 이미 저장된 기기와 예전 백업에서도 지운다
const drop=()=>{const d=D.base.d0,x=['r57','r59'];if(d?.v?.items?.some(i=>x.includes(i.id)))D.base.d0={v:{...d.v,items:d.v.items.filter(i=>!x.includes(i.id))},t:2};for(const i of x)delete D.plans[i];if(D.expenses.x3?.v)D.expenses.x3={v:null,t:Date.now()}};drop();
const subs={},save=()=>localStorage.setItem(KEY,JSON.stringify(D));
const snap=c=>{const docs=Object.entries(D[c]).filter(([,r])=>r.v).map(([id,r])=>({id,exists:true,data:()=>r.v}));return{docs,size:docs.length,metadata:{fromCache:false}}};
const fire=()=>{for(const c of COL)subs[c]?.(snap(c))};
const write=(p,v)=>{const[c,id]=p.split('/'),old=D[c][id];D[c][id]={v,t:Date.now()};try{save()}catch{if(old)D[c][id]=old;else delete D[c][id];throw{code:'quota_exceeded'}}};
// 같은 기록은 나중에 고친 쪽을 남긴다
const merge=x=>{let n=0;for(const c of COL)for(const[id,r]of Object.entries(x?.[c]||{}))if(r&&typeof r.t==='number'&&(r.v===null||typeof r.v==='object')&&!(D[c][id]?.t>=r.t)){D[c][id]={v:r.v,t:r.t};n++}drop();save();fire();return n};
addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){D=JSON.parse(e.newValue);fire()}});
const idb=new Promise((r,j)=>{const q=indexedDB.open('travel-ledger',1);q.onupgradeneeded=()=>q.result.createObjectStore('photos');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});idb.catch(()=>{});
const px=async(m,f)=>{const s=(await idb).transaction('photos',m).objectStore('photos'),q=f(s);return new Promise((r,j)=>{q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)})};
const b64=b=>new Promise((r,j)=>{const f=new FileReader;f.onload=()=>r(f.result.split(',')[1]);f.onerror=j;f.readAsDataURL(b)});
const unb=(s,type)=>new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],{type});
const db={doc:p=>({set:async v=>write(p,v),delete:async()=>write(p,null)}),collection:c=>({onSnapshot:f=>{subs[c]=f;setTimeout(()=>f(snap(c)))}})};
// 사진은 ArrayBuffer로 보관한다
const assets={upload:async b=>{const id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),buf=await b.arrayBuffer();await px('readwrite',s=>s.put(buf,id));return{id}}};
const downloads={save:async({filename,data})=>{const f=new File([data],filename,{type:data.type||'application/octet-stream'});
 if(/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1&&navigator.canShare?.({files:[f]})){try{return await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')throw{code:'declined'}}}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}};
// Gemini
const API='https://generativelanguage.googleapis.com/v1beta/';let model;
const call=async(path,opt={})=>{const key=localStorage.getItem(GK);if(!key)throw{code:'no_key'};let r;try{r=await fetch(API+path,{...opt,headers:{'x-goog-api-key':key,'content-type':'application/json'}})}catch(e){throw{code:e.name==='AbortError'?'cancelled':'network'}}
 if(r.ok)return r.json();const t=await r.text();throw{code:r.status===429?'rate_limited':/API.?key/i.test(t)||r.status===401||r.status===403?'bad_key':r.status===404?'no_model':'upstream_error'}};
async function pick(){if(model)return model;const l=(await call('models?pageSize=1000')).models||[],v=n=>parseFloat(n.match(/gemini-([\d.]+)/)[1]);
 const f=l.filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>m.name).filter(n=>/^models\/gemini-[\d.]+-flash$/.test(n)).sort((a,b)=>v(b)-v(a));return model=f[0]||'models/gemini-flash-latest'}
const sample=()=>{};sample.limits=async()=>({images:{}});
sample.json=async(prompt,{images,signal})=>{const img=await b64(images[0]),m=await pick(),r=await call(m+':generateContent',{method:'POST',signal,body:JSON.stringify({contents:[{role:'user',parts:[{inline_data:{mime_type:'image/jpeg',data:img}},{text:prompt}]}],generationConfig:{responseMimeType:'application/json',temperature:0}})});
 const t=(r.candidates?.[0]?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('');try{return JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1))}catch{throw{code:'invalid_json'}}};
// 암호화된 여행 자료
async function unlock(code){const b=new Uint8Array(await(await fetch('trip.enc')).arrayBuffer()),k=await crypto.subtle.importKey('raw',new TextEncoder().encode(code.toLowerCase().replace(/[^a-z0-9]/g,'')),'PBKDF2',false,['deriveKey']),
 a=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b.slice(0,16),iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['decrypt']);
 merge(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(16,28)},a,b.slice(28)))))}
const ask=({title,text,label,link,value='',go})=>{const d=document.createElement('dialog');d.innerHTML=`<form novalidate><div class="fh"><h2 tabindex="-1" autofocus>${title}</h2><button type="button" class="t">닫기</button></div><p>${text}</p>${link||''}<label class="f">${label}<input id="ask-in" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><p class="err" role="alert"></p><div class="ff"><button class="p">확인</button></div></form>`;
 document.body.append(d);const i=d.querySelector('input'),b=d.querySelector('.p'),er=d.querySelector('.err');i.value=value;d.querySelector('.t').onclick=()=>d.close();d.onclose=()=>d.remove();
 d.querySelector('form').onsubmit=async e=>{e.preventDefault();b.disabled=true;er.textContent='';try{await go(i.value.trim());d.close()}catch(x){er.textContent=x?.msg||'처리하지 못했습니다. 다시 시도해 주세요.'}b.disabled=false};d.showModal()};
self.LOCAL={photo:async id=>{const b=await px('readonly',s=>s.get(id));return b&&new Blob([b],{type:'image/jpeg'})},
 code:()=>ask({title:'여행 일정 열기',text:'받으신 비밀 코드를 넣으면 일정과 예상 비용이 채워집니다. 이 기기에서는 한 번만 넣으면 됩니다.',label:'비밀 코드',go:async v=>{try{await unlock(v)}catch(e){throw{msg:e?.name==='OperationError'?'코드가 맞지 않습니다.':'일정 파일을 열지 못했습니다. 인터넷 연결을 확인해 주세요.'}}}}),
 key:then=>ask({title:'Gemini API 키',text:'영수증 자동 판독에 씁니다. 키는 이 기기에만 저장되고, 영수증 사진은 판독할 때 Google로 전송됩니다.',label:'API 키',link:'<p><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio에서 키 받기</a></p>',value:localStorage.getItem(GK)||'',go:async v=>{const old=localStorage.getItem(GK);if(!v){localStorage.removeItem(GK);return}localStorage.setItem(GK,v);model=null;try{await pick()}catch(e){if(e.code==='bad_key'){old?localStorage.setItem(GK,old):localStorage.removeItem(GK);throw{msg:'키가 맞지 않습니다.'}}if(e.code==='network')throw{msg:'키는 저장했지만 인터넷이 연결되지 않아 확인하지 못했습니다.'}}then?.()}}),
 backup:async()=>{const photos={};for(const r of Object.values(D.expenses))if(r.v?.photo){const b=await LOCAL.photo(r.v.photo).catch(()=>0);if(b)photos[r.v.photo]=await b64(b)}
  const n=new Date,s=n.getFullYear()+String(n.getMonth()+1).padStart(2,'0')+String(n.getDate()).padStart(2,'0');await downloads.save({filename:`여행가계부_백업_${s}.json`,data:new Blob([JSON.stringify({app:'travel-ledger',data:D,photos})],{type:'application/json'})})},
 restore:async f=>{const j=JSON.parse(await f.text());if(j.app!=='travel-ledger')throw 0;for(const[id,s]of Object.entries(j.photos||{})){const b=await unb(s).arrayBuffer();await px('readwrite',t=>t.put(b,id))}return merge(j.data)}};
self.claude={use:async n=>({db,assets,sample,downloads})[n]||null};
const h=location.hash.match(/^#k=([\w-]+)/);if(h)unlock(h[1]).catch(()=>{});
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
