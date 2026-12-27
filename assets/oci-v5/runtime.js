/* Oci V5: local texture rig; no API or external dependencies. */
(function(){
'use strict';
if(window.LDDOciV5&&window.LDDOciV5.version==='direct2')return;
const base=new URL('.',document.currentScript.src);
const load=name=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=new URL(name+'?v=20261227-oci-direct2',base).href;});
let textures;function getTextures(){return textures||(textures=Promise.all(['oci.webp','weight.png','blink.webp','mouth.webp'].map(load)));}
const clamp=(v,a=-1,b=1)=>Math.max(a,Math.min(b,v));
async function mount(welcome,mascot,study=false){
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
 let x=0,y=0,tx=0,ty=0,active=false,visible=false,frame=0,last=0,blinkAt=0,blinkStart=-1,mode='idle',modeAt=0,modeUntil=0,locked=false,lastInput=0,oldX=NaN,oldY=NaN,oldBlink=-2,oldMouth=-2,pressed=null,skipClick=false;
 const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
 function drawGaze(){dst.set(src);for(const [xx,yy,i,w] of mesh){const sx=clamp(xx-x*13*w,0,pw-1),sy=clamp(yy-y*8*w,0,ph-1),ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,a=(iy*pw+ix)*4,b=(iy*pw+Math.min(ix+1,pw-1))*4,c=(Math.min(iy+1,ph-1)*pw+ix)*4,d=(Math.min(iy+1,ph-1)*pw+Math.min(ix+1,pw-1))*4;for(let k=0;k<4;k++)dst[i+k]=(src[a+k]*(1-fx)+src[b+k]*fx)*(1-fy)+(src[c+k]*(1-fx)+src[d+k]*fx)*fy;}ctx.putImageData(output,B[0],B[1]);}
 function render(bl=0,m=-1){const bi=Math.round(clamp(bl,0,1)*8);let eyeChanged=false;
 if(bi!==oldBlink||Math.abs(x-oldX)>.006||Math.abs(y-oldY)>.006||!Number.isFinite(oldX)){
 if(bi){ctx.clearRect(...B);ctx.drawImage(blink,pw*bi,0,pw,ph,...B)}else if(Math.abs(x)+Math.abs(y)<.008){ctx.putImageData(original,B[0],B[1])}else drawGaze();
 oldX=x;oldY=y;oldBlink=bi;eyeChanged=true;}
 if(m!==oldMouth||(eyeChanged&&m>=0)){ctx.clearRect(...M);if(m<0)ctx.drawImage(art,...M,...M);else ctx.drawImage(mouth,m*M[2],0,M[2],M[3],...M);oldMouth=m;}
 root.dataset.gazeX=x.toFixed(3);root.dataset.gazeY=y.toFixed(3);root.dataset.blink=String(bi);}
 function rest(){mode='idle';locked=false;root.dataset.state=mode;bubble.textContent='';effect.textContent='';}
 function setMode(name,text,symbol,ms){if(!active)return;mode=name;modeAt=performance.now();modeUntil=modeAt+ms;root.dataset.state=name;bubble.textContent=study?'':text;effect.textContent=symbol;}
 function lookAt(cx,cy){if(!active)return;const b=canvas.getBoundingClientRect();if(!b.width||!b.height)return;let dx=(cx-b.left-b.width*.54)/(b.width*.55),dy=(cy-b.top-b.height*.38)/(b.height*.55);const len=Math.max(1,Math.hypot(dx,dy));tx=dx/len;ty=dy/len;lastInput=performance.now();}
 function greet(){if(!active)return;locked=false;setMode('hello','Chào bạn!','♥',2100);blinkStart=performance.now();}
 function guide(){if(!active)return;locked=true;tx=-1;ty=.08;setMode('guide','Cùng học nhé!','←',2300);}
 let studyLevel=-1,wasAsleep=false;
 function tick(t){frame=0;if(!active)return;if(!root.isConnected){dispose();return;}
 if(study){const level=Number(welcome.dataset.milestone||0),sleep=root.classList.contains('is-asleep');if(studyLevel!==level){if(level>0&&(studyLevel>=0||welcome.classList.contains('is-animating'))) {setMode('happy','','✦',1800);blinkStart=t;}studyLevel=level;}if(wasAsleep&&!sleep){setMode('hello','','♥',1600);blinkStart=t;}wasAsleep=sleep;}const dt=last?Math.min(t-last,50):16;last=t;if(mode!=='idle'&&t>=modeUntil)rest();if(!locked&&t-lastInput>3800){tx=0;ty=0}const k=1-Math.exp(-dt/84);x+=(tx-x)*k;y+=(ty-y)*k;if(Math.abs(x-tx)<.002)x=tx;if(Math.abs(y-ty)<.002)y=ty;if(t>=blinkAt){blinkStart=t;blinkAt=t+2700+Math.random()*3200;}let bl=0;if(blinkStart>=0){let e=t-blinkStart;bl=e<75?e/75:e<120?1:e<205?1-(e-120)/85:0;if(e>=205)blinkStart=-1;}if(study&&root.classList.contains('is-asleep'))bl=1;render(bl,mode==='curious'?1:mode==='guide'?0:-1);
 const elapsed=t-modeAt,reaction=(mode==='hello'||mode==='happy')&&elapsed<650?Math.sin(Math.PI*elapsed/650)*-4:0,breathe=Math.sin(t/850)*.003;
 canvas.style.transform='translateY('+reaction.toFixed(2)+'px) rotate('+(x*1.1).toFixed(2)+'deg) scale('+(1+breathe).toFixed(4)+','+(1-breathe).toFixed(4)+')';frame=requestAnimationFrame(tick);}
 function reset(){cancelAnimationFrame(frame);frame=last=0;blinkStart=-1;tx=ty=x=y=0;oldX=oldY=NaN;oldBlink=oldMouth=-2;rest();render();canvas.style.transform='none';}
 function refresh(){const next=visible&&root.isConnected&&!document.hidden&&!mq.matches&&!root.closest('.ldd-effects-disabled');root.dataset.motion=next?'on':'off';if(next===active)return;active=next;reset();if(active){blinkAt=performance.now()+2300;lastInput=performance.now();frame=requestAnimationFrame(tick)}}
 const track=e=>{if(!active||locked||e.pointerType==='touch'&&e.buttons===0)return;lookAt(e.clientX,e.clientY)};
 const enter=e=>{if(active&&mode==='idle'&&e.pointerType!=='touch')setMode('curious','Oci đang nghe.','',950)};
 const down=e=>{skipClick=false;if(e.pointerType==='touch'){pressed={x:e.clientX,y:e.clientY};if(!locked)lookAt(e.clientX,e.clientY)}};
 const up=e=>{if(pressed&&Math.hypot(pressed.x-e.clientX,pressed.y-e.clientY)>18)skipClick=true;pressed=null;};
 const cancel=()=>{pressed=null;skipClick=true;};
 const click=()=>{if(!skipClick&&(!study||!root.dataset.owlFriend))greet();skipClick=false;};
 const react=e=>{if(!active)return;const action=e.detail?.action;setMode(action==='tilt'?'curious':action==='hop'?'happy':'hello','',action==='hop'?'✦':'♥',1400);blinkStart=performance.now();};
 const key=e=>{if((e.key==='Enter'||e.key===' ')&&(!study||!root.dataset.owlFriend)){e.preventDefault();greet()}};
 const nextButton=welcome.querySelector('.ldd-oci-next');
 const listeners=[[document,'pointermove',track],[document,'pointerdown',track],[document,'visibilitychange',refresh],[root,'pointerenter',enter],[root,'pointerdown',down],[root,'pointerup',up],[root,'pointercancel',cancel],[root,'click',click],[root,'keydown',key],[mq,'change',refresh]];
 if(nextButton&&!study)listeners.push([nextButton,'click',guide]);
 if(study){
   // The original friend controller owns keyboard/click and dialogue; the rig owns visual reactions.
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
window.LDDOciV5={version:'direct2',mount:function(welcome,mascot){mount(welcome,mascot).catch(()=>{mascot.dataset.ociMount='fallback';mascot.dataset.ociError='mount';});},mountStudy:function(box,mascot){mount(box,mascot,true).catch(()=>{mascot.dataset.ociMount='fallback';mascot.dataset.ociError='mount';});}};
})();
