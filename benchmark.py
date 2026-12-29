"""Synthetic CPU-time/heap proxy benchmark. Does not measure real YouTube or process RSS."""
from pathlib import Path
import os,subprocess,tempfile,re,json,html,statistics
root=Path(__file__).resolve().parent
stub=(root/'browser_test.py').read_text('utf8').split('stub="""',1)[1].split('"""',1)[0]
script='''<script>
Object.assign(mock,{fill:false,compact:false,unifiedSubs:false,collectStats:false,remember:false});
const host=document.createElement('main');document.body.append(host);
function replaceCards(round){host.innerHTML=Array.from({length:1000},(_,i)=>'<ytd-video-renderer><a href="https://www.youtube.com/watch?v='+String(round*1000+i).padStart(11,'0')+'"></a><span id="video-title">test '+i+'</span><span id="time-status">'+(i%2?'3:00':'10:00')+'</span></ytd-video-renderer>').join('');}
replaceCards(0);
</script>'''
bench='''<script>window.addEventListener('load',()=>{if(document.title.startsWith('ERROR'))return;
data.base.minTime=5;invalidate();scan(true);const samples=[],replace=[],heap=[];
for(let r=0;r<12;r++){
 let t=performance.now();scan(true);samples.push(performance.now()-t);
 t=performance.now();replaceCards(r+1);invalidate();scan(true);replace.push(performance.now()-t);
 if(document.querySelectorAll('[data-ft-hide]').length!==500)throw Error('wrong count');
 if(typeof gc==='function')gc();heap.push(performance.memory?.usedJSHeapSize??null);
}
data.power=false;scan(true);if(document.querySelectorAll('[data-ft-hide]').length)throw Error('restore failed');
document.title=JSON.stringify({samples,replace,heap});})</script>'''
for path in [*( [Path(os.environ['FRESHTUBE_BASELINE'])] if os.environ.get('FRESHTUBE_BASELINE') else [] ),root]:
 for iteration in range(1):
  source='<!doctype html><meta charset="utf-8"><title>start</title><body>'+stub+script+''.join('<script>'+(path/n).read_text('utf-8-sig')+'</script>' for n in json.loads((path/'manifest.json').read_text('utf-8-sig'))['content_scripts'][0]['js'])+bench
  with tempfile.TemporaryDirectory() as tmp:
   f=Path(tmp)/'fixture.html';f.write_text(source,'utf8')
   args=[os.environ['CHROME_BIN'],'--headless','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--no-first-run','--js-flags=--expose-gc','--enable-precise-memory-info','--user-data-dir='+str(Path(tmp)/'profile'),'--window-size=1280,800','--dump-dom',f.as_uri()]
   p=subprocess.run(args,capture_output=True,timeout=120)
   title=html.unescape(re.search(r'<title>(.*?)</title>',p.stdout.decode('utf8','replace'),re.S)[1]);d=json.loads(title)
   print(path.name,iteration+1,json.dumps({'repeat_ms':round(statistics.median(d['samples']),2),'replace_ms':round(statistics.median(d['replace']),2),'heap_start':d['heap'][0],'heap_end':d['heap'][-1],'heap_max':max(d['heap'])}),flush=True)


