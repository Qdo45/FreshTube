const transferKeys=()=>new Set([...Object.keys(defaults),...Object.keys(globals),...Object.keys(pages),'language','menu','remember','quickOrder','favorites','banned','channelRules']);
function settingsTransferSnapshot(d){
 const allowed=transferKeys(),result=Object.fromEntries(Object.entries(d).filter(([k])=>allowed.has(k)));
 result.base=optionsFor(d,'base');return {app:'FreshTubeSettings',version:1,data:result};
}
function validateSettingsTransfer(obj){
 if(obj?.app!=='FreshTubeSettings'||obj.version!==1||!obj.data||Object.keys(obj.data).some(k=>!transferKeys().has(k)))throw Error('invalid settings');
 return validateBackup({app:'FreshTube',version:1,data:structuredClone(obj.data)});
}
let renderSchedule43=()=>{};
function initAdvanced43(){
 const local=chrome.storage.local;
 const err=()=>report(ftText('Ошибка сохранения'));
 get('tabPause').onclick=async()=>{try{await chrome.tabs.sendMessage(tabId,'ft-tab-pause');await stats()}catch{err()}};
 const ruleMode=get('ruleMode');ruleMode.addEventListener('change',()=>get('combinedRule').hidden=ruleMode.value!=='custom');
 const exportProfiles=()=>{const blob=new Blob([JSON.stringify({app:'FreshTubeProfiles',version:1,profiles:parsePresets()},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=cell('a');a.href=url;a.download='FreshTube-profiles.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 get('exportPresets').onclick=exportProfiles;
 get('exportSettings43').onclick=()=>{const blob=new Blob([JSON.stringify(settingsTransferSnapshot(data),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=cell('a');a.href=url;a.download='FreshTube-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 get('importSettings43').onclick=()=>get('settingsFile43').click();
 async function importSettings43(obj){const patch=validateSettingsTransfer(obj);if(!confirm(ftText('Объединить настройки? История останется на устройстве.')))return;await local.set(patch);data=await preferences();render();report(ftText('Импорт завершён'))}
 get('settingsFile43').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>500000)throw Error('size');await importSettings43(JSON.parse(await file.text()))}catch{err()}finally{e.target.value=''}};

 get('importPresets').onclick=()=>get('presetFile').click();
 async function mergeProfiles(profiles){
   if(!validPresets(JSON.stringify(profiles)))throw Error('invalid profiles');
   const merged=new Map(parsePresets().map(x=>[x.name,x]));
   for(const p of profiles)merged.set(p.name,p);
   const json=JSON.stringify([...merged.values()]);
   if(!validPresets(json))throw Error('too many profiles');
   if(!confirm(ftText('Объединить профили? Совпадающие имена будут заменены.')))return;
   await save('filterPresets',json);renderPresets();renderSchedule();
 }
 get('presetFile').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>220000)throw Error('size');const obj=JSON.parse(await file.text());if(obj.app!=='FreshTubeProfiles'||obj.version!==1)throw Error('format');await mergeProfiles(obj.profiles)}catch{err()}finally{e.target.value=''}};
 const name=get('scheduledName'),start=get('scheduleStart'),end=get('scheduleEnd');
 function renderSchedule(){
   const selected=name.value;name.replaceChildren(...parsePresets().map(p=>new Option(p.name,p.name)));if([...name.options].some(o=>o.value===selected))name.value=selected;
   const rows=get('scheduleRows');rows.replaceChildren();
   let items=[];try{items=JSON.parse(data.profileSchedule||'[]')}catch{}
   items.forEach((v,i)=>{const row=cell('div',null,'row'),del=cell('button','×');row.append(cell('span',v.name+' · '+v.start+' – '+v.end),del);del.onclick=async()=>{await save('profileSchedule',JSON.stringify(items.filter((_,idx)=>i!==idx)));renderSchedule()};rows.append(row)})
 }
 get('addSchedule').onclick=async()=>{try{let items=JSON.parse(data.profileSchedule||'[]');if(!name.value)return;items.push({name:name.value,start:start.value,end:end.value});const value=JSON.stringify(items);if(!validSchedule(value))throw Error('schedule');await save('profileSchedule',value);renderSchedule()}catch{err()}};
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&(changes.filterPresets||changes.profileSchedule))queueMicrotask(renderSchedule)});
 renderSchedule43=renderSchedule;renderSchedule();
 get('syncUpload').onclick=async()=>{try{if(!chrome.storage.sync)throw Error('sync unavailable');const payload=JSON.stringify(settingsTransferSnapshot(data));if(new TextEncoder().encode(JSON.stringify(payload)).length>7800)throw Error('sync quota');if(!confirm(ftText('Отправить настройки в синхронизацию браузера?')))return;await chrome.storage.sync.set({ftProfiles43:payload});report(ftText('Сохранено'))}catch{report(ftText('Синхронизация недоступна или превышен лимит 8 КБ. Используйте JSON.'))}};
 get('syncDownload').onclick=async()=>{try{const result=await chrome.storage.sync.get('ftProfiles43');const obj=JSON.parse(result.ftProfiles43||'null');if(obj?.app==='FreshTubeSettings')await importSettings43(obj);else if(obj?.app==='FreshTubeProfiles'&&obj.version===1)await mergeProfiles(obj.profiles);else throw Error('format')}catch{err()}};
}
