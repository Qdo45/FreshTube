const globals={antiFlicker:true,startupIndicator:'bar',resourceMode:'full',filterAction:'hide',adaptiveGrid:false,profileSchedule:'',blurStrength:16,keyboardShortcuts:false,filterPresets:"",interfaceMode:"advanced",hideHomeNumbers:false,hideHomeFilters:false,hideHomeShortcuts:false,hideHomePause:false,hideHomeReasons:false,autoHideEmpty:false,hideStatsWhenOff:true,settingPins:"",hideContinue:false,hideSaved:false,blurPreview:false,comments:false,side:false,end:false,hints:false,premium:false,recommended:false,previews:false,moreActions:false,autoRemove:false,historyDays:0,historyCap:0,homeCols:0,subsCols:0,"cols": 0, "space": 0, "rounding": 0, "fontSize": 0, "titleLines": 0, "hideAvatar": false, "hideViews": false, "hideDate": false, "blurTitle": false, "blurChannel": false, "toolSize": 0, "alpha": 0, "delayIn": 0, "delayOut": 0, "rightClick": false, "persistTools": false, "retention": 0, "resume": false, "detailsStats": false,foldYou:true,foldSubs:true,unifiedSubs:true,priorityLive:true,priorityUpcoming:true,priorityPremiere:true,collectStats:true,sortMode:'native',sort_home:'',sort_search:'',sort_subs:'',sort_watch:'',theme:'auto',badge:true,reveal:true,btnMark:true,btnHide:true,btnBan:true,btnKeep:true,btnWhy:true,position:'tl',accent:'red',tools:true,compact:true,fill:true};
let lastDark;
function showStats(r){
  if(typeof r.dark==='boolean')lastDark=r.dark;
  const light=data.theme==='light'||(data.theme!=='dark' && (lastDark===undefined?matchMedia('(prefers-color-scheme: light)').matches:!lastDark));
  document.documentElement.classList.toggle('light',light);
  quick();
  const remaining=Math.ceil(((data.pauseUntil||0)-Date.now())/60000);
  get('pauseText').textContent=remaining>0?ftText('Пауза ещё ')+remaining+ftText(' мин. Чтобы продолжить, выберите «Фильтры активны».'):'';
  if(!(remaining>0))get('pause').value='0';
}
function syncHome(){
  get('resumeList').hidden=!!data.hideContinue;
  if(data.hideContinue)get('continueList').hidden=true;
  get('savedPanel').hidden=!!data.hideSaved;
  if(data.hideSaved)get('savedPanel').open=false;
}
function renderExtras(){
  syncHome();syncInterface();drawGridPreview();renderPins();renderPresets();
  for(const [k,v] of Object.entries(globals)){
    const el=get(k);if(!el)continue;
    if(k==='startupIndicator')el.value=data[k]===false||data[k]==='off'?'off':data[k]==='overlay'?'overlay':'bar';else if(el.type==='checkbox')el.checked=data[k]??v;else el.value=data[k]??v;
  }
  for(const [id,prefix] of [['unhide','hide:'],['unmark','mark:'],['unkeep','keep:']]){
    const count=Object.keys(data).filter(k=>k.startsWith(prefix)).length;
    get(id).textContent=ftText('Сбросить (')+count+')';get(id).disabled=!count;
  }
  get('collectStatsQuick').checked=data.collectStats!==false;
  const left=(data.pauseUntil-Date.now())/60000;
  get('pause').value=left>15?'60':left>5?'15':left>0?'5':'0';
  showStats({});
}
function withoutLegacyLimits(source){
  const copy={...source};
  const removed=['btnStar','minutes','maxMinutes','days','views'];
  for(const key of removed)delete copy[key];
  for(const profile in pages){
    const value=copy[profile];
    if(!value||typeof value!=='object'||Array.isArray(value))continue;
    copy[profile]={...value};
    for(const key of removed)delete copy[profile][key];
  }
  return copy;
}
function validateBackup(obj){
  if(obj?.app!=='FreshTube'||obj.version!==1||!obj.data||Array.isArray(obj.data)||typeof obj.data!=='object')throw Error(ftText('Неверный формат'));
  const result={};
  const known={quickOrder:'',language:'auto',...globals,...defaults,menu:false,remember:false,power:true,favorites:"",banned:""};
  function valid(key,v,model){
    return Object.hasOwn(model,key) && typeof v===typeof model[key] &&
      (typeof v!=='number'||(Number.isSafeInteger(v)&&v>=0)) &&
      (key!=='threshold'||[0,50,75,90,95,100].includes(v)) &&
      (!key.startsWith('sort')||Object.hasOwn(sortModes,v)||(key!=='sortMode'&&v==='')) &&
      (key!=='position'||['tl','tr','bl','br'].includes(v)) &&
      (key!=='accent'||Object.hasOwn(colors,v)) &&
      (key!=='language'||['auto',...ftLanguages].includes(v)) && (key!=='theme'||['auto','light','dark'].includes(v)) && (key!=='resourceMode'||['light','balanced','full'].includes(v)) && (key!=='filterAction'||['hide','dim','blur'].includes(v)) && (key!=='profileSchedule'||validSchedule(v));
  }
  for(const [k,v] of Object.entries(withoutLegacyLimits(normalizeStats(obj.data)))){
    if(k==='filterPresets'){if(typeof v!=='string'||v.length>200000||(v!==''&&!validPresets(v)))throw Error(k);
    }else if(k==='knownChannels'){
      if(!Array.isArray(v)||v.length>3000||v.some(x=>typeof x!=='string'))throw Error(k);
    }else if(/^date:[\w-]{11}$/.test(k)){
      if(!Number.isSafeInteger(v))throw Error(k);
    }else if(k==='channelRules'){
      if(!v||typeof v!=='object'||Array.isArray(v)||Object.values(v).some(r=>!validChannelRule(r)))throw Error('Channel rules');
    }else if(/^ftDay:\d{1,6}$/.test(k)){
      if(!validDay(v)||Number(k.slice(6))>localDay()+1)throw Error(ftText('Некорректная статистика за день'));
    }else if(k==='ftTotals'){
      if(!goodStats(v))throw Error(ftText('Некорректная статистика'));
    }else if(Object.hasOwn(pages,k)){
      if(!v||typeof v!=='object'||Array.isArray(v)||!Object.entries(v).every(([f,x])=>valid(f,x,defaults)))throw Error(ftText('Некорректный профиль'));
    }else if(/^meta:(keep|hide|mark|favorites|banned):.{1,512}$/.test(k)){
      if(!v||typeof v.title!=='string'||v.title.length>512||!Number.isSafeInteger(v.at)||Object.keys(v).some(x=>!['at','title'].includes(x)))throw Error(ftText('Некорректная запись'));
    }else if(/^seen:[\w-]{11}$/.test(k)){
      if(!Number.isInteger(v)||v<0||v>100)throw Error(ftText('Некорректный процент'));
    }else if(/^(mark|hide|keep):[\w-]{11}$/.test(k)){
      if(v!==true)throw Error(ftText('Некорректная отметка'));
    }else if(k==='startupIndicator'){if(![true,false,'off','bar','overlay'].includes(v))throw Error(k);result[k]=v===false||v==='off'?'off':v==='overlay'?'overlay':'bar';continue;
    }else if(!valid(k,v,known))throw Error(ftText('Неизвестный параметр'));
    result[k]=v;
  }
  if(!Object.hasOwn(result,'base'))throw Error(ftText('Отсутствуют общие настройки'));
  return result;
}
async function backup(){
  const saved=await chrome.storage.local.get(null);
  for(const k of Object.keys(saved))if(/^(resume|detail|later|exposure):/.test(k))delete saved[k];
  saved.base=optionsFor(saved,'base');
  for(const k of ['pauseUntil','releaseInfo','lastCheck','dailyCheck','previewChannel','resetSnapshot','filterPauses','ftScheduleState'])delete saved[k];
  return {app:'FreshTube',version:1,data:withoutLegacyLimits(saved)};
}
async function restore(obj){
  const next=validateBackup(obj);delete next.retention;delete next.historyDays;delete next.historyCap;
  const old=normalizeStats(await chrome.storage.local.get(null));
  for(const [k,v] of Object.entries(old)){
    if(k.startsWith('ftDay:')&&next[k])next[k]=v.map((n,i)=>Math.max(n,next[k][i]));
    if(k.startsWith('date:'))next[k]=Math.max(v,next[k]||0);
    if(k.startsWith('seen:'))next[k]=Math.max(v,next[k]||0);
    if(/^(hide|mark|keep):/.test(k))next[k]=true;
  }
  if(next.ftTotals&&old.ftTotals){
    const merge=(a,b)=>a.map((n,i)=>Math.max(n,b[i]));
    const days={...old.ftTotals.days};
    for(const [d,row] of Object.entries(next.ftTotals.days))days[d]=merge(row,days[d]||zeroStats());
    next.ftTotals={all:merge(old.ftTotals.all,next.ftTotals.all),days:Object.fromEntries(Object.entries(days).sort((a,b)=>b[0]-a[0]).slice(0,30))};
  }
  if(next.ftTotals){
    const combined=rebuild({...old,...next});
    next.ftTotals.all=combined.map((n,i)=>Math.max(n,next.ftTotals.all[i]));
  }
  await chrome.storage.local.set(next);
  data=await preferences();
  render();setTimeout(stats,300);
}
function initExtras(){
  get('collectStatsQuick').oninput=e=>{save('collectStats',e.target.checked);renderExtras()};
  for(const key of Object.keys(globals).filter(k=>k.startsWith('sort'))){
    if(key!=='sortMode')get(key).add(new Option(key==='sort_subs'?ftText('Автоматически'):ftText('Общая сортировка'),''));
    for(const [value,title] of Object.entries(sortModes))get(key).add(new Option(title,value));
  }
  get('period').onchange=()=>chart(pageStats);
  get('clearTotals').onclick=async()=>{
    if(!confirm(ftText('Обнулить все счётчики скрытий? История просмотров сохранится.')))return;
    if(await chrome.runtime.sendMessage({type:'ft-reset'})){
      delete data.ftTotals;for(const k in data)if(k.startsWith('ftDay:'))delete data[k];chart(pageStats);report(ftText('Счётчики обнулены'));
    }else report(ftText('Не удалось обнулить счётчики'));
  };
  for(const k in globals){
    const el=get(k);if(!el)continue;
    el.oninput=()=>{
      if(k==='hideContinue'||k==='hideSaved'){save(k,el.checked);syncHome();syncHomeLayout();return}
        if(k==='resume'&&el.checked&&!data.remember){
          if(!confirm(ftLocale==='ru'?'Для продолжения просмотра нужна локальная история. Включить её?':'Enable local history to save playback positions?')){el.checked=false;return}
          get('remember').checked=true;save('remember',true);
        }
      if(['historyCap','historyDays'].includes(k)&&Number(el.value)&&!confirm(ftLocale==='ru'?'Удалить записи за пределами лимита?':'Delete history beyond this limit?')){renderExtras();return} if(k==='retention'&&Number(el.value)&&!confirm(ftLocale==='ru'?'Удалить статистику старше выбранного срока?':'Delete statistics older than the selected period?')){renderExtras();return}
      save(k,el.type==='checkbox'?el.checked:typeof globals[k]==='number'?Number(el.value):el.value);renderExtras();if(k==='theme'||k==='accent')stats()};
  }
  get('pause').onchange=e=>{save('pauseUntil',+e.target.value?Date.now()+Number(e.target.value)*60000:0);stats()};
  for(const [id,prefix] of [['unhide','hide:'],['unmark','mark:'],['unkeep','keep:']])get(id).onclick=async()=>{
    if(!confirm(ftText('Сбросить все эти отметки на устройстве?')))return;
    const keys=await storageKeys();
    await chrome.storage.local.remove(keys.filter(k=>k.startsWith(prefix)||k.startsWith('meta:'+prefix)));
    data=await preferences();render();
  };
  get('export').onclick=async()=>{
    const blob=new Blob([JSON.stringify(await backup(),null,2)],{type:'application/json'});
    const link=document.createElement('a');
    link.download='FreshTube-'+new Date().toISOString().slice(0,10)+'.json';
    link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  if(location.hash==='#transfer'){
    get('transfer').open=true;get('import').textContent=ftText('Выбрать JSON');
    setTimeout(()=>get('transfer').scrollIntoView({block:'nearest'}),50);
  }
  get('import').onclick=()=>{
    if(location.hash==='#transfer')get('file').click();
    else if(fullPage)get('file').click();else openFull('transfer');
  };
  get('file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      if(file.size>16000000)throw Error(ftText('Файл слишком большой'));
      const obj=JSON.parse(await file.text());
      validateBackup(obj);
      if(!confirm(ftText('Заменить настройки и списки из файла? Отсутствующие параметры сохранятся. История и отметки объединятся.')))return;
      await restore(obj);if(obj.data.language && obj.data.language!==get("language").value){location.reload();return}get('report').textContent=ftText('Импорт завершён');
    }catch(err){get('report').textContent=ftText('Импорт не выполнен. ')+err.message}
    finally{e.target.value=''}
  };
}

