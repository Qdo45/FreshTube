function initFinder(){
  const panes=Array.from(document.querySelectorAll('#panes>details'));
  const search=get('findSetting'),hits=get('hits');
  const labelOf=p=>p.querySelector('summary').textContent.trim();
  const cats=panes.map(p=>{
    const b=cell('button',labelOf(p));
    b.onclick=()=>{openPane(p);window.scrollTo(0,0)};
    get('categories').append(b);
    return b;
  });
  function openPane(pane){
    panes.forEach((p,i)=>{
      p.open=p===pane;
      p.hidden=p!==pane;
      cats[i].setAttribute('aria-current',String(p===pane));
      p.querySelector('summary').tabIndex=-1;
    });
  }
  openPane(location.hash==='#transfer'?get('transfer'):panes[0]);
  const sections=[...document.querySelectorAll('main>section')];
  const titles=[...document.querySelectorAll('nav button')].map(b=>b.textContent);
  const aliases={
    sort_subs:'подписки подписок новые дата порядок время',unifiedSubs:'новые актуальные вместе',
    foldYou:'вы слева свернуть',foldSubs:'подписки слева свернуть',
    showShorts:'шортс шорты короткие',menu:'шортс шорты',remember:'локальная память просмотр',
    btnKeep:'закладка исключения',threshold:'процент 90',tools:'наведение иконки',
    reveal:'микрофон скрытые',export:'экспорт бэкап сохранить',import:'импорт восстановить',
    collectStats:'аналитика статистика',clear:'очистка истории',sortMode:'сортировать порядок дата',live:'стримы трансляции',
    replays:'стримы',fill:'загрузка прокрутка',channels:'чёрный список',words:'стоп слова',position:'расположение'
  };
  const clean=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}0-9%]+/gu,' ').trim();
  const index=[];
  for(const tab of [5,1,4,0]){
    const scopeEl=sections[tab];
    for(const el of scopeEl.querySelectorAll('input[id],select[id],textarea[id],button[id]')){
      if(['file','enlarge','custom','quickSeen','quickShorts','quickLive','collectStatsQuick'].includes(el.id))continue;
      const label=el.labels?.[0]||el.closest('label');
      const group=el.closest('details');
      const title=label?.firstChild?.textContent?.trim()||el.textContent.trim();
      if(!title)continue;
      const path=group?labelOf(group):titles[tab];
      index.push({el,title,path,tab,words:clean([title,path,aliases[el.id]||''].join(' '))});
    }
  }
  exposeSettings(index);let flash;
  function jump(el,tab){
    search.value='';hits.hidden=true;
    if(data.interfaceMode==='simple'&&el.closest('details')?.hidden){save('interfaceMode','advanced');renderExtras()}
    choose(tab);
    if(tab===1&&get('rules').disabled){get('scope').value='base';get('scope').dispatchEvent(new Event('change'))}
    const group=el.closest('details');
    if(group&&panes.includes(group))openPane(group);
    else if(group)group.open=true;
    const target=el.closest('label')||el;
    flash?.classList.remove('found');flash=target;target.classList.add('found');
    {
      if(target.getBoundingClientRect().bottom>innerHeight-20)target.scrollIntoView({block:'center'});
      el.focus({preventScroll:true});
    }
    setTimeout(()=>target.classList.remove('found'),2000);
  }
  settingsJump=jump;
  for(const b of document.querySelectorAll('[data-jump]'))b.onclick=()=>jump(get(b.dataset.jump),5);
  function results(){
    const query=clean(search.value);
    hits.replaceChildren();hits.hidden=!query;
    if(!query)return;
    const found=index.filter(v=>(v.tab!==4||!statsTabHidden())&&query.split(' ').every(w=>v.words.includes(w))).sort((a,b)=>Number(clean(b.title).includes(query))-Number(clean(a.title).includes(query)));
    if(!found.length)hits.append(cell('p',ftText('Ничего не найдено')));
    for(const item of found){
      const b=cell('button',item.title);
      b.append(cell('small',item.path));b.onclick=()=>jump(item.el,item.tab);hits.append(b);
    }
  }
  search.oninput=search.onfocus=results;
  get('finder').onkeydown=e=>{
    const buttons=[...hits.querySelectorAll('button')],at=buttons.indexOf(document.activeElement);
    if(e.key==='Escape'){hits.hidden=true;search.value='';e.stopPropagation();e.preventDefault()}
    if(e.key==='Enter'&&at<0&&!hits.hidden){e.preventDefault();buttons[0]?.click()}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      (buttons[at+(e.key==='ArrowDown'?1:-1)]||search).focus();
    }
  };
  document.addEventListener('pointerdown',e=>{if(!get('finder').contains(e.target))hits.hidden=true});
  get('finder').addEventListener('focusout',e=>{if(e.relatedTarget&&!get('finder').contains(e.relatedTarget))hits.hidden=true});
}
