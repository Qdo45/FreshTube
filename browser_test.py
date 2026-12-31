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
window.chrome={storage:{local:{get:async keys=>structuredClone(keys===null||keys===undefined?mock:Object.fromEntries([].concat(keys).filter(k=>k in mock).map(k=>[k,mock[k]]))),getKeys:async()=>Object.keys(mock),set:async p=>Object.assign(mock,structuredClone(p)),remove:async keys=>{for(const k of [].concat(keys))delete mock[k]},getBytesInUse:async()=>3000},onChanged:{addListener(fn){storageListeners.push(fn)}}},i18n:{getUILanguage:()=>'en'},runtime:{getManifest:()=>({version:'4.3.2',version_name:'4.3.2'}),onMessage:{addListener(){}},sendMessage:async()=>true},tabs:{query:async()=>[{id:1}],sendMessage:async()=>({total:18,page:'home',counts:{'Просмотренные':12,Shorts:6},dark:true})}};
window.confirm=()=>true;
</script>"""
def run(name,html):
 with tempfile.TemporaryDirectory() as tmp:
  file=Path(tmp)/'demo.html';file.write_text(html,encoding='utf8')
  cmd=[os.getenv('CHROME_BIN','google-chrome'),'--headless','--disable-crashpad-for-testing','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--no-first-run','--virtual-time-budget=1000','--user-data-dir='+str(Path(tmp)/'profile'),'--window-size=700,840','--dump-dom',file.as_uri()]
  result=subprocess.run(cmd,capture_output=True,timeout=45)
  title=re.findall(r'<title>(.*?)</title>',result.stdout.decode('utf8','replace'),re.S)
  assert result.returncode==0 and title and title[0].endswith('PASS'),(name,title,result.stderr[-700:])
  print(name,title[0],flush=True)
feed='<!doctype html><meta charset="utf-8"><title>start</title><body>'+stub+'<script>Object.assign(mock,{fill:false,compact:false,unifiedSubs:false});</script><style>'+read('filter.css')+'</style>'+read('fixture.html.txt')
feed+=''.join('<script>'+read(n+'.js')+'</script>' for n in ['locale-content','shared','metadata','features','rules','feed-layout','card-rules','page-chrome','filter','watch-history'])
run('Feed',feed+'<script>setTimeout(()=>{if(document.title.startsWith("ERROR"))return;'+read('checks.txt')+'},350)</script>')
popup_test="""
 const check=(v,name)=>{if(!v)throw Error(name)};
 check(get('keyboardShortcuts').checked===false,'shortcuts off by default');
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
 get('collectStats').click();check(document.querySelector('[data-tab="4"]').hidden,'statistics disabled');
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

