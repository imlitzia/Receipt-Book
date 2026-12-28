/* View-only page. It holds a view key, which the sheet script only accepts for reading,
   so there is no way to add, change or delete anything from here. */
{
const {esc,catColor,UNASSIGNED,memColor,iso,pd,todayS,mStart,mEnd,fmtD,num,money,homeAmount,bars,sortBudgets,budgetSummary,budgetSlip}=RB;
const $=s=>document.querySelector(s);
const V={data:null,raw:'',page:'receipts',cur:todayS(),bud:null,err:''};

function link(){
  const p=new URLSearchParams(location.hash.slice(1)),url=p.get('u')||'',key=p.get('k')||'';
  return /^https:\/\/script\.google\.com\/[\w\-./]+\/exec$/.test(url)&&key?{url,key}:null;
}
const ERR={
  link:'This link is incomplete. Ask for it to be sent again.',
  bad_view_key:'This link has been turned off or replaced. Ask for a new one.',
  network:'Can’t load the latest figures. Check your connection.'
};
async function load(){
  const l=link();
  if(!l){V.data=null;V.err=ERR.link;return render()}
  try{
    let j;
    try{j=await (await fetch(l.url,{method:'POST',body:JSON.stringify({action:'view',token:l.key})})).json()}catch{throw new Error('network')}
    if(!j||!j.ok)throw new Error(j&&j.error||'error');
    V.err='';const raw=JSON.stringify(j);
    $('#status').textContent='Updated '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
    if(raw===V.raw)return;
    V.raw=raw;V.data=j;render();
  }catch(e){
    V.err=ERR[e.message]||'The figures can’t be loaded right now. Try again later.';
    if(e.message==='bad_view_key'){V.data=null;V.raw=''}
    if(V.data)$('#status').textContent=V.err;else render();
  }
}
function entry(e,cur){
  const items=e.items||[],c=(e.currency||cur).toUpperCase();
  return `<li><div class="ent ro"><span class="t">${esc(e.time||'')}</span><span class="m"><b>${esc(e.merchant||'Untitled')}${e.responsible?` <span class="tag" style="--c:${memColor(e.responsible,V.data.members)}">${esc(e.responsible)}</span>`:''}</b><small><i class="dot" style="background:${catColor(e.category)}"></i>${esc(e.category||'Other')}</small></span><span class="a">${esc(money(num(e.total),c))}</span></div>
  ${items.length?`<details class="its"><summary>${items.length} ${items.length===1?'item':'items'}</summary><ul>${items.map(i=>`<li><span>${esc(i.name)}${num(i.qty)>1?' ×'+num(i.qty):''}</span><span class="mono">${esc(money(num(i.price),c))}</span></li>`).join('')}</ul></details>`:''}</li>`;
}
function receipts(){
  const d=V.data,cur=d.currency,a=mStart(V.cur),b=mEnd(V.cur),list=d.exps.filter(e=>e.date>=a&&e.date<=b);
  const sum=l=>l.reduce((s,e)=>s+homeAmount(e,cur),0),by=k=>{const m={};list.forEach(e=>{const x=k(e);m[x]=(m[x]||0)+homeAmount(e,cur)});return m},fmt=v=>money(v,cur);
  $('#range').textContent=fmtD(a,{month:'long',year:'numeric'});
  $('#sum').innerHTML=`<p class="lab">Spent in ${esc(fmtD(a,{month:'long'}))}</p><p class="big">${esc(fmt(sum(list)))}</p><p class="chg mute">${list.length} ${list.length===1?'receipt':'receipts'}</p><h3>By category</h3>${bars(by(e=>e.category||'Other'),catColor,fmt)}${list.some(e=>e.responsible)?`<h3>By who’s responsible</h3>${bars(by(e=>e.responsible||UNASSIGNED),m=>memColor(m,d.members),fmt)}`:''}`;
  const days=[...new Set(list.map(e=>e.date))].sort().reverse();
  $('#slips').innerHTML=days.length?days.map(day=>{const l=list.filter(e=>e.date===day).sort((x,y)=>(x.time||'').localeCompare(y.time||''));
    return `<article class="slip"><header class="sh"><span class="dlink">${esc(fmtD(day,{weekday:'long',day:'numeric',month:'long'}))}</span><span class="mute">${l.length} ${l.length===1?'receipt':'receipts'}</span></header><ul class="ents">${l.map(e=>entry(e,cur)).join('')}</ul><div class="tot"><span>Total</span><b>${esc(fmt(sum(l)))}</b></div></article>`}).join(''):'<div class="empty"><p>No receipts in this month.</p></div>';
}
function budgets(){
  const d=V.data,buds=sortBudgets(d.buds),b=buds.find(x=>x.id===V.bud)||buds[0];
  $('#sum').hidden=!b;
  if(!b){$('#slips').innerHTML='<div class="empty"><p>No budgets yet.</p></div>';return}
  $('#sum').innerHTML=budgetSummary(b,buds,d.uses,d.currency,false);
  $('#slips').innerHTML=budgetSlip(b,d.uses,d.currency,false);
}
function render(){
  document.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.page===V.page)));
  $('#mbar').hidden=V.page!=='receipts'||!V.data;$('#sum').hidden=!V.data;
  if(!V.data){$('#slips').innerHTML=`<div class="empty"><p>${esc(V.err||'Loading…')}</p></div>`;if(V.err)$('#status').textContent='Not available';return}
  V.page==='budgets'?budgets():receipts();
}
function go(n){const d=pd(V.cur);V.cur=iso(new Date(d.getFullYear(),d.getMonth()+n,1));render()}
document.addEventListener('click',ev=>{
  const t=ev.target.closest('button');if(!t)return;
  if(t.dataset.page){V.page=t.dataset.page;render()}
  else if(t.dataset.bud){V.bud=t.dataset.bud;render()}
  else if(t.id==='prev')go(-1);
  else if(t.id==='next')go(1);
  else if(t.id==='nowBtn'){V.cur=todayS();render()}
});
addEventListener('hashchange',()=>{V.data=null;V.raw='';V.err='';render();load()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')load()});
setInterval(()=>{if(document.visibilityState==='visible')load()},120000);
render();load();
}
