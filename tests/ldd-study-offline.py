"""Run with Python Playwright and Chromium. No account, service or external assets needed."""
from pathlib import Path
from os import environ
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
def source(name, start=None, end=None):
    data = (root / ('ldd-' + name + '.js')).read_text()
    a = data.index(start) if start else 0
    return data[a:data.index(end,a) if end else None]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=environ.get('CHROMIUM_PATH'))
    page = browser.new_page(viewport={'width':360,'height':740})
    network, errors = [], []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.route('**/*', lambda route: (network.append(route.request.url),route.abort()))
    page.set_content("""<body class="ldd-teacher-compact-mode">
        <div id="tab-trang-chu" class="active"><div class="ldd-home-intro"></div><div class="ldd-study-companion"></div></div>
        <div id="hub"></div><div id="tab-giai-tri"><div class="ldd-film-stage ldd-film-stage--with-transcript">
        <div class="ldd-film-screen"></div><section class="ldd-film-caption-panel"><p class="ldd-film-caption-state"></p></section></div></div></body>""")
    for css in ['skill-roadmap','film-cloze','teacher-compact','mascot-oci','ui-today','owl-friend']:
        page.add_style_tag(path=str(root/('ldd-'+css+'.css')))
    page.add_script_tag(content=source('skill-roadmap','const AUDIENCES','const SKILLS')+
        source('skill-roadmap','const miniLessons','function renderHub'))
    page.evaluate("""() => {
        for(const skill of ['speaking','writing','reading','listening']){
            hub.innerHTML='<div class="ldd-listening-track-picker"></div>';
            addMiniLesson(hub,skill,'foundation');
            const box=hub.querySelector('details');
            box.open=true;
            const select=box.querySelector('select');
            if(select.options.length!==6) throw Error('Missing track');
            for (const a of AUDIENCES){
                select.value=a.id;select.onchange();
                if(skill==='reading'||skill==='listening'){
                    box.querySelectorAll('button[lang=en]')[miniLessons[a.id][3]].click();
                    if(!box.textContent.includes('Chính xác')) throw Error(a.id);
                } else if(!box.querySelector('details p')) throw Error(skill);
            }
        }
    }""")
    page.add_script_tag(content="let dock;"+source('ui-upgrade','function ensureDock','function compactButton'))
    page.evaluate("""() => {
        const dock = ensureDock();
        for(const name of ['Tài khoản','Hạn mức','Báo cáo']) {
            const b=document.createElement('button'); b.textContent=name;dock.append(b);
        }
    }""")
    page.locator('.ldd-dock-toggle').click()
    assert page.locator('#ldd-teacher-tools-dock button:visible').count()==4
    page.add_script_tag(path=str(root/'ldd-companions.js'))
    page.add_script_tag(content=source('ui-today','let owlInstance','let lastCompanionMilestone'))
    page.evaluate("document.querySelector('.ldd-study-companion').innerHTML=companionSvg()")
    page.add_script_tag(path=str(root/'ldd-mascot-oci.js'))
    page.add_script_tag(path=str(root/'ldd-owl-friend.js'))
    page.add_script_tag(path=str(root/'ldd-film-timing.js'))
    page.evaluate("""() => {
        window.supabase={createClient:()=>({from:()=>({select:()=>({eq:async()=>({data:[]})})})})};
    }""")
    page.add_script_tag(content=source('film-cloze').replace('window.LDDFilmCloze = {','window.LDDFilmCloze = {filmBookmark, renderCaptionExercise,'))
    page.evaluate("""async () => {
        const lesson={id:1,video_url:'local.mp4',segments:[
            {start:0,end:2,text:'We {read}.'},{start:8,end:11,text:'We {play}.'}]};
        const {filmBookmark,renderCaptionExercise}=LDDFilmCloze;
        const player={t:9,getTime(){return this.t},getDuration:()=>100,seek(t){this.t=t},
            play(){this.playing=true},pause(){this.playing=false},isPlaying(){return this.playing}};
        window.testPlayer=player;
        const now=Date.now;
        filmBookmark('u',lesson,false).save(player);
        Date.now=()=>now()+299000;
        const pos=filmBookmark('u',lesson,false).time;
        if(pos!==9 || filmBookmark('other',lesson,false).time || filmBookmark('u',lesson,true).time) throw Error('resume isolation');
        Date.now=()=>now()+301000;
        if(filmBookmark('u',lesson,false).time) throw Error('expiry');
        Date.now=now;
        player.t=0;
        await renderCaptionExercise(lesson,document.querySelector('.ldd-film-caption-panel'),player,0,false,pos);
        if(player.t!==9) throw Error('wrong seek');
    }""")
    page.wait_for_timeout(280)
    assert page.evaluate('testPlayer.playing')
    page.locator('.ldd-film-one-line').dispatch_event('click')
    assert page.locator('.ldd-film-caption-item:visible').count()==1
    page.evaluate('testPlayer.t=9.7')
    page.wait_for_timeout(180)
    page.evaluate('testPlayer.t=10.4')
    page.wait_for_timeout(180)
    page.evaluate('testPlayer.t=11')
    page.wait_for_timeout(230)
    assert not page.evaluate('testPlayer.playing')
    for width in [320,360,390,768,1024,1440,1920]:
        page.set_viewport_size({'width':width,'height':800})
        assert page.evaluate("""() => {
            const dock=document.querySelector('#ldd-teacher-tools-dock');
            const r=dock.getBoundingClientRect();
            return r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
                [...document.querySelectorAll('.ldd-mini,.ldd-film-caption-progress-row,#ldd-teacher-tools-dock')]
                 .every(node=>node.scrollWidth<=node.clientWidth+1)
        }"""), width
    page.keyboard.press('Escape')
    page.locator('.ldd-dock-toggle').focus()
    page.keyboard.press('Escape')
    assert page.locator('#ldd-teacher-tools-dock button:visible').count()==1
    assert page.locator('#tab-trang-chu .ldd-companion-owl[role=button]').count()==2
    page.evaluate('LDDFilmCloze.close()')
    assert not network and not errors,(network,errors)
    browser.close()
    print('PASS: 24 activities, film seek/stop/expiry, teacher dock, companions, 7 widths, no network')
