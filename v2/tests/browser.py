"""Run after npm run pack. Uses no live accounts, remote storage or analytics."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from playwright.sync_api import expect

dist=Path(__file__).resolve().parents[1]/'dist'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(('file:', 'http://127.0.0.1:')) else route.abort())
    page.set_default_timeout(3000)
    page.goto(os.getenv('TEST_URL') or (dist/'LDD-English-V2.html').as_uri())
    expect(page.locator('h1')).to_contain_text('Minh Anh')
    for w in [320,360,390,430,560,640,760,768,820,990,1024,1200,1240,1280,1366,1440,1920]:
        page.set_viewport_size({'width':w,'height':800})
        issues=page.evaluate("""()=>{
          const result=[]
          if(document.documentElement.scrollWidth>window.innerWidth)result.push('horizontal overflow')
          for (const b of document.querySelectorAll('.subject')) {
            if(!b.offsetWidth)continue
            if(b.scrollWidth>b.clientWidth+1)result.push(b.innerText)
            const bottom=b.querySelector('.description').getBoundingClientRect().bottom
            if(bottom>b.querySelector('svg').getBoundingClientRect().top+14)result.push(b.innerText+' overlap')
          }
          return result
        }""")
        if issues: print('layout',w,issues)
        assert not issues,w
    page.locator('.topics button').first.click()
    page.locator('.quick').click()
    form=page.locator('dialog form')
    expect(form.locator('.primary')).to_be_disabled()
    form.get_by_text('sit',exact=True).click()
    form.locator('.primary').click()
    expect(form).to_contain_text('Chưa đúng')
    form.get_by_text('Thử lại').click()
    form.get_by_text('seat',exact=True).click()
    form.locator('.primary').click()
    expect(form).to_contain_text('Chính xác')
    form.get_by_text('Hoàn thành').click()
    page.reload()
    expect(page.locator('.sound-grid button')).to_have_count(12)
    page.locator('.back').click()
    expect(page.locator('.plan .heading b')).to_have_text('1 / 4')
    page.set_viewport_size({'width':390,'height':844})
    page.locator('.dock').get_by_text('Menu').click()
    page.locator('dialog').get_by_text('Lộ trình').click()
    page.locator('dialog').get_by_text('IELTS').click()
    expect(form).to_contain_text('steady increase')
    page.keyboard.press('Escape')
    page.locator('.user').click()
    page.get_by_text('Dùng giao diện tối').click()
    page.keyboard.press('Escape')
    expect(page.locator('.dark')).to_have_count(1)
    page.locator('.dock').get_by_text('Ngữ pháp').click()
    page.locator('.quick').click()
    expect(form).to_contain_text('Mai')
    page.keyboard.press('Escape')
    print('Navigation, grading, persistence, theme and 17 widths passed')
    page.goto('about:blank')
    page.set_content("""
    <body class="ldd-authenticated">
     <span id="account-display-name">Lan</span><main id="inside">
      <div class="active" id="tab-trang-chu"><div class="ldd-study-streak-number">8</div>
       <button class="ldd-daily-mission" onclick="this.classList.add('is-done')"><strong>Đọc báo</strong><small>Bài 1</small></button>
      </div>
      <span id="vocab-test-folder-badge" style="display:none">1</span>
      <button class="main-tab-btn" data-main-target="tab-kiem-tra" onclick="document.querySelector('.active').classList.remove('active')">Kiểm tra</button>
      <button id="vocab-test-folder" onclick="this.textContent='Opened'">Vocab</button>
      <div class="ipa-chart"><div class="ipa-symbol needs-redo" data-symbol="i:"></div>
      <div class="ipa-symbol submitted" data-symbol="i"></div></div>
      <button class="main-tab-btn" data-main-target="tab-ngu-phap" onclick="document.querySelector('.active').classList.remove('active')">Ngữ pháp</button>
     </main>
    </body>""")
    page.add_script_tag(path=str(dist/'bridge.js'))
    home=page.locator('.notebook')
    expect(home.locator('h1')).to_contain_text('Lan')
    expect(home.locator('.count b')).to_have_text('8')
    expect(home.locator('.missions')).to_contain_text('Đọc báo')
    page.route('https://player.vimeo.com/**',lambda route:route.fulfill(content_type='text/html',body='<body></body>'))
    page.evaluate('''() => {
      window.lddPreviewReview = (key) => key==='i:' ? new Promise(resolve=>window.late=resolve)
        : Promise.resolve({state:'done',note:'Rất tốt <b>Lan</b>'})
    }''')
    home.locator('.topics').get_by_text('Phiên âm',exact=True).click()
    expect(home.locator('[data-ipa="iː"]')).to_have_attribute('data-state','redo')
    expect(home.locator('[data-ipa="ɪ"]')).to_have_attribute('data-state','pending')
    expect(home.locator('[data-ipa="uː"]')).not_to_have_attribute('data-state','done')
    page.evaluate("document.querySelector('.submitted').className='ipa-symbol graded-done'")
    expect(home.locator('[data-ipa="ɪ"]')).to_have_attribute('data-state','done')
    home.locator('[data-ipa="iː"]').click()
    expect(home.locator('.ipa-review')).to_contain_text('Đang tải')
    home.locator('.chart-back').click()
    home.locator('[data-ipa="ɪ"]').click()
    page.evaluate("window.late({state:'redo',note:'wrong sound'})")
    expect(home.locator('.ipa-review')).to_contain_text('Rất tốt <b>Lan</b>')
    expect(home.locator('.ipa-review b')).to_have_count(0)
    expect(home.locator('.ipa-review')).not_to_contain_text('Dữ liệu mẫu')
    home.locator('.page-heading .back').click()
    page.evaluate('''() => { window.lddPreviewWords={
      list:async()=>[{id:'account/1',en:'jacket',vi:'áo khoác',type:'N',score:85,learned:true}],
      frames:async(grade,id)=>grade===6&&id==='u1'?[{content_html:'An <b>apple</b>.',keywords:[{key:'apple',meaningVi:'quả táo'}],image_url:'https://example.test/panel.png'}]:[]
    }}''')
    home.locator('.topics').get_by_text('Từ vựng',exact=True).click()
    expect(home.locator('.saved-link')).to_be_visible()
    expect(home.locator('.test-badge')).to_have_count(0)
    page.evaluate("document.getElementById('vocab-test-folder-badge').style.display='inline-flex'")
    expect(home.locator('.test-badge')).to_have_text('1')
    home.get_by_text('Sách giáo khoa',exact=True).click()
    home.locator('.recall-start').click()
    home.get_by_text('Câu chuyện',exact=True).click()
    expect(home.locator('.comic img')).to_have_count(0)
    home.locator('.comic input').fill('APPLE')
    home.get_by_text('Mở khung truyện',exact=True).click()
    expect(home.get_by_text('Xem kết quả',exact=True)).to_be_visible()
    home.get_by_text('Xem kết quả',exact=True).click()
    expect(home.locator('.round-end h2')).to_have_text('Đạt')
    home.get_by_text('Chọn phần khác',exact=True).click()
    home.get_by_text('Về bộ từ',exact=True).click()
    home.locator('.saved-link').click()
    expect(home.locator('.shelf article')).to_contain_text('áo khoác')
    expect(home.locator('.shelf article')).to_contain_text('85%')
    home.locator('.pending-test button').click()
    expect(page.locator('#vocab-test-folder')).to_have_text('Opened')
    expect(home).to_have_count(0)
    page.evaluate("document.getElementById('tab-trang-chu').classList.add('active')")
    home.locator('.topics').get_by_text('Ngữ pháp',exact=True).click()
    expect(home.locator('.drill')).to_be_visible()
    home.locator('.quick').click()
    expect(home).to_have_count(0)
    page.evaluate("document.getElementById('tab-trang-chu').classList.add('active')")
    expect(home).to_have_count(1)
    page.evaluate("document.body.className=''")
    expect(home).to_have_count(0)
    assert not errors,errors
    print('Fixture for LDD host, tab handoff and sign-out passed')
    browser.close()
