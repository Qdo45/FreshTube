const params=new URLSearchParams(location.search),fullPage=params.has('full')||location.pathname.endsWith('/settings.html');
document.documentElement.classList.toggle('full',fullPage);
const colors={red:'#f73752',blue:'#3982ef',green:'#109875',purple:'#9663ee'};
let panel=0,activePage='base',series=[],undoTimer;
function choose(index){
  if(index===4&&statsTabHidden())index=0;
  get('hits').hidden=true;panel=index;document.documentElement.classList.toggle('showDash',index===4);
  document.querySelectorAll('section').forEach((el,i)=>el.hidden=i!==index);
  document.querySelectorAll('nav button').forEach((el,i)=>el.setAttribute('aria-current',String(i===index)));
  if(index===2||index===3)drawList();
  if(index===4){showUsage();chart(pageStats);statUsage()}
  window.scrollTo(0,0);
}
function report(text,undo){
  clearTimeout(undoTimer);
  const el=get('state');el.textContent=text;
  if(undo){
    const button=document.createElement('button');button.textContent=ftText('Отменить');
    button.onclick=async()=>{await undo();report(ftText('Действие отменено'))};
    el.append(' ',button);
  }
  undoTimer=setTimeout(()=>el.textContent=ftText('Изменения сохраняются сразу'),6000);
}
function quick(){
  const target=data[activePage]?activePage:'base',o=optionsFor(data,target);
  get('quickHint').textContent=target==='base'?ftText('Общие настройки для разделов без своего профиля'):pages[target]+ftText(' · отдельный профиль');
  get('quickSeen').checked=o.enabled;get('quickShorts').checked=!o.showShorts;get('quickLive').checked=o.live;
  const running=data.power!==false;
  get('power').checked=running;
  const on=running&&!(data.pauseUntil>Date.now());
  get('status').classList.toggle('on',on);
  get('status').textContent=!running?ftText('Выключено'):on?ftText('Включено'):ftText('Пауза');
  document.documentElement.style.setProperty('--accent',colors[data.accent]||colors.red);
}
let pageStats={};
function entries(type){
  if(['favorites','banned'].includes(type))return (data[type]||'').split('\n').map(s=>s.trim()).filter(Boolean);
  return Object.keys(data).filter(k=>k.startsWith(type+':')).map(k=>k.slice(type.length+1));
}
function metaKey(type,id){return 'meta:'+type+':'+id}
function makeList(container,groups){
  const root=get(container);
  root.innerHTML='<div class="row"><select aria-label="Список"></select><select aria-label="Сортировка"><option value="date">Сначала новые</option><option value="name">По названию</option></select></div><div class="row"><input type="search" placeholder="Поиск по названию или ID" aria-label="Поиск"></div><form class="row"><input required maxlength="160" placeholder="Название канала или @имя" aria-label="Канал"><button>Добавить</button></form><div class="items"></div>';
  ftTranslate(root);
  const [type,sort]=root.querySelectorAll('select'),[search,input]=root.querySelectorAll('input'),form=root.querySelector('form');
  for(const [key,name] of Object.entries(groups))type.add(new Option(name,key));
  type.onchange=()=>{search.value='';drawList()};sort.onchange=search.oninput=()=>drawList();
  form.onsubmit=async e=>{
    e.preventDefault();
    const id=input.value.trim(),key=type.value;
    if(lines(data[key==='favorites'?'banned':'favorites']||'').includes(id.toLowerCase())){report(ftText('Уже добавлено'));return}
    if(!id||lines(data[key]||'').includes(id.toLowerCase()))return;
    const obj={[key]:[...entries(key),id].join('\n'),[metaKey(key,id)]:{at:Date.now(),title:id}};
    await chrome.storage.local.set(obj);if(key==='banned'&&data.collectStats!==false)sendMetric({block:true});Object.assign(data,obj);input.value='';search.value='';drawList();report(ftText('Канал добавлен'));
  };
}
function drawList(limit=50){
  if(panel!==2&&panel!==3)return;
  const root=get(panel===2?'listFav':'listBan');
  const [type,sort]=root.querySelectorAll('select'),k=type.value;
  const query=root.querySelector('input').value.toLowerCase(),items=root.querySelector('.items');
  const channel=['favorites','banned'].includes(k);
  root.querySelector('form').hidden=!channel;
  items.replaceChildren();
  const selected=new Set();
  const results=entries(k).map(id=>({id,...data[metaKey(k,id)]})).filter(v=>(v.id+' '+(v.title||'')).toLowerCase().includes(query));
  results.sort((a,b)=>sort.value==='name'?(a.title||a.id).localeCompare(b.title||b.id,ftLocale):(b.at||0)-(a.at||0));
  const bulk=cell('button',ftText('Убрать выбранное'));bulk.disabled=true;
  bulk.onclick=async()=>{if(!selected.size||!confirm(ftText('Убрать выбранное')+' ('+selected.size+')?'))return;try{const local=chrome.storage.local;const metas=[...selected].map(id=>metaKey(k,id));if(channel){const current=(await local.get(k))[k]||'';await local.set({[k]:current.split(/\n+/).filter(id=>!selected.has(id.trim())).join('\n')})}else await local.remove([...selected].map(id=>k+':'+id));await local.remove(metas);data=await preferences();drawList();report(ftText('Запись убрана'))}catch{report(ftText('Ошибка сохранения'))}};
  if(results.length)items.append(bulk);
  for(const {id,title,at} of results.slice(0,limit)){
    const row=document.createElement('div'),link=document.createElement('a'),btn=document.createElement('button'),sub=document.createElement('span');
    row.className='entry';link.textContent=title||id;link.target='_blank';link.rel='noopener noreferrer';
    link.href='https://www.youtube.com/'+(channel?(id.startsWith('@')?'@'+encodeURIComponent(id.slice(1)):'results?search_query='+encodeURIComponent(id)):'watch?v='+encodeURIComponent(id));
    sub.textContent=[title&&title!==id?id:'',at?new Date(at).toLocaleDateString(ftLocale):''].filter(Boolean).join(' · ');
    link.append(sub);btn.textContent=ftText('Убрать');
    btn.onclick=async()=>{
      const key=channel?k:k+':'+id,meta=metaKey(k,id),old=data[meta];
      if(channel){data[key]=entries(k).filter(v=>v!==id).join('\n');await chrome.storage.local.set({[key]:data[key]})}
      else{await chrome.storage.local.remove(key);delete data[key]}
      await chrome.storage.local.remove(meta);delete data[meta];drawList();
      report(ftText('Запись убрана'),async()=>{
        const obj={[key]:channel?[...new Set([...entries(k),id])].join('\n'):true};
        if(old)obj[meta]=old;
        await chrome.storage.local.set(obj);Object.assign(data,obj);drawList();
      });
    };
    const pick=document.createElement('input');pick.type='checkbox';pick.setAttribute('aria-label',ftText('Выбрать')+' '+(title||id));pick.onchange=()=>{pick.checked?selected.add(id):selected.delete(id);bulk.disabled=!selected.size};row.append(pick,link,btn);items.append(row);
  }
  if(!results.length)items.textContent=query?ftText('Совпадений нет'):ftText('В этом списке пока нет записей');
  if(results.length>limit){const more=document.createElement('button');more.textContent=ftText('Показать ещё');more.onclick=()=>drawList(limit+50);items.append(more)}
}
function openFull(hash){
  const url='popup.html?full=1'+(tabId!=null?'&tab='+tabId:'')+'#'+hash;
  chrome.tabs.create({url:chrome.runtime.getURL(url)});
}
function initUI(){
  makeList('listFav',{favorites:ftText('Каналы'),keep:ftText('Не скрывать')});
  makeList('listBan',{banned:ftText('Каналы'),hide:ftText('Скрытые видео'),mark:ftText('Уже смотрел')});
  get('expand').hidden=fullPage;get('expand').onclick=()=>openFull(panel);
  document.querySelectorAll('nav button,[data-open]').forEach(btn=>btn.onclick=()=>choose(Number(btn.dataset.tab??btn.dataset.open)));
  get('power').onchange=async e=>{
    const power=e.target.checked;Object.assign(data,{power,pauseUntil:0});
    await chrome.storage.local.set({power,pauseUntil:0});render();stats();
  };
  for(const [id,key] of [['quickSeen','enabled'],['quickLive','live'],['quickShorts','showShorts']]){
    get(id).onchange=e=>{
      const target=data[activePage]?activePage:'base';
      save(target,{...optionsFor(data,target),[key]:key==='showShorts'?!e.target.checked:e.target.checked});render();
    };
  }
  get('reset').onclick=async()=>{
    if(!confirm(ftText('Сбросить фильтры, профили и оформление? История, списки и исключения сохранятся.')))return;
    const keys=[...Object.keys(defaults),...Object.keys(globals),...Object.keys(pages),'quickOrder','power','pauseUntil','remember','menu','filterPauses'].filter(k=>!['favorites','banned'].includes(k));
    const obj={};for(const k of Object.keys(pages))if(data[k]?.channels)obj[k]={...defaults,channels:data[k].channels};
    try{const before=await chrome.storage.local.get(keys);
      await chrome.storage.local.set({resetSnapshot:{at:Date.now(),keys,before}});
    }catch{report(ftText('Ошибка сохранения'));return}
    await chrome.storage.local.remove([...keys,'ftScheduleState']);await chrome.storage.local.set(obj);data=await preferences();render();report(ftText('Настройки сброшены'));
  };
  get('restoreReset').onclick=async()=>{
    const snapshot=(await chrome.storage.local.get('resetSnapshot')).resetSnapshot;
    if(!snapshot||!confirm(ftText('Восстановить настройки до сброса?')))return;
    const allowed=new Set([...Object.keys(defaults),...Object.keys(globals),...Object.keys(pages),'quickOrder','power','pauseUntil','remember','menu','filterPauses']);
    const keys=snapshot.keys.filter(k=>allowed.has(k));
    const patch=Object.fromEntries(Object.entries(snapshot.before).filter(([k])=>keys.includes(k)));
    await chrome.storage.local.set(patch);
    await chrome.storage.local.remove(keys.filter(k=>!Object.hasOwn(patch,k)));
    await chrome.storage.local.remove('resetSnapshot');data=await preferences();render();report(ftText('Настройки восстановлены'));
  };
  const n=location.hash.slice(1);choose(n==='transfer'?5:/^[0-5]$/.test(n)?Number(n):fullPage?5:0);
}
