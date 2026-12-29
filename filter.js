const shelves='ytd-reel-shelf-renderer,ytd-rich-shelf-renderer[is-shorts],ytd-rich-shelf-renderer:has(a[href^="/shorts/"])';
const posts='ytd-post-renderer,ytd-backstage-post-renderer,ytd-post-thread-renderer,yt-post-view-model';
const cards='ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,ytd-grid-video-renderer,yt-lockup-view-model,ytd-playlist-renderer,ytd-grid-playlist-renderer,ytd-compact-playlist-renderer,ytd-radio-renderer,ytd-compact-radio-renderer,ytd-reel-item-renderer,ytm-shorts-lockup-view-model,ytm-shorts-lockup-view-model-v2,'+posts;
const bars='ytd-thumbnail-overlay-resume-playback-renderer #progress,.ytThumbnailOverlayProgressBarHostWatchedProgressBar,.ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment,yt-thumbnail-overlay-progress-bar-view-model [style*="width"]';
let data={},pending=false,total=0,ready=false;
const txt=(el,sel)=>el.querySelector(sel)?.textContent.trim()||'';

let counted=new WeakMap(),statDelta=zeroStats(),processed=0,sessionWatch='';
let knownCards=new WeakMap();
function countCard(el,identity){
  if(data.collectStats===false||peeking)return;
  const prior=knownCards.get(el);
  if(prior!==identity){
    if(data.detailsStats&&prior!=='-'&&identity!=='-'){
      if(identity==='-'||!identity)return;
      if(recentIds.has(identity)||data['exposure:'+identity]?.count>0)detail('activity','repeat');
      else if(!data['date:'+identity])detail('activity','new');
      recentIds.add(identity);if(recentIds.size>5000)recentIds.delete(recentIds.keys().next().value);
    }
    knownCards.set(el,identity);if(prior!=='-')processed++}
}
function countHidden(el,why){
  if(data.collectStats===false)return;
  const index=statReasons.indexOf(why);
  if(index<0)return;
  const identity=cache.get(el)?.item.id||el.querySelector('a[href*="/watch?"],a[href*="/shorts/"]')?.getAttribute('href')||'-';
  const stable=identity.match(/[?&]v=([\w-]{11})/)?.[1]||identity;
  if(counted.get(el)===stable)return;
  if(!knownCards.has(el))countCard(el,stable);
  counted.set(el,stable);
  statDelta[index]++;
  if(data.detailsStats){const item=cache.get(el)?.item;if(item?.channel)detail('channel',item.channel);if(index===6&&item)for(const w of ruleLines(effectiveOptions(data,pageOf(location.pathname)).words))if(item.title.toLowerCase().includes(w))detail('word',w)}
}
function flushStats(){
  if(!processed&&!statDelta.some(Boolean))return;
  if(data.detailsStats&&data.collectStats!==false){if(processed)details["hour:"+new Date().getHours()+":00"]=processed;chrome.runtime.sendMessage({type:'detail',values:details}).catch(()=>{});details={}}
  const row=statDelta;statDelta=zeroStats();
  sendMetric({row,processed,page:pageOf(location.pathname)});processed=0;
}
document.addEventListener('yt-navigate-start',()=>{counted=new WeakMap();knownCards=new WeakMap();sessionWatch=''});
function metric(text,mode){
  text=text.toLowerCase().replace(/\s+/gu,' ').trim();
  if(mode==='short'||mode==='long'){
    const match=text.match(/(?:^|[^\d:])(\d{1,4}:\d{2}(?::\d{2})?)(?![\d:])/);
    return match?match[1].split(':').reduce((n,x)=>n*60+Number(x),0):null;
  }
  if(mode==='popular'){
    text=text.replace(/([\d.,]+)\s*(万|萬|만|億|亿|억)\s*(?:回|次|회)/g,(_,n,u)=>String(parseFloat(n)*('万萬만'.includes(u)?1e4:1e8))+' views')
      .replace(/visualizzazioni|wyświetleń|görüntüleme|weergaven|zhlédnutí|lượt xem|مشاهدة|penayangan|बार देखा गया|回視聴|次观看|次觀看|회/g,' views')
      .replace(/(?:tys\.?|bin|rb|nghìn|tis\.?)\s*views/g,'k views');
    text=text.replace(/(?:tsd\.?|тис\.?|mil) (?=aufrufe|перегляд|visualiza|vistas)/g,'k ')
      .replace(/(?:mio\.?|mi|miо) (?=aufrufe|visualiza|vistas)/g,'m ')
      .replace(/(?:mrd\.?|bi) (?=aufrufe|visualiza)/g,'b ');
    if(/нет просмотров|no views|keine aufrufe|немає переглядів|aucune vue|sin vistas|nenhuma visualização/.test(text))return 0;
    const match=text.match(/(\d[\d .,]*?)\s*(тыс\.?|млн|млрд|k|m|b)?\s*(?:просмотр|перегляд|aufruf|vues?\b|vistas?\b|visualiza|views?\b)/);
    if(!match)return null;
    const scale=({'тыс':1e3,'млн':1e6,'млрд':1e9,k:1e3,m:1e6,b:1e9})[match[2]?.replace('.','')];
    const value=match[1].replace(/ /g,'');
    return scale?Number(value.replace(',','.'))*scale:Number(value.replace(/[.,]/g,''));
  }
  text=text.replace(/[\u200b-\u200f\u2060\ufeff]/g,'').replace(/\s+/gu,' ');
  if(/только что|just now/.test(text))return 0;
  if(/\bavant-hier\b/.test(text))return 172800;
  if(/вчера|yesterday|gestern|\bhier\b|ayer|ontem|вчора/.test(text))return 86400;
  const other=text.match(/(?:قبل |před )?(\d+)\s*(日|天|일|giorni?|dni|dzień|gün|dagen|dag|hari|dny|dní|ngày|أيام|दिन|時間|小时|小時|시간|ore|godzin|saat|uur|jam|hodin|giờ|ساعات|घंटे)\s*(?:前|전|fa|temu|önce|geleden|lalu|trước|पहले|$)/u);
  if(other)return +other[1]*(/^(日|天|일|giorn|dni|dzień|gün|dagen|dag|hari|dny|dní|ngày|أيام|दिन)/.test(other[2])?86400:3600);
  const relative=text.match(/(?:vor|hace|il y a|há)\s+(\d+|ein(?:em|er)?|una?|uma?)\s+([\p{L}]+)/u)
    ||text.match(/(\d+|um|uma)\s+([\p{L}]+)\.?\s+(?:тому|atrás)/u);
  if(relative){
    const units=[/^(sekund|segund|second|секунд)/,/^(minut|хв)/,/^(stund|hor|heure|год)/,/^(tag|día|dia|jour|день|дн)/,/^(woch|seman|semain|тиж)/,/^(monat|mes|mês|mois|міс)/,/^(jahr|año|an|рік|рок)/];
    const i=units.findIndex(re=>re.test(relative[2]));
    if(i>=0)return (Number(relative[1])||1)*[1,60,3600,86400,604800,2592000,31536000][i];
  }
  const match=text.match(/(?:^|[^\p{L}\d])(?:(\d+|an?)\s*)?(секунд(?:а|у|ы)?|сек|с|минут(?:а|у|ы)?|мин|час(?:а|ов)?|ч|день|дня|дней|дн|д|недел(?:я|ю|и|ь)|нед|месяц(?:а|ев)?|мес|год(?:а)?|лет|г|seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?|yrs?)\.?\s*(?:назад|ago)(?!\p{L})/u);
  if(!match)return null;
  const unit=match[2];
  const amount=match[1] && !/^a/.test(match[1])?Number(match[1]):1;
  return amount*(/^(с|s)/.test(unit)?1:/^(мин|min)/.test(unit)?60:/^(ч|h)/.test(unit)?3600:/^(д|d)/.test(unit)?86400:/^(нед|w)/.test(unit)?604800:/^(мес|mon)/.test(unit)?2592000:31536000);
}
const collator=new Intl.Collator(document.documentElement.lang||undefined,{numeric:true,sensitivity:'base'});
function sortValue(el,mode){
  const entry=cache.get(el);
  if(entry?.metrics?.has(mode))return entry.metrics.get(mode);
  const item=entry?.item||info(el);
  let value=null;
  if(item.id && !item.url?.pathname.startsWith('/shorts/')){
    if(mode==='title')value=item.title||null;
    else if(!['short','long'].includes(mode)&&(value=readMetric(el,mode))!==null){entry?.metrics?.set(mode,value);return value}
    else{
      const selector=mode==='short'||mode==='long'?'#time-status,ytd-thumbnail-overlay-time-status-renderer,yt-thumbnail-badge-view-model,yt-badge-shape,.yt-badge-shape__text,#length':'#metadata-line,.yt-content-metadata-view-model__metadata-row,.ytContentMetadataViewModelMetadataRow,#video-info,.metadata-snippet-container';
      const text=Array.from(el.querySelectorAll(selector),n=>n.textContent).join(' | ')+(['short','long'].includes(mode)?'':' | '+(el.querySelector('#video-title[aria-label],a[href*="/watch?"][aria-label]')?.getAttribute('aria-label')||''));
      if(mode==='recent'||mode==='old'){
        const parts=Array.from(el.querySelectorAll('#metadata-line span,.yt-content-metadata-view-model__metadata-text,.ytContentMetadataViewModelMetadataText,#published-time-text,yt-formatted-string.published-time-text'),node=>node.textContent);
        value=metric(parts.join(' | '),mode)??metric(text,mode);
        if(value===null){
          const more=Array.from(el.querySelectorAll('yt-content-metadata-view-model,#metadata,#video-info,.short-view-count,[aria-label*="назад"],[aria-label*=" ago"]'),node=>node.getAttribute('aria-label')||node.textContent);
          value=metric(more.join(' | '),mode);
        }
      }else value=metric(text,mode);
      if(!Number.isFinite(value))value=null;
    }
  }
  if(entry)entry.metrics?.set(mode,value);
  return value;
}
const sortCards='ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,ytd-grid-video-renderer,yt-lockup-view-model,ytd-playlist-video-renderer';
const sortedNodes=new Set(),sortedParents=new Set();
function unifiedSubs(){
  return pageOf(location.pathname)==='subs' && data.unifiedSubs!==false && data.power!==false && !(data.pauseUntil>Date.now());
}
function arrangeSubscriptions(){
  const enabled=unifiedSubs();
  const next=new Map();
  function tag(el,kind,order){
    if(el)next.set(el,{kind,order});
  }
  if(enabled){
    const mode=data.sort_subs||'recent';
    const direction=['old','long','popular'].includes(mode)?-1:1;
    for(const grid of document.querySelectorAll('ytd-rich-grid-renderer > #contents,ytd-rich-grid-renderer > #content > #contents')){
      if(grid.closest('[hidden]'))continue;
      const entries=[];
      const groups=new Map();
      for(const node of grid.children){
        if(node.matches('[hidden],[data-ft-hide]'))continue;
        if(node.matches('ytd-rich-item-renderer')){
          entries.push(node);continue;
        }
        const row=node.matches('ytd-rich-grid-row');
        if(!row&&!node.matches('ytd-rich-section-renderer,ytd-rich-shelf-renderer,ytd-shelf-renderer'))continue;
        if(node.matches(shelves)||node.querySelector(shelves))continue;
        const heading=Array.from(node.querySelectorAll('#title-text,#title,h2,h3,.yt-shelf-header-layout__title,.ytShelfHeaderLayoutTitle')).find(n=>!n.closest(sortCards))?.textContent.trim()||'';
        const featured=/^(самые актуальные|актуальное|самые популярные|most relevant|top picks|highlights|most popular|top videos)/i.test(heading);
        if(!row&&!featured && heading && !/^(новые|latest|new videos|сегодня|вчера|на этой неделе|в этом месяце|ранее|today|yesterday|this week|this month|older|earlier)$/i.test(heading))continue;
        const videos=[...node.querySelectorAll(sortCards)].filter(el=>!el.parentElement.closest(sortCards)&&!el.closest('[hidden]')&&el.querySelector('a[href*="/watch?"],a[href*="/live/"]'));
        if(!videos.length){
          if(featured||/^(новые|latest|new videos)$/i.test(heading))tag(node,'omit');
          continue;
        }
        groups.set(node,videos);entries.push(...videos);
      }
      if(!entries.length)continue;
      tag(grid,'grid');
      const style=getComputedStyle(grid);
      const gap=(parseFloat(style.columnGap)||0)+'px';
      if(grid.style.getPropertyValue('--ft-column-gap')!==gap)grid.style.setProperty('--ft-column-gap',gap);
      for(const [section,children] of groups){
        if(children.every(el=>el.hasAttribute('data-ft-hide'))){tag(section,'omit');continue}
        for(const el of children){
          for(let wrapper=el.parentElement;wrapper&&wrapper!==grid;wrapper=wrapper.parentElement)tag(wrapper,'path');
        }
      }
      const sortable=[];
      for(const el of entries){
        if(el.hasAttribute('data-ft-hide'))continue;
        let value=mode==='native'?0:sortValue(el,mode);
        if((mode==='recent'||mode==='old')&&value===null){
          const badge=txt(el,'yt-badge-shape,ytd-badge-supported-renderer,ytd-thumbnail-overlay-time-status-renderer');
          if(el.querySelector('[overlay-style="LIVE"],.badge-style-type-live-now,.yt-badge-shape--thumbnail-live')||/в эфире|прямой эфир|^live$/i.test(badge))value=-1;
        }
        sortable.push({el,value});
      }
      sortable.sort((a,b)=>{
        if(a.value==null||b.value==null)return Number(a.value==null)-Number(b.value==null);
        return mode==='title'?collator.compare(a.value,b.value):direction*(a.value-b.value);
      });
      sortable.forEach(({el},i)=>tag(el,'video',i-sortable.length));
      const outer=grid.closest('ytd-rich-grid-renderer');
      for(const label of outer.querySelectorAll('#header h2,#header #title,#header #title-text,#header .yt-shelf-header-layout__title')){
        if(!label.closest(sortCards)&&/^(новые|latest|new videos|самые актуальные|most relevant)$/i.test(label.textContent.trim()))tag(label,'omit');
      }
    }
  }
  for(const el of document.querySelectorAll('[data-ft-unified]')){
    if(!next.has(el)){el.removeAttribute('data-ft-unified');el.style.removeProperty('--ft-chronology');el.style.removeProperty('--ft-column-gap')}
  }
  for(const [el,{kind,order}] of next){
    if(el.dataset.ftUnified!==kind)el.dataset.ftUnified=kind;
    if(order!==undefined && el.style.getPropertyValue('--ft-chronology')!==String(order))el.style.setProperty('--ft-chronology',String(order));
  }
}

