const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const state={base:{enabled:true,threshold:90},cols:6,remember:true,resume:true};
let writeCount=0;
const local={get:async keys=>structuredClone(keys===null?state:Object.fromEntries([].concat(keys).filter(k=>Object.hasOwn(state,k)).map(k=>[k,state[k]]))),getKeys:async()=>Object.keys(state),set:async p=>{writeCount++;Object.assign(state,structuredClone(p))},remove:async keys=>{for(const k of [].concat(keys))delete state[k]}};
const listeners=[],events={addListener(){}};
const chrome={i18n:{getUILanguage:()=> 'en'},runtime:{onMessage:{addListener:fn=>listeners.push(fn)},onInstalled:events,onStartup:events,getURL:s=>'chrome-extension://test/'+s},alarms:{onAlarm:events},storage:{local,onChanged:events},action:{}};
const ctx=vm.createContext({assert,console,structuredClone,chrome,state,process,setTimeout,clearTimeout,fetch:async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(url.split('/').slice(-2).join('/'),'utf8'))}),Date});
ctx.importScripts=(...names)=>names.forEach(n=>vm.runInContext(fs.readFileSync(n,'utf8'),ctx));
vm.runInContext(fs.readFileSync('worker.js','utf8'),ctx);
function msg(m,url='https://www.youtube.com/watch?v=abcdefghijk'){
 return new Promise((resolve,reject)=>{let handled=false;for(const listener of listeners){if(listener(m,{url},resolve)===true)handled=true}if(!handled)reject(Error('message not handled: '+m.type))})
}
async function suite(){
 const today=new Date(),at=(h,m)=>new Date(2026,1,1,h,m);
 const s=JSON.stringify([{name:'Night',start:'23:00',end:'06:00'}]);
 assert.equal(scheduledProfile(s,at(23,0)).name,'Night');assert.equal(scheduledProfile(s,at(5,59)).name,'Night');assert.equal(scheduledProfile(s,at(6,0)),null);
 assert.equal(validSchedule('[{"name":"bad","start":"24:00","end":"00:00"}]'),false);
 const p={name:'Test',settings:{base:{threshold:50},cols:4,resourceMode:'light',filterAction:'dim',adaptiveGrid:true}};
 assert.ok(validPresets(JSON.stringify([p])));
 assert.ok(!validPresets(JSON.stringify([{...p,settings:{...p.settings,resourceMode:'Invalid'}}])));
 assert.ok(validChannelRule({mode:'custom',until:0,overrides:{minTime:0,maxViews:100},allowWatched:true}));
 assert.equal(combinedChannelOptions({enabled:true,minTime:15},{mode:'custom',until:0,overrides:{minTime:0},allowWatched:true}).enabled,false);
 state.filterPresets=JSON.stringify([p]);
 const mm=today.getHours()*60+today.getMinutes(),fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 state.profileSchedule=JSON.stringify([{name:'Test',start:fmt(mm),end:fmt((mm+5)%1440)}]);
 await reconcileSchedule();assert.equal(state.cols,4);assert.equal(state.resourceMode,'light');assert.equal(state.base.threshold,50);
 state.cols=7;state.profileSchedule='[]';await reconcileSchedule();assert.equal(state.cols,7);assert.equal(state.base.threshold,90);assert.equal(state.resourceMode,undefined);
 console.log('Passed schedule, midnight boundary, restore, channel rules and mode validation.');
}
(async()=>{
 await vm.runInContext('('+suite.toString()+')()',ctx);
 const id='abcdefghijk';const writesBefore=writeCount;
 await Promise.all([msg({type:'ft-progress',id,percent:90,at:100,handle:'@foo'}),msg({type:'ft-progress',id,percent:30,at:200,handle:'@bar'})]);
 assert.equal(writeCount-writesBefore,1,'history coalesced into one write');assert.equal(state['seen:'+id],90);assert.equal(state['date:'+id],100);assert.equal(state.knownChannels.length,2);
 await Promise.all([msg({type:'ft-resume',id,resume:{at:200,seconds:40,percent:10,title:'new'}}),msg({type:'ft-resume',id,resume:{at:100,seconds:50,percent:20,title:'old'}})]);
 assert.equal(state['resume:'+id].title,'new');
 await Promise.all(Array.from({length:12},()=>msg({type:'ft-exposure',id})));assert.equal(state['exposure:'+id].count,12);
 state.remember=false;assert.equal(await msg({type:'ft-progress',id,percent:100,at:300}),false);
 for(const name of fs.readdirSync('locales')){const language=name.replace('.json',''),pack=await msg({type:'ft-locale',language});assert.ok(pack['Просмотренные']);assert.ok(pack['Пауза только этой вкладки'])}
 console.log('Passed parallel history, resume, impressions, privacy and 20 locale message tests.');
})().catch(err=>{console.error(err);process.exitCode=1});



function transferTest(){
 const out=settingsTransferSnapshot({base:{enabled:true},resourceMode:'light',filterAction:'dim',adaptiveGrid:true,priorityLive:false,priorityUpcoming:true,priorityPremiere:false,favorites:'@abc','seen:abcdefghijk':99,'later:abcdefghijk':{title:'secret'},ftTotals:{all:[]},ftScheduleState:{before:{}}});
 assert.equal(out.data.resourceMode,'light');assert.equal(out.data.favorites,'@abc');assert.ok(!Object.hasOwn(out.data,'seen:abcdefghijk'));assert.ok(!Object.hasOwn(out.data,'later:abcdefghijk'));assert.ok(!Object.hasOwn(out.data,'ftTotals'));assert.ok(!Object.hasOwn(out.data,'ftScheduleState'));
 assert.equal(validateSettingsTransfer(out).filterAction,'dim');assert.equal(validateSettingsTransfer(out).priorityLive,false);assert.equal(validateSettingsTransfer(out).priorityUpcoming,true);assert.equal(validateSettingsTransfer(out).priorityPremiere,false);assert.equal(profileSnapshot({}).priorityLive,true);assert.equal(profileSnapshot({priorityLive:false}).priorityLive,false);assert.ok(validPresets(JSON.stringify([{name:'Priority',settings:profileSnapshot({priorityLive:false})}])));
 assert.throws(()=>validateSettingsTransfer({...out,data:{...out.data,'seen:abcdefghijk':99}}));
 console.log('Passed settings-only transfer, history exclusion and import validation.');
}
const settingsContext=vm.createContext({assert,console,structuredClone,chrome:{i18n:{getUILanguage:()=> 'en'}}});
for(const n of ['languages.js','shared.js','extras.js','advanced43.js'])vm.runInContext(fs.readFileSync(n,'utf8'),settingsContext);
vm.runInContext('('+transferTest.toString()+')()',settingsContext);
