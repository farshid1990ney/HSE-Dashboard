/* HSE Lead & Zinc Dashboard — shared application core (no server required) */
(function(){
'use strict';
const DEFAULT_URL='https://docs.google.com/spreadsheets/d/e/2PACX-1vSqOGc0KoLpI5dDQYHftcSYpTVXaNErrIQ24mI3LHII4F-odahChlkAFP8DTtO7J69RgHMIajJT-blD/pub?output=xlsx';
const CONFIG={
  version:'1.0.0', defaultUrl:DEFAULT_URL,
  sheets:{water:'آزمایشات آب',health:'معاینات طب کار',incidents:'حوادث',limits:'حدود مجاز',settings:'تنظیمات'},
  waterParams:['pH','TSS (mg/L)','TDS (mg/L)','COD (mg/L)','BOD (mg/L)','سرب (mg/L)','روی (mg/L)','کادمیوم (mg/L)','مس (mg/L)','آرسنیک (mg/L)','آهن (mg/L)','سیانید (mg/L)','سولفات (mg/L)','سختی (mg/L)'],
  paramLabels:{'pH':'pH','TSS (mg/L)':'TSS','TDS (mg/L)':'TDS','COD (mg/L)':'COD','BOD (mg/L)':'BOD','سرب (mg/L)':'سرب','روی (mg/L)':'روی','کادمیوم (mg/L)':'کادمیوم','مس (mg/L)':'مس','آرسنیک (mg/L)':'آرسنیک','آهن (mg/L)':'آهن','سیانید (mg/L)':'سیانید','سولفات (mg/L)':'سولفات','سختی (mg/L)':'سختی'},
  colors:['#087f74','#db9b22','#367ec4','#7651c9','#d74747','#42a173','#d46e34','#5f7380','#1aa6b7','#a66286']
};
const state={data:null,source:'loading',lastSync:null,charts:{},settings:{},loadingPromise:null};
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const rawNum=v=>{if(typeof v==='number')return v; if(v===null||v==='')return NaN; const s=String(v).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٬,]/g,'').replace('٫','.'); return Number(s)};
const isNum=v=>Number.isFinite(rawNum(v));
const fmt=(v,d=0)=>{const n=rawNum(v);return Number.isFinite(n)?new Intl.NumberFormat('fa-IR',{maximumFractionDigits:d,minimumFractionDigits:0}).format(n):'—'};
const fa=v=>String(v??'').replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const pct=(a,b,d=0)=>b?fmt((a/b)*100,d)+'٪':'—';
const mean=a=>{const x=a.map(rawNum).filter(Number.isFinite);return x.length?x.reduce((s,v)=>s+v,0)/x.length:NaN};
const sum=a=>a.map(rawNum).filter(Number.isFinite).reduce((s,v)=>s+v,0);
const median=a=>{const x=a.map(rawNum).filter(Number.isFinite).sort((p,q)=>p-q);if(!x.length)return NaN;const m=Math.floor(x.length/2);return x.length%2?x[m]:(x[m-1]+x[m])/2};
const unique=a=>[...new Set(a.filter(v=>v!==''&&v!=null))];
const groupBy=(a,key)=>a.reduce((o,x)=>{const k=typeof key==='function'?key(x):x[key];(o[k??'نامشخص']??=[]).push(x);return o},{});
const countBy=(a,key)=>Object.entries(groupBy(a,key)).map(([label,rows])=>({label,value:rows.length,rows})).sort((a,b)=>b.value-a.value);
const sortDate=(a,key='تاریخ',desc=false)=>[...a].sort((x,y)=>(String(x[key]||'').localeCompare(String(y[key]||''),'en'))*(desc?-1:1));
const debounce=(fn,t=250)=>{let id;return(...args)=>{clearTimeout(id);id=setTimeout(()=>fn(...args),t)}};
const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const unitOf=p=>{const m=String(p).match(/\((.*?)\)/);return m?m[1]:(p==='pH'?'-':'')};
const bareParam=p=>CONFIG.paramLabels[p]||String(p).replace(/\s*\(.*\)/,'');
const norm=s=>String(s??'').replace(/[‌\s_-]/g,'').toLowerCase();
function cleanUrl(input){
  let s=String(input||'').trim(); const m=s.match(/https:\/\/docs\.google\.com\/spreadsheets\/[^\s\]\)]+/); if(m)s=m[0];
  s=s.replace(/[\]\)]+$/,'').replace(/&amp;/g,'&');
  if(!s.includes('output=xlsx'))s+=(s.includes('?')?'&':'?')+'output=xlsx';
  return s;
}
function getStored(k,fallback=null){try{const v=localStorage.getItem(k);return v===null?fallback:JSON.parse(v)}catch{return fallback}}
function setStored(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
function getSettings(){return {...{sheetUrl:DEFAULT_URL,theme:'system',accent:'teal',orgName:'کارخانه فرآوری سرب و روی',workforce:187,monthlyHours:33000,leadLimit:40},...getStored('hse-settings',{})}}
function applyTheme(){
  state.settings=getSettings();let t=state.settings.theme||'system';if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
  document.documentElement.dataset.theme=t;document.documentElement.dataset.accent=state.settings.accent||'teal';
}
function icon(name){const paths={
 dashboard:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/>',
 water:'<path d="M12 2S5.5 9.1 5.5 14.3a6.5 6.5 0 0 0 13 0C18.5 9.1 12 2 12 2Z"/><path d="M9 15.5a3.3 3.3 0 0 0 3 2"/>',
 health:'<path d="M19 14c1.5-1.5 3-3.3 3-5.5A4.5 4.5 0 0 0 17.5 4c-2.2 0-3.6 1.5-5.5 3.5C10.1 5.5 8.7 4 6.5 4A4.5 4.5 0 0 0 2 8.5C2 14 12 21 12 21s1.7-1.2 3.7-2.8"/><path d="M8 14h2l1-3 2 6 1-3h4"/>',
 incident:'<path d="M10.3 3.5 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.5a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
 report:'<path d="M6 2h9l5 5v15H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"/><path d="M14 2v6h6M8 17v-4M12 17V9M16 17v-6"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.6v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>',
 refresh:'<path d="M20 7h-5V2"/><path d="M20 7a9 9 0 1 0 2 6"/>', sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>', menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',download:'<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
 filter:'<path d="M4 4h16l-6 7v6l-4 2v-8Z"/>', search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', print:'<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6Z"/>',
 eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>', info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
 check:'<path d="m5 12 4 4L19 6"/>',alert:'<path d="M10.3 3.5 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.5a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
 close:'<path d="M6 6l12 12M18 6 6 18"/>',table:'<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18"/>',trend:'<path d="m3 17 6-6 4 4 8-9"/><path d="M15 6h6v6"/>',shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-5"/>'};return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]||paths.info}</svg>`}
function setLoading(show,text='در حال دریافت داده‌های گوگل شیت…'){
 let el=$('#loadingOverlay');if(show){if(!el){el=document.createElement('div');el.id='loadingOverlay';el.className='loading-overlay';el.innerHTML=`<div class="loader-box"><div class="spinner"></div><strong>${esc(text)}</strong><small>در صورت اختلال، نسخه پشتیبان نمایش داده می‌شود</small></div>`;document.body.append(el)}}else el?.remove();
}
function toast(title,msg='',type='success',timeout=4200){let stack=$('.toast-stack');if(!stack){stack=document.createElement('div');stack.className='toast-stack';document.body.append(stack)}const el=document.createElement('div');el.className=`toast ${type}`;el.innerHTML=`<div>${icon(type==='error'?'alert':type==='warning'?'alert':'check')}</div><div><strong>${esc(title)}</strong><small>${esc(msg)}</small></div><button aria-label="بستن">×</button>`;el.querySelector('button').onclick=()=>el.remove();stack.append(el);setTimeout(()=>el.remove(),timeout)}
function setSourceStatus(kind,message){state.source=kind;$$('[data-source-dot]').forEach(x=>x.className=`source-dot ${kind==='live'?'live':kind==='error'?'error':''}`);$$('[data-source-status]').forEach(x=>x.textContent=message||({live:'متصل به گوگل شیت',cache:'نسخه ذخیره‌شده',demo:'داده آزمایشی',error:'خطا در اتصال',loading:'در حال اتصال…'}[kind]));const t=state.lastSync?`آخرین همگام‌سازی: ${fa(new Date(state.lastSync).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'}))}`:'اتصال خودکار فعال';$$('[data-source-time]').forEach(x=>x.textContent=t)}
function findSheet(wb,target){const exact=wb.SheetNames.find(x=>x===target);if(exact)return exact;return wb.SheetNames.find(x=>norm(x)===norm(target))}
function parseWorkbook(buf){const wb=XLSX.read(buf,{type:'array',cellDates:false});const out={};Object.values(CONFIG.sheets).forEach(target=>{const name=findSheet(wb,target);out[target]=name?XLSX.utils.sheet_to_json(wb.Sheets[name],{defval:'',raw:true}):[]});return out}
function validateData(d){const missing=[];Object.values(CONFIG.sheets).slice(0,3).forEach(s=>{if(!Array.isArray(d?.[s]))missing.push(s)});if(missing.length)throw new Error('شیت‌های ضروری پیدا نشد: '+missing.join('، '));return d}
async function loadData(force=false){
 if(state.loadingPromise&&!force)return state.loadingPromise;
 state.loadingPromise=(async()=>{setLoading(true);setSourceStatus('loading','در حال اتصال…');state.settings=getSettings();const url=cleanUrl(state.settings.sheetUrl||DEFAULT_URL);
 try{const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw new Error('HTTP '+res.status);const buf=await res.arrayBuffer();const data=validateData(parseWorkbook(buf));state.data=data;state.lastSync=new Date().toISOString();setStored('hse-cache',{at:state.lastSync,url,data});setSourceStatus('live','متصل به گوگل شیت');if(force)toast('داده‌ها به‌روز شد','اطلاعات جدید با موفقیت از گوگل شیت دریافت شد');return data}
 catch(err){console.warn('Live sheet failed:',err);const cache=getStored('hse-cache');if(cache?.data&&(!cache.url||cache.url===url)){state.data=cache.data;state.lastSync=cache.at;setSourceStatus('cache','نسخه ذخیره‌شده');toast('اتصال زنده برقرار نشد','آخرین نسخه ذخیره‌شده نمایش داده شد.','warning')}else{state.data=validateData(window.HSE_DEMO_DATA||{});state.lastSync=null;setSourceStatus('demo','داده آزمایشی');toast('نمایش داده آزمایشی','برای دریافت زنده، آدرس گوگل شیت را در تنظیمات بررسی کنید.','warning')}return state.data}
 finally{setLoading(false);state.loadingPromise=null}}
 )();return state.loadingPromise
}
function sheet(key){return state.data?.[CONFIG.sheets[key]]||[]}
function settingRows(){const o={};sheet('settings').forEach(r=>o[String(r['کلید']||'')]=r['مقدار']);return o}
function limitFor(point,param){const b=bareParam(param);return sheet('limits').find(r=>norm(r['نقطه نمونه‌برداری'])===norm(point)&&norm(r['پارامتر'])===norm(b))||null}
function checkLimit(value,limit){const n=rawNum(value);if(!Number.isFinite(n)||!limit)return null;const min=rawNum(limit['حداقل']),max=rawNum(limit['حداکثر']);if(Number.isFinite(min)&&n<min)return false;if(Number.isFinite(max)&&n>max)return false;return true}
function waterCompliance(rows=sheet('water')){let checked=0,ok=0,bad=[];rows.forEach(r=>CONFIG.waterParams.forEach(p=>{const l=limitFor(r['نقطه نمونه‌برداری'],p);if(l&&isNum(r[p])){checked++;if(checkLimit(r[p],l))ok++;else bad.push({row:r,param:p,limit:l,value:r[p]})}}));return{checked,ok,bad,rate:checked?ok/checked*100:NaN}}
function updateThemeCharts(){Object.values(state.charts).forEach(c=>{try{const dark=document.documentElement.dataset.theme==='dark';c.options.scales&&Object.values(c.options.scales).forEach(s=>{if(s.grid)s.grid.color=css('--chart-grid');if(s.ticks)s.ticks.color=css('--muted');if(s.title)s.title.color=css('--muted')});if(c.options.plugins?.legend?.labels)c.options.plugins.legend.labels.color=css('--text');c.update()}catch{}})}
function makeChart(id,config){const canvas=typeof id==='string'?document.getElementById(id):id;if(!canvas||!window.Chart)return null;if(state.charts[canvas.id])state.charts[canvas.id].destroy();Chart.defaults.font.family='HSEVazir, Tahoma, sans-serif';Chart.defaults.color=css('--muted');Chart.defaults.borderColor=css('--chart-grid');const base={responsive:true,maintainAspectRatio:false,animation:{duration:550},interaction:{intersect:false,mode:'index'},plugins:{legend:{position:'bottom',rtl:true,labels:{usePointStyle:true,pointStyle:'circle',boxWidth:7,boxHeight:7,padding:16,color:css('--text'),font:{size:11}}},tooltip:{rtl:true,titleAlign:'right',bodyAlign:'right',backgroundColor:css('--text'),titleColor:css('--surface'),bodyColor:css('--surface'),padding:11,displayColors:true}},scales:{x:{grid:{display:false,color:css('--chart-grid')},ticks:{color:css('--muted'),font:{size:10}}},y:{beginAtZero:true,grid:{color:css('--chart-grid')},ticks:{color:css('--muted'),font:{size:10}}}}};config.options=deepMerge(base,config.options||{});state.charts[canvas.id]=new Chart(canvas,config);return state.charts[canvas.id]}
function deepMerge(a,b){const o={...a};Object.keys(b).forEach(k=>{if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==='object')o[k]=deepMerge(a[k],b[k]);else o[k]=b[k]});return o}
function exportCSV(rows,filename='report.csv',columns=null){if(!rows?.length)return toast('داده‌ای برای خروجی وجود ندارد','','warning');const cols=columns||Object.keys(rows[0]);const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const csv='\ufeff'+[cols.map(q).join(','),...rows.map(r=>cols.map(c=>q(r[c])).join(','))].join('\r\n');download(new Blob([csv],{type:'text/csv;charset=utf-8'}),filename)}
function exportXLSX(rows,filename='report.xlsx',sheetName='گزارش'){if(!rows?.length)return toast('داده‌ای برای خروجی وجود ندارد','','warning');const ws=XLSX.utils.json_to_sheet(rows);ws['!views']=[{rightToLeft:true}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,sheetName.slice(0,31));XLSX.writeFile(wb,filename)}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function renderOptions(el,items,allLabel=null){if(!el)return;const cur=el.value;el.innerHTML=(allLabel!==null?`<option value="">${esc(allLabel)}</option>`:'')+items.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');if([...el.options].some(o=>o.value===cur))el.value=cur}
function modal({title,body,confirmText='تأیید',cancelText='انصراف',danger=false}){return new Promise(resolve=>{const wrap=document.createElement('div');wrap.className='modal-backdrop open';wrap.innerHTML=`<div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><h2>${esc(title)}</h2><button class="icon-btn modal-close">${icon('close')}</button></div><div class="modal-body">${body}</div><div class="modal-foot"><button class="btn cancel">${esc(cancelText)}</button><button class="btn ${danger?'btn-danger':'btn-primary'} confirm">${esc(confirmText)}</button></div></div>`;document.body.append(wrap);const done=v=>{wrap.remove();resolve(v)};wrap.querySelector('.confirm').onclick=()=>done(true);wrap.querySelector('.cancel').onclick=wrap.querySelector('.modal-close').onclick=()=>done(false);wrap.onclick=e=>{if(e.target===wrap)done(false)}})}
function kpi(el,{label,value,foot='',iconName='trend',color='primary',trend=''}){if(typeof el==='string')el=$(el);if(!el)return;const map={primary:['var(--primary)','var(--primary-soft)'],danger:['var(--danger)','var(--danger-soft)'],warning:['var(--warning)','var(--warning-soft)'],success:['var(--success)','var(--success-soft)'],info:['var(--info)','var(--info-soft)']};const c=map[color]||map.primary;el.className='card kpi';el.style.setProperty('--kpi-color',c[0]);el.style.setProperty('--kpi-soft',c[1]);el.innerHTML=`<div class="kpi-icon">${icon(iconName)}</div><div class="kpi-body"><div class="kpi-label">${esc(label)}</div><div class="kpi-value">${value}</div><div class="kpi-foot">${trend?`<span class="trend ${trend.type||''}">${esc(trend.text||'')}</span>`:''}${foot}</div></div>`}
function initShell(){
 applyTheme();const page=document.body.dataset.page;$$('.nav-link').forEach(a=>a.classList.toggle('active',a.dataset.page===page));
 $$('.menu-btn').forEach(b=>b.onclick=()=>document.body.classList.add('sidebar-open'));$('.mobile-backdrop')?.addEventListener('click',()=>document.body.classList.remove('sidebar-open'));$$('.nav-link').forEach(a=>a.onclick=()=>document.body.classList.remove('sidebar-open'));
 $$('.sync-btn').forEach(b=>b.onclick=async()=>{b.classList.add('loading');await loadData(true);b.classList.remove('loading');document.dispatchEvent(new CustomEvent('hse:data',{detail:state.data}))});
 $$('.theme-toggle').forEach(b=>b.onclick=()=>{const now=document.documentElement.dataset.theme;const next=now==='dark'?'light':'dark';const s=getSettings();s.theme=next;setStored('hse-settings',s);applyTheme();b.innerHTML=icon(next==='dark'?'sun':'moon');updateThemeCharts();document.dispatchEvent(new Event('hse:theme'))});
 $$('.theme-toggle').forEach(b=>b.innerHTML=icon(document.documentElement.dataset.theme==='dark'?'sun':'moon'));
 $$('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
 if(matchMedia)matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(getSettings().theme==='system'){applyTheme();updateThemeCharts()}});
 const interval=Number(getSettings().syncInterval||0);if(interval>0&&!state.syncTimer)state.syncTimer=setInterval(async()=>{await loadData(true);document.dispatchEvent(new CustomEvent('hse:data',{detail:state.data}))},interval*60000);
 if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('./service-worker.js').catch(()=>{});
}
async function ready(fn){initShell();await loadData();document.dispatchEvent(new CustomEvent('hse:ready',{detail:state.data}));if(fn)fn(state.data)}
window.HSE={CONFIG,state,$,$$,esc,rawNum,isNum,fmt,fa,pct,mean,sum,median,unique,groupBy,countBy,sortDate,debounce,css,unitOf,bareParam,norm,cleanUrl,getStored,setStored,getSettings,applyTheme,icon,toast,setSourceStatus,loadData,sheet,settingRows,limitFor,checkLimit,waterCompliance,makeChart,exportCSV,exportXLSX,download,renderOptions,modal,kpi,ready};
})();
