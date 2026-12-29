let peeking=false,lastBadge=-1,peekUrl='';
const revealBtn=document.createElement('button');
revealBtn.id='ft-reveal';revealBtn.type='button';
const manualGuide=new Set();
let chromeTimer;
function queueChrome(){
  if(!chromeTimer&&!document.hidden)chromeTimer=setTimeout(()=>{
    chromeTimer=null;
    if(!ready||document.hidden)return;
    syncGuide();placeReveal();bindHeaderObservers();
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
  if(!ready||isPaused()||data.reveal===false||(!total&&!peeking)||document.fullscreenElement){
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
let headerTargets=[];
function bindHeaderObservers(){
  const nodes=document.hidden?[]:[...document.querySelectorAll('ytd-masthead,#masthead-container,ytd-guide-renderer,ytd-mini-guide-renderer')].filter(el=>!el.parentElement?.closest('ytd-masthead,#masthead-container,ytd-guide-renderer,ytd-mini-guide-renderer'));
  if(!document.hidden&&!nodes.length)nodes.push(document.documentElement);
  if(nodes.length===headerTargets.length&&nodes.every((v,i)=>v===headerTargets[i]))return;
  headerObserver.disconnect();headerTargets=nodes;
  for(const node of nodes)headerObserver.observe(node,{childList:true,subtree:true,attributes:true,attributeFilter:['dark','theme','aria-expanded','expanded']});
}
function watchChrome(){bindHeaderObservers();guideThemeObserver.disconnect();if(!document.hidden){
 for(const node of [document.documentElement,document.body,document.querySelector('ytd-app')])if(node)guideThemeObserver.observe(node,{attributes:true,attributeFilter:['dark','theme','class','style']});
 queueChrome();
}}
document.addEventListener('visibilitychange',watchChrome);
document.addEventListener('yt-navigate-finish',watchChrome);

const guideThemeObserver=new MutationObserver(queueChrome);
for(const node of [document.documentElement,document.body,document.querySelector('ytd-app')]){
  if(node)guideThemeObserver.observe(node,{attributes:true,attributeFilter:['dark','theme','class','style']});
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',queueChrome);
function updateControls(){
  flushStats();
  const stopped=isPaused();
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
