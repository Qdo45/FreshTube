const ftStartup=(()=>{
  let active=false,timer,rootObserver,lastAdvance=0,deadline=0;
  const maxIdle=3000,maxStartup=12000;
  const root=()=>document.documentElement;
  let indicatorMode='off',indicatorWanted=true,indicatorTimer,hideTimer,screen,screenDone=false,indicatorInterrupted=false;
  const messages={"en": "Preparing feed\u2026", "ru": "\u041f\u043e\u0434\u0433\u043e\u0442\u043e\u0432\u043a\u0430 \u043b\u0435\u043d\u0442\u044b\u2026", "uk": "\u041f\u0456\u0434\u0433\u043e\u0442\u043e\u0432\u043a\u0430 \u0441\u0442\u0440\u0456\u0447\u043a\u0438\u2026", "de": "Feed wird vorbereitet\u2026", "es": "Preparando el feed\u2026", "fr": "Pr\u00e9paration du fil\u2026", "pt": "Preparando o feed\u2026", "it": "Preparazione del feed\u2026", "pl": "Przygotowywanie aktualno\u015bci\u2026", "tr": "Ak\u0131\u015f haz\u0131rlan\u0131yor\u2026", "ja": "\u30d5\u30a3\u30fc\u30c9\u3092\u6e96\u5099\u4e2d\u2026", "ko": "\ud53c\ub4dc \uc900\ube44 \uc911\u2026", "zh-CN": "\u6b63\u5728\u51c6\u5907\u4fe1\u606f\u6d41\u2026", "zh-TW": "\u6b63\u5728\u6e96\u5099\u52d5\u614b\u6d88\u606f\u2026", "hi": "\u092b\u093c\u0940\u0921 \u0924\u0948\u092f\u093e\u0930 \u0939\u094b \u0930\u0939\u0940 \u0939\u0948\u2026", "id": "Menyiapkan feed\u2026", "nl": "Feed voorbereiden\u2026", "cs": "P\u0159\u00edprava kan\u00e1lu\u2026", "vi": "\u0110ang chu\u1ea9n b\u1ecb b\u1ea3ng tin\u2026", "ar": "\u062c\u0627\u0631\u064d \u062a\u062c\u0647\u064a\u0632 \u0627\u0644\u062e\u0644\u0627\u0635\u0629\u2026"};
  let screenText=messages.en;
  const feedPage=()=>/^\/(?:feed\/subscriptions|results)?\/?$/.test(location.pathname);
  function hideIndicator(){
    clearTimeout(indicatorTimer);indicatorTimer=undefined;clearTimeout(hideTimer);hideTimer=undefined;
    root()?.removeAttribute('data-ft-startup-progress');screen?.remove();screen=undefined;
  }
  function showScreen(){
    if(screen||screenDone)return;
    const host=document.body||root();if(!host)return;
    screen=document.createElement('div');screen.id='ft-startup-screen';screen.setAttribute('role','status');
    const box=document.createElement('div'),brand=document.createElement('strong'),label=document.createElement('span'),track=document.createElement('div');
    brand.textContent='FreshTube';label.textContent=screenText;track.className='ft-startup-track';track.setAttribute('aria-hidden','true');
    box.append(brand,label,track);screen.append(box);host.append(screen);
  }
  function loading(wanted){
    indicatorWanted=!!wanted;
    if(!active||indicatorInterrupted||indicatorMode==='off'||!feedPage()||document.hidden){hideIndicator();return}
    if(!indicatorWanted){
      if(screen&&!hideTimer){
        hideTimer=setTimeout(()=>{if(!indicatorWanted){screenDone=true;hideIndicator()}},350);
      }else if(!screen)hideIndicator();
      return;
    }
    clearTimeout(hideTimer);hideTimer=undefined;
    if(indicatorMode==='overlay'){
      root()?.removeAttribute('data-ft-startup-progress');showScreen();return;
    }
    screen?.remove();screen=undefined;
    if(!indicatorTimer&&!root()?.hasAttribute('data-ft-startup-progress')){
      indicatorTimer=setTimeout(()=>{
        indicatorTimer=undefined;
        if(active&&indicatorMode==='bar'&&indicatorWanted&&feedPage()&&!document.hidden)root()?.setAttribute('data-ft-startup-progress','');
      },200);
    }
  }
  function indicator(value,language){
    const mode=value===false||value==='off'?'off':value==='overlay'?'overlay':'bar';
    if(language!==undefined){
      const raw=chrome.i18n.getUILanguage(),lang=messages[language]?language:raw.startsWith('zh')?(/TW|HK|Hant/i.test(raw)?'zh-TW':'zh-CN'):raw.split(/[-_]/)[0];
      screenText=messages[lang]||messages.en;
    }
    if(mode!==indicatorMode){hideIndicator();indicatorMode=mode;screenDone=false}
    loading(indicatorWanted);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)indicatorInterrupted=true;loading(indicatorWanted)});
  document.addEventListener('yt-navigate-start',()=>{screenDone=true;indicatorWanted=false;hideIndicator()});
  // Only successful processing extends the gate; a stalled or failed filter releases it.
  function progress(){
    if(!active)return;
    const now=Date.now();
    if(now-lastAdvance<150)return;
    lastAdvance=now;
    clearTimeout(timer);
    timer=setTimeout(release,Math.max(0,Math.min(maxIdle,deadline-now)));
  }
  const mark=el=>{
    if(active&&el&&!el.hasAttribute('data-ft-startup-ready')){
      el.setAttribute('data-ft-startup-ready','');progress();
    }
  };
  function release(){
    if(!active)return;
    active=false;loading(false);clearTimeout(timer);rootObserver?.disconnect();
    root()?.removeAttribute('data-ft-startup');
    // Avoid leaving startup-only markers on the feed after the bounded window.
    for(const el of document.querySelectorAll('[data-ft-startup-ready]'))el.removeAttribute('data-ft-startup-ready');
  }
  if(!/^\/(feed\/history|playlist|shorts)(\/|$)/.test(location.pathname)){
    active=true;deadline=Date.now()+maxStartup;
    const begin=()=>{if(active&&root()){root().setAttribute('data-ft-startup','');rootObserver?.disconnect()}};
    if(root())begin();else{rootObserver=new MutationObserver(begin);rootObserver.observe(document,{childList:true})}
    progress();
    try{chrome.storage.local.get(['antiFlicker','power','pauseUntil','startupIndicator','language']).then(d=>{
      if(d.antiFlicker===false||d.power===false||d.pauseUntil>Date.now())release();else indicator(d.startupIndicator,d.language||'auto');
    },release)}catch{release()}
  }
  return {get active(){return active},mark,release,progress,loading,indicator};
})();
