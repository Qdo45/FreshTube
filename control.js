function initControl(){
  get('snooze').onclick=async()=>{await save('pauseUntil',data.pauseUntil>Date.now()?0:Date.now()+300000);render()};
  const store=chrome.storage.local;
  get('latest').onclick=async e=>{
    if(!chrome.permissions||e.ctrlKey||e.shiftKey)return;
    e.preventDefault();
    const origin={origins:['https://api.github.com/*']};
    const open=()=>chrome.tabs.create({url:get('latest').href});
    try{
      if(!await chrome.permissions.request(origin))return open();
      const response=await fetch('https://api.github.com/repos/Qdo45/FreshTube/releases/latest',{credentials:'omit',referrerPolicy:'no-referrer'});
      const tag=(await response.json()).tag_name;
      if(!/^v\d+\.\d+\.\d+$/.test(tag))return open();
      get('latest').textContent=tag+(tag.slice(1).localeCompare(chrome.runtime.getManifest().version,'en',{numeric:true})>0?' ↑':' ✓');
      get('latest').onclick=null;
    }catch{open()}
  };
  const ids=['quickSeen','quickShorts','quickLive'];
  const parent=get(ids[0]).closest('label').parentElement;
  function arrange(){
    const config=get('quickConfig');config.replaceChildren();
    const order=[...new Set([...(data.quickOrder||'').split(',').map(x=>x.replace(/^!/,'')),...ids])].filter(x=>ids.includes(x));
    const off=new Set((data.quickOrder||'').split(',').filter(x=>x.startsWith('!')).map(x=>x.slice(1)));
    const write=async()=>{await save('quickOrder',order.map(x=>(off.has(x)?'!':'')+x).join(','));arrange()};
    order.forEach((id,i)=>{
      const label=get(id).closest('label');parent.append(label);label.hidden=off.has(id);
      const row=cell('label',label.textContent),move=cell('button','↑'),box=cell('input');
      box.type='checkbox';box.checked=!label.hidden;box.onchange=()=>{box.checked?off.delete(id):off.add(id);write()};
      move.disabled=!i;move.onclick=e=>{e.preventDefault();order.splice(i,1);order.splice(i-1,0,id);write()};
      row.append(move,box);config.append(row);
    });
  }
  arrange();
  const list=get('continueList');
  get('resumeList').onclick=async()=>{
    list.hidden=!list.hidden;
    if(list.hidden)return;
    const keys=(await storageKeys()).filter(k=>k.startsWith('resume:'));
    const items=Object.entries(await store.get(keys)).filter(([k,v])=>/^resume:[\w-]{11}$/.test(k)&&v.percent<100).sort((a,b)=>b[1].at-a[1].at);
    list.replaceChildren();
    if(!items.length)list.textContent=ftText('В этом списке пока нет записей')+' · '+ftText('История просмотров');
    for(const [k,v] of items){
      const a=cell('a',v.percent+'% · '+v.title);
      a.href='https://www.youtube.com/watch?v='+k.slice(7)+'&t='+v.seconds+'s';
      a.target='_blank';a.rel='noopener';list.append(a);
    }
  };
  function draw(){
    const box=get('ruleRows');box.replaceChildren();
    for(const [name,r] of Object.entries(data.channelRules||{})){
      const row=cell('div',null,'row'),del=cell('button',ftText('Убрать'));
      const label=Array.from(get('ruleMode').options).find(o=>o.value===r.mode)?.textContent;
      row.append(cell('span',name+' · '+label+(r.until?' · '+new Date(r.until).toLocaleDateString(ftLocale):'')),del);
      del.onclick=async()=>{const rules={...data.channelRules};delete rules[name];await save('channelRules',rules);draw()};
      box.append(row);
    }
  }
  draw();
  get('applyRule').onclick=async()=>{
    const name=get('authorRule').value.trim().toLowerCase(),days=+get('ruleDays').value;
    if(!name)return;
    await save('channelRules',{...data.channelRules,[name]:{mode:get('ruleMode').value,until:days?Date.now()+days*86400000:0}});
    get('authorRule').value='';draw();
  };
  if(store.getBytesInUse)store.getBytesInUse(null).then(n=>get('capacity').textContent=(n/1048576).toFixed(2)+' MB / '+(store.QUOTA_BYTES?store.QUOTA_BYTES/1048576+' MB':'—'));
  get('insights').closest('details').ontoggle=async e=>{
    if(!e.target.open)return;
    const box=get('insights');box.replaceChildren();
    const entries=await store.get((await storageKeys()).filter(k=>k.startsWith('detail:')));
    const totals=new Map(),months=new Map();
    for(const day of Object.values(entries))for(const [k,n] of Object.entries(day))totals.set(k,(totals.get(k)||0)+n);
    for(const [k,row] of Object.entries(data))if(k.startsWith('ftDay:')){
      const month=new Date(Number(k.slice(6))*86400000).toISOString().slice(0,7);
      months.set(month,(months.get(month)||0)+hiddenCount(row));
    }
    for(const [prefix,title] of [['channel','Каналы'],['word','Стоп-слова'],['hour','Активность']]){
      box.append(cell('h3',ftText(title)));
      for(const [k,n] of [...totals].filter(([k])=>k.startsWith(prefix+':')).sort((a,b)=>b[1]-a[1]).slice(0,10))box.append(cell('div',k.slice(prefix.length+1)+' · '+n));
    }
    const v=k=>totals.get('activity:'+k)||0;
    const cards=[...totals].filter(([k])=>k.startsWith('hour:')).reduce((n,[,x])=>n+x,0);
    if(cards)box.append(cell('p',ftText('Дубликаты')+' · '+v('repeat')+' | '+(ftLocale==='ru'?'Новые':'New')+' ≈ '+Math.round(v('new')*100/cards)+'%'));
    if(v('sessions'))box.append(cell('p',(ftLocale==='ru'?'Среднее время, сек':'Mean seconds')+' ≈ '+Math.round(v('seconds')/v('sessions'))));
    box.append(cell('h3',ftText('Скрыто')));
    for(const [month,n] of [...months].sort().reverse())box.append(cell('div',month+' · '+n));
  };
}
