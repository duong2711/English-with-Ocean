const {chromium} = require('playwright');
const fs = require('fs');
const assert = require('assert');
(async () => {
 const browser = await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),headless:true,args:['--no-sandbox']});
 const html=fs.readFileSync(__dirname+'/index.html','utf8');
 const nav=html.match(/<nav class="header-tabs"[\s\S]*?<\/nav>/)[0];
 for(const width of [320,390,768]) {
  const page=await browser.newPage({viewport:{width,height:800}});
  await page.setContent('<body class="ldd-authenticated"><header id="site-header">'+nav+'</header><div id="tab-trang-chu" class="main-tab-content active"></div>'+['phien-am','tu-vung','ngu-phap','mat-goc','thi-thcs','thi-thpt','di-lam','ielts','luyen-nghe','luyen-noi','luyen-doc','luyen-viet','kiem-tra','giai-tri','cua-hang'].map(x=>'<div class="main-tab-content" id="tab-'+x+'"></div>').join(''));
  await page.addStyleTag({content:':root{--surface:white;--text:#222;--border:#ddd;--header-h:60px;--banner-h:0px} .header-tabs{display:flex} .header-tab-dropdown-menu{display:none} .header-tab-dropdown-menu.open{display:flex;position:fixed} .header-tab-dropdown{display:flex} #site-header{position:fixed;top:0;width:100%} '+fs.readFileSync(__dirname+'/ldd-mobile-navigation.css','utf8')});
  await page.evaluate(()=>{
   const nav=document.querySelector('nav');
   const home=document.createElement('button');home.id='ldd-home-main-tab';home.className='main-tab-btn';home.dataset.mainTarget='tab-trang-chu';home.textContent='Trang chủ';nav.prepend(home);
   document.querySelectorAll('.main-tab-btn').forEach(b=>b.onclick=()=>{document.querySelectorAll('.main-tab-content').forEach(p=>p.classList.toggle('active',p.id===b.dataset.mainTarget));});
   nav.querySelectorAll('.header-tab-dropdown').forEach(g=>{const m=g.querySelector('.header-tab-dropdown-menu');g._dropdownMenuEl=m;document.body.append(m);g.querySelector('button').onclick=()=>{g.classList.toggle('open');m.classList.toggle('open')};});
  });
  await page.addScriptTag({path:__dirname+'/ldd-mobile-navigation.js'});
  if(width<768){
   for(const target of ['tab-kiem-tra','tab-giai-tri','tab-cua-hang','tab-ielts']){
    if(target!=='tab-kiem-tra') await page.locator('#ldd-mobile-more').click();
    await page.locator(target==='tab-kiem-tra'?'#header-tabs-nav [data-main-target="tab-kiem-tra"]':'#ldd-mobile-more-menu [data-mobile-target="'+target+'"]').click();
    assert(await page.locator('#'+target).evaluate(e=>e.classList.contains('active')));
   }
   await page.locator('#ldd-mobile-more').click();await page.keyboard.press('Escape');
   assert(await page.locator('#ldd-mobile-more').evaluate(e=>e===document.activeElement));
   const boxes=await page.locator('#header-tabs-nav').boundingBox();assert(boxes.y>700);
  } else assert(!(await page.locator('#ldd-mobile-more').isVisible()));
  console.log(width,'passed');await page.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