function sortFeed(){
  arrangeSubscriptions();
  const mode=data['sort_'+pageOf(location.pathname)]||data.sortMode||'native';
  const targets=new Map(),parents=new Set();
  if(!unifiedSubs()&&mode!=='native'&&data.power!==false&&!(data.pauseUntil>Date.now())&&!document.hidden){
    const groups=new Map();
    for(const el of document.querySelectorAll(sortCards)){
      if(el.closest('[hidden],[data-ft-hide],ytd-playlist-panel-renderer,ytd-reel-shelf-renderer,ytd-rich-shelf-renderer,#movie_player')||el.parentElement.closest(sortCards))continue;
      let parent=el.parentElement;
      const row=el.closest('ytd-rich-grid-row');
      if(row&&document.documentElement.hasAttribute('data-ft-compact'))parent=row.parentElement;
      if(!groups.has(parent))groups.set(parent,[]);
      groups.get(parent).push(el);
    }
    for(const [parent,nodes] of groups){
      if(nodes.length<2)continue;
      const values=new Map(nodes.map(el=>[el,sortValue(el,mode)]));
      const known=nodes.filter(el=>values.get(el)!==null);
      if(known.length<2)continue;
      const sign=['long','old','popular'].includes(mode)?-1:1;
      known.sort((a,b)=>mode==='title'?collator.compare(values.get(a),values.get(b)):sign*(values.get(a)-values.get(b)));
      const display=getComputedStyle(parent).display;
      if(sortedParents.has(parent)||(!display.includes('grid')&&!display.includes('flex')))parents.add(parent);
      let cursor=0,rank=0;
      function visit(container){
        for(const child of container.children){
          if(child.matches('style,script,template,[hidden],[data-ft-hide]'))continue;
          if(child.matches('ytd-rich-grid-row')&&document.documentElement.hasAttribute('data-ft-compact')){
            visit(child.querySelector(':scope > #contents')||child);continue;
          }
          const dest=values.has(child)&&values.get(child)!==null?known[cursor++]:child;
          targets.set(dest,child.dataset.ftOrder??String(rank++));
        }
      }
      visit(parent);
    }
  }
  for(const parent of sortedParents)if(!parents.has(parent)){parent.removeAttribute('data-ft-stack');sortedParents.delete(parent)}
  for(const parent of parents){parent.toggleAttribute('data-ft-stack',true);sortedParents.add(parent)}
  for(const el of sortedNodes)if(!targets.has(el)){el.removeAttribute('data-ft-sort');el.style.removeProperty('--ft-sort');sortedNodes.delete(el)}
  for(const [el,rank] of targets){
    if(!el||el.dataset.ftSort===rank)continue;
    el.dataset.ftSort=rank;el.style.setProperty('--ft-sort',rank);sortedNodes.add(el);
  }
}

