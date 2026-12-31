const shelves='ytd-reel-shelf-renderer,ytd-rich-shelf-renderer[is-shorts],ytd-rich-shelf-renderer:has(a[href^="/shorts/"])';
const posts='ytd-post-renderer,ytd-backstage-post-renderer,ytd-post-thread-renderer,yt-post-view-model';
const cards='ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,ytd-grid-video-renderer,yt-lockup-view-model,ytd-playlist-renderer,ytd-grid-playlist-renderer,ytd-compact-playlist-renderer,ytd-radio-renderer,ytd-compact-radio-renderer,ytd-reel-item-renderer,ytm-shorts-lockup-view-model,ytm-shorts-lockup-view-model-v2,'+posts;
const bars='ytd-thumbnail-overlay-resume-playback-renderer #progress,.ytThumbnailOverlayProgressBarHostWatchedProgressBar,.ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment,yt-thumbnail-overlay-progress-bar-view-model [style*="width"]';
let data={},pending=false,total=0,ready=false,tabPaused=false;
function lightMode(){return data.resourceMode==='light'}
function softEffect(){return data.filterAction==='dim'||data.filterAction==='blur'}
function isPaused(){return tabPaused||data.power===false||data.pauseUntil>Date.now()}
function statsAllowed(){return !lightMode()&&data.collectStats!==false}
const txt=(el,sel)=>el.querySelector(sel)?.textContent.trim()||'';

let counted=new WeakMap(),statDelta=zeroStats(),processed=0,sessionWatch='';
let knownCards=new WeakMap();
function countCard(el,identity){
  if(!statsAllowed()||peeking)return;
  const prior=knownCards.get(el);
  if(prior!==identity){
    if(data.resourceMode!=='balanced'&&data.detailsStats&&prior!=='-'&&identity!=='-'){
      if(identity==='-'||!identity)return;
      if(recentIds.has(identity)||data['exposure:'+identity]?.count>0)detail('activity','repeat');
      else if(!data['date:'+identity])detail('activity','new');
      recentIds.add(identity);if(recentIds.size>5000)recentIds.delete(recentIds.keys().next().value);
    }
    knownCards.set(el,identity);if(prior!=='-')processed++}
}
function countHidden(el,why){
  if(!statsAllowed())return;
  const index=statReasons.indexOf(why);
  if(index<0)return;
  const identity=cache.get(el)?.item.id||el.querySelector('a[href*="/watch?"],a[href*="/shorts/"]')?.getAttribute('href')||'-';
  const stable=identity.match(/[?&]v=([\w-]{11})/)?.[1]||identity;
  if(counted.get(el)===stable)return;
  if(!knownCards.has(el))countCard(el,stable);
  counted.set(el,stable);
  statDelta[index]++;
  if(data.resourceMode!=='balanced'&&data.detailsStats){const item=cache.get(el)?.item;if(item?.channel)detail('channel',item.channel);if(index===6&&item)for(const w of ruleLines(effectiveOptions(data,pageOf(location.pathname)).words))if(item.title.toLowerCase().includes(w))detail('word',w)}
}
function flushStats(){
  if(!processed&&!statDelta.some(Boolean))return;
  if(data.resourceMode!=='balanced'&&data.detailsStats&&statsAllowed()){if(processed)details["hour:"+new Date().getHours()+":00"]=processed;chrome.runtime.sendMessage({type:'detail',values:details}).catch(()=>{});details={}}
  const row=statDelta;statDelta=zeroStats();
  sendMetric({row,processed,page:pageOf(location.pathname)});processed=0;
}
document.addEventListener('yt-navigate-start',()=>{counted=new WeakMap();knownCards=new WeakMap();sessionWatch=''});
let cache=new WeakMap();const dirty=new Set();
let full=true,epoch=0,watched=new WeakMap(),checked=new WeakMap();
function retain(el,entry){
  cache.set(el,entry);
}
const viewport=new IntersectionObserver(async entries=>{
  if(document.hidden||!ready||!data.remember||isPaused())return;
  const stamp=epoch, batch=new Map();
  for(const {target:el,isIntersecting} of entries){
    if(!isIntersecting||!el.isConnected)continue;
    viewport.unobserve(el);
    const id=info(el).id;
    if(id && checked.get(el)!==id)batch.set(el,id);
  }
  if(!batch.size)return;
  let values;try{values=await chrome.storage.local.get([...new Set([...batch.values()].flatMap(id=>['seen:'+id,'date:'+id]))])}catch{diagnostics.errors++;for(const el of batch.keys())if(el.isConnected)viewport.observe(el);return}
  if(document.hidden||stamp!==epoch)return;
  const o=effectiveOptions(data,pageOf(location.pathname));
  if(!o.enabled)return;
  for(const [el,id] of batch){
    if(!el.isConnected||info(el).id!==id)continue;
    checked.set(el,id);
    const value=values['seen:'+id]||0;
    if(value>0 && value>=o.threshold && !(o.expire&&values['date:'+id]&&Date.now()-values['date:'+id]>86400000*o.expire)){
      watched.set(el,id);cache.delete(el);dirty.add(el);
    }else if(ftStartup.active&&cache.has(el))ftStartup.mark(el);
  }
  if(dirty.size)schedule(false);
});
function track(el,item,o){
  const id=item.id;
  if(data.remember && o.enabled && id && checked.get(el)!==id && !data['keep:'+id])viewport.observe(el);
}
function evaluate(el,o,saveEntry=true){
  let entry=cache.get(el);
  diagnostics[entry?'hits':'misses']++;
  if(!entry){
    if(data.hideViews||data.hideDate)markMetadata(el);
    const item=info(el);
    entry={item,metrics:new Map()};
    if(saveEntry)retain(el,entry);
    entry.reason=blocked(el,o,item);
  }
  if(!entry.reason){track(el,entry.item,o);trackExposure(el,entry.item,o)}
  return entry;
}
function patchCards(o){
  const spoilers=lines(o.spoilers);
  for(const el of dirty){
    if(!el.isConnected||el.closest(excluded)||el.parentElement.closest(cards)||(!o.showShorts&&el.closest(shelves)))continue;
    const {reason,item}=evaluate(el,o);
    countCard(el,item.id||item.url?.href||'-');
    const old=el.getAttribute('data-ft-hide');
    if(old && --counts[old]<=0)delete counts[old];
    if(reason){countHidden(el,reason);el.setAttribute('data-ft-hide',reason);counts[reason]=(counts[reason]||0)+1}
    else el.removeAttribute('data-ft-hide');
    el.toggleAttribute('data-ft-blur',!reason && spoilerMatch(item,o));
    if(reason&&el===current)closeTools();
  }
  total=Object.values(counts).reduce((a,b)=>a+b,0);updateControls();
  dirty.clear();
  if(pageOf(location.pathname)==='subs'&&data.compact!==false)fitSubscriptions(true);
  if(!lightMode())sortFeed();fill();
}

