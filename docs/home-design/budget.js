const $=s=>document.querySelector(s)
const months='January February March April May June July August September October November December'.split(' ')
const current='2026-12'
const money=n=>'₱'+n.toLocaleString('en-US',{maximumFractionDigits:2})
const shift=(m,n)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+n)).toISOString().slice(0,7)
const title=m=>months[+m.slice(5)-1]+' '+m.slice(0,4)
const icon=k=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icons[k]}</svg>`
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const btn=(text,go,cls='wide')=>`<button type="button" class="${cls}" data-go="${go}">${text}</button>`
const samples=[
 ['Food',10000,'utensils'],['Housing',24000,'house'],['Shopping',4000,'shopping-bag'],
 ['Transport',3000,'bus'],['Clothing',2000,'shirt'],['Entertainment',2500,'target'],
 ['Household bills',14500,'file-text'],['Car insurance',24000,'car',[12]],['Tuition',30000,'file-text',[1,6]]
]
const items=samples.map(([name,amount,symbol,due=[]])=>({name,symbol,exceptions:{},versions:[{from:'2025-01',amount,due,threshold:90,under:!due.length}]}))
const actual=[14500,null,5200,3800,2500,800]
items[0].versions.push({...items[0].versions[0],from:'2026-07'})
items[0].versions[0].amount=9500
const version=(item,m)=>item.versions.filter(v=>v.from<=m).at(-1)
function regular(item,m){
 const v=version(item,m)
 return v&&(!v.due.length||v.due.includes(+m.slice(5)))?v.amount:0
}
function occurrences(item,m){
 const rows=Object.entries(item.exceptions).filter(([,x])=>x.to===m).map(([source,x])=>({source,value:x.value}))
 if(!item.exceptions[m]&&regular(item,m))rows.unshift({source:m,value:regular(item,m)})
 return rows
}
const amount=(item,m)=>occurrences(item,m).reduce((n,x)=>n+x.value,0)
let source=current
const total=(m,list=items)=>list.reduce((sum,item)=>sum+amount(item,m),0)
const schedule=v=>v.due.length?v.due.map(n=>months[n-1]).join(', '):'Every month'
const query=new URLSearchParams(location.search)
let index=Math.max(0,items.findIndex(x=>x.name===query.get('category')))
let month=query.has('category')?'2026-11':current,view=query.has('category')?'edit':'plan'
let notice='',pending,all=false,year=2027
const log=[]
const scenarios={plan:'Monthly plan',create:'New category',edit:'Edit Food',move:'Move insurance',past:'Revise November',forecast:'Annual forecast'}
function heading(label){
 return `<div class="row">${btn('‹ Budget','plan','link')}<small>Shared Space</small></div><h2>${label}</h2>`
}
function plan(){
 let monthly=0
 const rows=[[],[],[]]
 items.map((item,i)=>({item,i})).sort((a,b)=>amount(b.item,month)-amount(a.item,month)).forEach(({item,i})=>{
  const value=amount(item,month),v=version(item,month)
  const next=Array.from({length:12},(_,n)=>shift(month,n+1)).find(m=>amount(item,m))
  if(!value&&!next&&!all&&!item.exceptions[month])return
  const group=!value?2:v&&!v.due.length?0:1
  if(!group)monthly+=value
  const ex=item.exceptions[month],parts=occurrences(item,month)
  const detail=[parts.length>1?parts.length+' payments':'',...parts.filter(x=>x.source!==month).map(x=>'Moved from '+title(x.source)),ex?(!ex.to?'Skipped':ex.to!==month?'Moved to '+title(ex.to):'This month only · Normally '+money(regular(item,month))):''].filter(Boolean).join(' · ')||(value?group?schedule(v||item.versions[0]):'':next?title(next):'Outside schedule')
  if(ex&&!value){rows[3]??=[];rows[3].push(btn(esc(item.name)+' · '+detail,'item'+i,'item row'));return}
  rows[group].push(btn(`<i class="ico" style="color:${item.color||'var(--accent)'}">${icon(item.symbol)}</i><span>${esc(item.name)}<small>${detail}</small></span><b>${value?money(value):next?money(amount(item,next)):'—'}</b>${icon('chevron-right')}`,'item'+i+(!value&&next?'@'+next:''),'item row'))
 })
 return `<div class="row"><h2>Budget</h2><small>Shared Space</small></div>
 <div class="row controls">${btn('‹','prev','pill')}<input type="month" aria-label="Plan month" value="${month}">${btn('›','next','pill')}</div>
 ${notice?`<section class="notice">${notice}</section>`:''}
 <section class="balance">Monthly allocation<strong>${money(total(month))}</strong>
 <div class="row">Monthly <b>${money(monthly)}</b></div><div class="row">Scheduled <b>${money(total(month)-monthly)}</b></div>
 <div class="split">${btn('Annual forecast ›','forecast','link')}</div></section>
 <div class="row">${btn('This month','due',all?'':'tag')}${btn('All categories','all',all?'tag':'')}${btn('+ Add','create','outline')}</div>
 ${rows.slice(0,2).map((r,i)=>r.length?'<section><h2>'+['Monthly','Scheduled this month'][i]+'</h2>'+r.join('')+'</section>':'').join('')}
 ${rows[3]?'<section><h2>Moved or skipped</h2>'+rows[3].join('')+'</section>':''}
 <section><details ${all?'open':''}><summary>Upcoming · ${rows[2].length}</summary><small>Excluded from this month’s total</small>${rows[2].join('')}</details></section>
 ${btn('+ Add category','create','action')}
 ${log.length?'<section><details><summary>Change history</summary>'+log.join('')+'</details></section>':''}`
}
function editor(){
 const fresh=view==='create',item=items[index],moving=view==='move'
 const v=version(item,month)||item.versions[0]
 const due=fresh?[]:v.due
 const parts=occurrences(item,month)
 if(item.exceptions[month]?.to!==month&&item.exceptions[month])parts.push({source:month,value:0})
 if(!parts.some(p=>p.source===source))source=parts[0]?.source||month
 const value=parts.find(p=>p.source===source)?.value||0
 const exception=item.exceptions[source]
 const mode=!due.length?'monthly':due.length===1?'annual':'selected'
 const options=(pairs,chosen)=>pairs.map(([k,label])=>`<option value="${k}" ${k===chosen?'selected':''}>${label}</option>`).join('')
 return heading(fresh?'New category':esc(item.name))+`<form><section>
 ${fresh?`<label>Category name<input name="name" required maxlength="40" placeholder="Car maintenance"></label>
 <div class="row"><label>Icon<select name="symbol">${options([['car','Car'],['house','House'],['shirt','Shirt'],['utensils','Dining'],['target','Target']])}</select></label>
 <label>Color<select name="color">${options([['#158b81','Teal'],['#ab77df','Purple'],['#dc8151','Orange']])}</select></label></div>`:
 `<small>${title(month)} · ${schedule(v)}</small><strong>${money(value)}</strong>
 ${parts.length>1?'<label>Payment to edit<select name="source">'+options(parts.map(p=>[p.source,title(p.source)+' · '+money(p.value)]),source)+'</select></label>':''}
 ${exception?'<small>Originally scheduled for '+title(source)+'</small>':''}
 <label>Apply change to<select name="scope">${options([...(value?[['once','This occurrence only'],['move','Move this occurrence'],['skip','Skip this occurrence']]:[]),...(exception?[['restore','Restore original schedule']]:[]),['schedule','Recurring schedule']],moving?'move':value?'once':exception?'restore':'schedule')}</select></label>`}
 <div data-field="amount"><label>Amount per occurrence (₱)<input name="amount" type="number" step=".01" min=".01" required value="${fresh?'':value||v.amount}"></label></div>
 <div data-field="move"><label>Move to<input type="month" name="to" required value="${shift(month,1)}"></label><small>The recurring schedule stays the same.</small></div>
 <div data-field="skip"><p>This month will have no allocation. Any spending will appear as Unscheduled Spending.</p></div>
 <div data-field="schedule">
 <label>Schedule<select name="mode">${options([['monthly','Every month'],['annual','Once a year'],['selected','Selected months']],mode)}</select></label>
 <div data-field="annual"><label>Payment month<select name="annual">${options(months.map((m,i)=>[i+1,m]),due[0]||+month.slice(5))}</select></label></div>
 <div class="choices" data-field="selected">${months.map((m,i)=>`<label class="row"><input type="checkbox" name="due" value="${i+1}" ${due.includes(i+1)?'checked':''}>${m.slice(0,3)}</label>`).join('')}</div>
 <label>Effective from<input type="month" name="from" required value="${month}"></label>
 <details class="split"><summary>Advanced settings</summary>
 <label class="row"><input type="checkbox" name="warn" ${fresh||v.threshold?'checked':''}>Near-limit warning</label>
 <label>Threshold (%)<input type="number" name="threshold" required min="1" max="100" value="${fresh?90:v.threshold||90}"></label>
 <label class="row"><input type="checkbox" name="under" ${fresh||v.under?'checked':''}>Detect persistent underuse</label>
 <small>Overrun warnings are always enabled.</small></details></div>
 </section><p role="alert" class="bad"></p><button class="action">Review changes</button></form>`
}
function fields(form){
 const mode=form.elements.mode.value,scope=form.elements.scope?.value||'schedule'
 const active={amount:['once','schedule'].includes(scope),schedule:scope==='schedule',annual:mode==='annual',selected:mode==='selected',move:scope==='move',skip:scope==='skip'}
 for(const part of form.querySelectorAll('[data-field]'))part.hidden=!active[part.dataset.field]
 for(const input of form.elements)input.disabled=!!input.closest('[hidden]')
 form.elements.threshold.disabled=!active.schedule||!form.elements.warn.checked
}
function preview(form){
 const data=new FormData(form),get=k=>data.get(k),fresh=view==='create'
 const scope=get('scope')||'schedule',from=get('from')||month,to=get('to')
 const copy=structuredClone(items)
 const name=fresh?get('name').trim():items[index].name
 if(fresh&&(!name||name in series||items.some(x=>x.name.toLowerCase()===name.toLowerCase())))return 'Enter a unique Category name.'
 const item=fresh?{name,symbol:get('symbol'),color:get('color'),versions:[],exceptions:{}}:copy[index]
 if(fresh)copy.push(item)
 let affected=[from],description=''
 if(scope==='schedule'){
  const due=get('mode')==='selected'?data.getAll('due').map(Number):get('mode')==='annual'?[+get('annual')]:[]
  if(get('mode')==='selected'&&due.length<2)return 'Select at least two months or choose Once a year.'
  item.versions=item.versions.filter(v=>v.from!==from)
  const entry={from,amount:+get('amount'),due,threshold:+get('threshold'),under:data.has('under')}
  item.versions.push(entry)
  item.versions.sort((a,b)=>a.from.localeCompare(b.from))
  description=money(entry.amount)+' · '+schedule(entry)+' from '+title(from)
  const next=Array.from({length:12},(_,i)=>shift(from,i)).find(m=>amount(item,m))
  if(next&&next!==from)affected.push(next)
 }else{
  const old=item.exceptions[source]||{to:source,value:regular(item,source)}
  if(old.to)affected.push(old.to)
  item.exceptions[source]={to:scope==='skip'?null:month,value:scope==='once'?+get('amount'):old.value}
  description=scope==='once'?'One-time amount':scope==='skip'?'Skip once':'Move one payment'
  if(scope==='move'){
   if(to===month)return 'Choose a different month.'
   item.exceptions[source].to=to
   affected.push(to)
  }
  if(scope==='restore'){
   delete item.exceptions[source]
   affected.push(source)
   description='Restore original schedule · '+title(source)
  }
  affected=[...new Set(affected)]
  for(const m of affected){
   const count=occurrences(item,m).length
   if(count>1)description+=' · '+title(m)+' will combine '+count+' payments totaling '+money(amount(item,m))
  }
 }
 const historical=affected.some(m=>m<current)
 const impact=affected.map(m=>{
  const before=fresh?0:amount(items[index],m),after=amount(item,m)
  const spending=m==='2026-11'&&!fresh?actual[index]:null
  const result=n=>!n?'Unscheduled':spending===n?'At limit':money(Math.abs(spending-n))+(spending>n?' over':' under')
  return `<section><h3>${title(m)}</h3><small>Category allocation</small><h2>${money(before)} → ${money(after)}</h2>
  <div class="split">Monthly plan<br><b>${money(total(m))} → ${money(total(m,copy))}</b></div>
  ${spending!=null?'<div class="split">Result<br><b>'+result(before)+' → '+result(after)+'</b></div>':''}</section>`
 }).join('')

 pending={copy,from,description:esc(name)+' · '+description,historical,impact}
 view='preview'
 paint()
}
function confirmView(){
 return heading('Review changes')+`<b>${pending.description}</b>${pending.impact}
 <section class="${pending.historical?'warn':'balance'}">${pending.historical?'This revises past results. Affected reviews will be marked Updated. Habit progress may change.':'Applies to both members of Shared Space.'}</section>
 ${btn('Confirm change','save','action')}${btn('Cancel','plan')}`
}
const reports=query.has('reports')
let focus='All categories'
if(reports){view='reports';year=2026}
scenarios.reports='Reports'
// Illustrative totals. May lacks statement coverage and December is in progress.
const series={
 'All categories':[86700,54200,59600,63500,null,87600,54800,57900,62800,61200,56000,null],
 Food:[8700,9100,10500,11500,null,11000,9200,9800,17000,12000,14500,null],
 Shopping:[3800,3400,3900,4600,null,3200,3400,3750,3900,4400,5200,null],
 Transport:[2700,2800,3200,2900,null,3000,2600,2700,2800,3000,3800,null],
 Clothing:[900,1100,1700,1900,null,1200,1800,1300,1100,1500,2500,null],
 Entertainment:[1800,1700,2000,1600,null,1900,1600,1000,900,950,800,null]
}
const totals=series['All categories']
series.Housing=totals.map(x=>x==null?null:24000)
series.Tuition=totals.map((x,i)=>x==null?null:[0,5].includes(i)?30000:0)
series['Car insurance']=totals.map(x=>x==null?null:0)
series['Household bills']=totals.map((x,i)=>x==null?null:x-Object.values(series).slice(1).reduce((n,row)=>n+row[i],0))
let sort='Highest spending',returnView,position
if(query.has('categories')){view='categories';year=2026}
if(query.has('november')){
 returnView={view:'reports',focus,year,month,position:0}
 view='historical';month='2026-11'
}
const reportTabs=()=>`<div class="row"><a class="link" href="manrope.html#baseline">‹ Home</a><small>Shared Space</small></div><h2>Annual report</h2>
 <div class="row reportTabs">${['reports','categories','forecast'].map((key,i)=>btn(['Spending','Categories','Forecast'][i],key,key===view?'tag':'outline')).join('')}</div>
 <div class="row">${btn('‹','prev','pill')}<b>${year}</b>${btn('›','next','pill')}</div>`
function categoryReport(){
 if(year!==2026)return reportTabs()+'<section>No complete months available for this year.</section>'
 const rows=items.map((item,i)=>{
  const spent=totals.reduce((s,x,j)=>s+(x==null?0:series[item.name]?.[j]??0),0)
  const planned=totals.reduce((s,x,j)=>s+(x==null?0:amount(item,shift(year+'-01',j))),0)
  return {i,name:item.name,spent,planned,diff:spent-planned}
 })
 const orders={'Highest spending':(a,b)=>b.spent-a.spent,'Largest overrun':(a,b)=>b.diff-a.diff,'Largest unused allocation':(a,b)=>a.diff-b.diff,'Alphabetical':(a,b)=>a.name.localeCompare(b.name)}
 const sum=key=>money(rows.reduce((s,r)=>s+r[key],0))
 return reportTabs()+`<section class="balance">10 complete months<strong>${sum('spent')}</strong>of ${sum('planned')} planned<br><small>May missing · December in progress</small></section>
 <select name="sort" aria-label="Sort categories">${Object.keys(orders).map(key=>'<option '+(key===sort?'selected':'')+'>'+key+'</option>').join('')}</select>
 <section><div class="breakdown"><small>Category</small><small>Actual</small><small>Budget</small></div>
 ${rows.sort(orders[sort]).map(r=>btn(`<span>${esc(r.name)}</span><b>${money(r.spent)}</b><b>${money(r.planned)}</b><small class="${r.diff>0?'bad':''}">${!r.planned&&!r.spent?'No allocation due':r.diff===0?'At budget':money(Math.abs(r.diff))+(r.diff>0?' over':' under')} ›</small>`,'drill'+r.i,'breakdown')).join('')}</section>`
}
function historical(){
 const i=+month.slice(5)-1,x=totals[i],limit=total(month)
 const lines=items.map(item=>({name:item.name,value:series[item.name]?.[i]||0,plan:amount(item,month)})).filter(r=>r.value>r.plan).sort((a,b)=>b.value-b.plan-(a.value-a.plan))
 return `${btn('‹ Back to report','return','link')}<small>Shared Space · Home</small><strong>${title(month)}</strong>
 ${x==null?`<section><h2>${i===11?'In progress':'Missing statement'}</h2><p>Planned · ${money(limit)}</p><a class="link" href="coverage.html?month=${i}#coverage">View coverage ›</a></section>`:
 `<section class="balance"><h2>${lines.length?lines.length+' categories over budget':'All categories within budget'}</h2><strong>${money(x)} spent</strong>of ${money(limit)} · ${money(Math.abs(x-limit))} ${x>limit?'over':'under'}</section>
 ${lines.length?'<section><h2>Over budget</h2>'+lines.map(r=>'<div class="row split">'+esc(r.name)+'<b class="bad">+'+money(r.value-r.plan)+'</b></div>').join('')+'</section>':''}
 ${i===10?'<a class="link" href="manrope.html#baseline">Full November review ›</a>':''}`}`
}
function forecast(){
 const compare=view==='reports'
 const item=items.find(x=>x.name===focus)
 const values=months.map((_,i)=>{
  const m=shift(year+'-01',i)
  return item?amount(item,m):total(m)
 })
 const spent=year===2026?(series[focus]??totals.map(x=>x===null?null:0)):Array(12).fill(null)
 const sum=xs=>xs.reduce((a,b)=>a+b,0)
 const covered=values.filter((_,i)=>spent[i]!=null)
 const delta=sum(spent)-sum(covered)
 const max=Math.max(1,...values,...spent)
 const selector=['All categories',...items.map(x=>x.name)].map(k=>`<option ${focus===k?'selected':''}>${esc(k)}</option>`).join('')
 const hero=compare?covered.length?`Year to date · ${covered.length} complete months<strong>${money(sum(spent))}</strong>of ${money(sum(covered))} planned<div class="split"><b>${delta===0?'At budget':money(Math.abs(delta))+(delta>0?' over budget':' under budget')}</b><br><small>Only complete months counted on both sides.</small></div>`:'No complete months available for this year.':`Annual allocation<strong>${money(sum(values))}</strong>All 12 planned months`
 const lines=values.map((v,i)=>{
  const x=spent[i],label=months[i].slice(0,3)
  const unavailable=year===2026&&i===11?'In progress':year>2026?'Upcoming':'Missing'
  const status=x==null?unavailable:money(x)
  const over=x>v
  const open=compare&&year===2026
  return `<${open?'button type="button" data-go="review'+i+'"':'div'} class="annual"><b>${label}</b><div class="bar" style="--limit:${100*v/max}%">
  <div style="width:${100*(compare?(x??0):v)/max}%;background:${compare&&over?'linear-gradient(to right,var(--accent) '+100*v/x+'%,var(--bad) 0)':'var(--accent)'}"></div></div>
  <span class="${compare&&over?'bad':''}">${compare?status:money(v)}${compare?'<small>'+(x==null?'Plan ':'of ')+money(v)+'</small>':''}</span></${open?'button':'div'}>`
 }).join('')
 const ranked=['Food','Shopping','Transport','Clothing','Entertainment']
 const ranking=compare&&year===2026&&!item?`<section><h2>November spending</h2><small>Selected Categories · largest first</small>${ranked.map(k=>`<a class="item row" href="findings.html?category=${k}"><span>${k}</span>${money(series[k][10])} ${icon('chevron-right')}</a>`).join('')}</section>`:''
 return `${returnView?btn('‹ Back to categories','return','link'):''}${reportTabs()}
 <select aria-label="Report category" name="category">${selector}</select>
 <section class="balance">${hero}</section>
 <section><h2>${compare?'Actual vs planned':'Monthly allocations'}</h2>
 ${compare?'<small>Marker shows plan · <span class="bad">Red shows excess</span></small>':''}${lines}</section>${ranking}
 ${compare&&item&&year===2026&&ranked.includes(focus)?'<a class="link" href="findings.html?category='+focus+'">Investigate November ›</a>':''}`
}
function paint(){
 $('#options').innerHTML=Object.entries(scenarios).map(([k,v])=>`<button data-sample="${k}" aria-pressed="${k===view}">${v}</button>`).join('')
 const markup=({plan,preview:confirmView,forecast,reports:forecast,categories:categoryReport,historical}[view]||editor)()
 $('main').innerHTML=['light','dark'].map(t=>`<article class="${t}">${markup}</article>`).join('')
 document.querySelectorAll('form').forEach(fields)
}
document.oninput=e=>{
 const form=e.target.form
 if(!form)return
 if(e.target.name==='mode')form.elements.under.checked=e.target.value==='monthly'
 const other=[...document.forms].find(f=>f!==form)
 Array.from(form.elements).forEach((el,i)=>{
  if(el.type==='checkbox')other.elements[i].checked=el.checked
  else if(el.name)other.elements[i].value=el.value
 })
 fields(other)
 fields(form)
}
document.onchange=e=>{
 if(e.target.name==='sort'){sort=e.target.value;paint();return}
 if(e.target.name==='category'){focus=e.target.value;paint();return}
 if(e.target.name==='source'){source=e.target.value;paint();return}
 if(e.target.closest('.controls')&&e.target.value){month=e.target.value;notice='';paint()}
}
document.onsubmit=e=>{
 e.preventDefault()
 const err=preview(e.target)
 if(err)e.target.querySelector('[role=alert]').textContent=err
}
document.onclick=e=>{
 const button=e.target.closest('button')
 if(!button||button.type==='submit'&&!button.dataset.sample)return
 notice=''
 const go=button.dataset.go,sample=button.dataset.sample
 if(go==='return'){
  const state=returnView
  ;({view,focus,year,month,position,returnView}=state)
  paint();window.scrollTo(0,position);return
 }
 if(go?.startsWith('review')||go?.startsWith('drill')){
  returnView={view,focus,year,month,position:scrollY,returnView}
  if(go.startsWith('review')){month=shift(year+'-01',+go.slice(6));view='historical'}
  else {focus=items[+go.slice(5)].name;view='reports'}
  paint();window.scrollTo(0,0);return
 }
 if(sample||go==='categories')returnView=null
 if(sample){
  view=sample==='past'?'edit':sample
  month=sample==='past'?'2026-11':current
  index=sample==='move'?7:0
  if(sample==='move'&&!amount(items[index],month))view='edit'
  year=sample==='reports'?2026:2027;focus='All categories'
 }else if(go==='save'){
  items.splice(0,items.length,...pending.copy)
  log.unshift('<div class="split">'+pending.description+pending.impact+'</div>')
  notice='Saved · '+pending.description+(pending.historical?' · Prior review updated':'')
  month=pending.from;view='plan'
 }else if(go==='all'||go==='due')all=go==='all'
 else if(go==='prev'||go==='next'){
  const n=go==='prev'?-1:1
  if(['forecast','reports','categories'].includes(view))year+=n
  else month=shift(month,n)
 }else if(go.startsWith('item')){const [id,due]=go.slice(4).split('@');index=+id;if(due)month=due;view='edit'}
 else {if(go==='forecast'&&view==='plan'){year=+month.slice(0,4);focus='All categories'}view=go}
 if(view==='edit'||view==='move')source=month
 paint()
 window.scrollTo(0,0)
}
paint()
