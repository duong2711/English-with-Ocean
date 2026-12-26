(function(){
'use strict';
const defaults=[65,45,70], names=['Độ tương phản','Độ sáng nền','Độ rực màu'];
const themes=['cyber-night','galaxy-explorer'];
const clamp=n=>Math.max(0,Math.min(100,Math.round(n)));
function palette(theme,values){
 const [c,b,s]=values.map(clamp), h=theme==='galaxy-explorer'?258:210;
 const color=(hue,sat,l)=>'hsl('+hue+' '+sat+'% '+l+'%)';
 const page=10+b*.18, card=page+3+c*.15, sat=12+s*.48;
 return {page:color(h,sat*.55,page),card:color(h,sat,card),edge:color(h,sat*.65,32+c*.23),accent:color(h+8,35+s*.5,76),ink:'#ffffff'};
}
if(typeof module==='object'&&module.exports){module.exports={palette,clamp};return;}
const body=document.body, menu=document.getElementById('account-menu');
if(!body||!menu)return;
let key='', values=defaults.slice();
function identity(){
 for(const store of [localStorage,sessionStorage])try{
 const p=JSON.parse(store.getItem('sb-ywqbaksmmtvwbojcgsdd-auth-token')||'null');
 const session=p&&(p.currentSession||p.session||(Array.isArray(p)?p[0]:p));
 if(session&&session.user&&session.user.id)return session.user.id;
 }catch(_){}
 return '';
}
const button=document.createElement('button');button.type='button';button.className='account-menu-item';button.textContent='🎨 Tùy chỉnh giao diện';button.hidden=true;menu.insertBefore(button,document.getElementById('logout-btn'));
const dialog=document.createElement('dialog');dialog.className='ldd-theme-custom-dialog';
dialog.innerHTML='<form method="dialog"><button class="ldd-theme-custom-close" aria-label="Đóng">×</button></form><h2>Tùy chỉnh giao diện</h2><div class="ldd-theme-custom-preview"><strong data-preview-title></strong><div class="ldd-theme-custom-grid">'+['Từ vựng','Ngữ pháp','Luyện kỹ năng','Giải trí'].map(x=>'<div><strong>'+x+'</strong><small>Tiếp tục học</small></div>').join('')+'</div><div class="ldd-theme-custom-cta">Bắt đầu luyện</div></div><div data-sliders></div><button type="button" data-reset>Khôi phục mặc định</button>';
body.append(dialog);
const sliders=names.map((name,i)=>{const label=document.createElement('label');label.innerHTML='<span>'+name+' <output></output></span><input type="range" min="0" max="100" step="1">';dialog.querySelector('[data-sliders]').append(label);const input=label.querySelector('input');input.addEventListener('input',()=>{if(!key)return;values[i]=clamp(Number(input.value));save();render();});return {input,output:label.querySelector('output')};});
function save(){try{localStorage.setItem(key,JSON.stringify(values));}catch(_){}}
function render(){
 const theme=body.dataset.lddWebSkin,p=palette(theme,values);
 for(const [k,v] of Object.entries(p))body.style.setProperty('--ldd-custom-'+k,v);
 body.toggleAttribute('data-ldd-custom-dark',!!key&&values.some((v,i)=>v!==defaults[i]));
 dialog.querySelector('[data-preview-title]').textContent=theme==='galaxy-explorer'?'Galaxy Explorer':'Cyber Night';
 sliders.forEach((s,i)=>{s.input.value=values[i];s.output.textContent=values[i]+'%';});
}
function sync(){
 const theme=body.dataset.lddWebSkin,uid=identity(),banner=document.getElementById('impersonation-banner');
 const next=uid&&themes.includes(theme)&&!(banner&&banner.getClientRects().length)?'ldd-theme-custom:'+uid+':'+theme:'';
 button.hidden=!next;
 if(next===key)return;
 key=next;values=defaults.slice();
 if(key)try{const a=JSON.parse(localStorage.getItem(key));if(Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))values=a.map(clamp);}catch(_){}
 if(!key&&dialog.open)dialog.close();
 render();
}
button.addEventListener('click',()=>{sync();if(key&&!dialog.open)dialog.showModal();});
dialog.querySelector('[data-reset]').addEventListener('click',()=>{if(!key)return;values=defaults.slice();save();render();});
new MutationObserver(sync).observe(body,{attributes:true,attributeFilter:['data-ldd-web-skin','class']});
window.addEventListener('storage',sync);document.addEventListener('click',sync,true);
sync();
})();