let counts={},resumeTimer,fillTimer,fillAttempts=0,lastUrl='',lastBatch=-1;
const excluded='ytd-playlist-panel-renderer,ytd-playlist-video-renderer,ytd-browse[hidden],ytd-search[hidden],ytd-watch-flexy[hidden]';
let sentinel=null;
function stopFill(){
  loadObserver.disconnect();
  clearTimeout(fillTimer);fillTimer=null;
  sentinel?.style.removeProperty('--ft-load-offset');
  sentinel?.removeAttribute('data-ft-more');sentinel=null;
}
const loadObserver=new IntersectionObserver(events=>{
  const entry=events.find(e=>e.target===sentinel);
  if(!entry?.isIntersecting||!sentinel?.isConnected||fillTimer||document.hidden||fillAttempts>=4)return;
  const offset=sentinel.getBoundingClientRect().top-innerHeight;
  // YouTube already sees the native continuation when it is on screen.
  if(offset<0||offset>320)return;
  const batch=document.querySelectorAll(cards).length;
  if(batch===lastBatch)return;
  lastBatch=batch;fillAttempts++;
  sentinel.style.setProperty('--ft-load-offset',(-offset-12)+'px');
  sentinel.toggleAttribute('data-ft-more',true);
  fillTimer=setTimeout(()=>{
    sentinel?.removeAttribute('data-ft-more');
    sentinel?.style.removeProperty('--ft-load-offset');fillTimer=null;
  },1200);
},{rootMargin:'0px 0px 320px 0px'});
function fill(){
  if(lastUrl!==location.href){stopFill();lastUrl=location.href;fillAttempts=0;lastBatch=-1}
  if(lightMode()||data.filterAction==='dim'||data.filterAction==='blur'||data.fill===false||!total||!['home','subs','search'].includes(pageOf(location.pathname))||fillAttempts>=4){
    stopFill();return;
  }
  const more=[...document.querySelectorAll('ytd-browse:not([hidden]) ytd-rich-grid-renderer ytd-continuation-item-renderer:not([hidden]),ytd-search:not([hidden]) ytd-continuation-item-renderer:not([hidden])')].find(el=>!el.closest('[hidden],ytd-rich-section-renderer,ytd-rich-shelf-renderer,[data-ft-hide]')&&el.getClientRects().length);
  if(sentinel===more)return;
  stopFill();
  if(more){sentinel=more;loadObserver.observe(more)}
}
let anchorURL='',navigating=false;
document.addEventListener('yt-navigate-start',()=>{anchorURL='';navigating=true;stopFill()});
document.addEventListener('yt-navigate-finish',()=>{navigating=false;anchorURL=''});
function capturePosition(){
  if(navigating||document.hidden||scrollY<90||anchorURL!==location.href||!['home','subs','search'].includes(pageOf(location.pathname)))return [];
  const anchors=new Map();
  for(const y of [.29,.50,.74,.15]){
    for(const x of [.43,.66,.85,.25]){
      const target=document.elementFromPoint(innerWidth*x,innerHeight*y);
      let el=target?.closest(sortCards);
      if(!el||el.closest(excluded))continue;
      while(el.parentElement?.closest(sortCards))el=el.parentElement.closest(sortCards);
      if(!anchors.has(el))anchors.set(el,el.getBoundingClientRect().top);
    }
    if(anchors.size>=6)break;
  }
  return anchors;
}
function restorePosition(anchors){
  if(navigating||document.hidden)return;
  anchorURL=location.href;
  for(const [el,top] of anchors){
    if(!el.isConnected||!el.getClientRects().length||el.closest('[data-ft-hide],[hidden]'))continue;
    const shift=el.getBoundingClientRect().top-top;
    if(Math.abs(shift)>=1)window.scrollBy({top:shift,left:0,behavior:'instant'});
    break;
  }
}
// During the bounded startup window, never expose cards awaiting local-history checks.
let startupScanned=false,startupHistoryPending=false;
// The early gate may collapse unchecked cards, so do not depend on intersection
// geometry to read their stored watch progress during startup.
async function startupHistory(batch,stamp){
  startupHistoryPending=true;
  let values;
  try{values=await chrome.storage.local.get([...new Set([...batch.values()].flatMap(id=>['seen:'+id,'date:'+id]))])}
  catch{diagnostics.errors++;ftStartup.release();return}
  finally{startupHistoryPending=false}
  if(!ftStartup.active)return;
  if(stamp!==epoch||isPaused()||document.hidden){schedule();return}
  const o=effectiveOptions(data,pageOf(location.pathname));
  for(const [el,id] of batch){
    if(!el.isConnected||info(el).id!==id)continue;
    viewport.unobserve(el);checked.set(el,id);
    const value=values['seen:'+id]||0;
    if(value>0&&value>=o.threshold&&!(o.expire&&values['date:'+id]&&Date.now()-values['date:'+id]>86400000*o.expire))watched.set(el,id);
    else watched.delete(el);
    cache.delete(el);dirty.add(el);
  }
  clearTimeout(pending);scan(true);
}
function startupAfterScan(){
  if(!ftStartup.active)return;
  if(data.antiFlicker===false||isPaused()||peeking||/^\/(feed\/history|playlist|shorts)(\/|$)/.test(location.pathname)){ftStartup.release();return}
  if(!startupScanned){startupScanned=true;ftStartup.progress()}
  const o=effectiveOptions(data,pageOf(location.pathname)),batch=new Map();
  const nodes=document.querySelectorAll(cards);let waiting=!nodes.length;
  for(const el of nodes){
    if(el.closest(excluded)||el.parentElement?.closest(cards)||el.closest('[data-ft-hide]')||(!o.showShorts&&el.closest(shelves))){ftStartup.mark(el);continue}
    const entry=cache.get(el),id=entry?.item.id;
    if(!entry){waiting=true;continue}
    if(!id&&!el.querySelector('a[href]')&&!el.matches(posts)){waiting=true;continue}
    if(id&&o.enabled&&data.remember&&!data['keep:'+id]&&checked.get(el)!==id){
      waiting=true;
      if(!startupHistoryPending&&batch.size<200)batch.set(el,id);
      continue;
    }
    ftStartup.mark(el);
  }
  // Only visible native skeletons/spinners count as initial loading; an idle
  // pagination sentinel must not keep the indicator running.
  const nativeLoading=data.startupIndicator!==false&&data.startupIndicator!=='off'&&[...document.querySelectorAll('ytd-ghost-grid-renderer,ytd-continuation-item-renderer tp-yt-paper-spinner[active],ytd-continuation-item-renderer yt-loading-spinner')].some(el=>{
    const r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.top<innerHeight+100&&r.bottom>0&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[hidden]');
  });
  ftStartup.loading(waiting||nativeLoading);
  if(batch.size)startupHistory(batch,epoch);
}
function scan(reuse=false){
  if(!ready||document.hidden){pending=false;return}
  const started=performance.now();const anchors=capturePosition();
  try{applyFilters(reuse);startupAfterScan()}catch(error){if(ftStartup.active)ftStartup.release();throw error}
  restorePosition(anchors);diagnose(performance.now()-started);
}

