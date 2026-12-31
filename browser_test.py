"""Offline headless Chromium smoke tests. Set CHROME_BIN to override google-chrome."""
from pathlib import Path
import tempfile, subprocess, os, re
root=Path(__file__).resolve().parent
def read(n):return (root/n).read_text('utf-8-sig')
stub="""<script>
window.onerror=(msg,url,line)=>document.title='ERROR '+msg+' '+line;
window.onunhandledrejection=e=>document.title='ERROR '+e.reason;
window.storageListeners=[];
const mock={language:'en',theme:'dark',base:{enabled:true,live:true,duplicates:true}};
window.chrome={storage:{local:{get:async keys=>structuredClone(keys===null||keys===undefined?mock:Object.fromEntries([].concat(keys).filter(k=>k in mock).map(k=>[k,mock[k]]))),getKeys:async()=>Object.keys(mock),set:async p=>Object.assign(mock,structuredClone(p)),remove:async keys=>{for(const k of [].concat(keys))delete mock[k]},getBytesInUse:async()=>3000},onChanged:{addListener(fn){storageListeners.push(fn)}}},i18n:{getUILanguage:()=>'en'},runtime:{getManifest:()=>({version:'4.3.4',version_name:'4.3.4'}),onMessage:{addListener(){}},sendMessage:async()=>true},tabs:{query:async()=>[{id:1}],sendMessage:async()=>({total:18,page:'home',counts:{'Просмотренные':12,Shorts:6},dark:true})}};
window.confirm=()=>true;
</script>"""
def run(name,html,budget=1000):
 with tempfile.TemporaryDirectory() as tmp:
  file=Path(tmp)/'demo.html';file.write_text(html,encoding='utf8')
  cmd=[os.getenv('CHROME_BIN','google-chrome'),'--headless','--disable-crashpad-for-testing','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--no-first-run','--virtual-time-budget='+str(budget),'--user-data-dir='+str(Path(tmp)/'profile'),'--window-size=700,840','--dump-dom',file.as_uri()]
  result=subprocess.run(cmd,capture_output=True,timeout=45)
  title=re.findall(r'<title>(.*?)</title>',result.stdout.decode('utf8','replace'),re.S)
  assert result.returncode==0 and title and title[0].endswith('PASS'),(name,title,result.stderr[-700:])
  print(name,title[0],flush=True)
