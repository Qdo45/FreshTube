// Optional profile rules. Unknown metadata always passes numeric filters.
const ftLists=new Map();
function ruleLines(s=''){
  if(!ftLists.has(s)){
    if(ftLists.size>=64)ftLists.delete(ftLists.keys().next().value);
    ftLists.set(s,new Set(lines(s)));
  }
  return ftLists.get(s);
}
function channelRuleRecord(item){
  for(const name of item.namesSet){
    const r=data.channelRules?.[name];
    if(r && (!r.until||Date.now()<r.until))return r;
  }
}
function channelRule(item){return channelRuleRecord(item)?.mode}
function outside(value,min,max){
  return Number.isFinite(value)&&((min>0&&value<min)||(max>0&&value>max));
}
function portraitCard(el){
  const thumbnail=el.querySelector('ytd-thumbnail img,yt-thumbnail-view-model img,#thumbnail img,.ytThumbnailViewModelImage img');
  return !!(thumbnail&&thumbnail.naturalWidth>0&&thumbnail.naturalHeight>0&&thumbnail.naturalHeight>thumbnail.naturalWidth*1.1);
}
function advancedReason(el,o,item,rule){
  if(!item.id&&!o.unavailable&&!o.members)return false;
  if(rule!=='noDuration'&&(o.minTime||o.maxTime||rule==='long')){
    const seconds=sortValue(el,'short');
    if(outside(seconds,Math.max(o.minTime,rule==='long'?30:0)*60,o.maxTime*60))return 'duration';
  }
  if(rule!=='noAge'&&(o.ageDays||rule==='day')&&outside(sortValue(el,'old'),0,(rule==='day'?1:o.ageDays)*86400))return 'age';
  if(rule!=='noViews'&&(o.minViews||o.maxViews||o.noViews)&&outside(sortValue(el,'popular'),Math.max(o.minViews,+o.noViews),o.maxViews))return 'views';
  if(o.vertical&&item.id&&item.url?.pathname==='/watch'&&portraitCard(el))return 'vertical';
  if(o.members||o.unavailable){
    const text=Array.from(el.querySelectorAll('ytd-badge-supported-renderer,.yt-badge-shape__text,#badges,#unavailable-message'),n=>n.textContent).join(' ');
    if(o.members&&/members only|для спонсоров|nur für mitglieder|solo para miembros|réservé aux membres|apenas para membros|для спонсорів/i.test(text))return 'members';
    if(o.unavailable&&/video unavailable|private video|deleted video|видео недоступно|видео удалено|ограниченный доступ|відео недоступне/i.test(text))return 'unavailable';
  }
  return false;
}
function diversity(o){
  const window20=[];let last,run=0;
  return item=>{
    const ch=item.channel;
    if(ch && (o.perChannel||o.inRow)&&!(o.spareFavorites&&matchesChannel(data.favorites,item))&&channelRule(item)!=='always'){
      if(o.perChannel&&window20.filter(x=>x===ch).length>=o.perChannel)return true;
      if(o.inRow&&ch===last&&run>=o.inRow)return true;
    }
    run=ch===last?run+1:1;last=ch;window20.push(ch);
    if(window20.length>19)window20.shift();
    return false;
  };
}
function layoutOptions(root,active){setColumns(root);
  for(const key of ['hideAvatar','hideViews','hideDate','blurTitle','blurChannel','persistTools']){
    root.toggleAttribute('data-ft-'+key.toLowerCase(),active&&!!data[key]);
  }
  for(const [key,unit,max] of [['cols','',8],['space','px',40],['rounding','px',32],['fontSize','px',24],['titleLines','',4],['toolSize','px',48]]){
    const value=Number(data[key]);
    root.toggleAttribute('data-ft-'+key.toLowerCase(),active&&value>0);
    if(active&&value>0)root.style.setProperty('--ft-'+key,Math.min(value,max)+unit);
    else root.style.removeProperty('--ft-'+key);
  }
  root.style.setProperty('--ft-blur',Math.max(2,Math.min(32,data.blurStrength||16))+'px');
  root.style.setProperty('--ft-textblur',Math.max(2,Math.round((data.blurStrength||16)*7/16))+'px');
  root.style.setProperty('--ft-alpha',String((data.alpha||100)/100));
}
function spoilerMatch(item,o){
  if(revealed.has(item.id))return false;
  if(!o.spoilers.trim()&&!o.groups.trim()){
    return !!(item.id&&!item.url?.pathname.startsWith('/shorts/')&&(data.blurTitle||data.blurChannel||data.blurPreview));
  }
  const title=item.title.toLowerCase();
  for(const group of ruleLines(o.groups)){
    const [name,end,words]=group.split('|').map(v=>v.trim());
    if(name&&words&&(!end||Date.now()<Date.parse(end+'T23:59:59'))&&words.split(',').some(w=>w.trim()&&title.includes(w.trim())))return true;
  }
  return [...ruleLines(o.spoilers)].some(w=>item.title.toLowerCase().includes(w))&&(!o.spoilerEnd||Date.now()<Date.parse(o.spoilerEnd+'T23:59:59'));
}
const revealed=new Set();
document.addEventListener('click',e=>{
  const card=e.target.closest('[data-ft-blur]');
  if(!card)return;
  if(!e.target.closest('ytd-thumbnail,yt-thumbnail-view-model,#thumbnail,.ytThumbnailViewModelImage,yt-image,video,h3,#video-title,#channel-name,ytd-channel-name,a[href^="/@"],a[href^="/channel/"],.ytLockupMetadataViewModelTitle,.yt-lockup-metadata-view-model__title'))return;
  let target=e.target;
  while(target&&target!==card&&!getComputedStyle(target).filter.includes('blur('))target=target.parentElement;
  if(!target||target===card)return;
  e.preventDefault();e.stopImmediatePropagation();
  revealed.add(info(card).id);card.removeAttribute('data-ft-blur');
},true);
document.addEventListener('yt-navigate-start',()=>revealed.clear());
document.addEventListener('keydown',e=>{
  if(data.keyboardShortcuts!==true||!e.altKey||!e.shiftKey||e.ctrlKey||e.metaKey||e.repeat||e.target.closest('input,textarea,[contenteditable],select')||location.pathname.startsWith('/shorts'))return;
  if(!['KeyP','KeyH','KeyF'].includes(e.code))return;
  e.preventDefault();
  if(e.code==='KeyF')chrome.storage.local.set({power:data.power===false,pauseUntil:0});
  if(e.code==='KeyP')chrome.storage.local.set({pauseUntil:data.pauseUntil>Date.now()?0:Date.now()+300000});
  if(e.code==='KeyH'&&data.reveal!==false)revealBtn?.click();
});
document.addEventListener('contextmenu',e=>{
  if(!data.rightClick||e.shiftKey)return;
  const el=e.target.closest(cards);
  if(!el)return;
  showTools(el);
  if(current===el)e.preventDefault();
},true);
const recentIds=new Set();let watchSample;let details={};
function detail(type,name){
  const key=type+':'+name.slice(0,120);
  details[key]=(details[key]||0)+1;
}
function syncPermanent(active){
  if(!active||lightMode()||!data.persistTools||data.tools===false){
    document.querySelectorAll('.ft-actions').forEach(n=>n.remove());return;
  }
  for(const el of document.querySelectorAll(cards)){
    if(el.parentElement.closest(cards)||el.closest(excluded+', [data-ft-hide]')||el.querySelector('.ft-actions'))continue;
    const host=el.querySelector('ytd-thumbnail,yt-thumbnail-view-model');
    if(!host)continue;
    const row=document.createElement('span');row.className='ft-actions';
    for(const [key,symbol,title] of [['btnMark','✓','Уже смотрел'],['btnHide','×','Больше не показывать'],['btnBan','⊘','Заблокировать канал'],['btnKeep','☆','Не скрывать после просмотра'],['btnWhy','?','Почему эта карточка?']]){
      if(data[key]===false)continue;
      const b=document.createElement('button');b.textContent=symbol;b.title=ftText(title);
      b.onclick=e=>{
        e.preventDefault();e.stopPropagation();closeTools();showTools(el);
        toolsBox.querySelector('[data-action="'+key+'"]')?.click();closeTools();
      };
      row.append(b);
    }
    if(row.children.length)host.append(row);
  }
}
let expiryTimer;
function scheduleExpiry(){
  clearTimeout(expiryTimer);
  const now=Date.now();
  const next=[...Object.values(data.filterPauses||{}).map(until=>({until})),...Object.values(data.channelRules||{}),...Object.keys(data).filter(k=>k.startsWith('later:')).map(k=>data[k])].map(r=>r.until).filter(t=>t>now);
  if(next.length)expiryTimer=setTimeout(()=>{refresh();scheduleExpiry()},Math.min(2147483647,Math.min(...next)-now+100));
}
function setColumns(root){root.style.setProperty('--ft-count',Math.min(8,data.cols||4))}

