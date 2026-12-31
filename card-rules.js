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
  const channelSettings=channelRuleRecord(item);const rule=channelSettings?.mode;
  if(rule==='ban')return 'Каналы';
  if(matchesChannel(data.banned,item)||matchesChannel(o.channels,item))return 'Каналы';
  o=combinedChannelOptions(o,channelSettings);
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
  const kind=videoEventKind(el);
  if(kind==='premiere'||kind==='upcoming')return (o.upcoming||(kind==='premiere'?o.premieres:o.scheduled)) && 'Премьеры';
  if(kind==='replay')return o.replays && 'Записи эфиров';
  if(kind==='live')return (o.live||rule==='offline') && 'Эфиры';
  return false;
}

function videoEventKind(el){
  if(el.querySelector('[overlay-style="LIVE"],[badge-style="LIVE"],[badge-style="LIVE_NOW"],[badge-style="BADGE_STYLE_TYPE_LIVE_NOW"],[badge-style-type="LIVE_NOW"],.badge-style-type-live-now,.yt-badge-shape--thumbnail-live,.ytBadgeShapeThumbnailLive'))return 'live';
  const meta=Array.from(el.querySelectorAll('#metadata-line,#metadata-line span,.yt-content-metadata-view-model__metadata-row,.ytContentMetadataViewModelMetadataRow,yt-badge-shape,ytd-badge-supported-renderer,ytd-thumbnail-overlay-time-status-renderer,#upcoming-event-text,yt-thumbnail-badge-view-model,yt-formatted-string#published-time-text'),n=>{
    if(n.closest('a[href^="/@"],ytd-channel-name,#channel-name'))return '';
    if(!n.querySelector('a'))return n.textContent+' '+(n.getAttribute('aria-label')||'');
    const copy=n.cloneNode(true);copy.querySelectorAll('a,ytd-channel-name,#channel-name').forEach(a=>a.remove());return copy.textContent;
  }).join(' | ').replace(/\s+/g,' ');
  const replay=/streamed (?:live )?|трансляция (?:закончилась|завершилась|состоялась|шла)|запись (?:эфира|трансляции)|эфир состоялся|была трансляция|diffusé en direct|emitido en directo|transmitido ao vivo|gestreamt|трансляція завершилася/i.test(meta);
  if(replay)return 'replay';
  const badge=Array.from(el.querySelectorAll("yt-thumbnail-badge-view-model,yt-badge-shape,ytd-thumbnail-overlay-time-status-renderer,ytd-badge-supported-renderer"),n=>n.textContent+" "+(n.getAttribute("aria-label")||"")).join(" | ").trim();
  const premiere=/premi[eèé]|прем[ь’ъ]|estreno|estreia|première|premiera|プレミア公開|프리미어|首映/i.test(meta);
  const upcoming=el.querySelector('[overlay-style="UPCOMING"],[badge-style="UPCOMING"],[badge-style-type="UPCOMING"],[overlay-style="PREMIERE"],.ytBadgeShapeThumbnailUpcoming,.yt-badge-shape--thumbnail-upcoming,ytd-toggle-button-renderer #notification-button:not([hidden])')||/запланирован|премьера (?:состоится|через|в |сегодня|завтра)|напомнить|заплановано|прем’єра|estreno|première prévue|premiere am|estreia|scheduled for|premieres |notify me|upcoming|starts in|начнётся|начнется|начало через|開始予定|예정|即将开始|即將開始/i.test(meta);
  if(upcoming)return premiere||el.querySelector('[overlay-style="PREMIERE"]')?'premiere':'upcoming';
  if(/в ефірі|en directo|en direct\b|ao vivo|в эфире|в прямом эфире|сейчас смотрят|смотрят сейчас|прямой эфир|зрителей\s*:\s*\d|\d[\d.,\s]*\s+зрител[ьяей]| watching\b|ライブ配信中|ライブ中|실시간|直播中/i.test(meta)||/^(?:live|в эфире|прямой эфир)(?:\s*\||\s*$)/i.test(badge))return 'live';
  if(premiere&&/премьера|premiere|première|estreno|estreia|プレミア公開|프리미어|首映/i.test(badge))return 'premiere';
  return '';
}
