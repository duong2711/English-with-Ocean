"""Run the new V2 lessons offline or on local Nuxt. No learner recordings or network media."""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv('TEST_URL') or (Path(__file__).resolve().parents[1]/'dist/LDD-English-V2.html').as_uri()
with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=[
        '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    t = browser.new_page(viewport={'width':1350,'height':840})
    t.set_default_timeout(6000)
    errors = []
    t.on('pageerror', lambda e: errors.append(str(e)))
    t.route('**/*',lambda r: r.continue_() if r.request.url.startswith(('file:','http://127.0.0.1:','blob:')) else r.abort())
    def widths():
        for w in [320,360,390,430,560,640,720,768,820,980,981,1024,1121,1200,1280,1440,1920]:
            t.set_viewport_size({'width':w,'height':840})
            assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),(t.url,w)
            clipped=t.evaluate("""Array.from(document.querySelectorAll('.study button, .study h2, .study .page-pad')).filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.innerText.slice(0,40))""")
            assert not clipped,(t.url,w,clipped)
        t.set_viewport_size({'width':1350,'height':840})
    def click(label):
        t.locator('.study').get_by_text(label,exact=True).click()
    def visit(name):
        t.goto(base+'#/'+name)
        expect(t.locator('.chapter')).to_be_visible()
        if name!='giai-tri':
            expect(t.locator('.skill-cards button')).to_have_count(3)
        widths()
    def select(n):
        t.locator('.skill-cards button').nth(n).click()
        expect(t.locator('.chapter')).to_have_count(0)
        widths()
    for route,answers in [('luyen-nghe',['Three thirty','At the library','notebook.']),
                          ('luyen-doc',['weekly','At the school gate','Seeds']),
                          ('luyen-viet',['I usually walk to school','She is reading a book','We visited our grandmother yesterday','Could you help me?'])]:
        visit(route)
        select(0)
        if route=='luyen-nghe':
            click('Xem lời bài nghe')
            expect(t.locator('.passage')).to_contain_text('half past three')
        for i,answer in enumerate(answers):
            expect(t.locator('.skill-task button')).to_be_disabled()
            if t.locator('.gap-answer').count():
                t.locator('.gap-answer').fill(answer)
            else:
                t.locator('.skill-task label').filter(has_text=answer).click()
            click('Kiểm tra')
            expect(t.locator('.feedback.correct')).to_be_visible()
            click('Câu sau' if i+1<len(answers) else 'Xem kết quả')
        expect(t.locator('.skills-finish')).to_contain_text(f'Đúng {len(answers)} / {len(answers)}')
        widths()
        click('Các giai đoạn')
        expect(t.locator('.chapter')).to_be_visible()
    select(1)
    essay = 'I hope we can meet on Friday. ' * 9
    t.locator('.essay').fill('Hi')
    click('Rà soát')
    expect(t.locator('.self-review button')).to_be_disabled()
    t.locator('.essay').fill(essay)
    t.reload()
    select(1)
    expect(t.locator('.essay')).to_have_value(essay)
    click('Rà soát')
    for check in t.locator('.self-review input').all():
        check.check()
    click('Hoàn thành tự đánh giá')
    expect(t.locator('.skills-finish')).to_contain_text('63 từ')
    visit('luyen-noi')
    select(0)
    t.evaluate("""()=>{window.SpeechRecognition=class { start(){this.onresult({results:[[{transcript:document.querySelector('.read-step .sentence').textContent}]]})} abort(){} }}""")
    click('Bắt đầu đọc')
    click('Tiếp tục')
    click('Bỏ qua')
    click('Bỏ qua')
    expect(t.locator('.skills-finish')).to_contain_text('1 / 3')
    visit('giai-tri')
    doors=t.locator('.media-doors button')
    expect(doors).to_have_count(4)
    doors.nth(0).click()
    click('Lật thẻ ghi nhớ')
    tiles=t.locator('.memory button')
    expect(tiles.first).to_be_visible()
    widths()
    tiles.first.click()
    expect(tiles.first).to_have_attribute('aria-pressed','true')
    tiles.nth(1).click()
    expect(tiles.first).to_have_attribute('aria-pressed','false')
    click('Danh sách trò chơi')
    click('Giải trí')
    doors.nth(2).click()
    click('Khung sau')
    expect(t.locator('.reader')).to_contain_text('Khung 2')
    t.get_by_label('Chọn sách').select_option('grade12')
    expect(t.locator('.reader')).to_contain_text('Khung 1')
    widths()
    click('Giải trí')
    doors.nth(1).click()
    field=t.get_by_label('Từ trong lời thoại')
    expect(field).to_be_visible()
    widths()
    field.fill('leave')
    click('Kiểm tra')
    expect(t.locator('.media-lab')).to_contain_text('5 điểm thử')
    click('Câu sau')
    click('Gợi ý')
    expect(t.locator('.media-lab')).to_contain_text('Gợi ý · jacket')
    t.reload()
    doors.nth(1).click()
    expect(t.locator('.media-lab')).to_contain_text('5 điểm thử')
    if shutil.which('ffmpeg'):
        clip=Path(tmp)/'test.webm'
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=240x136:r=20:d=3','-c:v','libvpx','-threads','1',str(clip)],check=True)
        t.get_by_label('Video trên máy').set_input_files(clip)
        t.get_by_label('Phụ đề tiếng Anh').set_input_files({'name':'a.srt','mimeType':'text/plain','buffer':b'1\n00:00:00,000 --> 00:00:00,750\nThe notebook.\n\n2\n00:00:01,000 --> 00:00:02,400\nThe library.'})
        expect(t.locator('.line-list button')).to_have_count(2)
        t.wait_for_function('document.querySelector("video").readyState>=1')
        click('Phát lại')
        t.wait_for_function('()=>{const v=document.querySelector("video");return v.paused&&v.currentTime>=.75&&v.currentTime<1}')
        t.evaluate('document.querySelector("video").currentTime=1.3')
        expect(t.locator('.line-list button').last).to_have_attribute('aria-current','true')
        t.evaluate('document.activeElement.blur()')
        t.keyboard.press('Space')
        t.wait_for_function('!document.querySelector("video").paused')
        t.keyboard.press('Space')
        t.wait_for_function('document.querySelector("video").paused')
        click('Về mẫu')
        expect(t.locator('.media-lab')).to_contain_text('5 điểm thử')
    else:
        print('ffmpeg unavailable, skipped synthetic video')
    click('Giải trí')
    doors.nth(3).click()
    click('Ghi lời thoại')
    expect(t.get_by_text('Dừng ghi',exact=True)).to_be_visible()
    t.wait_for_timeout(550)
    click('Dừng ghi')
    expect(t.locator('.media-lab audio')).to_be_visible()
    widths()
    click('Câu sau')
    expect(t.locator('.media-lab audio')).to_have_count(0)
    assert not errors,errors
    browser.close()
    print('Skills, drafts, speaking, media and games passed at 17 widths')