feed='<!doctype html><meta charset="utf-8"><title>start</title><body>'+stub+'<script>Object.assign(mock,{fill:false,compact:false,unifiedSubs:false});</script><style>'+read('startup.css')+read('filter.css')+'</style><script>'+read('startup.js')+'</script>'+read('fixture.html.txt')+'<script>window.gateInitiallyHidden=getComputedStyle(document.querySelector("ytd-rich-item-renderer")).opacity==="0";</script>'
feed+=''.join('<script>'+read(n+'.js')+'</script>' for n in ['locale-content','shared','metadata','features','rules','feed-layout','card-rules','page-chrome','filter','watch-history'])
run('Feed',feed+'<script>setTimeout(()=>{if(document.title.startsWith("ERROR"))return;'+read('checks.txt')+'},350)</script>')
# Simulate delayed history storage in the unified feed. An unchecked card must
# occupy no cell, and the watched card must not flash when the batch resolves.
fixture=read('fixture.html.txt')
history_cards='<ytd-rich-grid-renderer><div id="contents">'+fixture+fixture.replace('abcdefghijk','bcdefghijkl')+fixture.replace('abcdefghijk','cdefghijklm')+'</div></ytd-rich-grid-renderer>'
history_setup="""<script>
Object.assign(mock,{remember:true,compact:true,unifiedSubs:true,'seen:bcdefghijkl':100});
let seenQueries=[];
const getHistory=chrome.storage.local.get;
chrome.storage.local.get=async keys=>{
 if(Array.isArray(keys)&&keys.some(k=>k.startsWith('seen:'))){
   seenQueries.push(keys);await new Promise(r=>setTimeout(r,300));
 }
 return getHistory(keys);
};
</script>"""
history_feed=feed.replace(fixture,history_cards).replace('<style>',history_setup+'<style>',1).replace('<script>'+read('filter.js')+'</script>','<script>pageOf=()=>"subs";</script><script>'+read('filter.js')+'</script>',1)
history_feed=history_feed.replace(read('startup.js'),read('startup.js').replace('location.pathname','"/feed/subscriptions"'),1)
history_probe="""<script>
let noHoles=false,indicatorVisible=false;
setTimeout(()=>{
 const nodes=[...document.querySelectorAll('ytd-rich-item-renderer')];
 noHoles=nodes.every(el=>el.offsetWidth===0)&&seenQueries.some(keys=>keys.includes('seen:bcdefghijkl')&&keys.includes('seen:cdefghijklm'));
},150);
setTimeout(()=>{indicatorVisible=document.documentElement.hasAttribute('data-ft-startup-progress')},260);
setTimeout(()=>{
 if(document.title.startsWith('ERROR'))return;
 const [a,b,c]=document.querySelectorAll('ytd-rich-item-renderer');
 document.title=noHoles&&indicatorVisible&&!document.documentElement.hasAttribute('data-ft-startup-progress')&&ftStartup.active&&a.offsetWidth>0&&c.offsetWidth>0&&b.offsetWidth===0&&b.hasAttribute('data-ft-hide')&&checked.get(c)==='cdefghijklm'&&getComputedStyle(a).opacity==='1'&&getComputedStyle(c).opacity==='1'?'History grid PASS':'History grid FAIL';
},850);
</script>"""
run('Startup history grid',history_feed+history_probe,1100)
ghost_feed=history_feed.replace('</div></ytd-rich-grid-renderer>','<ytd-continuation-item-renderer><ytd-ghost-grid-renderer style="display:block;width:100%;height:80px"></ytd-ghost-grid-renderer></ytd-continuation-item-renderer></div></ytd-rich-grid-renderer>',1)
ghost_probe="""<script>
let visibleDuringGhost=false;
setTimeout(()=>{
 visibleDuringGhost=document.documentElement.hasAttribute('data-ft-startup-progress');
 document.querySelector('ytd-continuation-item-renderer').remove();scan(true);
},850);
setTimeout(()=>{if(!document.title.startsWith('ERROR'))document.title=visibleDuringGhost&&!document.documentElement.hasAttribute('data-ft-startup-progress')?'Native skeleton PASS':'Native skeleton FAIL'},1000);
</script>"""
run('Native skeleton indicator',ghost_feed+ghost_probe,1200)
# Switching tabs must not reset history, reveal watched cards, or re-sort a
# completed unchanged feed. A genuine mutation while hidden still refreshes.
visibility_probe="""<script>
let simHidden=false,stable=false,backgroundOk=false;
Object.defineProperty(document,'hidden',{configurable:true,get:()=>simHidden});
setTimeout(()=>{
 ftStartup.release();
 clearTimeout(pending);pending=false;scan(true);
 const [a,b,c]=document.querySelectorAll('ytd-rich-item-renderer');
 const before={epoch:feedSortEpoch,entry:cache.get(a),watched:watched.get(b),checked:checked.get(c),order:c.style.getPropertyValue('--ft-chronology')};
 simHidden=true;document.dispatchEvent(new Event('visibilitychange'));
 simHidden=false;document.dispatchEvent(new Event('visibilitychange'));
 stable=before.watched==='bcdefghijkl'&&before.checked==='cdefghijklm'&&watched.get(b)===before.watched&&checked.get(c)===before.checked&&cache.get(a)===before.entry&&feedSortEpoch===before.epoch&&c.style.getPropertyValue('--ft-chronology')===before.order&&b.hasAttribute('data-ft-hide');
 simHidden=true;document.dispatchEvent(new Event('visibilitychange'));
 a.querySelector('a').textContent='Updated in background';
},850);
setTimeout(()=>{
 backgroundOk=hiddenFeedDirty;
 simHidden=false;document.dispatchEvent(new Event('visibilitychange'));
 const [a,b]=document.querySelectorAll('ytd-rich-item-renderer');
 if(!document.title.startsWith('ERROR'))document.title=stable&&backgroundOk&&cache.get(a)?.item.title==='Updated in background'&&b.hasAttribute('data-ft-hide')&&watched.get(b)==='bcdefghijkl'?'Tab switch PASS':'Tab switch FAIL';
},1000);
</script>"""
run('Tab switch preserves grid',history_feed+visibility_probe,1200)
popup_test="""
 const check=(v,name)=>{if(!v)throw Error(name)};
 check(get('keyboardShortcuts').checked===false,'shortcuts off by default');
 check(get('startupIndicator').value==='bar','initial indicator default');
 for(const mode of ['overlay','off','bar']){get('startupIndicator').value=mode;get('startupIndicator').dispatchEvent(new Event('input'));check(mock.startupIndicator===mode,'indicator mode saved '+mode);}
 data.startupIndicator=false;renderExtras();check(get('startupIndicator').value==='off','legacy false preserved');
 data.startupIndicator=true;renderExtras();check(get('startupIndicator').value==='bar','legacy true preserved');
 check(validateBackup({app:'FreshTube',version:1,data:{base:{},startupIndicator:false}}).startupIndicator==='off','legacy backup migration');
 check(get('antiFlicker').checked===true,'anti-flicker default');get('antiFlicker').click();check(mock.antiFlicker===false,'anti-flicker off saved');
 for(const k of ['priorityLive','priorityUpcoming','priorityPremiere']){check(get(k).checked===true,k+' default');get(k).click();check(mock[k]===false,k+' saved');}
 check(get('btnWhy').checked===true,'why button on by default');get('btnWhy').click();check(mock.btnWhy===false,'why button toggle saved');
 get('presetName').value='Six';data.cols=6;data.base.minViews=4000;
 await get('savePreset').onclick();check(JSON.parse(mock.filterPresets)[0].settings.cols===6,'saved');
 data.cols=4;data.base.minViews=0;mock.cols=4;mock.base.minViews=0;
 await get('presetRows').querySelector('button').onclick();
 check(data.cols===6&&data.base.minViews===4000,'profile applied');
 get('pauseFilter').value='views';await get('pauseFilterButton').onclick();
 check(effectiveOptions(data,'base').minViews===0&&optionsFor(data,'base').minViews===4000,'temporary pause');
 await get('pauseRows').querySelector('button').onclick();check(effectiveOptions(data,'base').minViews===4000,'resume');
 get('hideHomeNumbers').click();check(get('homeNumbers').hidden,'home customization');
 get('collectStatsQuick').click();check(document.querySelector('[data-tab="4"]').hidden&&mock.collectStats===false&&!get('collectStats').checked,'statistics disabled');
 check(get('collectStats').closest('details').contains(get('resourceMode')),'statistics switch accessible in Performance');
 get('collectStats').click();check(!document.querySelector('[data-tab="4"]').hidden&&mock.collectStats===true&&get('collectStatsQuick').checked,'statistics re-enabled from settings');
 get('collectStats').click();check(document.querySelector('[data-tab="4"]').hidden&&!get('collectStatsQuick').checked,'settings toggle synced');
 await get('reset').onclick();check(!!mock.resetSnapshot,'reset snapshot');
 await get('restoreReset').onclick();check(data.cols===6,'reset recovered');
 const migrated=normalizeStats({'ftDay:0':Array.from({length:26},(_,i)=>i),ftTotals:{all:Array(18).fill(1),days:{}}});
 check(migrated['ftDay:0'].length===27&&migrated['ftDay:0'][19]===18&&migrated.ftTotals.all.length===19,'stats migration');
 get('resourceMode').value='light';get('resourceMode').dispatchEvent(new Event('input'));
 check(mock.resourceMode==='light','resource mode saved');get('resourceMode').value='full';get('resourceMode').dispatchEvent(new Event('input'));
 get('filterAction').value='dim';get('filterAction').dispatchEvent(new Event('input'));check(mock.filterAction==='dim','filter action saved');
 get('ruleMode').value='custom';get('ruleMode').dispatchEvent(new Event('change'));check(!get('combinedRule').hidden,'combined rule fields');
 get('authorRule').value='@abc';get('channelMinTime').value='12';get('channelMaxViews').value='40000';await get('applyRule').onclick();
 check(mock.channelRules['@abc'].overrides.minTime===12&&mock.channelRules['@abc'].overrides.maxViews===40000,'combined rule saved');
 document.title='Popup tests PASS';
"""
popup=read('popup.html').replace('<meta charset','<base href="'+root.as_uri()+'/"><meta charset').replace('<body>','<body>'+stub)
popup=re.sub(r'<script src="([\w.]+)"></script>',lambda m:'<script>'+read(m[1])+'</script>',popup)
run('Popup',popup.replace('</body>','<script>setTimeout(async()=>{if(document.title.startsWith("ERROR"))return;'+popup_test+'},350)</script></body>'))


