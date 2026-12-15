// The two theme previews share one in-memory household for this review.
if(new URLSearchParams(location.search).has('manage')){
 document.title='Spending habits | Spendeazy'
 const origin=['#healthy','#reviewed','#baseline','#habits'].includes(location.hash)?location.hash:'#habits'
 const tabs=['Ongoing','Suggested','History']
 let tab=new URLSearchParams(location.search).has('history')?2:0
 const items=[
  ['Shopping',4000,'October',[4400,5200]],
  ['Food',10000,'September',[17000,12000,14500]],
  ['Leisure',2600,'August',[3100,2900,2700,2500]],
  ['Coffee',1400,'October',[1600,1300]],
  ['Books',950,'October',[1100,900]]
 ].map(([name,plan,start,values])=>({name,plan,start,values,status:'Ongoing'}))
 items.push(
  {name:'Pet care',plan:1200,values:[950],status:'Suggested',reason:'Spending rose from ₱500 in August to ₱950 in November. You are still within budget.'},
  {name:'Personal care',plan:1200,values:[900],status:'Suggested',reason:'Spending rose for four months, from ₱600 to ₱900. You are still within budget.'},
  {name:'Fitness',status:'Resolved',end:'August 2026',text:'Spending fell from ₱1,300 to ₱950, within the ₱1,000 budget.'},
  {name:'Groceries',status:'Budget adjusted',end:'July 2026',text:'Two months within the revised ₱8,000 budget.'},
  {name:'Gifts',status:'Discontinued',end:'12 June 2026',text:'Started at ₱2,400 in March. Last assessed at ₱2,100.'},
  {name:'Hobbies',status:'Dismissed',end:'2 December 2026',text:'Hidden for one complete month. The spending findings remain available.'})
 if(['#healthy','#reviewed'].includes(origin)){
  items.splice(0,7,{name:'Food',status:'Resolved',end:'November 2026',text:'Spending fell ₱2,500 since September and finished within budget.'})
 }
 const css=document.createElement('style')
 css.textContent=`
 .manager dialog{position:absolute;inset:auto 10px 10px;margin:0;width:auto;max-width:none;border-radius:22px;padding:21px;box-shadow:0 0 0 1200px #0006;z-index:2}
 .manager{position:relative;overflow:hidden;--tone:var(--teal)}
 .manager .entry{padding:17px 0;display:block;border:0;border-radius:0;width:100%;text-align:left;color:var(--text);font-size:15px}
 .manager .entry+.entry{border-top:1px solid var(--line)}
 .manager .entry small{display:block;margin-top:5px;font-weight:500}
 .manager h3{margin:0 0 12px;font-size:20px;font-weight:600}
 .manager dialog .row{padding:6px 0}
 .manager .cancel{display:block;margin:10px auto 0;border:0;color:var(--text)}
 .manager .danger{color:var(--red)}
 .manager dialog .track{flex:1}
 .manager .month{grid-template-columns:36px 1fr 64px}
 .manager nav button{flex:1}
 .manager .hint{display:block;margin:20px 3px}
 `
 document.head.append(css)
 function progress(item){
  const change=item.values.at(-1)-item.values[0]
  return item.values.length===1?'Awaiting December assessment':money(Math.abs(change))+(change>0?' more':' less')+' since '+item.start
 }
 function sheet(panel,item,stop=false){
  const dialog=document.createElement('dialog')
  const suggested=item.status==='Suggested'
  const current=item.values.at(-1)
  const max=Math.max(...item.values,item.plan)
  const chart=item.values.map((value,i)=>`<div class="month"><span>${months.at(i-item.values.length)}</span><div class="track" style="--limit:${100*item.plan/max}%"><div style="width:${100*value/max}%;background:linear-gradient(to right,var(--teal) ${100*item.plan/value}%,var(--red) 0)"></div></div><span>${money(value)}</span></div>`).join('')
  dialog.innerHTML=`<h3>${stop?'Stop this habit?':'Reduce '+item.name+' spending'}</h3>
  ${stop?`<p>This ends the ${item.name} commitment for both members of this Shared Space. Your progress stays in History.</p>`:
   `<p>${suggested?item.reason:progress(item)}</p>
    <div class="row">November spending <strong>${money(current)}</strong></div>
    <div class="row">Monthly budget <strong>${money(item.plan)}</strong></div>
    ${suggested?'':chart}
    <p>When December is complete, Spendeazy will compare ${item.name} spending with its budget for both members.</p>`}
  <button class="primary">${stop?'Confirm discontinuation':suggested?'Start working on this':'Close'}</button>
  <button class="cancel danger">${stop?'Keep working on this':suggested?'Dismiss suggestion':'Stop working on this habit'}</button>
  ${suggested?'<button class="cancel">Cancel</button>':''}`
  panel.append(dialog)
  for(const node of panel.children)node.inert=node!==dialog
  function close(){
   dialog.remove()
   for(const node of panel.children)node.inert=false
  }
  dialog.onkeydown=e=>{if(e.key==='Escape')close()}
  dialog.querySelector('.primary').onclick=()=>{
   close()
   if(stop){
    item.status='Discontinued'
    item.end='14 December 2026'
    item.text='Started at '+money(item.values[0])+' in '+item.start+'. November spending was '+money(current)+'.'
    tab=2
   }else if(suggested){
    item.start='November'
    item.status='Ongoing'
    tab=0
   }else return
   paint()
  }
  dialog.querySelector('.danger').onclick=()=>{
   close()
   if(stop)return
   if(!suggested)return sheet(panel,item,true)
   item.status='Dismissed'
   item.end='14 December 2026'
   item.text='Hidden for one complete month. The underlying finding remains visible.'
   paint()
  }
  if(suggested)dialog.lastElementChild.onclick=close
  dialog.show()
  dialog.scrollIntoView({block:'nearest'})
 }
 function paint(){
  for(const panel of panels){
   panel.classList.add('manager')
   const visible=items.filter(item=>tab===2?!tabs.includes(item.status):item.status===tabs[tab])
   function list(rows){
    return rows.length?'<section>'+rows.map(x=>`<button class="entry" data-index="${items.indexOf(x)}"><div class="row">Reduce ${x.name} spending ${svg('chevron-right')}</div>
     <small>${tab===0?progress(x)+(['Leisure','Coffee','Books'].includes(x.name)?' · Budget recalibrated':''):x.reason}</small></button>`).join('')+'</section>':'<p>No '+tabs[tab].toLowerCase()+' habits.</p>'
   }
   function historyRows(rows){
    return rows.sort((a,b)=>Date.parse(b.end)-Date.parse(a.end)).map(x=>`<details><summary><div><div class="row"><strong>${x.name}</strong><b>${x.status}</b></div><small>${x.end}</small></div>${svg('chevron-right')}</summary><p>${x.text}</p></details>`).join('')
   }
   panel.innerHTML=`<header><a href="manrope.html${origin}">${svg('chevron-right')} Home</a><small>Shared Space</small></header>
    <h1>Spending habits</h1><small>Progress through November 2026</small>
    <nav>${tabs.map((name,i)=>`<button aria-pressed="${tab===i}">${name}</button>`).join('')}</nav>
    ${tab===2?'<h2>Past commitments</h2><section>'+historyRows(visible.filter(x=>x.status!=='Dismissed'))+'</section><h2>Dismissed suggestions</h2><section>'+historyRows(visible.filter(x=>x.status==='Dismissed'))+'</section>':
    '<h2>'+tabs[tab]+' · '+visible.length+'</h2>'+list(visible)}
    <small class="hint">Preview only · Reload to reset</small>`
   panel.querySelectorAll('nav button').forEach((btn,i)=>btn.onclick=()=>{tab=i;paint()})
   panel.querySelectorAll('.entry').forEach(btn=>btn.onclick=()=>sheet(panel,items[btn.dataset.index]))
  }
 }
 paint()
}
