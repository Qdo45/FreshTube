async function record(e){
  const v=e.target;
  if(isPaused()||(!data.remember&&!statsAllowed()&&!data.autoRemove)||location.pathname!=='/watch'||!v.matches?.('video.html5-main-video,#movie_player video')||!Number.isFinite(v.duration)||v.duration<=0||v.currentTime<1)return;
  const player=v.closest('#movie_player');
  if(!player||player.matches('.ad-showing,.ad-interrupting'))return;
  const id=new URL(location.href).searchParams.get('v');
  if(!id||!/^[-\w]{11}$/.test(id))return;
  const actual=document.querySelector('ytd-watch-flexy:not([hidden])')?.getAttribute('video-id');
  if(actual && actual!==id)return;
  if(data.resourceMode!=='balanced'&&data.detailsStats&&statsAllowed()){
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
  if(percent>=90&&statsAllowed()&&sessionWatch!==id){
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
  if(state!==playing||!data.remember||isPaused())return;
  if(data.resume&&(e.type!=='timeupdate'||state.lastSec==null||Math.abs(state.lastSec-v.currentTime)>=5)){
    state.lastSec=Math.floor(v.currentTime);
    try{const resume={at:Date.now(),title:(document.querySelector('ytd-watch-flexy:not([hidden]) ytd-watch-metadata h1,#above-the-fold h1')?.textContent||document.title.replace(/ - YouTube$/,'')||id).trim().slice(0,240),seconds:state.lastSec,percent};if(await chrome.runtime.sendMessage({type:'ft-resume',id,resume})!==true)throw Error('resume write failed')}
    catch{notice(ftText('Не удалось записать историю'))}
  }
  if(isPaused()||percent<=state.percent||!data.remember)return;
  const threshold=optionsFor(data,pageOf(location.pathname)).threshold;
  if(e.type==='timeupdate'&&state.percent&&percent<100&&Math.floor(percent/5)===Math.floor(state.percent/5)&&!(state.percent<threshold&&percent>=threshold))return;
  state.percent=percent;
  try{
    let handle='';const at=Date.now();
    const owner=document.querySelector('ytd-watch-metadata #owner a[href^="/@"]');
    if(owner&&data.remember){
      handle=decodeURIComponent(owner.pathname.slice(1)).toLowerCase();
    }
    if(await chrome.runtime.sendMessage({type:'ft-progress',id,percent,at,handle})!==true)throw Error('progress write failed')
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




