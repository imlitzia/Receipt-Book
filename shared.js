/* Helpers used by both the app (app.js) and the view-only page (view.js). Nothing here can change data. */
const RB=(()=>{
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CATS=[['Groceries','#3f8a4e'],['Eating out','#c8371e'],['Transport','#2f6db5'],['Shopping','#8a4fb0'],['Home & utilities','#b07a14'],['Health','#1f8a8a'],['Fun & hobbies','#d1567f'],['Bills & subscriptions','#5c6670'],['Travel','#2b7f9f'],['Other','#8b8378']];
const catColor=c=>(CATS.find(x=>x[0]===c)||CATS[9])[1];
const MCOLS=['#2f6db5','#c8371e','#3f8a4e','#8a4fb0','#b07a14','#1f8a8a','#d1567f','#5c6670'];
const UNASSIGNED='Not assigned';
const memColor=(m,members)=>{if(!m||m===UNASSIGNED)return '#8b8378';const i=members.indexOf(m);if(i>=0)return MCOLS[i%MCOLS.length];let h=0;for(const c of m)h=(h*31+c.charCodeAt(0))>>>0;return MCOLS[h%MCOLS.length]};
const pad=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const todayS=()=>iso(new Date());
const mStart=s=>s.slice(0,8)+'01';
const mEnd=s=>{const d=pd(s);return iso(new Date(d.getFullYear(),d.getMonth()+1,0))};
const fmtD=(s,o)=>pd(s).toLocaleDateString(undefined,o);
const num=v=>{const n=parseFloat(String(v??'').replace(/[^0-9.\-]/g,''));return isFinite(n)?n:0};
function money(n,cur,compact){try{return new Intl.NumberFormat(undefined,compact?{style:'currency',currency:cur,notation:'compact',maximumFractionDigits:1}:{style:'currency',currency:cur}).format(n||0)}catch{return cur+' '+(Math.round((n||0)*100)/100)}}
/* What an expense counts as in the home currency. */
const homeAmount=(e,cur)=>((e.currency||cur).toUpperCase()===cur?num(e.total):num(e.conv));
function bars(sums,color,fmt){
  const rows=Object.entries(sums).filter(r=>r[1]>0).sort((a,b)=>b[1]-a[1]);
  if(!rows.length)return '<p class="mute">Nothing spent in this period.</p>';
  const max=rows[0][1],t=rows.reduce((s,r)=>s+r[1],0);
  return `<div class="bars">${rows.map(([k,v],i)=>`<div class="br"><span class="bl"><i class="dot" style="background:${color(k)}"></i>${esc(k)}</span><span class="bt"><i class="${i?'':'hot'}" style="width:${(v/max*100).toFixed(1)}%"></i></span><span class="bv">${esc(fmt(v))}</span><span class="bp">${Math.round(v/t*100)}%</span></div>`).join('')}</div>`;
}

/* ---------- budgets: money received, and what it was used for ---------- */
const usesOf=(b,uses)=>uses.filter(u=>u.budget===b.id).sort((x,y)=>(y.date+y.id).localeCompare(x.date+x.id));
const spentOf=(b,uses)=>usesOf(b,uses).reduce((s,u)=>s+num(u.amount),0);
const sortBudgets=l=>[...l].sort((x,y)=>((y.date||'')+y.id).localeCompare((x.date||'')+x.id));
const leftText=(b,uses,home)=>{const l=num(b.amount)-spentOf(b,uses),c=b.currency||home;return l>=0?`${money(l,c)} left`:`Over by ${money(-l,c)}`};
function budgetSummary(b,buds,uses,home,edit){
  const c=b.currency||home,amt=num(b.amount),sp=spentOf(b,uses),left=amt-sp,p=amt>0?sp/amt*100:sp?100:0;
  const src=[b.from?'From '+b.from:'',b.date?'received '+fmtD(b.date,{day:'numeric',month:'short',year:'numeric'}):''].filter(Boolean).join(', ');
  return `<p class="lab">${left>=0?'Left in':'Overspent on'} ${esc(b.name||'Untitled budget')}</p><p class="big${left<0?' neg':''}">${esc(money(Math.abs(left),c))}</p>${src?`<p class="chg mute">${esc(src)}</p>`:''}
  <div class="meter" role="img" aria-label="${Math.round(p)}% of this budget used"><i class="${left<0?'over':''}" style="width:${Math.min(100,p).toFixed(1)}%"></i></div>
  <p class="mline"><b>${esc(money(sp,c))}</b> spent of <b>${esc(money(amt,c))}</b></p>
  ${edit&&b.note?`<p class="rev">${esc(b.note)}</p>`:''}
  ${edit?'<div class="row"><button type="button" class="ghost sm" id="budEdit">Edit budget</button></div>':''}
  ${buds.length>1?`<h3>All budgets</h3><div class="blist">${buds.map(x=>`<button type="button" class="bpick" data-bud="${esc(x.id)}" aria-pressed="${x.id===b.id}"><b>${esc(x.name||'Untitled budget')}</b><span class="mono">${esc(leftText(x,uses,home))}</span></button>`).join('')}</div>`:''}`;
}
function budgetSlip(b,uses,home,edit){
  const c=b.currency||home,l=usesOf(b,uses),tag=edit?'button type="button"':'div';
  return `<article class="slip"><header class="sh"><span class="dlink">${esc(b.name||'Untitled budget')}</span><span class="mute">${l.length} ${l.length===1?'entry':'entries'}</span></header>
  ${l.length?`<ul class="ents">${l.map(u=>`<li><${tag} class="ent use${edit?'':' ro'}"${edit?` data-use="${esc(u.id)}"`:''}><span class="t">${esc(u.date?fmtD(u.date,{day:'numeric',month:'short'}):'')}</span><span class="m"><b>${esc(u.what||'Untitled')}</b>${edit&&u.note?`<small class="nt">${esc(u.note)}</small>`:''}</span><span class="a">${esc(money(num(u.amount),c))}</span></${edit?'button':'div'}></li>`).join('')}</ul>`:'<p class="none">Nothing spent from this budget yet.</p>'}
  <div class="tot"><span>Total spent</span><b>${esc(money(spentOf(b,uses),c))}</b></div>
  ${edit?'<button type="button" class="ghost sm" id="useAdd">Add spending</button>':''}</article>`;
}
return{esc,CATS,catColor,UNASSIGNED,memColor,pad,iso,pd,todayS,mStart,mEnd,fmtD,num,money,homeAmount,bars,sortBudgets,budgetSummary,budgetSlip};
})();