const keepButton=document.createElement('button');
keepButton.id='ft-keep';
keepButton.type='button';
function watchId(){
  if(location.pathname!=='/watch')return null;
  const id=new URL(location.href).searchParams.get('v');
  return id && /^[-\w]{11}$/.test(id)?id:null;
}
function syncKeep(){
  const id=watchId();
  const watch=document.querySelector('ytd-watch-flexy:not([hidden]),ytd-watch-grid:not([hidden])');
  const actual=watch?.getAttribute('video-id');
  const heading=watch?.querySelector('ytd-watch-metadata #title h1,ytd-watch-metadata h1,#info-contents h1,#title h1')||document.querySelector('ytd-watch-metadata:not([hidden]) h1');
  if(!id||!heading||(actual&&actual!==id)){keepButton.remove();return}
  const keep=!!data['keep:'+id];
  keepButton.dataset.video=id;
  keepButton.setAttribute('aria-pressed',String(keep));
  keepButton.title=keep?ftText('Отменить исключение для этого ролика'):ftText('Оставить этот ролик в ленте после просмотра. Другие фильтры продолжат работать');
  const label=keep?ftText('✓ Не скрывать после просмотра'):ftText('☆ Не скрывать после просмотра');
  if(keepButton.textContent!==label)keepButton.textContent=label;
  if(heading.nextElementSibling!==keepButton)heading.after(keepButton);
}
keepButton.onclick=async e=>{
  e.preventDefault();e.stopPropagation();
  const id=watchId();
  if(!id||id!==keepButton.dataset.video){syncKeep();return}
  keepButton.disabled=true;
  const key='keep:'+id;
  try{
    if(data[key]){await chrome.storage.local.remove([key,'meta:'+key]);delete data[key]}
    else {await chrome.storage.local.set({[key]:true,['meta:'+key]:{title:(keepButton.previousElementSibling?.textContent.trim()||id).slice(0,512),at:Date.now()}});data[key]=true}
    syncKeep();refresh();
    notice(data[key]?ftText('Просмотр больше не скроет этот ролик'):ftText('Исключение для ролика снято'));
  }catch{notice(ftText('Не удалось сохранить исключение'))}
  finally{keepButton.disabled=false}
};
document.addEventListener('yt-navigate-start',()=>keepButton.remove());
let resizeFrame;
const gridObserver=new ResizeObserver(()=>{
  if(!document.hidden && !resizeFrame)resizeFrame=requestAnimationFrame(()=>{
    resizeFrame=0;
    if(!document.hidden && pageOf(location.pathname)==='subs' && document.documentElement.hasAttribute('data-ft-compact')){const anchors=capturePosition();fitSubscriptions(true);sortFeed();restorePosition(anchors)}
  });
});
const grids=new Set();
function fitSubscriptions(enabled){
  if(unifiedSubs()||softEffect())enabled=false;
  const wanted=new Map(),activeGrids=new Set();
  const video='ytd-rich-item-renderer';
  const shelf='ytd-rich-section-renderer,ytd-rich-shelf-renderer,ytd-shelf-renderer';
  if(enabled){
    for(const grid of document.querySelectorAll('ytd-rich-grid-renderer > #contents,ytd-rich-grid-renderer > #content > #contents')){
      if(grid.closest('[hidden]')||!grid.clientWidth)continue;
      activeGrids.add(grid);
      if(!grids.has(grid)){grids.add(grid);gridObserver.observe(grid)}
      grid.toggleAttribute('data-ft-layout',true);
      const nodes=[];
      function collect(parent){
        for(const node of parent.children){
          if(node.matches('[hidden],[data-ft-hide],template,style,script'))continue;
          if(node.matches('ytd-rich-grid-row'))collect(node.querySelector(':scope > #contents')||node);
          else nodes.push(node);
        }
      }
      collect(grid);
      const first=nodes.find(el=>el.matches(video)&&el.offsetWidth);
      if(!first)continue;
      const style=getComputedStyle(grid), cardStyle=getComputedStyle(first);
      const gap=parseFloat(style.columnGap)||0;
      const width=first.getBoundingClientRect().width+(parseFloat(cardStyle.marginLeft)||0)+(parseFloat(cardStyle.marginRight)||0);
      const available=grid.clientWidth-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0);
      const cols=Math.max(1,Math.floor((available+gap+1)/(width+gap)));
      // Shift only the visual shelf boundary. Keep YouTube's DOM and video sequence intact.
      const ordered=[];
      let used=0,lastMove=0;
      for(let i=0;i<nodes.length;i++){
        const node=nodes[i];
        if(node.matches(video)){
          ordered.push(node);used=(used+1)%cols;continue;
        }
        if(used && node.matches(shelf)){
          while(used && nodes[i+1]?.matches(video)){
            ordered.push(nodes[++i]);used=(used+1)%cols;lastMove=ordered.length;
          }
        }
        ordered.push(node);used=0;
      }
      for(let i=0;i<lastMove;i++)wanted.set(ordered[i],String(i-lastMove));
    }
  }
  for(const grid of grids)if(!activeGrids.has(grid)){
    gridObserver.unobserve(grid);grids.delete(grid);grid.removeAttribute('data-ft-layout');
  }
  for(const el of document.querySelectorAll('[data-ft-order]'))if(!wanted.has(el)){
    el.removeAttribute('data-ft-order');el.style.removeProperty('--ft-order');
  }
  for(const [el,order] of wanted)if(el.dataset.ftOrder!==order){
    el.dataset.ftOrder=order;el.style.setProperty('--ft-order',order);
  }
}
function applyFilters(reuse=false){
  if(!reuse){feedSortEpoch++;cache=new WeakMap();full=true}
  pending=false;
  if(!ready||document.hidden)return;
  if(peekUrl!==pageKey()||data.reveal===false||isPaused())peeking=false;
  if(isPaused())keepButton.remove();else syncKeep();
  clearTimeout(resumeTimer);
  const paused=isPaused();
  if(data.pauseUntil>Date.now())resumeTimer=setTimeout(refresh,Math.min(3600100,data.pauseUntil-Date.now()+30));
  const o=effectiveOptions(data,pageOf(location.pathname));
  if(paused||!data.remember||!o.enabled)viewport.disconnect();
  const active=!paused && !/^\/(feed\/history|playlist|shorts)(\/|$)/.test(location.pathname);
  document.documentElement.toggleAttribute('data-ft-blurpreview',active&&!!(data.blurPreview||o.spoilers.trim()||o.groups.trim()));
  layoutOptions(document.documentElement,active);featureLayout(active);
  if(!o.perChannel&&!o.inRow&&!peeking && !full && active && !unifiedSubs() && !o.duplicates && dirty.size){patchCards(o);return}
  full=false;dirty.clear();

  const root=document.documentElement;
  root.dataset.ftEffect=active&&['dim','blur'].includes(data.filterAction)?data.filterAction:'hide';
  root.style.setProperty('--ft-accent',({blue:'#3982ef',green:'#109875',purple:'#9663ee'})[data.accent]||'#f73752');
  root.toggleAttribute('data-ft-menu',!paused && !!data.menu);
  root.toggleAttribute('data-ft-compact',active && !softEffect() && data.compact!==false);
  root.toggleAttribute('data-ft-light',data.theme==='light'||(!['light','dark'].includes(data.theme)&&!root.hasAttribute('dark')));
  counts={};
  const hidden=new Map(),blur=new Set(),ids=new Set();
  if(active){
    if(!o.showShorts)for(const shelf of document.querySelectorAll(shelves)){
      if(!shelf.closest(excluded))hidden.set(shelf.closest('ytd-rich-section-renderer')||shelf,'Shorts');
    }
    const spoilers=lines(o.spoilers);
    const limit=diversity(o);
    const nodes=document.querySelectorAll(cards);
    for(const el of nodes){
      if(el.closest(excluded)||el.parentElement.closest(cards)||(unifiedSubs()&&el.closest('[hidden]'))||(!o.showShorts && el.closest(shelves)))continue;
      const entry=evaluate(el,o);
      const {item}=entry;
      countCard(el,item.id||item.url?.href||'-');
      let reason=entry.reason;
      if(!reason && item.id && !item.url.searchParams.has('list')){
        if(ids.has(item.id) && (unifiedSubs() || (o.duplicates&&!matchesChannel(data.favorites,item))))reason='Дубликаты';
        ids.add(item.id);
      }
      if(!reason&&item.id&&limit(item))reason="diversity";
      if(reason)hidden.set(el,reason);
      else if(spoilerMatch(item,o))blur.add(el);
    }
  }
  for(const el of document.querySelectorAll('[data-ft-hide]'))if(peeking||!hidden.has(el))el.removeAttribute('data-ft-hide');
  for(const el of document.querySelectorAll('[data-ft-shown]'))if(!peeking||!hidden.has(el))el.removeAttribute('data-ft-shown');
  for(const [el,why] of hidden){
    if(peeking){if(el.dataset.ftShown!==ftText(why))el.dataset.ftShown=ftText(why);continue}
    countHidden(el,why);if(el.getAttribute('data-ft-hide')!==why)el.setAttribute('data-ft-hide',why);counts[why]=(counts[why]||0)+1}
  for(const el of document.querySelectorAll('[data-ft-blur]'))if(!blur.has(el))el.removeAttribute('data-ft-blur');
  for(const el of blur)el.toggleAttribute('data-ft-blur',true);
  fitSubscriptions(active && data.compact!==false && pageOf(location.pathname)==='subs');
  sortFeed();total=peeking?0:hidden.size;updateControls();
  if(!active || data.tools===false || (!peeking&&!softEffect()&&hidden.has(current))||!current?.isConnected)closeTools();
  const pin=toolsBox.querySelector('[data-keep]');
  if(current && pin){
    const pinned=!!data['keep:'+pin.dataset.keep];
    pin.setAttribute('aria-pressed',String(pinned));
    pin.title=pinned?ftText('Снять исключение для ролика'):ftText('Не скрывать после просмотра');
    pin.setAttribute('aria-label',pin.title);
  }
  syncPermanent(active);if(active)fill();else stopFill();
}
const toolsBox=document.createElement('div'),toast=document.createElement('div');
toolsBox.id='ft-tools';toast.id='ft-toast';
let current,toastTimer;
let hoverX,hoverY,hoverFrame=0,hoverId;
function closeTools(){
  cancelAnimationFrame(hoverFrame);
  hoverFrame=0;current=null;toolsBox.remove();
}
function insideCard(box){
  return hoverX>=box.left && hoverX<box.right && hoverY>=box.top && hoverY<box.bottom;
}
function followCard(){
  if(!current||hoverFrame)return;
  hoverFrame=requestAnimationFrame(()=>{
    hoverFrame=0;
    if(!current?.isConnected)return closeTools();
    const box=current.getBoundingClientRect();
    if(!insideCard(box)||info(current).id!==hoverId)return closeTools();
    placeTools(current,box);
  });
}
function notice(text,undo){
  clearTimeout(toastTimer);
  toast.textContent=text;
  if(undo){
    const btn=document.createElement('button');btn.textContent=ftText('Отменить');
    btn.onclick=async()=>{await undo();toast.remove()};
    toast.append(btn);
  }
  document.body.append(toast);
  toastTimer=setTimeout(()=>toast.remove(),6500);
}
async function action(key,value,label,meta,title){
  closeTools();
  try{
    const old=(await chrome.storage.local.get(key))[key];
    const next=typeof value==='function'?value(old):value;
    if(next===old){notice(ftText('Уже добавлено'));return}
    await chrome.storage.local.set({[key]:next,[meta]:{title:title.slice(0,512),at:Date.now()}});
    if(key==='banned'&&statsAllowed())sendMetric({block:true});
    notice(label,async()=>{
      await chrome.storage.local.remove(meta);
      if(old===undefined)await chrome.storage.local.remove(key);
      else await chrome.storage.local.set({[key]:old});
    });
  }catch{notice(ftText('Не удалось сохранить действие'))}
}
function showTools(el){
  if(el===current)return;
  closeTools();
  if(!el || !ready || isPaused() || data.tools===false || /^\/(feed\/history|playlist|shorts)(\/|$)/.test(location.pathname)||el.closest(excluded))return;
  const {id,channel,title:videoTitle}=info(el);
  if(!id || !/^[-\w]{11}$/.test(id))return;
  const box=el.getBoundingClientRect();
  if(box.width<110)return;
  hoverId=id;
  toolsBox.replaceChildren();
  const paths={
    btnMark:'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
    btnHide:'M5 5L19 19M19 5L5 19',
    btnBan:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12 M6 6L18 18',
    btnKeep:'M6 3H18V21L12 16L6 21Z'
  };
  function add(icon,title,key,value){
    if(data[icon]===false)return;
    const channelAction=typeof value==='function';
    const meta='meta:'+key+(channelAction?':'+channel:'');
    const b=document.createElement('button');
    b.dataset.action=icon;b.type='button';b.title=title;b.setAttribute('aria-label',title);
    b.setAttribute('aria-pressed',String(channelAction?lines(data[key]||'').includes(channel):!!data[key]));
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[icon]);
    svg.append(path);b.append(svg);
    b.onclick=e=>{e.preventDefault();e.stopPropagation();action(key,value,title,meta,channelAction?channel:(videoTitle||id))};
    if(icon==='btnKeep'){
      b.dataset.keep=id;
      b.onclick=async e=>{
        e.preventDefault();e.stopPropagation();b.disabled=true;
        try{
          const previous=await chrome.storage.local.get([key,meta]);
          const next=!previous[key];
          if(next){
            await chrome.storage.local.set({[key]:true,[meta]:{title:(videoTitle||id).slice(0,512),at:Date.now()}});
            data[key]=true;
          }else{
            await chrome.storage.local.remove([key,meta]);delete data[key];
          }
          refresh();
          notice(next?ftText('Не скрывать после просмотра'):ftText('Исключение снято'),async()=>{
            if(next)await chrome.storage.local.remove([key,meta]);
            else await chrome.storage.local.set(previous);
          });
        }catch{notice(ftText('Не удалось изменить исключение'))}
        finally{b.disabled=false}
      };
    }
    toolsBox.append(b);
  }
  add('btnMark',ftText('Уже смотрел'),'mark:'+id,true);
  add('btnHide',ftText('Больше не показывать'),'hide:'+id,true);
  if(channel){
    const append=old=>ruleLines(data.favorites).has(channel)||lines(old||'').includes(channel)?old:[old,channel].filter(Boolean).join('\n');
    add('btnBan',ftText('Заблокировать канал · ')+channel,'banned',append);
  }
  add('btnKeep',data['keep:'+id]?ftText('Снять исключение для ролика'):ftText('Не скрывать после просмотра'),'keep:'+id,true);
  if(data.btnWhy!==false){
    const why=document.createElement('button');why.dataset.action='btnWhy';why.type='button';why.textContent='?';why.title=ftText('Почему эта карточка?');why.setAttribute('aria-label',why.title);
    why.onclick=e=>{e.preventDefault();e.stopPropagation();const item=info(el),reason=el.getAttribute('data-ft-hide')||el.dataset.ftShown||blocked(el,effectiveOptions(data,pageOf(location.pathname)),item);
      const note=reason?ftText(reason):ftText('Проходит активные фильтры');const values=[['duration','short',60],['views','popular',1],['age','recent',86400]].map(([label,mode,unit])=>{const val=sortValue(el,mode);return Number.isFinite(val)?ftText(label)+': '+Math.round(val/unit*10)/10:null}).filter(Boolean);
      notice([note,...values].join(' · '))};toolsBox.append(why);
    }
  if(data.moreActions&&!info(el).url?.pathname.startsWith('/shorts/'))addMenu(el,toolsBox);
  if(!toolsBox.children.length)return;
  current=el;
  placeTools(el,box);
  document.body.append(toolsBox);
}
function placeTools(el,box){
  const pos=data.position||'tl';
  const thumb=el.querySelector('ytd-thumbnail,yt-thumbnail-view-model,#thumbnail,img')?.getBoundingClientRect();
  const area=thumb?.width>100?thumb:box;
  const width=toolsBox.children.length*((data.toolSize||31)+2)+6;
  toolsBox.style.left=Math.max(2,Math.min(innerWidth-width-2,pos.endsWith('r')?area.right-width-6:area.left+6))+'px';
  toolsBox.style.top=Math.max(2,Math.min(innerHeight-42,pos.startsWith('b')?area.bottom-45:area.top+6))+'px';
}
// YouTube can put a separate preview layer over the thumbnail.
let overPreview=false,toolTimer;
document.addEventListener('pointerover',e=>{
  hoverX=e.clientX;hoverY=e.clientY;overPreview=false;
  clearTimeout(toolTimer);if(toolsBox.contains(e.target))return;
  if(data.persistTools)return;let el=e.target.closest(cards);
  while(el?.parentElement?.closest(cards))el=el.parentElement.closest(cards);
  if(!el && current?.isConnected && insideCard(current.getBoundingClientRect())){
    overPreview=true;
    return;
  }
  clearTimeout(toolTimer);toolTimer=setTimeout(()=>showTools(el),el?data.delayIn||0:data.delayOut||0);
},true);
document.addEventListener('pointermove',e=>{
  hoverX=e.clientX;hoverY=e.clientY;
  if(overPreview)followCard();
},{capture:true,passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)closeTools()},true);
window.addEventListener('blur',closeTools);
window.addEventListener('scroll',followCard,{passive:true});
document.addEventListener('yt-navigate-start',closeTools);
function schedule(all=true){
  feedSortEpoch++;if(all)full=true;
  if(!pending&&!document.hidden)pending=setTimeout(()=>scan(true),100);
}
function invalidate(keepHistory=false){
  feedSortEpoch++;epoch++;viewport.disconnect();if(!keepHistory){watched=new WeakMap();checked=new WeakMap()}
  cache=new WeakMap();dirty.clear();full=true;
}
function refresh(){invalidate();if(!document.hidden){if(isPaused())stopFeedObserver();else observePage()}schedule()}
chrome.runtime.onMessage.addListener((msg,from,reply)=>{
  if(msg==='ft-tab-pause'){tabPaused=!tabPaused;if(tabPaused)ftStartup.release();refresh();reply(tabPaused);return}
  if(msg==='ft-peek'){if(!isPaused()&&data.reveal!==false){revealBtn.click();reply(true)}else reply(false);return}
  if(msg==='stats')reply({diagnostics:diagnosticReport(),tabPaused,total,counts:peeking?Object.fromEntries([...document.querySelectorAll('[data-ft-shown]')].reduce((m,n)=>m.set(n.dataset.ftShown,(m.get(n.dataset.ftShown)||0)+1),new Map())):counts,peeking,dark:document.documentElement.hasAttribute("dark"),page:pageOf(location.pathname)});
});
let playing=null;
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local')return;
  if(['blurTitle','blurChannel','blurPreview','base','home','subs','watch','search'].some(k=>k in changes))revealed.clear();
  if(changes.language){Promise.resolve(ftLanguage(changes.language.newValue)).then(()=>{init_pages();init_sortModes();closeTools();keepButton.remove();queueChrome();refresh()})}
  let changed=false;
  const threshold=Math.max(1,effectiveOptions(data,pageOf(location.pathname)).threshold);
  for(const [key,c] of Object.entries(changes)){
    if(['releaseInfo','lastCheck','resetSnapshot','interfaceMode','hideStatsWhenOff','autoHideEmpty','settingPins','hideContinue','hideSaved','quickOrder','previewChannel','dailyCheck','filterPresets','profileSchedule','ftScheduleState'].includes(key)||key.startsWith('hideHome'))continue;
    if(/^(resume|detail):/.test(key))continue;
    if(key==='ftTotals'||key.startsWith('ftDay:')||key.startsWith('meta:'))continue;
    if(key==='foldYou'||key==='foldSubs')manualGuide.delete(key);
    if(['foldYou','foldSubs','power'].includes(key))queueChrome();
    if(key.startsWith('exposure:')){if(c.newValue)data[key]=c.newValue;else{delete data[key];sessionImpressions.delete(key.slice(9));changed=true}continue}
    if(key.startsWith('date:')){if(c.newValue)data[key]=c.newValue;else delete data[key];continue}
    if(key.startsWith('seen:')){
      if(playing?.key===key)playing.percent=c.newValue===undefined?0:Math.max(playing.percent,c.newValue||0);
      if(data.remember && ((c.oldValue||0)>=threshold)!==((c.newValue||0)>=threshold))changed=true;
      continue;
    }
    if(data[key]!==c.newValue)changed=true;
    if(c.newValue===undefined)delete data[key];else data[key]=c.newValue;
  }
  if(['btnMark','btnHide','btnBan','btnKeep','btnWhy','tools','persistTools','moreActions'].some(k=>k in changes)){closeTools();document.querySelectorAll('.ft-actions').forEach(n=>n.remove())}
  if(changes.startupIndicator||changes.language)ftStartup.indicator(data.startupIndicator,data.language||'auto');
  if((changes.antiFlicker&&data.antiFlicker===false)||isPaused())ftStartup.release();
  if(changes.channelRules||changes.filterPauses||Object.keys(changes).some(k=>k.startsWith('later:')))scheduleExpiry();if(changed)refresh();
});
preferences(false).then(async d=>{data=d;if(d.antiFlicker===false||isPaused())ftStartup.release();scheduleExpiry();await ftLanguage(d.language);init_pages();init_sortModes();ready=true;queueChrome();if(!document.hidden){invalidate();if(isPaused())stopFeedObserver();else observePage();clearTimeout(pending);pending=false;scan(true)}}).catch(error=>{if(ftStartup.active)ftStartup.release();console.error("FreshTube initialization failed",error)});
document.addEventListener('yt-navigate-finish',()=>{if(!document.hidden)observePage();refresh()});
window.addEventListener('pageshow',refresh);
document.addEventListener('load',e=>{
  if(!data.vertical&&!data.base?.vertical&&!data[pageOf(location.pathname)]?.vertical)return;
  if(e.target?.matches?.('img')){const card=e.target.closest(cards);if(card){cache.delete(card);dirty.add(card);schedule(false)}}
},true);
let hiddenFeedDirty=false,visibilityPending=false,hiddenUrl='',pausedAtHide=false;
const observer=new MutationObserver(records=>{
  let structural=false;
  let update=false;
  for(const r of records){
    if(r.attributeName==='style' && !r.target.matches(bars))continue;
    if(r.attributeName==='class' && !r.target.matches('yt-badge-shape,yt-thumbnail-badge-view-model,.ytBadgeShapeHost,.yt-badge-shape'))continue;
    if(r.attributeName==='aria-label' && !r.target.closest(cards))continue;
    if(r.type==='childList' && [...r.addedNodes,...r.removedNodes].every(n=>n.nodeType===1&&n.matches?.('.ft-actions,#ft-more,#ft-tools,#ft-toast,#ft-reveal')))continue;
    const el=r.target.nodeType===1?r.target:r.target.parentElement;
    if(!el||el.closest('#movie_player,ytd-comments,yt-live-chat-frame,#ft-tools,#ft-toast'))continue;
    let card=el.closest(cards+',ytd-playlist-video-renderer');
    if(card){
      while(card.parentElement?.closest(cards))card=card.parentElement.closest(cards);
      cache.delete(card);dirty.add(card);update=true;if(card.matches('ytd-playlist-video-renderer'))structural=true;
      if(r.attributeName==='href'||r.attributeName==='hidden'||card.closest('ytd-rich-shelf-renderer'))structural=true;
    }else if(r.type==='childList'){
      structural=true;
      for(const node of [...r.addedNodes,...r.removedNodes]){
        if(node===keepButton){if(!keepButton.isConnected)update=true;continue}
        if(node.nodeType===1 && (node.matches('ytd-watch-metadata,h1,#title')||node.querySelector('ytd-watch-metadata,h1')))update=true;
        if(node.nodeType!==1||node===toolsBox||node===toast)continue;
        if(node.matches(cards+',ytd-playlist-video-renderer,ytd-rich-grid-row,ytd-rich-section-renderer,ytd-reel-shelf-renderer,ytd-rich-shelf-renderer,ytd-continuation-item-renderer')||node.querySelector(cards)){
          cache.delete(node);viewport.unobserve(node);impressionObserver.unobserve(node);
          for(const nested of node.querySelectorAll(cards)){
            cache.delete(nested);viewport.unobserve(nested);impressionObserver.unobserve(nested);
          }
          update=true;
        }
      }
    }else if(r.attributeName==='video-id'||r.attributeName==='dark'||r.attributeName==='hidden'){structural=true;update=true;}
  }
  if(update){
    if(document.hidden){hiddenFeedDirty=true;stopFeedObserver()}
    else schedule(structural);
  }
});
let feedObserved=null;
function stopFeedObserver(){observer.disconnect();feedObserved=null}
function observePage(){if(isPaused()){stopFeedObserver();return}const scope=document.querySelector('ytd-page-manager,#page-manager')||document.documentElement;if(scope===feedObserved)return;stopFeedObserver();feedObserved=scope;observer.observe(scope,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['style','href','aria-label','overlay-style','badge-style','badge-style-type','video-id','dark','hidden','class']});
}
// Preserve the processed feed when the user simply switches tabs. Keep the
// mutation observer until the first relevant background change, then suspend
// it; real DOM/settings changes still trigger a refresh on return.
function refillAfterScroll(){if(!document.hidden&&!isPaused())fill()}
function visibility(){
  if(document.hidden){
    hiddenUrl=location.href;pausedAtHide=isPaused();visibilityPending=!!pending;
    clearTimeout(pending);pending=false;
    // Cancel in-flight reads, but preserve confirmed per-card history and cache.
    epoch++;viewport.disconnect();
    closeTools();stopFill();impressionObserver.disconnect();
    window.removeEventListener('scroll',refillAfterScroll);
    return;
  }
  if(hiddenUrl&&hiddenUrl!==location.href)invalidate();
  else if(hiddenFeedDirty)invalidate(true);
  hiddenFeedDirty=false;hiddenUrl='';
  observePage();
  if(!ready)return;
  if(full||dirty.size||visibilityPending||pausedAtHide!==isPaused()){
    visibilityPending=false;scan(true);return;
  }
  // Resume only lazy observers; no sorting, layout writes or automatic fill.
  if(!isPaused()){
    const o=effectiveOptions(data,pageOf(location.pathname));
    for(const el of document.querySelectorAll(cards)){
      const entry=cache.get(el);
      if(entry&&!entry.reason&&!el.closest('[data-ft-hide],[hidden]')){
        track(el,entry.item,o);trackExposure(el,entry.item,o);
      }
    }
    window.addEventListener('scroll',refillAfterScroll,{passive:true,once:true});
  }
}
document.addEventListener('visibilitychange',visibility);
visibility();watchChrome();
