// Illustrative monthly records, shared by the two theme previews.
const records = {
 Food: {
  plan:10000, actual:[9200,9800,17000,12000,14500], counts:[24,25],
  top:[['Market Square',23,1800],['Garden Kitchen',14,1500],['Fresh Market',6,1200]],
  rest:[850,750,700,650,600,550,500,500,490,480,470,450,430,410,400,380,350,300,250,200,170,120],
  note:'One extra purchase and a higher average both contributed. Food spending is still ₱2,500 below September.',
  habit:'Reduce Food spending',progress:'₱2,500 less since September'
 },
 Shopping:{
  plan:4000,actual:[3400,3750,3900,4400,5200],counts:[8,8],
  top:[['Online marketplace',24,1700],['Home shop',9,1150],['Online marketplace',3,850]],
  rest:[500,400,300,200,100],note:'Purchase count held steady. Average spending rose ₱100 per purchase.',
  habit:'Reduce Shopping spending',progress:'₱800 more since October'
 },
 Transport:{
  plan:3000,actual:[2600,2700,2800,3000,3800],counts:[20,20],
  top:[['Airport shuttle',27,450],['Taxi',16,350],['Taxi',5,300]],
  rest:[250,230,220,200,190,180,170,160,150,150,140,140,130,120,110,90,70],
  note:'The number of trips stayed the same. Average fares rose ₱40 per trip.'
 },
 Entertainment:{
  plan:2500,actual:[1600,1000,900,950,800],counts:[5,4],
  top:[['Cinema',21,350],['Streaming',16,200],['Game',7,150]],rest:[100],
  note:'One fewer purchase brought the total down even though the average increased by ₱10.'
 },
 Clothing:{
  plan:2000,actual:[1800,1300,1100,1500,2500],counts:[3,3],
  top:[['Department store',22,1900],['Basics',10,350],['Basics',7,250]],rest:[],
  note:'One department store purchase accounts for 76% of Clothing spending.'
 }
}
const money=n=>'₱'+n.toLocaleString('en-US')
const selected=new URLSearchParams(location.search).get('category')
const panels=[...document.querySelectorAll('article')]
const months=['Jul','Aug','Sep','Oct','Nov']
function historyChart(name,count){
 const {plan,actual}=records[name]
 const earlier=name==='Food'?[9100,8700,9100,10500,11500,null,11000]:Array(7).fill(null)
 const values=[...earlier,...actual].slice(-count)
 const labels=['Dec 25','Jan','Feb','Mar','Apr','May','Jun',...months].slice(-count)
 const max=Math.max(plan,...values)
 return values.map((x,i)=>{
  const limit=name==='Food'&&i<count-5?9500:plan
  if(x===null)return `<div class="month"><span>${labels[i]}</span><small>No coverage</small><span>—</span></div>`
  const label=`${labels[i]} · ${money(x)} of ${money(limit)} · ${money(Math.abs(x-limit))} ${x>limit?'over':'under'}`
  return `<div class="month" title="${label}" aria-label="${label}" role="img"><span>${labels[i]}</span>
  <div class="track" style="--limit:${100*limit/max}%"><div style="width:${100*x/max}%;background:linear-gradient(to right,var(--teal) ${100*limit/x}%,var(--red) ${100*limit/x}%)"></div></div>
  <span style="color:var(--${x>limit?'red':'text'})">${money(x)}</span></div>`
 }).join('')
}
const reviews={
 'Near their limits':['Electricity 96%','Internet 95%','Water 91%'],
 'Car insurance':['November payment ₱2,400','Scheduled in December','Moving this occurrence would add ₱2,400 to November and remove it from December.'],
 Medical:['November payment ₱1,500','Scheduled in October','Check the original payment date before moving this occurrence.'],
 'School fees':['November payment ₱1,000','Scheduled in January','Confirm this was an early payment before moving the allocation.'],
 'Pet care':[500,650,800,950],'Personal care':[600,700,800,900],'Home supplies':[800,950,1200,1400],'Mobile data':[300,350,400,450],
 Entertainment:['August 40%','September 36%','October 38%','November 32%'],
 Subscriptions:['September 45%','October 40%','November 40%'],Fitness:['October 30%','November 25%']
}
function review(panel,title,lines){
 const dialog=document.createElement('dialog')
 dialog.innerHTML=`<h3>${title}</h3>${lines.map((x,i)=>`<p>${typeof x==='number'?months[i+1]+' '+money(x):x}</p>`).join('')}<button class="primary">Done</button>`
 panel.append(dialog)
 dialog.querySelector('button').onclick=()=>dialog.close()
 dialog.onclose=()=>dialog.remove()
 dialog.showModal()
}
function investigation(name){
 const {plan,actual,counts,top,rest,note,habit,progress}=records[name]
 const [oct,nov]=actual.slice(-2)
 const purchase=([description,day,amount])=>`<div class="purchase"><div>${description}<small>Nov ${day}</small></div><strong>${money(amount)}</strong></div>`
 const rows=[['Purchases',...counts],['Average',money(oct/counts[0]),money(nov/counts[1])],['Total',money(oct),money(nov)]]
 return `<header><a href="./findings.html#${back}">${svg('chevron-right')} Findings</a><small>Shared Space</small></header>
 <h1>${name}</h1><small>November 2026 · Complete</small>
 <section class="hero"><div class="row"><strong style="color:var(--${nov>plan?'red':'teal'})">${money(Math.abs(nov-plan))} ${nov>plan?'over':'under'}</strong><b>${Math.round(100*nov/plan)}% spent</b></div>
 ${money(nov)} spent of ${money(plan)}<p>${groups[0][2][critical.indexOf(name)]?.[2]||'Under half for 4 months'} · ${money(Math.abs(nov-oct))} ${nov>oct?'more':'less'} than October</p></section>
 <h2>Largest purchases</h2><section>${top.map(purchase).join('')}
 ${rest.length?`<details><summary>${svg('chevron-right')} Show ${rest.length} more purchases</summary>${rest.map((v,i)=>purchase([name+' purchase',29-i,v])).join('')}</details>`:''}</section>
 <h2>What changed?</h2><section><table><thead><tr><th>Measure</th><th>Oct</th><th>Nov</th></tr></thead><tbody>
 ${rows.map(([label,a,b])=>`<tr><th>${label}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table><p>${note}</p></section>
 <h2>Monthly spending</h2><section><small>Line marks each month's budget · <span style="color:var(--red)">Over budget</span></small>
 <nav><button data-count="6" aria-pressed="true">6 months</button><button data-count="12" aria-pressed="false">12 months</button><button data-count="11" aria-pressed="false">Year to date</button></nav>
 <div class="chart">${historyChart(name,6)}</div>
 <small>${name==='Food'?'₱9,500 through June · ₱10,000 from July':money(plan)+' monthly'}</small></section>
 ${habit?`<h2>Ongoing habit</h2><section><a href="?habit=${name}#${back}">${habit} ›</a><small>${progress}</small></section>`:''}
 <button class="secondary">Review Budget</button>`
}
const habitName=new URLSearchParams(location.search).get('habit')
if(['Food','Shopping'].includes(habitName)){
 document.title=habitName+' habit | November 2026'
 const {habit,progress,plan,actual}=records[habitName]
 const start=habitName==='Food'?2:3
 const current=actual.at(-1)
 for(const panel of panels){
  panel.classList.add('investigation')
  panel.innerHTML=`<header><a href="?category=${habitName}#${back}">${svg('chevron-right')} ${habitName}</a><small>Shared Space</small></header>
   <h1>${habit}</h1><small>Ongoing · November 2026</small>
   <section class="hero"><strong style="color:var(--${current<actual[start]?'teal':'red'})">${progress}</strong>
   <p>${money(current-actual[3])} more than October. November ended ${money(current-plan)} over budget.</p></section>
   <h2>Progress since starting</h2><section>${historyChart(habitName,5-start)}<small>Monthly budget · ${money(plan)}</small></section>
   <h2>Why we started</h2><section>${habitName==='Food'?'Food exceeded its budget in April, June and September.':'Shopping exceeded its October budget by ₱400.'}
   <p>Accepted in ${start===2?'September':'October'} 2026 at ${money(actual[start])}.</p></section>
   <h2>Next assessment</h2><section>When December is complete, check whether ${habitName} spending stayed within ${money(plan)}.</section>
   <a class="primary" href="?category=${habitName}#${back}">Investigate ${habitName}</a>
   <button class="secondary">Stop working on this habit</button>`
  panel.querySelector('button').onclick=()=>review(panel,'Stop this habit?',['This would end the commitment for both members. Spending records and findings would stay visible.','Preview only. No changes will be saved.'])
 }
}else if(Object.hasOwn(records,selected)){
 document.title=selected+' | November 2026'
 for(const panel of panels){
  panel.classList.add('investigation')
  panel.innerHTML=investigation(selected)
  panel.querySelector('a').onclick=e=>{
   if(new URLSearchParams(location.search).has('fromFindings') && history.length>1){
    e.preventDefault()
    history.back()
   }
  }
  const ranges=panel.querySelectorAll('[data-count]')
  ranges.forEach(button=>button.onclick=()=>{
   ranges.forEach(b=>b.setAttribute('aria-pressed',b===button))
   panel.querySelector('.chart').innerHTML=historyChart(selected,+button.dataset.count)
  })
  panel.querySelector('.secondary').onclick=()=>location.assign('budget.html?category='+encodeURIComponent(selected))
 }
}else{
 for(const panel of panels){
  const entries=[...panel.querySelectorAll('details')]
  const filters=[...panel.querySelectorAll('nav button')]
  const saved=history.state?.[panel.className]
  if(saved){
   filters[saved.filter].click()
   saved.open.forEach(i=>entries[i].open=true)
  }
  panel.querySelectorAll('[data-review]').forEach(button=>button.onclick=()=>review(panel,button.dataset.review,reviews[button.dataset.review]))
 }
 document.addEventListener('click',e=>{
  const link=e.target.closest('a.primary')
  if(!link || e.ctrlKey || e.metaKey || e.shiftKey)return
  e.preventDefault()
  const state={}
  for(const panel of panels){
   state[panel.className]={
    filter:[...panel.querySelectorAll('nav button')].findIndex(b=>b.ariaPressed==='true'),
    open:[...panel.querySelectorAll('details')].flatMap((d,i)=>d.open?[i]:[])
   }
  }
  history.replaceState(state,'')
  const destination=new URL(link.href)
  destination.searchParams.set('fromFindings','1')
  location.assign(destination)
 })
}
