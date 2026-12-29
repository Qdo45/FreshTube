const diagnostics={hits:0,misses:0,scans:0,sum:0,last:0,errors:0};
function diagnose(ms){diagnostics.last=ms;diagnostics.sum+=ms;diagnostics.scans++}
function diagnosticReport(){
  const {hits,misses,scans,sum,last,errors}=diagnostics;
  return ['FreshTube 4.3.0',pageOf(location.pathname),'Cards: '+document.querySelectorAll(cards).length,'Filtered: '+total,'Mode: '+(data.resourceMode||'full'),'Filter action: '+(data.filterAction||'hide'),'Tab paused: '+tabPaused,'Scans: '+scans,'Last / mean (ms): '+last.toFixed(1)+' / '+(sum/Math.max(1,scans)).toFixed(1),'Cache hit rate: '+Math.round(100*hits/Math.max(1,hits+misses))+'%','Storage errors: '+errors].join('\n');
}
let gridResize=null,gridTarget=null;
function adaptiveColumns(active){
  const target=active&&data.adaptiveGrid?document.querySelector('ytd-browse:not([hidden]) ytd-rich-grid-renderer'):null;
  if(target!==gridTarget){gridResize?.disconnect();gridTarget=target;if(target&&typeof ResizeObserver==='function'){gridResize=new ResizeObserver(()=>{if(!document.hidden){applyAdaptiveGrid();}});gridResize.observe(target)}}
  applyAdaptiveGrid();
}
function applyAdaptiveGrid(){if(!gridTarget)return;const n=Math.max(2,Math.min(8,Math.floor(gridTarget.clientWidth/280)));const root=document.documentElement;root.setAttribute('data-ft-cols','');root.style.setProperty('--ft-cols',n);root.style.setProperty('--ft-count',n)}
function featureLayout(active){
  const root=document.documentElement;
  for(const name of ['comments','side','end','hints','premium','recommended','previews'])root.toggleAttribute('data-ft-'+name,active&&!!data[name]&&location.pathname!='/shorts'&&!location.pathname.startsWith('/shorts/'));
  const cols=({'/':data.homeCols,'/feed/subscriptions':data.subsCols})[location.pathname];
  if(active&&cols>=3&&cols<=8){
    root.toggleAttribute('data-ft-cols',true);
    root.style.setProperty('--ft-count',cols);root.style.setProperty('--ft-cols',cols);
  }
  adaptiveColumns(active);
  const o=effectiveOptions(data,pageOf(location.pathname));if(!active||lightMode()||(!o.impressions&&!o.recentDays))impressionObserver.disconnect();
}
const sessionImpressions=new Set(),pendingExposure=new WeakMap();
const impressionObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
    const el=entry.target;
    clearTimeout(pendingExposure.get(el));
    if(entry.intersectionRatio<.5||document.hidden)continue;
    const id=info(el).id;
    pendingExposure.set(el,setTimeout(()=>{
      if(!el.isConnected||document.hidden||el.closest('[data-ft-hide]')||peeking||isPaused()||lightMode()||info(el).id!==id||sessionImpressions.has(id))return;
      const o=effectiveOptions(data,pageOf(location.pathname));
      if(!o.impressions&&!o.recentDays)return;
      sessionImpressions.add(id);
      const key='exposure:'+id;
      chrome.runtime.sendMessage({type:'ft-exposure',id}).then(r=>{if(r!==true)diagnostics.errors++}).catch(()=>diagnostics.errors++);
      impressionObserver.unobserve(el);
    },1000));
  }
},{threshold:.5});
function trackExposure(el,item,o){
  if(!lightMode()&&(o.impressions||o.recentDays)&&item.id&&!item.url.pathname.startsWith('/shorts/')&&!sessionImpressions.has(item.id))impressionObserver.observe(el);
}
document.addEventListener('yt-navigate-start',()=>{sessionImpressions.clear();impressionObserver.disconnect()});
let compiledFor,patterns=[];
function customBlock(item,o){
  const s=data['exposure:'+item.id];
  if(s&&!sessionImpressions.has(item.id)&&((o.impressions&&s.count>=o.impressions)||(o.recentDays&&Date.now()-s.at<o.recentDays*86400000)))return true;
  if(o.titleScript&&['Latin','Cyrillic','Han','Arabic'].includes(o.titleScript)){
    const chars=item.title.match(/\p{L}/gu)||[];
    if(chars.length&&(item.title.match(new RegExp('\\p{Script='+o.titleScript+'}','gu'))||[]).length>chars.length/2)return true;
  }
  if(compiledFor!==o.patterns){
    compiledFor=o.patterns;patterns=[];
    for(const text of (o.patterns||'').split('\n').slice(0,12)){
      if(!text.trim()||text.length>90||/[(){}]|\\[1-9]/.test(text)||(text.match(/[+*?]/g)||[]).length>2)continue;
      try{patterns.push(new RegExp(text,'iu'))}catch{}
    }
  }
  return patterns.some(p=>p.test(item.title.slice(0,250)));
}
function addMenu(el,host){
  const more=document.createElement('button');more.textContent='⋯';more.title=ftText('Действия');
  more.onclick=e=>{
    e.preventDefault();e.stopPropagation();
    const item=info(el),{id,channel,title}=item;
    if(!id)return;
    document.getElementById('ft-more')?.remove();
    const menu=document.createElement('div');menu.id='ft-more';
    const close=()=>menu.remove(),ru=ftLocale==='ru';
    const option=(name,cb)=>{
      const b=document.createElement('button');b.textContent=name;
      b.onclick=async()=>{close();try{await cb()}catch{diagnostics.errors++;notice(ftText('Ошибка сохранения'))}};
      menu.append(b);
    };
    const later=(days,pinned=false)=>chrome.storage.local.set({['later:'+id]:{title:title.slice(0,250),at:Date.now(),folder:data['later:'+id]?.folder||'',until:days?Date.now()+days*86400000:0,pinned}});
    option(ftText('Отложить'),()=>later(0));
    option(ftText('Закрепить в отложенных'),()=>later(0,true));
    for(const n of [1,7,30])option(ftText('Скрыть и напомнить через')+' '+n+' '+ftText('дн.'),async()=>{await later(n);await chrome.runtime.sendMessage({type:'laterAlarm',id})});
    option(ftText('Уже смотрел'),()=>chrome.storage.local.set({['mark:'+id]:true}));
    if(channel){
      option(ftText('Избранное'),async()=>{
        if(ruleLines(data.banned).has(channel))return notice(ftText('Заблокировать канал'));
        const set=new Set(ruleLines(data.favorites));set.add(channel);
        await chrome.storage.local.set({favorites:[...set].join('\n')});
      });
      option(ftText('Скрыть канал на неделю'),()=>chrome.storage.local.set({channelRules:{...data.channelRules,[channel]:{mode:'ban',until:Date.now()+604800000}}}));
    }
    const o=effectiveOptions(data,pageOf(location.pathname));
    const reason=el.dataset.ftShown||blocked(el,o,item);
    const note=document.createElement('p');note.textContent=[pages[pageOf(location.pathname)],channelRule(item),reason?ftText(reason):'✓',o.enabled?o.threshold+'%':''].filter(Boolean).join(' · ');
    menu.append(note);option('×',close);
    document.body.append(menu);
    menu.style.left=Math.max(0,Math.min(e.clientX,innerWidth-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(0,Math.min(e.clientY,innerHeight-menu.offsetHeight-8))+'px';
  };host.append(more);
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#ft-more'))document.getElementById('ft-more')?.remove()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.getElementById('ft-more')?.remove()});
document.addEventListener('play',e=>{
  if(data.previews&&!isPaused()&&!lightMode()&&e.target.matches('video')&&e.target.closest('ytd-video-preview,ytd-moving-thumbnail-renderer')&&!location.pathname.startsWith('/shorts'))e.target.pause();
},true);