# Exercise the early gate without any subsequent filter script, including fail-open.
startup='<!doctype html><meta charset="utf-8"><title>start</title><body>'+stub+'<style>'+read('startup.css')+'</style>'
card='<ytd-rich-item-renderer style="display:block;width:100px;height:60px">card</ytd-rich-item-renderer><div id="movie_player">player</div>'
boot='<script>'+read('startup.js')+'</script>'+card
probe="""<script>const card=document.querySelector('ytd-rich-item-renderer');const before=getComputedStyle(card).opacity==='0'&&getComputedStyle(document.getElementById('movie_player')).opacity==='1'&&card.offsetWidth===100;setTimeout(()=>{document.title=before&&!document.documentElement.hasAttribute('data-ft-startup')&&getComputedStyle(card).opacity==='1'?'Timeout PASS':'Timeout FAIL'},3100)</script>"""
run('Startup timeout',startup+boot+probe,3400)
for name,options in [('disabled','{antiFlicker:false}'),('paused','{pauseUntil:Date.now()+60000}'),('power off','{power:false}')]:
 run('Startup '+name,startup+'<script>Object.assign(mock,'+options+');</script>'+boot+"""<script>setTimeout(()=>{document.title=!document.documentElement.hasAttribute('data-ft-startup')&&getComputedStyle(document.querySelector('ytd-rich-item-renderer')).opacity==='1'?'Disabled PASS':'Disabled FAIL'},100)</script>""")
