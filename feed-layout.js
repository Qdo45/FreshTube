function metric(text,mode){
  text=text.toLowerCase().replace(/[٠-٩۰-۹०-९]/g,c=>String(c.charCodeAt(0)-(c<='٩'?0x660:c<='۹'?0x6f0:0x966))).replace(/٫/g,'.').replace(/٬/g,',').replace(/\s+/gu,' ').trim();
  if(mode==='short'||mode==='long'){
    const match=text.match(/(?:^|[^\d:])(\d{1,4}:\d{2}(?::\d{2})?)(?![\d:])/);
    return match?match[1].split(':').reduce((n,x)=>n*60+Number(x),0):null;
  }
  if(mode==='popular'){
    text=text.replace(/([\d.,]+)\s*(万|萬|만|億|亿|억)\s*(?:回|次|회)/g,(_,n,u)=>String(parseFloat(n)*('万萬만'.includes(u)?1e4:1e8))+' views')
      .replace(/visualizzazioni|wyświetleń|görüntüleme|weergaven|zhlédnutí|lượt xem|مشاهدة|penayangan|बार देखा गया|回視聴|次观看|次觀看|회/g,' views')
      .replace(/(?:tys\.?|bin|rb|nghìn|tis\.?|mila|ألف)\s*views/g,'k views').replace(/(?:mln\.?|miljoen|triệu|juta|milyon|milioni|مليون)\s*views/g,'m views');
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
  if(/только что|just now|たった今|방금|刚刚|剛剛/.test(text))return 0;
  const east=text.match(/(\d+)\s*(秒|分钟|分鐘|分|小时|小時|時間|天|日|週間|周|週|个月|個月|か月|年|초|분|시간|일|주|개월|년)\s*(?:前|전)/u);if(east){const unit=east[2],mult=/^(秒|초)$/.test(unit)?1:/^(分|分钟|分鐘|분)$/.test(unit)?60:/^(小时|小時|時間|시간)$/.test(unit)?3600:/^(天|日|일)$/.test(unit)?86400:/^(週間|周|週|주)$/.test(unit)?604800:/^(个月|個月|か月|개월)$/.test(unit)?2592000:31536000;return +east[1]*mult}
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
function priorityEnabled(){return !lightMode()&&(data.priorityLive!==false||data.priorityUpcoming!==false||data.priorityPremiere!==false)}
function eventKindForSort(el){
  const entry=cache.get(el);
  if(entry&&entry.eventKind!==undefined)return entry.eventKind;
  const kind=videoEventKind(el);
  if(entry)entry.eventKind=kind;
  return kind;
}
function eventPriority(el){
  if(!priorityEnabled())return 2;
  const kind=eventKindForSort(el);
  return kind==='live'&&data.priorityLive!==false?0:((kind==='upcoming'&&data.priorityUpcoming!==false)||(kind==='premiere'&&data.priorityPremiere!==false))?1:2;
}
const sortCards='ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,ytd-grid-video-renderer,yt-lockup-view-model,ytd-playlist-video-renderer';
const sortedNodes=new Set(),sortedParents=new Set();
function unifiedSubs(){
  return !lightMode() && !softEffect() && pageOf(location.pathname)==='subs' && data.unifiedSubs!==false && !isPaused();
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
        const ordinarySection=row||featured||!heading||/^(новые|latest|new videos|сегодня|вчера|на этой неделе|в этом месяце|ранее|today|yesterday|this week|this month|older|earlier)$/i.test(heading);
        const videos=[...node.querySelectorAll(sortCards)].filter(el=>!el.parentElement.closest(sortCards)&&!el.closest('[hidden]')&&el.querySelector('a[href*="/watch?"],a[href*="/live/"]'));
        if(!ordinarySection&&!(priorityEnabled()&&videos.length&&videos.some(el=>eventPriority(el)<2)&&videos.every(el=>['live','upcoming','premiere'].includes(eventKindForSort(el)))))continue;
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
        const value=mode==='native'?0:sortValue(el,mode);
        sortable.push({el,value,priority:eventPriority(el)});
      }
      sortable.sort((a,b)=>{
        if(a.priority!==b.priority)return a.priority-b.priority;
        // Streams and upcoming events need not have an upload date.
        if(a.priority<2)return 0;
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

let feedSortEpoch=0,lastSortSignature='';
function sortFeed(){
  const mode=lightMode()?'native':data['sort_'+pageOf(location.pathname)]||data.sortMode||'native';
  const signature=[feedSortEpoch,mode,unifiedSubs(),isPaused(),peeking,data.filterAction,data.priorityLive,data.priorityUpcoming,data.priorityPremiere].join('|');
  if(signature===lastSortSignature)return;lastSortSignature=signature;
  arrangeSubscriptions();
  const targets=new Map(),parents=new Set();
  if(!unifiedSubs()&&(mode!=='native'||priorityEnabled())&&!isPaused()&&!document.hidden){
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
      const priorities=new Map(nodes.map(el=>[el,eventPriority(el)]));
      const pinned=nodes.filter(el=>priorities.get(el)<2).sort((a,b)=>priorities.get(a)-priorities.get(b));
      const rest=nodes.filter(el=>priorities.get(el)===2);
      const values=new Map(rest.map(el=>[el,mode==='native'?null:sortValue(el,mode)]));
      const known=rest.filter(el=>values.get(el)!==null);
      if(!pinned.length&&known.length<2)continue;
      const sign=['long','old','popular'].includes(mode)?-1:1;
      known.sort((a,b)=>mode==='title'?collator.compare(values.get(a),values.get(b)):sign*(values.get(a)-values.get(b)));
      let nextKnown=0;
      const ordered=[...pinned,...rest.map(el=>values.get(el)!==null?known[nextKnown++]:el)];
      const slots=new Set(nodes);
      const display=getComputedStyle(parent).display;
      if(sortedParents.has(parent)||(!display.includes('grid')&&!display.includes('flex')))parents.add(parent);
      let cursor=0,rank=0;
      function visit(container){
        for(const child of container.children){
          if(child.matches('style,script,template,[hidden],[data-ft-hide]'))continue;
          if(child.matches('ytd-rich-grid-row')&&document.documentElement.hasAttribute('data-ft-compact')){
            visit(child.querySelector(':scope > #contents')||child);continue;
          }
          const dest=slots.has(child)?ordered[cursor++]:child;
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

