const get=id=>document.getElementById(id);
let data={},scope='base',tabId;
function render(){
  renderExtras();
  const o=optionsFor(data,scope), custom=!!data[scope];
  get('customRow').hidden=scope==='base';
  get('custom').checked=custom;
  get('rules').disabled=scope!=='base'&&!custom;
  get('hint').textContent=scope==='base'?ftText('Действуют везде, кроме разделов со своими фильтрами.'):custom?ftText('У этого раздела отдельные настройки.'):ftText('Сейчас действуют общие настройки.');
  for(const key in defaults){
    const el=get(key);
    if(el.type==='checkbox')el.checked=key==="showShorts"?!o[key]:o[key];else el.value=o[key];
  }
  for(const k of ['menu','remember'])get(k).checked=!!data[k];
  quick();
}
async function stats(){
  try{
    const r=await chrome.tabs.sendMessage(tabId,'stats');
    get('diagnostic').textContent=r.diagnostics||'—';activePage=r.page||'base';showStats(r);chart(r);
    get('stats').textContent=r.total;renderReasons(r);get('tabPause').textContent=ftText(r.tabPaused?'Возобновить эту вкладку':'Пауза только этой вкладки');get('tabPause').disabled=false;
    get('connection').textContent=r.peeking?ftText('На YouTube временно показаны скрытые ролики'):'';
  }catch{get('tabPause').disabled=true;renderReasons({});activePage='base';showStats({});chart({});get('stats').textContent='—';get('connection').textContent=ftText('Откройте или обновите вкладку YouTube')}
}
async function save(key,value){
  data[key]=value;
  try{
    if(value===null)await chrome.storage.local.remove(key);
    else await chrome.storage.local.set({[key]:value});
    get('state').textContent=ftText('Сохранено');
    setTimeout(stats,350);
  }catch{get('state').textContent=ftText('Ошибка сохранения')}
}
async function init(){
  data=await preferences();
  ftLanguage(data.language);
  init_pages();init_sortModes();
  document.documentElement.lang=ftLocale;
  document.documentElement.dir=ftLocale==='ar'?'rtl':'ltr';
  if(location.search===''&&location.pathname.endsWith('popup.html')&&innerWidth>810)document.documentElement.classList.add('full');
  ftTranslate(document.body);
  get('language').value=data.language||'auto';
  get('language').onchange=async e=>{
    await chrome.storage.local.set({language:e.target.value});
    location.hash=String(panel);
    location.reload();
  };
  for(const [key,name] of Object.entries(pages))get('scope').add(new Option(name,key));
  initExtras();initDashboard();initUI();initFinder();initControl();initInterface();initPresets();initMore();initAdvanced43();render();showUsage();
  get('scope').onchange=e=>{scope=e.target.value;render()};
  get('custom').onchange=e=>{save(scope,e.target.checked?optionsFor(data,'base'):null);render()};
  for(const key in defaults){
    const el=get(key);
    el.oninput=()=>{
      const value=el.type==='checkbox'?(key==='showShorts'?!el.checked:el.checked):typeof defaults[key]==='number'?Math.max(0,Math.floor(Number(el.value)||0)):el.value;
      save(scope,{...optionsFor(data,scope),[key]:value});
    };
    if(el.type==='number')el.onchange=()=>{el.value=optionsFor(data,scope)[key]};
  }
  for(const k of ['menu','remember'])get(k).onchange=e=>{
    if(k==='remember'&&!e.target.checked){get('resume').checked=false;save('resume',false)}
    save(k,e.target.checked);
  };
  get('clear').onclick=async()=>{
    if(!confirm(ftText('Удалить историю FreshTube на этом устройстве? История YouTube сохранится.')))return;
    const keys=(await storageKeys()).filter(k=>/^(seen|resume|date):/.test(k));
    await chrome.storage.local.remove([...keys,'knownChannels']);
    data=await preferences();
    render();showUsage();setTimeout(stats,350);
  };
  tabId=params.has("tab")?Number(params.get("tab")):(await chrome.tabs.query({active:true,currentWindow:true}))[0]?.id;
  stats();setInterval(()=>{if(!document.hidden)stats()},2000);
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local')return;
    let update=false;
    for(const [key,c] of Object.entries(changes)){
      if(key.startsWith('exposure:'))continue;
      if(key==='filterPauses'||key==='filterPresets'){if(c.newValue===undefined)delete data[key];else data[key]=c.newValue;renderPresets();continue}
      if(key==='ftTotals'||key.startsWith('ftDay:')){
        if(c.newValue===undefined)delete data[key];else Object.assign(data,normalizeStats({[key]:c.newValue}));
        queueDashboard();continue;
      }
      if(key.startsWith('resume:')){if(data.autoHideEmpty)refreshEmpty();continue}
      if(key.startsWith('detail:'))continue;
      if(key.startsWith('seen:')){if(!c.oldValue||!c.newValue)debounceUsage();continue}
      if(JSON.stringify(data[key])===JSON.stringify(c.newValue))continue;
      if(c.newValue===undefined)delete data[key];else data[key]=c.newValue;
      update=true;
    }
    if(update){render();if(data.autoHideEmpty)refreshEmpty();drawList();queueDashboard()}
  });
}
init();

async function showUsage(){
  const keys=(await storageKeys()).filter(k=>/^(seen|resume|date):/.test(k));
  const count=new Set(keys.filter(k=>k.startsWith('seen:')).map(k=>k.slice(5))).size;
  get('historyCount').textContent=count.toLocaleString(ftLocale);
  const label=ftText('Видео в истории: ')+count;
  get('size').textContent=label;
  get('usage').textContent=label;
  if(!chrome.storage.local.getBytesInUse)return;
  let bytes=0;
  for(let i=0;i<keys.length;i+=2000)bytes+=await chrome.storage.local.getBytesInUse(keys.slice(i,i+2000));
  const size=bytes<1024?bytes+ftText(' Б'):bytes<1048576?(bytes/1024).toFixed(1)+ftText(' КБ'):(bytes/1048576).toFixed(2)+ftText(' МБ');
  get('usage').textContent=get('size').textContent=label+ftText(' · В хранилище: ')+size;
}

let usageTimer;
function debounceUsage(){clearTimeout(usageTimer);usageTimer=setTimeout(showUsage,500)}