let peeking=false,lastBadge=-1,peekUrl='';
const revealBtn=document.createElement('button');
revealBtn.id='ft-reveal';revealBtn.type='button';
const manualGuide=new Set();
let chromeTimer;
function queueChrome(){
  if(!chromeTimer&&!document.hidden)chromeTimer=setTimeout(()=>{
    chromeTimer=null;
    if(!ready||document.hidden)return;
    syncGuide();placeReveal();
  },75);
}
function guideType(section){
  const nested='ytd-guide-collapsible-section-entry-renderer';
  if(!section.matches(nested)&&section.querySelector(nested))return '';
  const header=section.querySelector('#header,#guide-section-title,h3,h2,#section-title');
  const label=(header?.querySelector('#title,#endpoint,yt-formatted-string')||header)?.textContent.trim().toLowerCase();
  if(/^(подписки|subscriptions|підписки|abos|suscripciones|abonnements|inscrições)$/.test(label))return 'foldSubs';
  if(/^(вы|you|ви|mein youtube|tú|vous|você)$/.test(label))return 'foldYou';
  if(section.matches(nested)){
    if(section.querySelector('a[href="/feed/you"],a[href="/feed/library"],a[href="/feed/history"]'))return 'foldYou';
    if(section.querySelector('a[href="/feed/subscriptions"]'))return 'foldSubs';
  }
  if(!section.querySelector('a[href="/"],a[href^="/shorts"]')){
    if(section.querySelector('a[href="/feed/history"]'))return 'foldYou';
    if(section.querySelector('a[href="/feed/subscriptions"]')&&section.querySelector('a[href^="/@"],a[href^="/channel/"]'))return 'foldSubs';
  }
  return '';
}
function guideContrast(row){
  let dark=!!row.closest('[dark]')||matchMedia('(prefers-color-scheme: dark)').matches;
  for(let parent=row.parentElement;parent;parent=parent.parentElement){
    const rgb=getComputedStyle(parent).backgroundColor.match(/^rgba?\(([^)]+)\)/);
    if(!rgb)continue;
    const [r,g,b,a=1]=rgb[1].split(',').map(Number);
    if(a<0.7)continue;
    dark=r*.2126+g*.7152+b*.0722<150;
    break;
  }
  const ink=dark?'#fff':'#0f0f0f';
  row.style.setProperty('--ft-guide-hover',dark?'#ffffff1a':'#0000000d');
  for(const control of row.querySelectorAll('a,button')){
    control.style.setProperty('color',ink,'important');
    control.style.setProperty('-webkit-text-fill-color',ink,'important');
  }
}
const nativeFolds=new WeakMap();
function nativeToggle(section){
  const nested=section.matches('ytd-guide-collapsible-section-entry-renderer');
  const head=section.querySelector('#header,#guide-section-title,#section-title,h2,h3');
  if(!head)return null;
  const candidates=[head,...head.querySelectorAll('button,[role="button"],yt-icon-button,[aria-expanded],#expand-button,#collapse-button')];
  for(const el of candidates){
    if(el.closest('a[href]')||el.matches('[disabled]')||el.closest('[hidden]'))continue;
    const label=(el.getAttribute('aria-label')||el.title||'').trim();
    if(/ещё|еще|more|меню|menu|управл|manage/i.test(label))continue;
    let state=el.getAttribute('aria-expanded');
    if(state===null&&/^(свернуть|скрыть|collapse|show less)(\s|$)/i.test(label))state='true';
    if(state===null&&/^(развернуть|раскрыть|expand)(\s|$)/i.test(label))state='false';
    if(state===null&&nested&&el.matches('#expand-button,#collapse-button,yt-icon-button,button')&&section.hasAttribute('expanded'))state=String(section.getAttribute('expanded')!=='false');
    if(!['true','false'].includes(state))continue;
    const target=el.matches('button,[role="button"],yt-icon-button')?el:el.querySelector('button,[role="button"],yt-icon-button')||el;
    if(target.closest('a[href]')||target.querySelector('a[href]'))continue;
    return {target,expanded:state==='true'};
  }
  return null;
}
function guideSymbol(kind){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',kind==='foldYou'?'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15.5 9.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M5 19c1-5.7 13-5.7 14 0':kind==='foldSubs'?'M8 3h8M5 6h14M4 9h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2M10 12l5 3-5 3Z':'M6 9l6 6 6-6');
  svg.append(path);return svg;
}
function matchGuide(row){
  guideContrast(row);
  const guide=row.closest('ytd-guide-renderer')||document;
  const ref=guide.querySelector('ytd-guide-entry-renderer a[href="/shorts"],ytd-guide-entry-renderer a[href="/"],ytd-guide-entry-renderer a#endpoint');
  const text=ref?.querySelector('#title,yt-formatted-string,.title');
  if(!text)return;
  const cs=getComputedStyle(text);
  row.style.setProperty('--ft-label-font',[cs.fontWeight,cs.fontSize+'/'+cs.lineHeight,cs.fontFamily].join(' '));
  const box=ref.getBoundingClientRect(),label=text.getBoundingClientRect(),parent=row.parentElement.getBoundingClientRect();
  if(box.width<110||box.height<24||!parent.width)return;
  const icon=ref.querySelector('yt-icon,svg')?.getBoundingClientRect();
  const left=icon?.width?icon.left-box.left:12;
  row.style.marginInlineStart=(box.left-parent.left)+'px';
  row.style.width=box.width+'px';
  row.style.height=box.height+'px';
  row.style.setProperty('--ft-pad',Math.max(0,left)+'px');
  row.style.setProperty('--ft-icon-size',(icon?.width||24)+'px');
  row.style.setProperty('--ft-gap',Math.max(0,label.left-box.left-left-(icon?.width||24))+'px');
}

