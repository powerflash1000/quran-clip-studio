# اختبار قرّاء mp3quran.net جوه القايمة الأساسية: القص بالآية (ملف ثابت/متغيّر الجودة، ومن غير توقيت)، البحث، وبناء مشروع كامل.
# كل المواقع الخارجية متقلّدة، والتلاوة نغمات صناعية. التشغيل: python3 tests/mp3quran-reciters.py (محتاج playwright وnumpy وffmpeg وChrome)
import json,os,re,subprocess,tempfile,time,wave
import numpy as np
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));D=tempfile.mkdtemp()+'/'
seg=[(300,5.0),(400,2.5),(500,1.4),(600,2.6),(700,3.6)];sr=44100;out=[];tim=[];t=0
for i,(f,d) in enumerate(seg):
    n=int(d*sr);out+=[.4*np.sin(2*np.pi*f*np.arange(n)/sr),np.zeros(int(.6*sr))];tim.append((i,t,t+d));t+=d+.6
w=wave.open(D+'s.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((np.concatenate(out)*32767).astype('<i2').tobytes());w.close()
for a,o in ((['-b:a','128k','-write_xing','0'],'cbr'),(['-q:a','4'],'vbr')): subprocess.run(['ffmpeg','-y','-loglevel','error','-i',D+'s.wav',*a,D+o+'.mp3'],check=True)
cbr=open(D+'cbr.mp3','rb').read();vbr=open(D+'vbr.mp3','rb').read()
allS=','.join(map(str,range(1,115)))
def mo(i,s,l=allS,n='حفص عن عاصم - مرتل'): return dict(id=i,name=n,server=f'https://cdn.mp3quran.net/{s}/',surah_total=114,surah_list=l)
RC={'reciters':[dict(id=1,name='إسلام صبحي',moshaf=[mo(901,'cbr'),mo(905,'cbr',n='حفص عن عاصم - المصحف المجود')]),dict(id=2,name='قارئ متغير',moshaf=[mo(902,'vbr')]),dict(id=3,name='قارئ بلا توقيت',moshaf=[mo(903,'cbr')]),dict(id=4,name='قارئ ورش',moshaf=[mo(904,'cbr','1,2,3','ورش عن نافع - مرتل')])]}
log=[];errs=[]
def h(route):
    r=route.request;u=r.url;H={'access-control-allow-origin':'*','access-control-expose-headers':'content-range'}
    if 'localhost' in u or u.startswith(('blob:','data:')): return route.continue_()
    if 'mp3quran.net/api' in u:
        if '/reciters' in u: j=RC
        elif '/reads' in u: j=[dict(id=i) for i in (901,902,904,905)]
        elif 'surah=112' in u: j=[dict(ayah=a,start_time=int(s*1000),end_time=int(e*1000)) for a,s,e in tim]
        else: j=[]
        return route.fulfill(status=200,headers=H,content_type='application/json',body=json.dumps(j))
    if 'cdn.mp3quran.net' in u:
        if r.method=='OPTIONS': return route.fulfill(status=204,headers={**H,'access-control-allow-headers':'range'})
        b=vbr if '/vbr/' in u else cbr;g=r.headers.get('range')
        if g:
            a,z=map(int,re.match(r'bytes=(\d+)-(\d+)',g).groups());p=b[a:z+1];log.append((u[-12:],len(p)))
            return route.fulfill(status=206,headers={**H,'content-range':f'bytes {a}-{a+len(p)-1}/{len(b)}'},content_type='audio/mpeg',body=p)
        log.append((u[-12:],'full'));return route.fulfill(status=200,headers=H,content_type='audio/mpeg',body=b)
    return route.abort()
JS='''async id=>{const A=await import('./js/audio.js');const o=[];for(const a of [0,1,2,3,4]){try{const b=await A.loadAudio([`mp3q:${id}/112/${a}`]);const d=b.getChannelData(0),sr=b.sampleRate;let z=0,f=0,l=0;for(let i=1;i<d.length;i++){if(d[i-1]<0&&d[i]>=0)z++;if(Math.abs(d[i])>.05){if(!f)f=i;l=i}}o.push([a,+b.duration.toFixed(2),Math.round(z/((l-f)/sr)),+(f/sr).toFixed(3),+(l/sr).toFixed(3)])}catch(e){o.push([a,e.message])}}return o}'''
srv=subprocess.Popen(['python3','-m','http.server','8975'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--no-proxy-server','--autoplay-policy=no-user-gesture-required']);c=b.new_context(viewport=dict(width=1300,height=1000));c.route('**/*',h);g=c.new_page()
    g.on('pageerror',lambda e:errs.append(str(e)));g.goto('http://localhost:8975/index.html');g.wait_for_timeout(3500)
    print('opts',g.eval_on_selector('#reciter',"s=>[s.options.length,[...s.querySelectorAll('optgroup')].map(o=>o.label+': '+[...o.children].map(x=>x.textContent).join(' | '))]"))
    for i in (901,902,903,904): print(i,g.evaluate(JS,i))
    print(log)
    g.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    g.click('[data-next=audio]') if g.is_visible('[data-next=audio]') else None
    g.fill('#reciter-q','اسلام');print('search',g.eval_on_selector('#reciter',"s=>[...s.options].map(x=>x.textContent)"))
    g.select_option('#reciter','mq:901');g.wait_for_timeout(300);print('note',g.inner_text('#reciter-note'),'|',g.input_value('#reciter'))
    g.locator('#reciter').locator('xpath=ancestor::div[contains(@class,"card")][1]').screenshot(path=D+'ui.png')
    g.click('#test-reciter');g.wait_for_timeout(1200);print('status',g.inner_text('#status') if g.query_selector('#status') else '')
    # مشروع كامل: الإخلاص بالبسملة
    r=g.evaluate("""async()=>{const q=window.__qcs,b=q.state.blocks.find(x=>x.type==='quran');Object.assign(b,{surah:112,from:1,to:4,basmala:true});delete b.rec;delete b.part;q.state.blocks=[b];q.renderBlocks();q.state.style.wordMode='reveal';const s=await q.buildSegments(true);return s.filter(x=>x.audio).map(x=>[x.kind,x.a||0,+x.audio.duration.toFixed(2),x.wordTimes?.length,x.footer])}""")
    print('build',r);assert [x[1] for x in r]==[0,1,2,3,4]
    g.evaluate("window.scrollTo(0,0)");g.click('#reciter-fix');g.wait_for_timeout(800)
    print('fix',g.evaluate("[document.querySelector('#dlg-mp3q').open,document.querySelector('#mq-list').selectedOptions[0]?.textContent]"));g.click('#mq-close')
    # إعادة فتح
    g.wait_for_timeout(500);g.reload();g.wait_for_timeout(2500);print('after reload',g.input_value('#reciter'))
    g.goto('http://localhost:8975/recstudio.html');g.wait_for_timeout(1500);print('studio',g.eval_on_selector('#rs-reciter','s=>[s.options.length,s.value]') if g.query_selector('#rs-reciter') else None)
    print('ERR',errs);assert not errs;b.close()
finally: srv.kill()
