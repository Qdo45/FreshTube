// YouTube can put the author and both metrics in the same row.
const metaParts='#metadata-line > span,.ytContentMetadataViewModelMetadataText,.yt-content-metadata-view-model__metadata-text';
function classifyPart(node){
  if(node.closest('a,ytd-channel-name,#channel-name,#author-text,[role=link]')||node.querySelector('a,button,[role=link],yt-avatar-shape'))return null;
  const text=node.textContent.trim().replace(/[٠-٩۰-۹०-९]/g,c=>String(c.charCodeAt(0)-(c<='٩'?0x660:c<='۹'?0x6f0:0x966))).replace(/٫/g,'.').replace(/٬/g,',').replace(/[\u200b-\u200f]/g,'').replace(/\s+/g,' ');
  if(!text||text.length>90)return null;
  // Never treat an unrelated label containing a date or a number as a metric.
  if(/^(?:\d|нет просмотров|no views|aucune vue|keine aufrufe|sin vistas|немає переглядів|nenhuma visualização)/iu.test(text)){
    const views=metric(text,'popular');
    if(Number.isFinite(views))return {type:'views',value:views};
    const m=text.match(/^(\d[\d., ]*?)\s*(тыс\.?|млн|млрд|тис\.?|k|m|b|mil|tsd\.?|mio\.?|万|萬|만|億|亿|억)?$/iu);
    if(m){
      const scale=m[2]?.toLowerCase().replace('.','');
      const factor=({тыс:1e3,тис:1e3,k:1e3,mil:1e3,tsd:1e3,m:1e6,mio:1e6,млн:1e6,b:1e9,млрд:1e9,万:1e4,萬:1e4,만:1e4,億:1e8,亿:1e8,억:1e8})[scale];
      const prev=node.previousElementSibling;
      if(!factor&&!prev?.matches('[class*="LeadingIcon"]')&&!node.closest('#metadata-line'))return null;
      const n=factor?Number(m[1].replace(/ /g,'').replace(',','.'))*factor:Number(m[1].replace(/[ .,]/g,''));
      if(Number.isFinite(n))return {type:'views',value:n};
    }
  }
  if(/^(?:\d|an? |vor |hace |il y a |há |قبل |před |вчера$|вчора$|yesterday$|just now$|только что$|gestern$|hier$|avant-hier$|ayer$|ontem$)/iu.test(text)){
    const age=metric(text,'recent');
    if(Number.isFinite(age))return {type:'date',value:age};
  }
  return null;
}
function markMetadata(el){
  if(el.querySelector('a[href^="/shorts/"]'))return;
  for(const node of el.querySelectorAll(metaParts)){
    const part=classifyPart(node);
    if(part)node.dataset.ftPart=part.type;
    else node.removeAttribute('data-ft-part');
  }
}
function readMetric(el,mode){
  for(const node of el.querySelectorAll(metaParts)){
    const part=classifyPart(node);
    if(part?.type===(mode==='popular'?'views':'date'))return part.value;
  }
  return null;
}