document.addEventListener('click',event=>{
  if(!event.isTrusted)return;
  const section=event.target.closest('ytd-guide-collapsible-section-entry-renderer,ytd-guide-section-renderer');
  if(section&&nativeFolds.has(section)&&event.target.closest('#header,#guide-section-title,#section-title,h2,h3'))manualGuide.add(nativeFolds.get(section));
},true);
function syncGuide(){
  const enabled=data.power!==false;
  for(const row of document.querySelectorAll('.ft-guide-row')){
    const next=row.nextElementSibling;
    if(!next||next.dataset.ftFold!==row.dataset.kind)row.remove();
  }
  for(const section of document.querySelectorAll('ytd-guide-section-renderer,ytd-guide-collapsible-section-entry-renderer')){
    const kind=guideType(section);
    if(!kind && !section.hasAttribute('data-ft-fold'))continue;
    let row=section.previousElementSibling;
    if(!row?.matches('.ft-guide-row'))row=null;
    if(!kind||!enabled||data[kind]===false||manualGuide.has(kind)){
      row?.remove();section.removeAttribute('data-ft-fold');nativeFolds.delete(section);continue;
    }
    const native=nativeToggle(section);
    if(native){
      row?.remove();section.removeAttribute('data-ft-fold');
      if(!nativeFolds.has(section)){
        nativeFolds.set(section,kind);
        if(native.expanded)native.target.click();
      }
      continue;
    }
    if(nativeFolds.has(section))continue;
    if(row&&row.dataset.kind===kind){matchGuide(row);continue}
    row?.remove();
    const group=document.createElement('div'),link=document.createElement('a'),btn=document.createElement('button');
    group.className='ft-guide-row';group.dataset.kind=kind;
    link.textContent=kind==='foldYou'?ftText('Вы'):ftText('Подписки');
    link.href=kind==='foldYou'?'/feed/you':'/feed/subscriptions';
    link.prepend(guideSymbol(kind));btn.type='button';btn.append(guideSymbol('arrow'));btn.title=ftText('Развернуть «')+link.textContent+'»';
    btn.setAttribute('aria-label',btn.title);btn.setAttribute('aria-expanded','false');
    btn.onclick=e=>{
      e.stopPropagation();e.preventDefault();manualGuide.add(kind);
      section.removeAttribute('data-ft-fold');group.remove();
      const native=section.querySelector('#header button[aria-expanded="false"],#header [role="button"][aria-expanded="false"],#header [aria-expanded="false"] button');
      if(native&&!native.closest('a[href]'))native.click();
    };
    group.append(link,btn);section.before(group);section.dataset.ftFold=kind;matchGuide(group);
  }
}
function pageKey(){
  const url=new URL(location.href);
  return url.pathname+'|'+(url.searchParams.get('v')||url.searchParams.get('search_query')||'');
}
function placeReveal(){
  if(!ready||data.power===false||data.pauseUntil>Date.now()||data.reveal===false||(!total&&!peeking)||document.fullscreenElement){
    revealBtn.remove();return;
  }
  const header=document.querySelector('ytd-masthead:not([hidden]),#masthead-container #masthead');
  if(!header){revealBtn.remove();return}
  for(const old of document.querySelectorAll('button#ft-reveal'))if(old!==revealBtn)old.remove();
  const center=header.querySelector('#center')||header;
  const mic=center.querySelector('#voice-search-button,#voice-search-button-container,yt-voice-search-button-renderer');
  const search=center.querySelector('yt-searchbox,ytd-searchbox,#search-form,#search');
  let anchor=mic||search;
  if(anchor){
    while(anchor.parentElement!==center&&anchor.parentElement!==header&&anchor.parentElement)anchor=anchor.parentElement;
    if(anchor.nextElementSibling!==revealBtn)anchor.after(revealBtn);
  }else if(revealBtn.parentElement!==center)center.append(revealBtn);
}
const headerObserver=new MutationObserver(records=>{
  for(const r of records){
    if((r.target.parentElement?.closest('ytd-guide-renderer,ytd-guide-section-renderer,ytd-masthead,#masthead-container')||r.target.matches?.('ytd-guide-renderer,ytd-guide-section-renderer,ytd-masthead,#masthead-container'))){
      queueChrome();return;
    }
    for(const node of r.addedNodes){
      if(node.nodeType!==1)continue;
      if(node.matches('ytd-guide-renderer,ytd-guide-section-renderer,ytd-masthead,#masthead-container')||
        (!node.closest('ytd-rich-grid-renderer,#movie_player,ytd-comments')&&node.querySelector('ytd-masthead,ytd-guide-renderer'))){
        queueChrome();return;
      }
    }
  }
});
function watchChrome(){
  headerObserver.disconnect();
  if(!document.hidden){headerObserver.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['dark','theme','aria-expanded','expanded']});queueChrome()}
}
document.addEventListener('visibilitychange',watchChrome);
document.addEventListener('yt-navigate-finish',queueChrome);
watchChrome();

