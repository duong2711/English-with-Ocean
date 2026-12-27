/* Oci V5: local texture rig; no API or external dependencies. */
(function(){
'use strict';
if(window.LDDOciV5&&window.LDDOciV5.version==='actions3')return;
const base=new URL('.',document.currentScript.src);
const load=name=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=new URL(name+'?v=20261227-oci-actions3',base).href;});
let textures;function getTextures(){return textures||(textures=Promise.all(['oci.webp','weight.png','blink.webp','mouth.webp'].map(load)));}
const clamp=(v,a=-1,b=1)=>Math.max(a,Math.min(b,v));
// Each action has its own timing, body curve and face, not a shared hop.
const ACTIONS=Object.freeze({
 hello:{ms:1150,symbol:'♥'}, pat:{ms:1250,symbol:'♥'}, giggle:{ms:1400,symbol:'♪'},
 nod:{ms:950,symbol:''}, tilt:{ms:1250,symbol:'?'}, hop:{ms:1000,symbol:'✦'},
 bow:{ms:1150,symbol:''}, heart:{ms:1500,symbol:'♡'}, peek:{ms:1500,symbol:''},
 stretch:{ms:1550,symbol:''}, surprise:{ms:1000,symbol:'!'}, encourage:{ms:1600,symbol:'✧'},
 proud:{ms:1400,symbol:'✦'}, celebrate:{ms:2000,symbol:'✦'}, wake:{ms:1200,symbol:''}
});
function milestoneAction(level){return ['idle','nod','proud','hop','celebrate'][level]||'idle';}
function sampleMotion(name,p){
 p=clamp(p,0,1);
 const a=Math.sin(Math.PI*p),b=Math.sin(2*Math.PI*p),c=Math.sin(4*Math.PI*p),d=Math.sin(6*Math.PI*p);
 const q={dx:0,dy:0,rot:0,sx:1,sy:1,blink:0,mouth:-1,gazeX:null,gazeY:null};
 if(p===0||p===1)return q;
 switch(name){
 case 'hello':q.rot=5*b*a;q.dy=-2.5*a;q.mouth=0;break;
 case 'pat':q.dy=2*a;q.sx+=.055*a;q.sy-=.055*a;q.blink=.85*a;q.mouth=0;break;
 case 'giggle':q.rot=3*d*a;q.dx=1.8*c*a;q.sy-=.035*Math.abs(d)*a;q.blink=.9*a;q.mouth=0;break;
 case 'nod':q.dy=2*c*a;q.sy-=.035*Math.abs(c)*a;q.rot=1.2*c*a;break;
 case 'tilt':q.rot=-7*a;q.gazeX=.35;q.gazeY=-.15;q.mouth=1;break;
 case 'hop':q.dy=-7*Math.abs(b)*a;q.sx-=.025*a;q.sy+=.04*a;q.mouth=0;break;
 case 'bow':q.rot=5*a;q.dy=2.8*a;q.sy-=.075*a;q.blink=.72*a;break;
 case 'heart':q.rot=3*b*a;q.sx+=.045*a;q.sy+=.045*a;q.blink=.7*a;q.mouth=0;break;
 case 'peek':q.dx=3*b*a;q.rot=5*b*a;q.gazeX=Math.cos(2*Math.PI*p);q.gazeY=.1;q.mouth=1;break;
 case 'stretch':q.sy+=.085*a;q.sx-=.04*a;q.dy=-2*a;q.blink=.8*a;break;
 case 'surprise':q.dy=-4*a;q.sx+=.06*a;q.sy+=.03*a;q.mouth=1;break;
 case 'encourage':q.rot=-4*a;q.dx=-2*a;q.gazeX=-.85;q.gazeY=.08;q.mouth=0;break;
 case 'proud':q.dy=-2*a;q.rot=2*a;q.sx+=.03*a;q.sy+=.03*a;q.mouth=0;break;
 case 'celebrate':q.dy=-8*Math.abs(c)*a;q.rot=5*d*a;q.sx+=.045*a;q.sy+=.045*a;q.blink=.85*a;q.mouth=0;break;
 case 'wake':q.sy+=.075*a;q.dx=1.6*b*a;q.blink=Math.max(0,1-p*2);q.mouth=1;break;
 }
 return q;
}
async function mount(welcome,mascot,study=false){
 // Never replace the original anime sprite in the welcome card, even with an old cached caller.
 if(!study||!welcome.matches('.ldd-study-companion')||!welcome.contains(mascot))return;
 if(mascot.dataset.ociMount)return;
 mascot.dataset.ociMount='loading';
 let art,weight,blink,mouth;
 try{[art,weight,blink,mouth]=await getTextures();}
 catch(_){mascot.dataset.ociMount='fallback';mascot.dataset.ociError='texture-load';return;}
 if(!welcome.isConnected||!mascot.isConnected)return;
 if(art.naturalWidth!==1278||art.naturalHeight!==1230||weight.naturalWidth!==405||weight.naturalHeight!==178||blink.naturalWidth!==3645||blink.naturalHeight!==178||mouth.naturalWidth!==132||mouth.naturalHeight!==57){mascot.dataset.ociMount='fallback';return;}
 const root=document.createElement('span');root.className='ldd-oci-v5-rig';root.tabIndex=0;root.setAttribute('role','button');root.setAttribute('aria-label','Oci, chạm hoặc nhấn Enter để chào');
 const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');canvas.width=1278;canvas.height=1230;
 const bubble=document.createElement('span');bubble.dataset.ociBubble='';bubble.setAttribute('aria-live','polite');
 const effect=document.createElement('span');effect.dataset.ociEffect='';effect.setAttribute('aria-hidden','true');
 root.append(canvas,bubble,effect);
 if(study){root.classList.add('ldd-companion-owl','ldd-oci-study-rig');root.dataset.companion='owl';root.dataset.ociMount='ready';root.setAttribute('aria-label','Chơi với bạn Oci');bubble.setAttribute('aria-hidden','true');bubble.removeAttribute('aria-live');}
 const ctx=canvas.getContext('2d');if(!ctx){mascot.dataset.ociMount='fallback';return;}
 ctx.drawImage(art,0,0);
 const B=[488,364,405,178],M=[677,511,66,57],pw=B[2],ph=B[3];
 const scratch=document.createElement('canvas');scratch.width=pw;scratch.height=ph;
 const s=scratch.getContext('2d',{willReadFrequently:true});if(!s){mascot.dataset.ociMount='fallback';return;}
 s.drawImage(art,...B,0,0,pw,ph);const original=s.getImageData(0,0,pw,ph),output=s.createImageData(pw,ph),src=original.data,dst=output.data;
 s.clearRect(0,0,pw,ph);s.drawImage(weight,0,0);const weights=s.getImageData(0,0,pw,ph).data,mesh=[];
 for(let y=0;y<ph;y++)for(let x=0;x<pw;x++){const i=(y*pw+x)*4,w=weights[i]/255;if(w>.003)mesh.push([x,y,i,w]);}
 let x=0,y=0,tx=0,ty=0,active=false,visible=false,frame=0,last=0,blinkAt=0,blinkStart=-1,mode='idle',modeAt=0,modeUntil=0,lastInput=0,oldX=NaN,oldY=NaN,oldBlink=-2,oldMouth=-2,pressed=null,skipClick=false,lastTap=-Infinity,tapIndex=0,hoverAt=-Infinity,autoAt=0;
 const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
 function drawGaze(){dst.set(src);for(const [xx,yy,i,w] of mesh){const sx=clamp(xx-x*13*w,0,pw-1),sy=clamp(yy-y*8*w,0,ph-1),ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,a=(iy*pw+ix)*4,b=(iy*pw+Math.min(ix+1,pw-1))*4,c=(Math.min(iy+1,ph-1)*pw+ix)*4,d=(Math.min(iy+1,ph-1)*pw+Math.min(ix+1,pw-1))*4;for(let k=0;k<4;k++)dst[i+k]=(src[a+k]*(1-fx)+src[b+k]*fx)*(1-fy)+(src[c+k]*(1-fx)+src[d+k]*fx)*fy;}ctx.putImageData(output,B[0],B[1]);}
 function render(bl=0,m=-1){const bi=Math.round(clamp(bl,0,1)*8);let eyeChanged=false;
 if(bi!==oldBlink||Math.abs(x-oldX)>.006||Math.abs(y-oldY)>.006||!Number.isFinite(oldX)){
 if(bi){ctx.clearRect(...B);ctx.drawImage(blink,pw*bi,0,pw,ph,...B)}else if(Math.abs(x)+Math.abs(y)<.008){ctx.putImageData(original,B[0],B[1])}else drawGaze();
 oldX=x;oldY=y;oldBlink=bi;eyeChanged=true;}
 if(m!==oldMouth||eyeChanged){ctx.clearRect(...M);if(m<0)ctx.drawImage(art,...M,...M);else ctx.drawImage(mouth,m*M[2],0,M[2],M[3],...M);oldMouth=m;}
 root.dataset.gazeX=x.toFixed(3);root.dataset.gazeY=y.toFixed(3);root.dataset.blink=String(bi);}
 function rest(){mode='idle';root.dataset.state=mode;effect.textContent='';}
 function setMode(name,force=false){
  if(!active||!ACTIONS[name]||(!force&&mode!=='idle'))return;
  mode=name;modeAt=performance.now();modeUntil=modeAt+ACTIONS[name].ms;
  root.dataset.state=name;effect.textContent=ACTIONS[name].symbol;
 }
 function lookAt(cx,cy){if(!active)return;const b=root.getBoundingClientRect();if(!b.width||!b.height)return;let dx=(cx-b.left-b.width*.54)/(b.width*.55),dy=(cy-b.top-b.height*.38)/(b.height*.55);const len=Math.max(1,Math.hypot(dx,dy));tx=dx/len;ty=dy/len;lastInput=performance.now();}
 let studyLevel=-1,wasAsleep=false;
 function tick(t){
  frame=0;if(!active)return;if(!root.isConnected){dispose();return;}
  // Cap the canvas update rate to about 30 FPS. Pause completely offscreen.
  if(last&&t-last<30){frame=requestAnimationFrame(tick);return;}
  const dt=last?Math.min(t-last,70):33;last=t;
  if(mode!=='idle'&&t>=modeUntil)rest();
  const level=Number(welcome.dataset.milestone||0),sleep=root.classList.contains('is-asleep');
  if(studyLevel!==level){
   if(level>0&&(studyLevel>=0||welcome.classList.contains('is-animating')))setMode(milestoneAction(level),true);
   studyLevel=level;
  }
  if(wasAsleep&&!sleep)setMode('wake',true);
  wasAsleep=sleep;
  if(!root.dataset.owlFriend&&mode==='idle'&&!sleep&&t>=autoAt){
   setMode(['peek','stretch','tilt','nod'][tapIndex++%4]);autoAt=t+18000+Math.random()*8000;
  }
  if(t-lastInput>3800){tx=0;ty=0;}
  const pose=sampleMotion(mode,mode==='idle'?0:clamp((t-modeAt)/(modeUntil-modeAt),0,1));
  const k=1-Math.exp(-dt/84),gx=pose.gazeX??tx,gy=pose.gazeY??ty;
  x+=(gx-x)*k;y+=(gy-y)*k;if(Math.abs(x-gx)<.002)x=gx;if(Math.abs(y-gy)<.002)y=gy;
  if(t>=blinkAt){blinkStart=t;blinkAt=t+2700+Math.random()*3200;}
  let bl=0;if(blinkStart>=0){const e=t-blinkStart;bl=e<75?e/75:e<120?1:e<205?1-(e-120)/85:0;if(e>=205)blinkStart=-1;}
  render(sleep?1:Math.max(bl,pose.blink),sleep?-1:pose.mouth);
  const breathe=Math.sin(t/(sleep?1400:850))*(sleep?.006:.003);
  // Percent displacement scales with the actual responsive character size.
  canvas.style.transform='translate('+pose.dx.toFixed(2)+'%,'+(pose.dy+(sleep?1:0)).toFixed(2)+'%) rotate('+(pose.rot+x*1.1+(sleep?3:0)).toFixed(2)+'deg) scale('+(pose.sx+breathe).toFixed(4)+','+(pose.sy-breathe).toFixed(4)+')';
  frame=requestAnimationFrame(tick);
 }
 function reset(){cancelAnimationFrame(frame);frame=last=0;blinkStart=-1;tx=ty=x=y=0;oldX=oldY=NaN;oldBlink=oldMouth=-2;pressed=null;skipClick=false;rest();render();canvas.style.transform='none';}
 function refresh(){const next=visible&&root.isConnected&&!document.hidden&&!mq.matches&&!root.closest('.ldd-effects-disabled');if(root.dataset.motion!==(next?'on':'off'))root.dataset.motion=next?'on':'off';if(next===active)return;active=next;reset();if(active){blinkAt=performance.now()+2300;lastInput=performance.now();autoAt=lastInput+15000;frame=requestAnimationFrame(tick)}}
 const track=e=>{if(!active||e.pointerType==='touch'&&e.buttons===0)return;lookAt(e.clientX,e.clientY)};
 const enter=e=>{if(!active||e.pointerType==='touch')return;const now=performance.now();if(now-hoverAt>2500){hoverAt=now;setMode('tilt');}};
 const down=e=>{if(!active||e.button>0)return;skipClick=false;pressed={x:e.clientX,y:e.clientY,id:e.pointerId};lookAt(e.clientX,e.clientY);};
 const up=e=>{if(pressed&&pressed.id===e.pointerId){if(Math.hypot(pressed.x-e.clientX,pressed.y-e.clientY)>18)skipClick=true;pressed=null;}};
 const cancel=()=>{pressed=null;skipClick=true;};
 function interact(zone){if(!active)return;const now=performance.now();if(now-lastTap<180)return;lastTap=now;const options=zone==='head'?['pat','heart','surprise']:['giggle','hop','bow','peek','stretch'];setMode(options[tapIndex++%options.length],true);}
 const click=e=>{if(!skipClick){const r=root.getBoundingClientRect();const zone=e.detail>0&&r.height>0&&(e.clientY-r.top)/r.height<.55?'head':'body';interact(zone);}skipClick=false;};
 const react=e=>{const action=e.detail?.action;setMode(({wave:'hello',wiggle:'giggle'})[action]||action,action==='wake'||action==='hello');};
 const key=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)interact('body');}};
 const cta=welcome.closest('.ldd-study-next-with-companion')?.querySelector('.ldd-study-next-copy button');
 const encourage=()=>setMode('encourage');
 const listeners=[[document,'pointermove',track],[document,'pointerdown',track],[document,'pointerup',up],[document,'pointercancel',cancel],[document,'visibilitychange',refresh],[root,'pointerenter',enter],[root,'pointerdown',down],[root,'click',click],[root,'keydown',key],[mq,'change',refresh]];
 if(cta){listeners.push([cta,'pointerenter',encourage],[cta,'focus',encourage]);}
 const nextButton=null;
 if(study){
   // The chibi rig owns touch/click/keyboard; the friend controller supplies idle and wake cues.
   listeners.push([root,'ldd:oci-react',react]);
   mascot.replaceWith(root);
 }else{mascot.replaceChildren(root);mascot.removeAttribute('aria-hidden');welcome.dataset.ociV5='ready';mascot.dataset.ociMount='ready';}
 for(const [el,e,fn] of listeners)el.addEventListener(e,fn,{passive:e==='pointermove'});
 const io=new IntersectionObserver(es=>{visible=es[0].isIntersecting;refresh()});io.observe(root);
 let disposed=false;function dispose(){if(disposed)return;disposed=true;visible=false;refresh();io.disconnect();mo.disconnect();removal.disconnect();for(const [el,e,fn] of listeners)el.removeEventListener(e,fn);}
 const mo=new MutationObserver(()=>{if(!root.isConnected)dispose();else refresh();});
 const removal=new MutationObserver(()=>{if(!root.isConnected)dispose();});removal.observe(document.body,{childList:true,subtree:true});
 for(let el=root;el;el=el.parentElement)mo.observe(el,{attributes:true,attributeFilter:['class','hidden']});
 if(!study)mo.observe(mascot,{childList:true});if(welcome.parentElement)mo.observe(welcome.parentElement,{childList:true});refresh();
}
window.LDDOciV5={version:'actions3',mount:function(){/* compatibility: cached welcome callers must never replace the anime */},mountStudy:function(box,mascot){return mount(box,mascot,true).catch(()=>{mascot.dataset.ociMount='fallback';mascot.dataset.ociError='mount';});}};
})();
