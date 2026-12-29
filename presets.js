let presetTimer;
function parsePresets(){try{return JSON.parse(data.filterPresets||'[]')}catch{return []}}
function renderPresets(){
  const root=get('presetRows');if(!root)return;
  root.replaceChildren();
  const presets=parsePresets();
  for(const entry of (Array.isArray(presets)?presets:[])){
    const row=cell('div',null,'row'),apply=cell('button',ftText('Применить профиль')),del=cell('button','×');
    row.append(cell('span',entry.name),apply,del);root.append(row);
    del.title=ftText('Удалить профиль');
    del.onclick=async()=>{await save('filterPresets',JSON.stringify(parsePresets().filter(p=>p.name!==entry.name)));renderPresets()};
    apply.onclick=async()=>{
      if(!validPresets(JSON.stringify([entry])))return;
      try{
        const patch=entry.settings;
        await chrome.storage.local.set(patch);
        const missing=['home','search','watch','subs'].filter(k=>!Object.hasOwn(patch,k));
        if(missing.length)await chrome.storage.local.remove(missing);
        data=await preferences();render();
      }catch{report(ftText('Ошибка сохранения'))}
    };
  }
  const paused=get('pauseRows');paused.replaceChildren();let next=Infinity;
  for(const [key,until] of Object.entries(data.filterPauses||{})){
    if(!Object.hasOwn(pauseGroups,key)||until<=Date.now())continue;
    next=Math.min(next,until);
    const label=Array.from(get('pauseFilter').options).find(o=>o.value===key)?.textContent;
    const row=cell('div',null,'row'),resume=cell('button',ftText('Возобновить фильтр'));
    row.append(cell('span',label+' · '+Math.ceil((until-Date.now())/60000)+' min'),resume);paused.append(row);
    resume.onclick=async()=>{const p={...data.filterPauses};delete p[key];await save('filterPauses',p);renderPresets()};
  }
  if(typeof renderSchedule43==='function')renderSchedule43();
  clearTimeout(presetTimer);
  if(Number.isFinite(next))presetTimer=setTimeout(renderPresets,Math.min(60000,next-Date.now()+100));
}
function initPresets(){
  const names={watched:'Просмотренные',live:'Эфиры',duration:'duration',views:'views',age:'age',words:'Стоп-слова',repeat:'Дубликаты',vertical:'vertical'};
  for(const key of Object.keys(pauseGroups))get('pauseFilter').add(new Option(ftText(names[key]),key));
  get('pauseFilterButton').onclick=async()=>{
    const k=get('pauseFilter').value;if(!Object.hasOwn(pauseGroups,k))return;
    const p=Object.fromEntries(Object.entries(data.filterPauses||{}).filter(([,v])=>v>Date.now()));
    await save('filterPauses',{...p,[k]:Date.now()+900000});renderPresets();
  };
  get('savePreset').onclick=async()=>{
    const name=get('presetName').value.trim();if(!name)return;
    const next=[...parsePresets().filter(p=>p.name!==name),{name,settings:profileSnapshot(data)}];
    const json=JSON.stringify(next);
    if(!validPresets(json)){report(ftText('Ошибка сохранения'));return}
    await save('filterPresets',json);get('presetName').value='';renderPresets();report(ftText('Профиль сохранён'));
  };
  renderPresets();
}