run('Startup storage failure',startup+'<script>chrome.storage.local.get=async()=>{throw Error("Unavailable")}</script>'+boot+"""<script>setTimeout(()=>{document.title=!document.documentElement.hasAttribute('data-ft-startup')?'Failure PASS':'Failure FAIL'},100)</script>""")

# A delayed batch arriving after the original 3-second deadline must remain gated.
late_probe='''<script>
let late,passed=true;
setTimeout(()=>ftStartup.mark(document.querySelector('ytd-rich-item-renderer')),2200);
setTimeout(()=>{late=document.createElement('ytd-rich-item-renderer');late.textContent='late card';document.body.append(late);passed=ftStartup.active&&getComputedStyle(late).opacity==='0';ftStartup.mark(late);passed=passed&&getComputedStyle(late).opacity==='1'},3400);
setTimeout(()=>{document.title=passed&&!ftStartup.active&&getComputedStyle(late).opacity==='1'?'Late batch PASS':'Late batch FAIL'},6600);
</script>'''
run('Startup delayed batch',startup+boot+late_probe,7000)
hard_probe='''<script>const next=setInterval(()=>{let c=document.createElement('ytd-rich-item-renderer');document.body.append(c);ftStartup.mark(c)},750);setTimeout(()=>{clearInterval(next);document.title=!ftStartup.active?'Hard deadline PASS':'Hard deadline FAIL'},12300)</script>'''
run('Startup absolute deadline',startup+boot+hard_probe,12800)


