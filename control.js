function initControl(){
  get('snooze').onclick=async()=>{await save('pauseUntil',data.pauseUntil>Date.now()?0:Date.now()+300000);render()};
  const store=chrome.storage.local;
  const ids=['quickSeen','quickShorts','quickLive'];
  const parent=get(ids[0]).closest('label').parentElement;
  function arrange(){
    const config=get('quickConfig');config.replaceChildren();
    const order=[...new Set([...(data.quickOrder||'').split(',').map(x=>x.replace(/^!/,'')),...ids])].filter(x=>ids.includes(x));
    const off=new Set((data.quickOrder||'').split(',').filter(x=>x.startsWith('!')).map(x=>x.slice(1)));
    const write=async()=>{await save('quickOrder',order.map(x=>(off.has(x)?'!':'')+x).join(','));arrange();syncHomeLayout()};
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
  const resumeButton=get('resumeList');
  let revision=0;
  async function drawResume(){
    const current=++revision;
    if(list.hidden)return;
    const ru=ftLocale==='ru';
    const keys=(await storageKeys()).filter(k=>k.startsWith('resume:'));
    const items=Object.entries(await store.get(keys)).filter(([k,v])=>/^resume:[\w-]{11}$/.test(k)&&v.percent<100).sort((a,b)=>b[1].at-a[1].at);
    if(current!==revision)return;
    list.replaceChildren();
    if(!data.remember||!data.resume){
      const enable=cell('button',ru?'Включить историю и сохранение позиций':'Enable history and saved positions');
      list.append(cell('p',ru?'Запись выключена. FreshTube может сохранять историю, названия и позиции видео на этом устройстве.':'Recording is off. FreshTube can save history, titles and positions on this device.'),enable);
      enable.onclick=async()=>{
        try{
          await store.set({remember:true,resume:true});
          data.remember=data.resume=true;render();drawResume();
        }catch{enable.textContent=ftText('Ошибка сохранения')}
      };
    }else if(data.power===false||data.pauseUntil>Date.now()){
      list.append(cell('p',ru?'FreshTube приостановлен. Запись позиций временно отключена.':'FreshTube is paused. Positions are not being saved.'));
    }else if(!items.length)list.append(cell('p',ru?'Запись включена. Начните смотреть обычное видео на YouTube. Здесь появятся незавершённые ролики.':'Recording is on. Start watching a YouTube video to see unfinished videos here.'));
    for(const [k,v] of items){
      const sec=Math.floor(v.seconds);
      const time=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
      const a=cell('a',time+' · '+v.percent+'% · '+v.title);
      a.href='https://www.youtube.com/watch?v='+k.slice(7)+'&t='+v.seconds+'s';
      a.target='_blank';a.rel='noopener';list.append(a);
    }
  };
  resumeButton.onclick=()=>{list.hidden=!list.hidden;drawResume()};
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local'&&!list.hidden&&Object.keys(changes).some(k=>k.startsWith('resume:')||['power','pauseUntil','remember','resume'].includes(k)))queueMicrotask(drawResume);
  });
  function draw(){
    const box=get('ruleRows');box.replaceChildren();
    for(const [name,r] of Object.entries(data.channelRules||{})){
      const row=cell('div',null,'row'),del=cell('button',ftText('Убрать'));
      const label=Array.from(get('ruleMode').options).find(o=>o.value===r.mode)?.textContent;
      row.append(cell('span',name+' · '+label+(r.mode==='custom'?' · '+Object.entries(r.overrides||{}).map(([k,v])=>k+': '+v).join(', ')+(r.allowWatched?' · '+ftText('Разрешить повторы'):''):'')+(r.until?' · '+new Date(r.until).toLocaleDateString(ftLocale):'')),del);
      del.onclick=async()=>{const rules={...data.channelRules};delete rules[name];await save('channelRules',rules);draw()};
      box.append(row);
    }
  }
  draw();
  get('applyRule').onclick=async()=>{
    const name=get('authorRule').value.trim().toLowerCase(),days=+get('ruleDays').value;
    if(!name)return;
    const mode=get('ruleMode').value,rule={mode,until:days?Date.now()+days*86400000:0};
    if(mode==='custom'){
      rule.overrides={};for(const key of channelOverrideKeys){const el=get('channel'+key[0].toUpperCase()+key.slice(1));if(el.value!=='')rule.overrides[key]=Number(el.value)}
      rule.allowWatched=get('channelAllowWatched').checked;
      if(!validChannelRule(rule)||['Time','Views'].some(k=>rule.overrides['min'+k]>0&&rule.overrides['max'+k]>0&&rule.overrides['min'+k]>rule.overrides['max'+k]))return report(ftText('Некорректный профиль'));
    }
    await save('channelRules',{...data.channelRules,[name]:rule});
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
function initMore(){
  const local=chrome.storage.local,ru=ftLocale==='ru';
  get('copyReport').onclick=async()=>{
    const report=get('diagnostic').textContent+'\n'+get('capacity').textContent;
    try{await navigator.clipboard.writeText(report);get('copyReport').textContent='✓'}catch{get('diagnostic').focus()}
  };
  get('forgetShows').onclick=async()=>{
    if(confirm(ru?'Очистить счётчики показов?':'Clear impression counts?'))await local.remove((await storageKeys()).filter(k=>k.startsWith('exposure:')));
  };
  const filter=get('laterFolder'),query=get('laterQuery');
  function draw(){
    const list=get('laterList'),before=filter.value;
    const items=Object.entries(data).filter(([k])=>/^later:[\w-]{11}$/.test(k));
    filter.replaceChildren(new Option(ru?'Все папки':'All folders',''));
    for(const f of new Set(items.map(([,v])=>v.folder).filter(Boolean)))filter.add(new Option(f,f));
    filter.value=before;list.replaceChildren();
    items.sort((a,b)=>Number(b[1].pinned)-Number(a[1].pinned)||(get('laterSort').value==='new'?-1:1)*(a[1].at-b[1].at));
    for(const [key,v] of items){
      if((filter.value&&filter.value!==v.folder)||!v.title.toLowerCase().includes(query.value.toLowerCase()))continue;
      const id=key.slice(6),row=cell('div',null,'row'),a=cell('a',(v.pinned?'★ ':'')+v.title),folder=cell('input'),del=cell('button','×');
      a.href='https://www.youtube.com/watch?v='+encodeURIComponent(id);a.target='_blank';a.rel='noopener';
      folder.placeholder=ru?'Папка':'Folder';folder.value=v.folder;folder.maxLength=60;
      folder.onchange=async()=>{await save(key,{...v,folder:folder.value.trim()});draw()};
      del.onclick=async()=>{await save(key,null);delete data[key];draw()};
      row.append(a,folder,del);list.append(row);
      local.get('seen:'+id).then(x=>{if(x['seen:'+id])a.prepend(x['seen:'+id]+'% · ')});
      if(v.until)row.title=new Date(v.until).toLocaleString(ftLocale);
    }
    if(!list.children.length)list.textContent=ftText('В этом списке пока нет записей');
  }
  query.oninput=filter.onchange=get('laterSort').onchange=draw;
  get('laterList').closest('details').ontoggle=draw;
  const daily=get('dailyCheck'),preview=get('previewChannel');
  get('reminderPermission').onclick=async e=>{
    e.currentTarget.textContent=await chrome.permissions.request({permissions:['notifications']})?'✓':'×';
  };
  const current=installedTag(),status=get('checkStatus'),box=get('releaseBox'),button=get('latest');
  get('installed').textContent=(ru?'Установлено ':'Installed ')+current;
  daily.checked=!!data.dailyCheck;preview.checked=!!data.previewChannel;
  const prompt=()=>{box.replaceChildren();status.textContent=ru?'Нажмите «Проверить обновления».':'Select Check for updates.'};
  preview.onchange=()=>{save('previewChannel',preview.checked);prompt()};
  function display(r){
    if(!r||r.preview!==preview.checked||!releaseParts(r.tag))return prompt();
    const cmp=compareTags(r.tag,current);
    const msg=cmp>0?(ru?'Доступно обновление':'Update available'):cmp===0?(ru?'Установлена последняя версия':'Up to date'):(ru?'Установленная версия новее':'Installed version is newer');
    status.textContent=msg+' · '+new Date(r.at).toLocaleString(ftLocale);
    const a=cell('a',r.tag);
    a.href='https://github.com/Qdo45/FreshTube/releases/tag/'+encodeURIComponent(r.tag);a.target='_blank';a.rel='noopener';
    box.replaceChildren(a);
    if(cmp>0&&r.file){
      const link=cell('a',ru?'Скачать ZIP':'Download ZIP');
      link.href='https://github.com/Qdo45/FreshTube/releases/download/'+encodeURIComponent(r.tag)+'/'+encodeURIComponent(r.file);
      link.target='_blank';link.rel='noopener';
      box.append(' · ',link,'\n',ru?'После замены файлов перезагрузите расширение и вкладки YouTube.':'Reload the extension and YouTube tabs after replacing files.');
    }
    if(r.body)box.append('\n',r.body);
  }
  async function check(auto){
    const req={origins:['https://api.github.com/*']};
    if(auto)req.permissions=['notifications'];
    button.disabled=preview.disabled=daily.disabled=true;
    box.replaceChildren();status.textContent=ru?'Проверяю…':'Checking…';
    try{
      if(!await chrome.permissions.request(req)){
        if(auto)daily.checked=false;
        status.textContent=ru?'Нет разрешения. Можно открыть GitHub вручную.':'Permission denied. Open GitHub manually.';return;
      }
      if(auto)await save('dailyCheck',true);
      const r=await chrome.runtime.sendMessage({type:'checkRelease'});
      if(r?.tag)return display(r);
      if(r?.error==='empty'){status.textContent=ru?'Подходящих выпусков нет':'No matching releases';return}
      throw Error(typeof r?.error==='number'?'HTTP '+r.error:'');
    }catch(err){
      daily.checked=!!data.dailyCheck;
      status.textContent=(ru?'Проверка не удалась. Откройте GitHub или повторите позже.':'Check failed. Open GitHub or try again later.')+' '+(err.message.startsWith('HTTP ')?err.message:'');
    }finally{button.disabled=preview.disabled=daily.disabled=false}
  }
  display(data.releaseInfo);
  daily.onchange=()=>daily.checked?check(true):save('dailyCheck',false);
  button.onclick=()=>check(false);
}
