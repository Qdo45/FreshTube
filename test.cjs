const fs=require('fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=f=>fs.readFileSync(f+'.js','utf8');
const filter=read('filter'),layout=read('feed-layout'),history=read('watch-history');
const ctx={assert,chrome:{i18n:{getUILanguage:()=>'en-US'}}};
vm.runInNewContext(['languages','shared','extras'].map(read).join('\n')+'\n'+layout.slice(layout.indexOf('function metric('),layout.indexOf('const collator'))+`
for(const lang of ftLanguages){
 ftLanguage(lang);init_pages();init_sortModes();
 for(const key of Object.keys(ftStrings))assert.ok(ftText(key));
 assert.equal(validateBackup({app:'FreshTube',version:1,data:{base:{enabled:true},language:lang}}).language,lang);
 assert.equal(statReasons.length,19);
 assert.equal(optionsFor({base:{threshold:90},home:{threshold:50}},'home').threshold,50);
}
assert.throws(()=>validateBackup({app:'FreshTube',version:1,data:{base:{},language:'zz'}}));
for(const label of ['2 days ago','2 дня назад','2 дні тому','vor 2 Tagen','hace 2 días','il y a 2 jours','há 2 dias'])assert.equal(metric(label,'recent'),172800,label);
for(const label of ['2K views','2 тыс. просмотров','2 тис. переглядів','2 Tsd. Aufrufe','2 mil vistas','2 k vues','2 mil visualizações'])assert.equal(metric(label,'popular'),2000,label);
`,ctx);
console.log('Passed localization, backup, profile and feed metric tests.');
const extra=read('rules').split("document.addEventListener")[0];
vm.runInNewContext(['languages','shared','extras','dashboard'].map(read).join('\n')+'\n'+extra+`
const data={},get=()=>({}),render=()=>{},stats=()=>{};
function matchesChannel(){return false}
function sortValue(el,mode){return el[mode]}
for(const n of [100,500,1000,5000]){
 const limit=diversity({perChannel:2,inRow:1});
 let visible=0;
 for(let i=0;i<n;i++)if(!limit({channel:'x',namesSet:new Set(['x'])}))visible++;
 assert.equal(visible,1);
}
assert.equal(outside(null,5,10),false);
assert.equal(outside(5,5,10),false);
assert.equal(advancedReason({short:125},{...defaults,minTime:3},{id:'a'}),'duration');
assert.equal(advancedReason({popular:0},{...defaults,noViews:true},{id:'a'}),'views');
assert.equal(advancedReason({old:86401},{...defaults,ageDays:1},{id:'a'}),'age');
assert.equal(advancedReason({},{...defaults,ageDays:1},{id:'a'}),false);
function sample(day,n){
 const row=Array(20).fill(0);row[0]=row[15]=n;row[12]=20;
 return {base:{},['ftDay:'+day]:row,ftTotals:{all:row.slice(0,12),days:{}}};
}
const local=sample(localDay(),10);
chrome.storage={local:{get:async()=>structuredClone(local),set:async o=>Object.assign(local,o)}};
(async()=>{
 for(let i=0;i<2;i++){
  await restore({app:'FreshTube',version:1,data:sample(localDay()-1,5)});
  assert.equal(summary('all').total,15);assert.equal(summary('7').total,15);
 }
 console.log('Passed old backup merge and repeat import checks.');
})()
`.replace('const data={},','let data={},'),{...ctx,console,structuredClone,setTimeout(){}});

vm.runInNewContext(read('metadata')+`
const part=(textContent,link=false)=>classifyPart({textContent,closest:()=>false,querySelector:()=>link});
assert.equal(part('IGM',true),null);
assert.equal(part('2,7 млн',true),null);
assert.equal(part('41 тыс.').value,41000);
assert.equal(part('2,7 млн').value,2700000);
assert.equal(part('1 дн. назад').type,'date');
assert.equal(part('3 days ago').type,'date');
assert.equal(part('24 LIVE TV'),null);
`,ctx);
console.log('Passed mixed metadata checks.');
const checkpoints={};
const playback={URL,
  location:{pathname:'/watch',href:'https://www.youtube.com/watch?v=abcdefghijk'},
  document:{querySelector:()=>null,title:'Sample - YouTube'},
  data:{power:true,remember:true,resume:true,collectStats:false},
  chrome:{storage:{local:{get:async()=>({}),set:async patch=>Object.assign(checkpoints,patch)}},runtime:{sendMessage:async msg=>{if(msg.type==='ft-resume')checkpoints['resume:'+msg.id]=msg.resume;if(msg.type==='ft-progress')checkpoints['seen:'+msg.id]=Math.max(checkpoints['seen:'+msg.id]||0,msg.percent);return true}}},
  isPaused:()=>playback.data.power===false||playback.data.pauseUntil>Date.now(),statsAllowed:()=>playback.data.collectStats!==false,
  effectiveOptions:()=>({threshold:90}),optionsFor:()=>({threshold:90}),pageOf:()=> 'watch'
};
vm.runInNewContext('let playing;\n'+history.slice(history.indexOf('async function record('),history.indexOf('function checkpoint(')),playback);
(async()=>{
 const target={matches:()=>true,duration:200,currentTime:110,closest:()=>({matches:()=>false})};
 const event=type=>playback.record({type,target});
 const saved=()=>checkpoints['resume:abcdefghijk'];
 await event('timeupdate');
 assert.equal(saved().seconds,110);
 assert.equal(saved().title,'Sample');
 target.currentTime=41;
 await event('seeked');
 assert.equal(saved().seconds,41);
 assert.equal(checkpoints['seen:abcdefghijk'],55);
 target.currentTime=43;await event('pause');assert.equal(saved().seconds,43);
 target.currentTime=49;await event('timeupdate');assert.equal(saved().seconds,49);
 playback.data.remember=false;target.currentTime=60;await event('pause');assert.equal(saved().seconds,49);
 playback.data.remember=true;target.closest=()=>({matches:()=>true});await event('pause');assert.equal(saved().seconds,49);
 console.log('Passed playback checkpoints, backward seeks, pause, privacy and ad checks.');
})().catch(err=>{console.error(err);process.exitCode=1});


const workerSource=read('worker');
const prefs={dailyCheck:true},notifications=[],alarms={};
const list=[{tag_name:'v3.3.0'},{tag_name:'v4.0.4-preview.2',prerelease:true},{tag_name:'v9.0.0',draft:true},{tag_name:'v4.0.4-preview.10',prerelease:true,assets:[{name:'FreshTube-4.0.4-preview.zip'}]},{tag_name:'v3.12.0'},{tag_name:'invalid'}];
const updateCtx={chrome:{i18n:{getUILanguage:()=> 'en'},runtime:{getManifest:()=>({version:'4.0.3',version_name:'4.0.3-preview.1'})},alarms:{create:async(k,v)=>alarms[k]=v,clear:async k=>delete alarms[k]},storage:{local:{get:async()=>({...prefs}),set:async p=>Object.assign(prefs,p)}},notifications:{create:async(k,v)=>notifications.push(v)}},AbortSignal,fetch:async()=>({ok:true,json:async()=>list})};
vm.runInNewContext(['languages','shared'].map(read).join('\n')+'\n'+workerSource.slice(workerSource.indexOf('async function checkRelease'),workerSource.indexOf('chrome.runtime.onInstalled')),updateCtx);
(async()=>{
 assert.equal((await updateCtx.checkRelease()).tag,'v3.12.0');
 assert.equal(notifications.length,0);
 prefs.previewChannel=true;
 const result=await updateCtx.checkRelease();
 assert.equal(result.tag,'v4.0.4-preview.10');
 assert.equal(result.file,'FreshTube-4.0.4-preview.zip');
 await updateCtx.checkRelease();assert.equal(notifications.length,1);
 assert.equal(updateCtx.compareTags('v4.0.3','v4.0.3-preview.1'),1);
 assert.equal(updateCtx.compareTags('v4.0.3','v4.0.3'),0);
 await updateCtx.scheduleChecks();assert.equal(alarms.updates.periodInMinutes,1440);
 prefs.dailyCheck=false;await updateCtx.scheduleChecks();assert.equal(alarms.updates,undefined);
 updateCtx.fetch=async()=>({ok:false,status:429});
 assert.equal((await updateCtx.checkRelease()).error,429);
 console.log('Passed release channel, version ordering, notification, schedule and rate limit tests.');
})().catch(err=>{console.error(err);process.exitCode=1});

vm.runInNewContext(['languages','shared','extras'].map(read).join('\n')+`
for (const lang of ftLanguages.filter(l=>l!=='ru')){
 ftLanguage(lang);
 for(const key of Object.keys(ui404.en))assert.equal(ftText(key),ui404[lang][key]);
}
const value=validateBackup({app:'FreshTube',version:1,data:{base:{},interfaceMode:'simple',hideHomeNumbers:true,settingPins:'cols,tools'}});
assert.equal(value.settingPins,'cols,tools');
assert.equal(value.hideHomeNumbers,true);
`,{assert,chrome:{i18n:{getUILanguage:()=> 'en-US'}}});
console.log('Passed new interface localization and settings backup checks.');




vm.runInNewContext(read('languages')+`
for(const lang of ftLanguages){
 ftLanguage(lang);
 for(const [key,translations] of Object.entries(ftStrings)){
  const value=lang==='ru'?key:packs[lang]?packs[lang][key]:translations[ftLanguages.indexOf(lang)];
  assert.ok(typeof value==='string'&&value.trim(),lang+' missing '+key);
  assert.ok(!value.includes('\\uFFFD'),lang+' corrupt '+key);
  assert.ok(ftText(key).trim(),lang+' empty '+key);
 }
}
`,{assert,chrome:ctx.chrome});
console.log('Full dictionary coverage: 20 interface languages.');

const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
assert.equal(manifest.version,'4.3.3');
assert.ok(!manifest.version_name||manifest.version_name===manifest.version,'stable manifest');
vm.runInNewContext(['languages','shared'].map(read).join('\n')+`
assert.equal(compareTags('v4.1.0','v4.1.0-preview.1'),1);
assert.equal(selectRelease([{tag_name:'v4.1.0'},{tag_name:'v4.2.0-preview.1',prerelease:true}],false).tag_name,'v4.1.0');
assert.equal(selectRelease([{tag_name:'v4.1.0'},{tag_name:'v4.2.0-preview.1',prerelease:true}],true).tag_name,'v4.2.0-preview.1');
`,{assert,chrome:ctx.chrome});