# The progress line never appears for quick loads, disabled settings, or after
# the safety gate has been released. Feed route is mocked for file fixtures.
indicator_boot=boot.replace(read('startup.js'),read('startup.js').replace('location.pathname','"/feed/subscriptions"'),1)
indicator_probe="""<script>
let visible=false;
setTimeout(()=>{visible=document.documentElement.hasAttribute('data-ft-startup-progress')&&getComputedStyle(document.documentElement,'::after').pointerEvents==='none';ftStartup.loading(false)},250);
setTimeout(()=>{document.title=visible&&!document.documentElement.hasAttribute('data-ft-startup-progress')?'Indicator PASS':'Indicator FAIL'},400);
</script>"""
run('Startup indicator',startup+indicator_boot+indicator_probe)
for name,setup,action in [('disabled','mock.startupIndicator=false;',''),('quick load','','ftStartup.loading(false);'),('release','','ftStartup.release();')]:
 run('Indicator '+name,startup+'<script>'+setup+'</script>'+indicator_boot+'<script>'+action+"""setTimeout(()=>{document.title=!document.documentElement.hasAttribute('data-ft-startup-progress')?'No indicator PASS':'No indicator FAIL'},350)</script>""")

# Opaque screen mode covers the feed but leaves the masthead accessible.
overlay_setup='<script>mock.startupIndicator="overlay";mock.language="ru";</script>'
overlay_probe="""<script>
let overlayOk=false;
setTimeout(()=>{
 const el=document.getElementById('ft-startup-screen'),r=el?.getBoundingClientRect();
 overlayOk=!!el&&el.getAttribute('role')==='status'&&el.textContent.includes('FreshTube')&&getComputedStyle(el).pointerEvents==='auto'&&r.top>0&&r.width>=innerWidth-1&&r.bottom>=innerHeight-1&&!document.documentElement.hasAttribute('data-ft-startup-progress');
 ftStartup.loading(false);
},100);
setTimeout(()=>{if(document.getElementById('ft-startup-screen'))overlayOk=false;ftStartup.loading(true)},550);
setTimeout(()=>{document.title=overlayOk&&!document.getElementById('ft-startup-screen')?'Overlay PASS':'Overlay FAIL'},700);
</script>"""
run('Startup screen',startup+overlay_setup+indicator_boot+overlay_probe)
for name,action in [('release','ftStartup.release()'),('disabled','ftStartup.indicator("off")'),('navigation','document.dispatchEvent(new Event("yt-navigate-start"))')]:
 run('Screen '+name,startup+overlay_setup+indicator_boot+'<script>setTimeout(()=>{'+action+'},100);setTimeout(()=>{document.title=!document.getElementById("ft-startup-screen")?"Screen cleared PASS":"Screen cleared FAIL"},150)</script>')
run('Screen fail-open',startup+overlay_setup+indicator_boot+'<script>setTimeout(()=>{document.title=!document.getElementById("ft-startup-screen")&&!ftStartup.active?"Screen timeout PASS":"Screen timeout FAIL"},3150)</script>',3400)

run('Screen tab switch',startup+overlay_setup+indicator_boot+"""<script>
let simHidden=false;Object.defineProperty(document,'hidden',{configurable:true,get:()=>simHidden});
setTimeout(()=>{simHidden=true;document.dispatchEvent(new Event('visibilitychange'));simHidden=false;document.dispatchEvent(new Event('visibilitychange'));ftStartup.loading(true)},100);
setTimeout(()=>{document.title=!document.getElementById('ft-startup-screen')?'No screen on return PASS':'No screen on return FAIL'},500);
</script>""")