const guideThemeObserver=new MutationObserver(queueChrome);
for(const node of [document.documentElement,document.body,document.querySelector('ytd-app')]){
  if(node)guideThemeObserver.observe(node,{attributes:true,attributeFilter:['dark','theme','class','style']});
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',queueChrome);
function updateControls(){
  flushStats();
  const stopped=data.power===false||data.pauseUntil>Date.now();
  const amount=stopped||data.badge===false?0:total;
  if(amount!==lastBadge){
    lastBadge=amount;
    chrome.runtime.sendMessage?.({type:'ft-count',count:amount})?.catch(()=>{});
  }
  const text=peeking?ftText('Вернуть фильтры'):ftText('Показать скрытые · ')+total;
  if(revealBtn.textContent!==text)revealBtn.textContent=text;
  revealBtn.title=text;revealBtn.setAttribute('aria-label',text);
  revealBtn.setAttribute('aria-pressed',String(peeking));
  revealBtn.dataset.short=peeking?ftText('Вернуть'):ftText('Скрыто: ')+total;
  placeReveal();
}
for(const type of ['pointerdown','mousedown','touchstart'])revealBtn.addEventListener(type,e=>e.stopPropagation());
revealBtn.onclick=e=>{
  e.preventDefault();e.stopPropagation();
  peeking=!peeking;peekUrl=pageKey();
  clearTimeout(pending);pending=false;full=true;scan(true);
};
document.addEventListener('fullscreenchange',updateControls);
document.addEventListener('yt-navigate-finish',()=>{if(peekUrl!==pageKey())peeking=false});
let cache=new WeakMap();const dirty=new Set();
let full=true,epoch=0,watched=new WeakMap(),checked=new WeakMap();
function retain(el,entry){
  cache.set(el,entry);
}
const viewport=new IntersectionObserver(async entries=>{
  if(document.hidden||!ready||!data.remember||data.pauseUntil>Date.now())return;
  const stamp=epoch, batch=new Map();
  for(const {target:el,isIntersecting} of entries){
    if(!isIntersecting||!el.isConnected)continue;
    viewport.unobserve(el);
    const id=info(el).id;
    if(id && checked.get(el)!==id)batch.set(el,id);
  }
  if(!batch.size)return;
  const values=await chrome.storage.local.get([...new Set([...batch.values()].flatMap(id=>['seen:'+id,'date:'+id]))]);
  if(document.hidden||stamp!==epoch)return;
  const o=effectiveOptions(data,pageOf(location.pathname));
  if(!o.enabled)return;
  for(const [el,id] of batch){
    if(!el.isConnected||info(el).id!==id)continue;
    checked.set(el,id);
    const value=values['seen:'+id]||0;
    if(value>0 && value>=o.threshold && !(o.expire&&values['date:'+id]&&Date.now()-values['date:'+id]>86400000*o.expire)){
      watched.set(el,id);cache.delete(el);dirty.add(el);
    }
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
  if(pageOf(location.pathname)==='subs')fitSubscriptions(data.compact!==false);
  sortFeed();fill();
}

function info(el){
  const a=el.querySelector('a[href*="/watch?"],a[href*="/shorts/"],a[href*="/playlist?"],a[href*="/live/"]');
  const url=a && new URL(a.href,location.href);
  const id=url?.searchParams.get('v')||url?.pathname.match(/^\/(?:shorts|live)\/([\w-]+)/)?.[1];
  const title=txt(el,'#video-title,.yt-lockup-metadata-view-model__title,.ytLockupMetadataViewModelTitle,h3,#content-text')||a?.getAttribute('title')||a?.getAttribute('aria-label')||'';
    const author=el.querySelector('a[href^="/@"],a[href^="/channel/"],a[href^="/c/"],a[href^="/user/"]');
    const names=[author?.textContent,txt(el,'ytd-channel-name,#channel-name,#author-text,.yt-content-metadata-view-model__metadata-row:first-child .yt-core-attributed-string:first-child'),author?.pathname.split('/')[2]];
    try{if(author)names.push(decodeURIComponent(author.pathname.slice(1)))}catch{}

  const namesSet=new Set(names.filter(Boolean).map(n=>n.trim().toLowerCase()).filter(Boolean));
  const channel=Array.from(namesSet).find(n=>n.startsWith('@'))||Array.from(namesSet)[0];
  return {id,url,title,namesSet,channel};
}
function matchesChannel(list,info){return list && [...info.namesSet].some(n=>ruleLines(list).has(n))}
function blocked(el,o,item=info(el)){
  const {id,url,title}=item;
  if(id && data['hide:'+id])return 'Скрыты вручную';
  const rule=channelRule(item);
  if(rule==='ban')return 'Каналы';
  if(matchesChannel(data.banned,item)||matchesChannel(o.channels,item))return 'Каналы';
  const post=el.matches(posts)||el.querySelector(posts);
  if(post && o.posts)return 'Публикации';
  if(!o.showShorts && (url?.pathname.startsWith('/shorts/')||el.matches('ytd-reel-item-renderer,ytm-shorts-lockup-view-model,ytm-shorts-lockup-view-model-v2')))return "Shorts";
  if(item.id&&!url?.pathname.startsWith('/shorts/')){
    if(data['later:'+id]?.until>Date.now())return 'Скрыты вручную';
    if(data['later:'+id]?.pinned||[...ruleLines(o.allowWords)].some(w=>title.toLowerCase().includes(w)))return false;
    if(customBlock(item,o))return 'Стоп-слова';
  }
  if(o.words && [...ruleLines(o.words)].some(w=>title.toLowerCase().includes(w)))return "Стоп-слова";
  if(post||rule==='always')return false;
  if(o.knownOnly&&item.channel&&[...item.namesSet].some(n=>data.knownChannels?.includes(n)))return 'Каналы';
  const extra=advancedReason(el,o,item,rule);
  if(extra)return extra;
  const list=url?.searchParams.get('list')||'';
  const mix=/^RD/.test(list)||el.matches('ytd-radio-renderer,ytd-compact-radio-renderer')||/^(микс|mix)\s*[-–—:]/i.test(title);
  if(mix)return o.mix && "Миксы";
  if(url?.pathname==='/playlist'||el.localName.includes('playlist')||el.querySelector('a[href^="/playlist?"],yt-collection-thumbnail-view-model'))return o.lists && "Плейлисты";
  if(rule!=='repeat' && !matchesChannel(data.favorites,item) && o.enabled && !(id && data['keep:'+id])){
    let progress=id && data["mark:"+id]?100:data.remember && id ? (watched.get(el)===id?100:data['seen:'+id]||0) : 0;
    for(const bar of el.querySelectorAll(bars))if(bar.style.width.endsWith('%'))progress=Math.max(progress,parseFloat(bar.style.width));
    const expired=data.remember&&o.expire&&id&&!data['mark:'+id]&&data['date:'+id]&&Date.now()-data['date:'+id]>86400000*o.expire;
    if(!expired && progress>0 && progress>=o.threshold)return "Просмотренные";
  }
  if(!(o.replays||o.live||o.upcoming||o.premieres||o.scheduled||rule==="offline"))return false;
  const meta=Array.from(el.querySelectorAll('#metadata-line,#metadata-line span,.yt-content-metadata-view-model__metadata-row,.ytContentMetadataViewModelMetadataRow,yt-badge-shape,ytd-badge-supported-renderer,ytd-thumbnail-overlay-time-status-renderer,#upcoming-event-text,yt-thumbnail-badge-view-model,yt-formatted-string#published-time-text'),n=>{
    if(n.closest('a[href^="/@"],ytd-channel-name,#channel-name'))return '';
    if(!n.querySelector('a'))return n.textContent+' '+(n.getAttribute('aria-label')||'');
    const copy=n.cloneNode(true);copy.querySelectorAll('a,ytd-channel-name,#channel-name').forEach(a=>a.remove());return copy.textContent;
  }).join(' | ').replace(/\s+/g,' ');
  const upcoming=el.querySelector('[overlay-style="UPCOMING"],ytd-toggle-button-renderer #notification-button')||/запланирован|премьера (?:состоится|через|в |сегодня|завтра)|напомнить|заплановано|прем’єра|estreno|première prévue|premiere am|estreia|scheduled for|premieres |notify me|upcoming/i.test(meta);
  if(upcoming)return (o.upcoming||(/premi|прем|estreno|estreia/i.test(meta)?o.premieres:o.scheduled)) && "Премьеры";
  if(/streamed (?:live )?|трансляция (?:закончилась|завершилась|состоялась|шла)|запись (?:эфира|трансляции)|эфир состоялся|была трансляция|diffusé en direct|emitido en directo|transmitido ao vivo|gestreamt|трансляція завершилася/i.test(meta))return o.replays && 'Записи эфиров';
  if(el.querySelector('[overlay-style="LIVE"],.badge-style-type-live-now,.yt-badge-shape--thumbnail-live')||/в ефірі|en directo|en direct\b|ao vivo|в эфире|сейчас смотрят|прямой эфир|\blive\b| watching\b/i.test(meta.replace(/streamed live/ig,'')))return (o.live||rule==="offline") && "Эфиры";

  if(o.replays && /streamed (?:live )?|трансляция (?:закончилась|завершилась|состоялась|шла)|запись (?:эфира|трансляции)|эфир состоялся|была трансляция/i.test(meta))return 'Записи эфиров';
  return false;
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
  if(data.fill===false||!total||!['home','subs','search'].includes(pageOf(location.pathname))||fillAttempts>=4){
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
function scan(reuse=false){
  if(!ready||document.hidden){pending=false;return}
  const started=performance.now();const anchors=capturePosition();
  applyFilters(reuse);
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
  if(unifiedSubs())enabled=false;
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
  if(!reuse){cache=new WeakMap();full=true}
  pending=false;
  if(!ready||document.hidden)return;
  if(peekUrl!==pageKey()||data.reveal===false||data.power===false||data.pauseUntil>Date.now())peeking=false;
  if(data.power===false)keepButton.remove();else syncKeep();
  clearTimeout(resumeTimer);
  const paused=data.power===false||data.pauseUntil>Date.now();
  if(data.pauseUntil>Date.now())resumeTimer=setTimeout(refresh,Math.min(3600100,data.pauseUntil-Date.now()+30));
  const o=effectiveOptions(data,pageOf(location.pathname));
  const active=!paused && !/^\/(feed\/history|playlist|shorts)(\/|$)/.test(location.pathname);
  document.documentElement.toggleAttribute('data-ft-blurpreview',active&&!!(data.blurPreview||o.spoilers.trim()||o.groups.trim()));
  layoutOptions(document.documentElement,active);featureLayout(active);
  if(!o.perChannel&&!o.inRow&&!peeking && !full && active && !unifiedSubs() && !o.duplicates && dirty.size){patchCards(o);return}
  full=false;dirty.clear();

  const root=document.documentElement;
  root.style.setProperty('--ft-accent',({blue:'#3982ef',green:'#109875',purple:'#9663ee'})[data.accent]||'#f73752');
  root.toggleAttribute('data-ft-menu',!paused && !!data.menu);
  root.toggleAttribute('data-ft-compact',active && data.compact!==false);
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
  if(!active || data.tools===false || (!peeking&&hidden.has(current))||!current?.isConnected)closeTools();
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
    if(key==='banned'&&data.collectStats!==false)sendMetric({block:true});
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
  if(!el || !ready || data.power===false || data.tools===false || data.pauseUntil>Date.now() || /^\/(feed\/history|playlist|shorts)(\/|$)/.test(location.pathname)||el.closest(excluded))return;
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
  while(el?.parentElement.closest(cards))el=el.parentElement.closest(cards);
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
  if(all)full=true;
  if(!pending&&!document.hidden)pending=setTimeout(()=>scan(true),100);
}
function invalidate(){
  epoch++;viewport.disconnect();watched=new WeakMap();checked=new WeakMap();
  cache=new WeakMap();dirty.clear();full=true;
}
function refresh(){invalidate();schedule()}
chrome.runtime.onMessage.addListener((msg,from,reply)=>{
  if(msg==='ft-peek'){if(data.power!==false&&!(data.pauseUntil>Date.now())&&data.reveal!==false){revealBtn.click();reply(true)}else reply(false);return}
  if(msg==='stats')reply({diagnostics:diagnosticReport(),total,counts:peeking?Object.fromEntries([...document.querySelectorAll('[data-ft-shown]')].reduce((m,n)=>m.set(n.dataset.ftShown,(m.get(n.dataset.ftShown)||0)+1),new Map())):counts,peeking,dark:document.documentElement.hasAttribute("dark"),page:pageOf(location.pathname)});
});
let playing=null;
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local')return;
  if(['blurTitle','blurChannel','blurPreview','base','home','subs','watch','search'].some(k=>k in changes))revealed.clear();
  if(changes.language){ftLanguage(changes.language.newValue);closeTools();keepButton.remove()}
  let changed=false;
  const threshold=Math.max(1,effectiveOptions(data,pageOf(location.pathname)).threshold);
  for(const [key,c] of Object.entries(changes)){
    if(['releaseInfo','lastCheck','resetSnapshot','interfaceMode','hideStatsWhenOff','autoHideEmpty','settingPins','hideContinue','hideSaved','quickOrder','previewChannel','dailyCheck','filterPresets','keyboardShortcuts'].includes(key)||key.startsWith('hideHome'))continue;
    if(/^(resume|detail):/.test(key))continue;
    if(key==='ftTotals'||key.startsWith('ftDay:')||key.startsWith('meta:'))continue;
    if(key==='foldYou'||key==='foldSubs')manualGuide.delete(key);
    if(['foldYou','foldSubs','power'].includes(key))queueChrome();
    if(key.startsWith('exposure:')&&c.newValue){data[key]=c.newValue;continue}
    if(key.startsWith('date:')){if(c.newValue)data[key]=c.newValue;else delete data[key];continue}
    if(key.startsWith('seen:')){
      if(playing?.key===key)playing.percent=c.newValue||0;
      if(data.remember && ((c.oldValue||0)>=threshold)!==((c.newValue||0)>=threshold))changed=true;
      continue;
    }
    if(data[key]!==c.newValue)changed=true;
    if(c.newValue===undefined)delete data[key];else data[key]=c.newValue;
  }
  if(changes.channelRules||changes.filterPauses||Object.keys(changes).some(k=>k.startsWith('later:')))scheduleExpiry();if(changed&&!document.hidden)refresh();
});
preferences(false).then(d=>{data=d;scheduleExpiry();ftLanguage(d.language);ready=true;queueChrome();if(!document.hidden)refresh()});
document.addEventListener('yt-navigate-finish',refresh);
window.addEventListener('pageshow',refresh);
document.addEventListener('load',e=>{
  if(!data.vertical&&!data.base?.vertical&&!data[pageOf(location.pathname)]?.vertical)return;
  if(e.target?.matches?.('img')){const card=e.target.closest(cards);if(card){cache.delete(card);dirty.add(card);schedule(false)}}
},true);
const observer=new MutationObserver(records=>{
  if(document.hidden)return;
  let structural=false;
  let update=false;
  for(const r of records){
    if(r.attributeName==='style' && !r.target.matches(bars))continue;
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
  if(update)schedule(structural);
});
function observePage(){observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['style','href','aria-label','overlay-style','video-id','dark','hidden']});
}
function visibility(){
  observer.disconnect();clearTimeout(pending);pending=false;
  clearTimeout(resumeTimer);invalidate();
  if(document.hidden){
    closeTools();stopFill();
  }else{
    observePage();if(ready)scan(true);
  }
}
document.addEventListener('visibilitychange',visibility);
visibility();
async function record(e){
  const v=e.target;
  if(data.power===false||data.pauseUntil>Date.now()||(!data.remember&&data.collectStats===false)||location.pathname!=='/watch'||!v.matches?.('video.html5-main-video,#movie_player video')||!Number.isFinite(v.duration)||v.duration<=0||v.currentTime<1)return;
  const player=v.closest('#movie_player');
  if(!player||player.matches('.ad-showing,.ad-interrupting'))return;
  const id=new URL(location.href).searchParams.get('v');
  if(!id||!/^[-\w]{11}$/.test(id))return;
  const actual=document.querySelector('ytd-watch-flexy:not([hidden])')?.getAttribute('video-id');
  if(actual && actual!==id)return;
  if(data.detailsStats&&data.collectStats!==false){
    const sec=Math.floor(v.currentTime);
    if(watchSample?.id===id&&sec>watchSample.sec&&sec-watchSample.sec<=4&&!v.seeking){
      detail('activity','seconds');
      details['activity:seconds']+=sec-watchSample.sec-1;
    }
    if(watchSample?.id!==id)detail('activity','sessions');
    watchSample={id,sec};
    if(e.type==='pause'||e.type==='ended'||details['activity:seconds']>=30){
      chrome.runtime.sendMessage({type:'detail',values:details}).catch(()=>{});details={};
    }
  }
  const key='seen:'+id, percent=v.ended?100:Math.min(100,Math.max(1,Math.floor(v.currentTime/v.duration*100)));
  if(percent>=90&&data.collectStats!==false&&sessionWatch!==id){
    sessionWatch=id;sendMetric({play:true});
  }
  if(percent>=90&&data.autoRemove&&data['later:'+id]&&!data['later:'+id].pinned)chrome.storage.local.remove('later:'+id);
  if(!data.remember)return;
  if(playing?.key!==key){
    const state={key,percent:0};
    playing=state;
    state.loaded=chrome.storage.local.get(key).then(d=>{state.percent=Math.max(state.percent,d[key]||0)});
  }
  const state=playing;
  await state.loaded;
  if(state!==playing||!data.remember||data.power===false||data.pauseUntil>Date.now())return;
  if(data.resume&&(e.type!=='timeupdate'||state.lastSec==null||Math.abs(state.lastSec-v.currentTime)>=5)){
    state.lastSec=Math.floor(v.currentTime);
    try{await chrome.storage.local.set({['resume:'+id]:{at:Date.now(),title:(document.querySelector('ytd-watch-flexy:not([hidden]) ytd-watch-metadata h1,#above-the-fold h1')?.textContent||document.title.replace(/ - YouTube$/,'')||id).trim().slice(0,240),seconds:state.lastSec,percent}})}
    catch{notice(ftText('Не удалось записать историю'))}
  }
  if(data.power===false||percent<=state.percent||!data.remember||data.pauseUntil>Date.now())return;
  const threshold=optionsFor(data,pageOf(location.pathname)).threshold;
  if(e.type==='timeupdate'&&state.percent&&percent<100&&Math.floor(percent/5)===Math.floor(state.percent/5)&&!(state.percent<threshold&&percent>=threshold))return;
  state.percent=percent;
  try{
    const patch={[key]:percent,['date:'+id]:Date.now()};
    const owner=document.querySelector('ytd-watch-metadata #owner a[href^="/@"]');
    if(owner&&data.remember){
      const handle=decodeURIComponent(owner.pathname.slice(1)).toLowerCase();
      if(!data.knownChannels?.includes(handle))patch.knownChannels=[...(data.knownChannels||[]),handle].slice(-3000);
    }
    await chrome.storage.local.set(patch)
  }
  catch{if(playing===state){playing=null;notice(ftText('Не удалось записать историю'))}}
}
function checkpoint(){
  const target=document.querySelector('#movie_player video.html5-main-video');
  if(target&&data.remember&&data.resume)record({target,type:'checkpoint'});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()});
window.addEventListener('pagehide',checkpoint);
for(const type of ['timeupdate','ended','pause','seeked','playing'])document.addEventListener(type,record,true);




