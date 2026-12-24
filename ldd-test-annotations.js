/* LDD English — per-student annotations for reading articles and assigned tests.
   Notes/highlights live in Supabase with RLS; never share annotations across students.
   Selections are anchored to character offsets in the rendered exam text. */
(function(){
 'use strict';
 if(window.LDDTestAnnotations)return;
 const PROJECT='ywqbaksmmtvwbojcgsdd';
 const KEY='sb_publishable_AQZ6Jc8ZGID7kfRYPe9fLQ_Wmy7ekp_';
 const ROOTS=['ctest-take-sections','ilt-take-body','irt-take-body','news-article-text','ldd-mlh7-text'];
 const TABLE='student_test_annotations';
 let client=null, overlay=null, currentRoot=null, refreshTimer=0;
 const states=new Map();
 function db(){
   if(!client&&window.supabase?.createClient)
     client=window.supabase.createClient('https://'+PROJECT+'.supabase.co',KEY,{auth:{detectSessionInUrl:false}});
   return client;
 }
 function toast(message){
   let el=document.getElementById('ldd-annotation-message');
   if(!el){el=document.createElement('div');el.id='ldd-annotation-message';el.setAttribute('role','status');document.body.appendChild(el);}
   el.textContent=message;el.hidden=false;clearTimeout(el._hide);
   el._hide=setTimeout(()=>{el.hidden=true;},4000);
 }
 const norm=s=>String(s||'').replace(/\s+/g,' ').trim();
 function hash(text){
   let h=2166136261;
   for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}
   return (h>>>0).toString(36);
 }
 function rootFor(range){
   const node=range?.startContainer;
   const el=node?.nodeType===3?node.parentElement:node;
   const root=el?.closest?.('#'+ROOTS.join(',#'));
   if(!root||!root.contains(range.endContainer))return null;
   return root;
 }
 function scope(root){
   if(!root||!root.textContent?.trim())return null;
   const id=root.id;
   if(id==='ldd-mlh7-text'){
     const view=document.getElementById('ldd-school-exams-panel');
     if(!view||view.hidden||view.style.display==='none'||!view.getClientRects().length)return null;
     const testId=norm(view.dataset.annotationTestId);
     const title=norm(view.querySelector('.ldd-mlh7-head h2')?.textContent)||'Bài tập lớp 7';
     if(!testId||!norm(root.textContent))return null;
     return {root,view,title,key:'mlh7:'+testId,prefix:'mlh7',
       attemptId:root.id==='ldd-mlh7-text'?norm(view.dataset.annotationAttemptId):''};
   }
   if(id==='news-article-text'){
     const view=document.getElementById('news-article-panel');
     if(!view||view.style.display==='none'||!view.getClientRects().length)return null;
     const title=norm(document.getElementById('news-article-title')?.textContent);
     const articleId=norm(view.dataset.annotationArticleId);
     const content=norm(root.textContent).slice(0,700);
     if(!title||title==='Bài đọc'||!content)return null;
     // Use the real news_articles.id captured from the article card. The
     // fallback is for teacher-created articles opened before a card exists.
     return {root,view,title,key:'news:'+(articleId||hash(title+'|'+content)),prefix:'news'};
   }
   const prefix=id==='ctest-take-sections'?'ctest':id==='ilt-take-body'?'ilt':'irt';
   const view=document.getElementById(prefix+'-take-view');
   if(!view||view.style.display==='none'||!view.getClientRects().length)return null;
   // Disabling dictionary lookup must not disable the separate annotation scope.
   // Students can still save and restore highlights/notes in these exams.
   const title=norm(document.getElementById(prefix+'-take-title')?.textContent);
   if(!title)return null;
   // The first question and title distinguish tests with identical names.
   // Stable across ordinary answer entry, which changes input values, not textContent.
   const content=norm(root.textContent).slice(0,700);
   const stableId=prefix==='ctest'?norm(view.dataset.annotationTestId):'';
   return {root,view,title,key:prefix+':'+(stableId||hash(title+'|'+content)),prefix,testId:stableId};
 }
 function charOffset(root,node,offset){
   try{
     const r=document.createRange();r.selectNodeContents(root);r.setEnd(node,offset);
     return r.toString().length;
   }catch(_){return -1;}
 }
 function anchors(info,range){
   if(!info||!info.root.contains(range.startContainer)||!info.root.contains(range.endContainer))return null;
   const start=charOffset(info.root,range.startContainer,range.startOffset);
   const end=charOffset(info.root,range.endContainer,range.endOffset);
   return start>=0&&end>start?{start,end}:null;
 }
 function restoreRange(root,start,end){
   if(start<0||end<=start)return null;
   const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
   let node,offset=0,startNode=null,endNode=null,startAt=0,endAt=0;
   while((node=w.nextNode())){
     const size=node.nodeValue.length,next=offset+size;
     if(!startNode&&start<next){startNode=node;startAt=start-offset;}
     if(startNode&&end<=next){endNode=node;endAt=end-offset;break;}
     offset=next;
   }
   if(!startNode||!endNode)return null;
   try{
     const r=document.createRange();r.setStart(startNode,startAt);r.setEnd(endNode,endAt);
     return r;
   }catch(_){return null;}
 }
 // If the teacher reflows or lightly edits an article, saved offsets can move.
 // Match the original quote again, choosing the nearest occurrence when repeated.
 // This is read-only reanchoring: we never silently overwrite saved notes.
 function resolveRange(root,entry){
   const expected=norm(entry.selected_text);
   const original=restoreRange(root,entry.start_offset,entry.end_offset);
   if(original&&norm(original.toString())===expected)return original;
   if(!expected)return null;
   const raw=root.textContent||'';
   let normalized='',positions=[];
   for(let i=0;i<raw.length;i++){
     const c=raw[i];
     if(/\s/.test(c)){
       if(normalized&&!normalized.endsWith(' ')){
         normalized+=' ';positions.push(i);
       }
     }else{
       normalized+=c;positions.push(i);
     }
   }
   let at=normalized.indexOf(expected),best=null,bestDistance=Infinity;
   while(at!==-1){
     const start=positions[at],end=positions[at+expected.length-1]+1;
     const range=restoreRange(root,start,end);
     const distance=Math.abs(start-entry.start_offset);
     if(range&&norm(range.toString())===expected&&distance<bestDistance){
       best=range;bestDistance=distance;
     }
     at=normalized.indexOf(expected,at+1);
   }
   return best;
 }
 function state(info){return states.get(info.root.id);}
 function setHighlights(name,ranges){
   if(window.CSS?.highlights&&typeof window.Highlight==='function'){
     if(ranges.length)CSS.highlights.set(name,new Highlight(...ranges));
     else CSS.highlights.delete(name);
     return;
   }
   // Safe fallback: do not wrap question/answer DOM, which can invalidate controls.
 }
 function clearSavedInlineMarks(root){
   if(!root)return;
   Array.from(root.querySelectorAll('.ldd-test-saved-inline-mark')).reverse().forEach(mark=>{
     const parent=mark.parentNode;
     if(!parent)return;
     while(mark.firstChild)parent.insertBefore(mark.firstChild,mark);
     mark.remove();
   });
   root.normalize?.();
 }
 function wrapSavedInlineRange(root,start,end,entry){
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
   const pieces=[];
   let node,offset=0;
   while((node=walker.nextNode())){
     const length=node.nodeValue.length,next=offset+length;
     const from=Math.max(start,offset),to=Math.min(end,next);
     if(to>from)pieces.push({node,from:from-offset,to:to-offset});
     offset=next;
   }
   if(!pieces.length)return [];
   const marks=new Array(pieces.length);
   for(let i=pieces.length-1;i>=0;i--){
     const piece=pieces[i];
     let selected=piece.node;
     if(piece.to<selected.nodeValue.length)selected.splitText(piece.to);
     if(piece.from>0)selected=selected.splitText(piece.from);
     const mark=document.createElement('span');
     const author=entry.author==='teacher'?'teacher':'student';
     mark.className='ldd-test-saved-inline-mark ldd-test-saved-inline-'+author+'-'+entry.kind;
     mark.dataset.lddSavedAnnotationKind=entry.kind;
     mark.dataset.lddSavedAnnotationAuthor=author;
     const color=author==='teacher'
       ?(entry.kind==='note'?'rgba(112,205,184,.48)':'rgba(74,190,112,.54)')
       :(entry.kind==='note'?'rgba(114,217,212,.62)':'rgba(255,197,41,.78)');
     // Inline important styles survive exam skins and other broad span rules.
     mark.style.setProperty('background-color',color,'important');
     mark.style.setProperty('color','inherit','important');
     mark.style.setProperty('border-radius','2px');
     if(entry.kind==='note'){
       mark.style.setProperty('text-decoration','underline dotted '+(author==='teacher'?'#147a62':'#078883'));
       mark.style.setProperty('text-decoration-thickness','2px');
       mark.style.setProperty('text-underline-offset','2px');
       mark.style.setProperty('border-bottom','2px dotted '+(author==='teacher'?'#147a62':'#078883'));
       mark.title=author==='teacher'?'Ghi chú của giảng viên':'Ghi chú của học viên';
       mark.setAttribute('aria-label',mark.title+'. Nhấn để xem nội dung.');
     }
     selected.parentNode.replaceChild(mark,selected);
     mark.appendChild(selected);
     marks[i]=mark;
   }
   if(entry.kind==='note'&&marks.length)marks[marks.length-1].classList.add('ldd-test-saved-inline-note-last');
   return marks;
 }
 function renderSavedInlineMarks(info,s){
   const entries=[
     ...(s.items||[]).map(entry=>Object.assign({},entry,{author:'student'})),
     ...(s.teacherItems||[]).map(entry=>Object.assign({},entry,{author:'teacher'}))
   ].filter(entry=>entry&&entry.selected_text&&
      (entry.kind==='highlight'||(entry.kind==='note'&&entry.note_text)));
   const signature=hash(JSON.stringify(entries.map(entry=>[
     entry.id,entry.author,entry.kind,entry.selected_text,entry.start_offset,entry.end_offset,entry.note_text||''
   ])));
   const previous=s.renderedMarkGroups||[];
   const previousIsIntact=s.renderedMarkupSignature===signature&&previous.every(group=>
     group.marks.length&&group.marks.every(mark=>mark.isConnected)&&
     norm(group.marks.map(mark=>mark.textContent).join(''))===norm(group.entry.selected_text)
   );
   if(previousIsIntact)return;
   clearSavedInlineMarks(info.root);
   const prepared=[];
   entries.forEach(entry=>{
     const range=resolveRange(info.root,entry);
     const loc=range&&anchors(info,range);
     if(loc)prepared.push({entry,loc});
   });
   prepared.sort((a,b)=>b.loc.start-a.loc.start||b.loc.end-a.loc.end);
   const groups=[];
   prepared.forEach(item=>{
     const marks=wrapSavedInlineRange(info.root,item.loc.start,item.loc.end,item.entry);
     if(marks.length)groups.push({entry:item.entry,marks});
   });
   s.renderedMarkupSignature=signature;
   s.renderedMarkGroups=groups;
 }
 function draw(info){
   const s=state(info);
   if(!s||s.key!==info.key||currentRoot!==info.root)return;
   // Keep the visual marks as real inline spans. This works even when the
   // browser does not paint CSS Custom Highlights inside complex exam DOM.
   setHighlights('ldd-test-saved-highlight',[]);
   setHighlights('ldd-test-saved-note',[]);
   setHighlights('ldd-teacher-review-highlight',[]);
   setHighlights('ldd-teacher-review-note',[]);
   renderSavedInlineMarks(info,s);
   updateNotesButton(info);
 }
 async function identity(){
   const c=db();if(!c)return null;
   const {data}=await c.auth.getSession();
   return data?.session?.user?.id||null;
 }
 async function ensure(info){
   const uid=await identity();
   if(!uid)throw Error('Hãy đăng nhập để lưu đánh dấu và ghi chú.');
   let s=state(info);
   if(s&&s.uid===uid&&s.key===info.key&&s.attemptId===(info.attemptId||'')){
     if(s.loading)await s.loading;
     if(info.prefix==='ctest'&&Date.now()-(s.teacherLoadedAt||0)>4000){
       try{await loadCustomTestTeacherItems(info,s);}
       catch(error){s.teacherLoadedAt=Date.now();console.warn('[LDD annotations] custom test teacher marks:',error);}
       if(state(info)===s)draw(info);
     }
     if(info.prefix==='mlh7'&&info.attemptId&&Date.now()-(s.teacherLoadedAt||0)>4000){
       s.loading=(async()=>{
         try{await loadTeacherItems(info,s);}
         catch(error){
           console.warn('[LDD annotations] refresh teacher marks:',error);
           s.teacherLoadedAt=Date.now();
         }
       })();
       try{await s.loading;}finally{s.loading=null;}
       if(state(info)===s)draw(info);
     }
     return s;
   }
   s={uid,key:info.key,attemptId:info.attemptId||'',items:[],teacherItems:[],teacherLoadedAt:0,loading:null};
   states.set(info.root.id,s);
   s.loading=(async()=>{
     const {data,error}=await db().from(TABLE)
       .select('id,kind,selected_text,start_offset,end_offset,note_text')
       .eq('user_id',uid).eq('test_key',info.key).eq('root_id',info.root.id)
       .order('created_at',{ascending:true}).limit(500);
     if(error)throw error;
     // Never replace a newer scope with an old asynchronous response.
     if(state(info)===s)s.items=data||[];
     if(info.prefix==='ctest'){
       try{await loadCustomTestTeacherItems(info,s);}
       catch(error){
         console.warn('[LDD annotations] custom test teacher marks:',error);
         s.teacherLoadedAt=Date.now();
       }
     }
     if(info.prefix==='mlh7'&&info.attemptId){
       try{await loadTeacherItems(info,s);}
       catch(error){
         console.warn('[LDD annotations] teacher review marks:',error);
         if(state(info)===s)s.teacherItems=[];
         s.teacherLoadedAt=Date.now();
       }
     }
   })();
   try{await s.loading;}finally{s.loading=null;}
   if(state(info)===s)draw(info);
   return s;
 }
 async function loadCustomTestTeacherItems(info,s){
   const testId=norm(info.testId);
   if(info.prefix!=='ctest'||!testId)return;
   const {data,error}=await db().rpc(
     'get_custom_test_teacher_annotations_for_student',
     {p_test_id:testId}
   );
   if(error)throw error;
   if(state(info)===s)s.teacherItems=(data||[])
     .filter(entry=>!entry.hidden_by_student)
     .map(entry=>Object.assign({},entry,{author:'teacher'}));
   s.teacherLoadedAt=Date.now();
 }
 async function loadTeacherItems(info,s){
   const {data,error}=await db().rpc(
     'get_grade7_book_test_teacher_annotations_for_student',
     {p_attempt_id:info.attemptId}
   );
   if(error)throw error;
   if(state(info)===s)s.teacherItems=(data||[])
     .filter(entry=>!entry.hidden_by_student)
     .map(entry=>Object.assign({},entry,{author:'teacher'}));
   s.teacherLoadedAt=Date.now();
 }
 async function refresh(root,forceTeacherReload=false){
   const info=scope(root);
   if(!info){
     if(currentRoot===root){currentRoot=null;clearSavedInlineMarks(root);
       setHighlights('ldd-test-saved-highlight',[]);setHighlights('ldd-test-saved-note',[]);
       setHighlights('ldd-teacher-review-highlight',[]);setHighlights('ldd-teacher-review-note',[]);
     }
     return;
   }
   if(currentRoot!==root||state(info)?.key!==info.key){
     if(currentRoot&&currentRoot!==root)clearSavedInlineMarks(currentRoot);
     clearSavedInlineMarks(root);
     currentRoot=root;
     setHighlights('ldd-test-saved-highlight',[]);
     setHighlights('ldd-test-saved-note',[]);
     setHighlights('ldd-teacher-review-highlight',[]);
     setHighlights('ldd-teacher-review-note',[]);
   }
   try{
     const s=await ensure(info);
     if(forceTeacherReload&&info.prefix==='mlh7'&&info.attemptId){
       try{await loadTeacherItems(info,s);}
       catch(error){console.warn('[LDD annotations] force teacher marks refresh:',error);}
     }
     if(forceTeacherReload&&info.prefix==='ctest'){
       try{await loadCustomTestTeacherItems(info,s);}
       catch(error){console.warn('[LDD annotations] force custom test teacher marks refresh:',error);}
     }
     if(currentRoot===root)draw(info);
   }
   catch(e){
     if(currentRoot===root){
       setHighlights('ldd-test-saved-highlight',[]);
       setHighlights('ldd-test-saved-note',[]);
       setHighlights('ldd-teacher-review-highlight',[]);
       setHighlights('ldd-teacher-review-note',[]);
     }
     console.warn('[LDD annotations] restore:',e);
   }
 }
 function schedule(root){
   clearTimeout(refreshTimer);
   refreshTimer=setTimeout(()=>{void refresh(root);},220);
 }
 function updateNotesButton(info){
   let btn=info.view.querySelector('.ldd-exam-notes-button');
   if(!btn){
     btn=document.createElement('button');btn.type='button';btn.className='ldd-exam-notes-button';
     btn.addEventListener('click',()=>{const latest=scope(info.root);if(latest)void openList(latest);});
     const header=info.view.querySelector('.ctest-take-header,.ilt-take-header,.irt-take-header,.grammar-panel-header,.ldd-mlh7-head,[id$="-take-header"]')
       ||info.view.querySelector('[id$="-take-title"]')?.parentElement||info.view;
     header.appendChild(btn);
   }
   if(!btn)return;
   const s=state(info);
   const count=s?.items.filter(item=>item.kind==='note').length||0;
   btn.textContent=(info.prefix==='news'?'📝 Ghi chú bài báo':'📝 Ghi chú của tôi')+(count?' ('+count+')':'');
 }
 function modal(){
   if(overlay)return overlay;
   overlay=document.createElement('div');overlay.className='ldd-annotation-overlay';overlay.hidden=true;
   overlay.innerHTML='<section role="dialog" aria-modal="true" aria-label="Ghi chú của tôi">'+
     '<button type="button" class="ldd-annotation-close" aria-label="Đóng">×</button>'+
     '<div class="ldd-annotation-body"></div></section>';
   overlay.addEventListener('click',e=>{if(e.target===overlay||e.target.closest('.ldd-annotation-close'))close();});
   document.body.appendChild(overlay);
   return overlay;
 }
 function close(){if(overlay)overlay.hidden=true;}
 function editor(quote,value,onSave,sourceRange){
   const m=modal();
   // Comics and some readers use a native <dialog> (browser top layer).
   // Keep the note editor in that top layer rather than behind its backdrop.
   const node=sourceRange?.commonAncestorContainer;
   const source=node?.nodeType===1?node:node?.parentElement;
   const fullscreenStage=source?.closest?.('.ldd-film-stage.is-focus-fullscreen');
   const host=source?.closest?.('dialog[open]')||fullscreenStage||document.body;
   if(m.parentElement!==host)host.appendChild(m);
   const body=m.querySelector('.ldd-annotation-body');
   body.replaceChildren();
   const h=document.createElement('h3');h.textContent='Ghi chú';body.appendChild(h);
   const q=document.createElement('blockquote');q.textContent=quote;body.appendChild(q);
   const input=document.createElement('textarea');input.rows=5;input.maxLength=3000;input.placeholder='Viết ghi chú của bạn…';input.value=value||'';body.appendChild(input);
   const footer=document.createElement('div');footer.className='ldd-annotation-footer';
   const cancel=document.createElement('button');cancel.textContent='Hủy';cancel.type='button';cancel.addEventListener('click',close);
   const save=document.createElement('button');save.textContent='Lưu ghi chú';save.type='button';save.className='ldd-annotation-primary';
   save.addEventListener('click',async()=>{
     if(!input.value.trim()){input.focus();return;}
     save.disabled=true;
     try{await onSave(input.value.trim());close();toast('Đã lưu ghi chú.');}
     catch(e){toast(e.message||'Chưa lưu được ghi chú. Hãy thử lại.');save.disabled=false;}
   });
   footer.append(cancel,save);body.appendChild(footer);
   m.hidden=false;input.focus();
 }
 async function insert(info,kind,data,note){
   const loc=anchors(info,data.range);
   if(!loc)throw Error('Đoạn văn bản đã thay đổi. Hãy quét lại.');
   const s=await ensure(info);
   if(s.key!==info.key||state(info)!==s)throw Error('Bài kiểm tra đã thay đổi. Hãy mở lại.');
   const row={user_id:s.uid,test_key:info.key,root_id:info.root.id,kind,
     selected_text:data.text,start_offset:loc.start,end_offset:loc.end,
     note_text:kind==='note'?note:null};
   // Deduplicate equal highlights, and update an existing note on the same passage.
   const old=s.items.find(a=>a.kind===kind&&a.start_offset===loc.start&&a.end_offset===loc.end);
   if(kind==='highlight'&&old){draw(info);return;}
   let response;
   if(old){
     response=await db().from(TABLE).update({note_text:note}).eq('id',old.id).eq('user_id',s.uid).select('id').single();
   }else{
     response=await db().from(TABLE).insert(row).select('id').single();
   }
   if(response.error)throw response.error;
   if(old)old.note_text=note;
   else s.items.push(Object.assign({id:response.data.id},row));
   draw(info);
 }
 // Resolve saved highlight coverage against the current text, including articles
 // whose formatting has changed since the annotation was created.
 function overlappingHighlights(info,s,loc){
   return s.items.filter(entry=>{
     if(entry.kind!=='highlight')return false;
     const r=resolveRange(info.root,entry);
     const pos=r&&anchors(info,r);
     return !!pos&&pos.start<loc.end&&pos.end>loc.start;
   }).map(entry=>({entry,pos:anchors(info,resolveRange(info.root,entry))}));
 }
 function overlappingTeacherHighlights(info,s,loc){
   return (s?.teacherItems||[]).filter(entry=>{
     if(entry.kind!=='highlight')return false;
     const range=resolveRange(info.root,entry);
     const pos=range&&anchors(info,range);
     return !!pos&&pos.start<loc.end&&pos.end>loc.start;
   }).map(entry=>({entry}));
 }
 function isHighlighted(data){
   const root=rootFor(data?.range),info=scope(root);
   if(!info)return null; // Not a Supabase-backed reader.
   const s=state(info),loc=anchors(info,data.range);
   if(!s||s.key!==info.key||!loc)return false;
   return overlappingHighlights(info,s,loc).length>0||
     overlappingTeacherHighlights(info,s,loc).length>0;
 }
 async function highlightStatus(data){
   const root=rootFor(data?.range),info=scope(root);
   if(!info)return null;
   const loc=anchors(info,data.range);
   if(!loc)return false;
   const s=await ensure(info);
   return s.key===info.key&&state(info)===s&&(
     overlappingHighlights(info,s,loc).length>0||
     overlappingTeacherHighlights(info,s,loc).length>0
   );
 }
 async function highlight(data){
   const root=rootFor(data?.range),info=scope(root);
   if(!info)return false;
   try{
     const loc=anchors(info,data.range);
     if(!loc)throw Error('Đoạn văn bản đã thay đổi. Hãy quét lại.');
     const s=await ensure(info);
     if(s.key!==info.key||state(info)!==s)throw Error('Bài đọc đã thay đổi. Hãy mở lại.');
     if(s.highlightBusy){toast('Đang lưu đánh dấu trước đó.');return true;}
     s.highlightBusy=true;
     try{
       const teacherOverlaps=overlappingTeacherHighlights(info,s,loc);
       if(teacherOverlaps.length&&info.prefix==='mlh7'&&info.attemptId){
         for(const item of teacherOverlaps){
           const {error}=await db().rpc('dismiss_grade7_book_test_teacher_annotation',{
             p_attempt_id:info.attemptId,p_annotation_id:item.entry.id,p_hidden:true
           });
           if(error)throw error;
         }
         const hiddenIds=new Set(teacherOverlaps.map(item=>item.entry.id));
         s.teacherItems=(s.teacherItems||[]).filter(item=>!hiddenIds.has(item.id));
         draw(info);
         toast('Đã bỏ highlight của giảng viên khỏi bài làm của bạn.');
         return true;
       }
       const overlaps=overlappingHighlights(info,s,loc);
       if(!overlaps.length){
         await insert(info,'highlight',data,null);
         toast(info.prefix==='news'?'Đã lưu highlight trong bài báo.':'Đã lưu highlight trong bài kiểm tra.');
         return true;
       }
       // Remove only the selected word/phrase from a longer highlighted span.
       // Keep the text on either side, without touching notes or other students.
       const raw=info.root.textContent||'',remainders=[];
       for(const {pos} of overlaps){
         for(const [start,end] of [[pos.start,Math.min(pos.end,loc.start)],
                                    [Math.max(pos.start,loc.end),pos.end]]){
           if(start>=end||!raw.slice(start,end).trim())continue;
           remainders.push({user_id:s.uid,test_key:info.key,root_id:info.root.id,
             kind:'highlight',selected_text:raw.slice(start,end),
             start_offset:start,end_offset:end,note_text:null});
         }
       }
       // Insert replacements before deleting originals, so an insertion error
       // never destroys a student's existing annotation.
       let added=[];
       if(remainders.length){
         const response=await db().from(TABLE).insert(remainders)
           .select('id,kind,selected_text,start_offset,end_offset,note_text');
         if(response.error)throw response.error;
         added=response.data||[];
         if(added.length!==remainders.length){
           if(added.length)await db().from(TABLE).delete().eq('user_id',s.uid)
             .in('id',added.map(row=>row.id));
           throw Error('Chưa lưu đủ các phần highlight còn lại.');
         }
       }
       const oldIds=overlaps.map(o=>o.entry.id);
       const removed=await db().from(TABLE).delete().eq('user_id',s.uid)
         .eq('test_key',info.key).eq('root_id',info.root.id)
         .in('id',oldIds).select('id');
       if(removed.error||(removed.data||[]).length!==oldIds.length){
         if(added.length)await db().from(TABLE).delete().eq('user_id',s.uid)
           .in('id',added.map(row=>row.id));
         throw removed.error||Error('Không xóa được highlight đã lưu.');
       }
       s.items=s.items.filter(item=>!oldIds.includes(item.id)).concat(added);
       draw(info);
       toast('Đã bỏ highlight khỏi phần được chọn.');
     }finally{s.highlightBusy=false;}
   }catch(e){toast(e.message||'Không cập nhật được highlight.');}
   return true;
 }
 async function note(data){
   const root=rootFor(data.range),info=scope(root);
   if(!info){
     // Other readers use a device-local fallback, isolated per signed-in user.
     // Never expose a student's notes to another account sharing this browser.
     const uid=await identity();
     if(!uid){toast('Hãy đăng nhập để lưu ghi chú.');return;}
     const k='ldd:selection-note:'+hash(uid+'|'+location.pathname+'|'+(data.source||'')+'|'+data.text);
     let previous='';
     try{previous=localStorage.getItem(k)||'';}catch(_){}
     editor(data.text,previous,async text=>{localStorage.setItem(k,text);},data.range);
     return;
   }
   const loc=anchors(info,data.range);
   if(!loc){toast('Hãy quét lại đoạn cần ghi chú.');return;}
   const existing=state(info)?.items.find(a=>a.kind==='note'&&a.start_offset===loc.start&&a.end_offset===loc.end);
   editor(data.text,existing?.note_text||'',async text=>insert(info,'note',data,text),data.range);
 }
 async function openList(info){
   let s;
   try{s=await ensure(info);}catch(e){toast(e.message||'Không đọc được ghi chú.');return;}
   const m=modal(),body=m.querySelector('.ldd-annotation-body');body.replaceChildren();
   const h=document.createElement('h3');h.textContent='Ghi chú của tôi — '+info.title;body.appendChild(h);
   const list=s.items.filter(a=>a.kind==='note');
   if(!list.length){const p=document.createElement('p');p.textContent='Bạn chưa có ghi chú trong bài này. Hãy quét văn bản và chọn Ghi chú.';body.appendChild(p);}
   for(const entry of list){
     const item=document.createElement('article');item.className='ldd-annotation-item';
     const q=document.createElement('blockquote');q.textContent=entry.selected_text;item.appendChild(q);
     const note=document.createElement('p');note.textContent=entry.note_text||'';item.appendChild(note);
     const actions=document.createElement('div');actions.className='ldd-annotation-footer';
     const edit=document.createElement('button');edit.type='button';edit.textContent='Sửa';edit.addEventListener('click',()=>{
       editor(entry.selected_text,entry.note_text||'',async text=>{
         const {error}=await db().from(TABLE).update({note_text:text}).eq('id',entry.id).eq('user_id',s.uid);
         if(error)throw error;
         entry.note_text=text;
       });
     });
     const jump=document.createElement('button');jump.type='button';jump.textContent='Đến đoạn';jump.addEventListener('click',()=>{
       close();const r=resolveRange(info.root,entry);
       const el=r?.startContainer?.parentElement;
       if(el)el.scrollIntoView({behavior:'smooth',block:'center'});
     });
     const del=document.createElement('button');del.type='button';del.textContent='Xóa';del.addEventListener('click',async()=>{
       const {error}=await db().from(TABLE).delete().eq('id',entry.id).eq('user_id',s.uid);
       if(error){toast('Không xóa được ghi chú.');return;}
       s.items=s.items.filter(x=>x!==entry);
       draw(info);void openList(info);
     });
     actions.append(jump,edit,del);item.appendChild(actions);body.appendChild(item);
   }
   m.hidden=false;
 }
 function noteCaretOffset(info,event){
   if(!info||!event)return -1;
   let node=null,offset=-1;
   if(typeof document.caretPositionFromPoint==='function'){
     const caret=document.caretPositionFromPoint(event.clientX,event.clientY);
     node=caret?.offsetNode||null;offset=Number(caret?.offset);
   }else if(typeof document.caretRangeFromPoint==='function'){
     const caret=document.caretRangeFromPoint(event.clientX,event.clientY);
     node=caret?.startContainer||null;offset=Number(caret?.startOffset);
   }
   if(!node||!info.root.contains(node)||!Number.isFinite(offset))return -1;
   return charOffset(info.root,node,offset);
 }
 function showSavedNote(info,entry,s){
   const m=modal(),body=m.querySelector('.ldd-annotation-body');
   body.replaceChildren();
   const h=document.createElement('h3');h.textContent='Ghi chú trong bài';body.appendChild(h);
   const q=document.createElement('blockquote');q.textContent=entry.selected_text;body.appendChild(q);
   const note=document.createElement('p');note.className='ldd-annotation-saved-note';
   note.textContent=entry.note_text||'';body.appendChild(note);
   const footer=document.createElement('div');footer.className='ldd-annotation-footer';
   const edit=document.createElement('button');edit.type='button';edit.textContent='Sửa ghi chú';
   edit.addEventListener('click',()=>{
     const range=resolveRange(info.root,entry);
     editor(entry.selected_text,entry.note_text||'',async text=>{
       const {error}=await db().from(TABLE).update({note_text:text})
         .eq('id',entry.id).eq('user_id',s.uid);
       if(error)throw error;
       entry.note_text=text;
       draw(info);
     },range);
   });
   footer.appendChild(edit);body.appendChild(footer);
   m.hidden=false;
 }
 function openNoteAtPoint(event){
   const node=event?.target;
   const el=node?.nodeType===1?node:node?.parentElement;
   const root=el?.closest?.('#'+ROOTS.join(',#'));
   if(!root)return false;
   const info=scope(root);
   if(!info)return false;
   const s=state(info);
   if(!s||s.key!==info.key||s.loading)return false;
   const offset=noteCaretOffset(info,event);
   if(offset<0)return false;
   let match=null,bestDistance=Infinity;
   for(const entry of [...s.items,...(s.teacherItems||[])]){
     if(entry.kind!=='note'||!entry.note_text)continue;
     const range=resolveRange(info.root,entry);
     const loc=range&&anchors(info,range);
     if(!loc||offset<loc.start||offset>loc.end)continue;
     const distance=Math.min(Math.abs(offset-loc.start),Math.abs(loc.end-offset));
     if(distance<bestDistance){match=entry;bestDistance=distance;}
   }
   if(!match)return false;
   if(match.author==='teacher')showTeacherSavedNote(info,match);
   else showSavedNote(info,match,s);
   return true;
 }
 function showTeacherSavedNote(info,entry){
   const m=modal(),body=m.querySelector('.ldd-annotation-body');
   body.replaceChildren();
   const h=document.createElement('h3');h.textContent='Ghi chú của giảng viên';body.appendChild(h);
   const q=document.createElement('blockquote');q.textContent=entry.selected_text;body.appendChild(q);
   const note=document.createElement('p');note.className='ldd-annotation-saved-note';
   note.textContent=entry.note_text||'';body.appendChild(note);
   const s=state(info),range=resolveRange(info.root,entry),loc=range&&anchors(info,range);
   const overlaps=loc?overlappingTeacherHighlights(info,s,loc):[];
   if(overlaps.length&&info.attemptId){
     const footer=document.createElement('div');footer.className='ldd-annotation-footer';
     const remove=document.createElement('button');remove.type='button';
     remove.textContent='Bỏ highlight của giảng viên';
     remove.addEventListener('click',async()=>{
       try{
         for(const item of overlaps){
           const {error}=await db().rpc('dismiss_grade7_book_test_teacher_annotation',{
             p_attempt_id:info.attemptId,p_annotation_id:item.entry.id,p_hidden:true
           });
           if(error)throw error;
         }
         const ids=new Set(overlaps.map(item=>item.entry.id));
         s.teacherItems=(s.teacherItems||[]).filter(item=>!ids.has(item.id));
         draw(info);close();
         toast('Đã bỏ highlight của giảng viên khỏi bài làm của bạn.');
       }catch(error){toast(error.message||'Chưa bỏ được highlight.');}
     });
     footer.appendChild(remove);body.appendChild(footer);
   }
   m.hidden=false;
 }
 function teacherHighlightAtPoint(event){
   const node=event?.target;
   const el=node?.nodeType===1?node:node?.parentElement;
   const root=el?.closest?.('#'+ROOTS.join(',#'));
   if(!root)return null;
   const info=scope(root);
   const s=info&&state(info);
   if(!info||info.prefix!=='mlh7'||!s||s.key!==info.key||s.loading)return null;
   const offset=noteCaretOffset(info,event);
   if(offset<0)return null;
   for(const entry of (s.teacherItems||[])){
     if(entry.kind!=='highlight')continue;
     const range=resolveRange(info.root,entry);
     const loc=range&&anchors(info,range);
     if(!loc||offset<loc.start||offset>loc.end)continue;
     return {text:entry.selected_text,range,partial:false,
       context:entry.selected_text,source:info.title};
   }
   return null;
 }
 function boot(){
   // Remember the immutable article ID before the existing news click handler
   // opens a card. Avoid keying annotations to a mutable headline or content.
   function rememberArticleId(e){
     const card=e.target?.closest?.('#news-cards-grid .news-card[data-article-id]');
     if(!card||e.target.closest('.news-card-delete-btn'))return;
     const panel=document.getElementById('news-article-panel');
     if(panel)panel.dataset.annotationArticleId=card.dataset.articleId;
   }
   document.addEventListener('pointerdown',rememberArticleId,true);
   document.addEventListener('click',rememberArticleId,true);
   ROOTS.forEach(id=>{
     const root=document.getElementById(id);if(!root)return;
     const view=root.closest('[id$="-take-view"]')||root.parentElement;
     const observer=new MutationObserver(()=>schedule(root));
     observer.observe(root,{subtree:true,childList:true,characterData:true});
     if(view){
       new MutationObserver(()=>schedule(root)).observe(view,{attributes:true,attributeFilter:['style','class']});
       const title=view.querySelector(id==='news-article-text'?'#news-article-title':'[id$="-take-title"]');
       if(title)new MutationObserver(()=>schedule(root)).observe(title,{childList:true,characterData:true,subtree:true});
     }
     schedule(root);
   });
   document.addEventListener('keydown',e=>{if(e.key==='Escape')close();},true);
   window.addEventListener('pageshow',()=>ROOTS.forEach(id=>{const root=document.getElementById(id);if(root)schedule(root);}));
 }

 function teacherFindInlineMatches(root, selectedText) {
   const expected=norm(selectedText);
   if(!expected)return [];
   const raw=root.textContent||'';
   let normalized='',positions=[];
   for(let i=0;i<raw.length;i++){
     const c=raw[i];
     if(/\s/.test(c)){
       if(normalized&&!normalized.endsWith(' ')){normalized+=' ';positions.push(i);}
     }else{normalized+=c;positions.push(i);}
   }
   const matches=[];
   let at=normalized.indexOf(expected);
   while(at!==-1){
     const start=positions[at],end=positions[at+expected.length-1]+1;
     if(end>start)matches.push({start,end});
     at=normalized.indexOf(expected,at+1);
   }
   return matches;
 }
 function clearTeacherInlineMarks(host){
   if(!host)return;
   host.querySelectorAll('.ldd-teacher-inline-note-popover').forEach(node=>node.remove());
   Array.from(host.querySelectorAll('.ldd-teacher-inline-mark')).reverse().forEach(mark=>{
     const parent=mark.parentNode;
     if(!parent)return;
     while(mark.firstChild)parent.insertBefore(mark.firstChild,mark);
     mark.remove();
   });
   (host._lddTeacherAnnotationTargets||[]).forEach(target=>target.element?.normalize?.());
 }
 function teacherWrapInlineAnnotation(root,start,end,entry){
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
   const pieces=[];
   let node,offset=0;
   while((node=walker.nextNode())){
     const length=node.nodeValue.length,next=offset+length;
     const parent=node.parentElement;
     const insideMark=parent&&parent.closest('.ldd-teacher-inline-mark,.ldd-teacher-inline-note-popover');
     const from=Math.max(start,offset),to=Math.min(end,next);
     if(!insideMark&&to>from)pieces.push({node,from:from-offset,to:to-offset});
     offset=next;
   }
   if(!pieces.length)return false;
   const marks=new Array(pieces.length);
   const hasNotes=Array.isArray(entry.notes)&&entry.notes.length>0;
   for(let i=pieces.length-1;i>=0;i--){
     const piece=pieces[i];
     let selected=piece.node;
     if(piece.to<selected.nodeValue.length)selected.splitText(piece.to);
     if(piece.from>0)selected=selected.splitText(piece.from);
     const parent=selected.parentNode;
     const mark=document.createElement('span');
     const cls=entry.hasTeacher?'ldd-teacher-inline-teacher':
       (hasNotes?'ldd-teacher-inline-note':'ldd-teacher-inline-highlight');
     mark.className='ldd-teacher-inline-mark '+cls;
     if(hasNotes)mark.classList.add('ldd-teacher-inline-has-note');
     const teacherNote=hasNotes&&entry.notes.some(note=>note.author==='teacher');
     const bg=teacherNote?'rgba(112,205,184,.56)':
       (hasNotes?'rgba(93,201,151,.58)':
        (entry.hasTeacher?'rgba(70,190,116,.56)':'rgba(255,211,91,.76)'));
     mark.style.setProperty('background-color',bg,'important');
     mark.style.setProperty('color','inherit','important');
     mark.style.setProperty('border-radius','2px');
     if(hasNotes){
       mark.style.setProperty('border-bottom','2px dotted '+(teacherNote?'#147a62':'#078883'));
       mark.style.setProperty('text-decoration','underline dotted '+(teacherNote?'#147a62':'#078883'));
       mark.style.setProperty('text-decoration-thickness','2px');
       mark.style.setProperty('text-underline-offset','2px');
     }
     parent.replaceChild(mark,selected);
     mark.appendChild(selected);
     marks[i]=mark;
   }
   if(!hasNotes)return true;
   const lastMark=marks[marks.length-1];
   if(!lastMark)return true;
   const popover=document.createElement('span');
   popover.className='ldd-teacher-inline-note-popover';
   popover.hidden=true;
   popover.setAttribute('role','note');
   popover.textContent=entry.notes.map(note=>
     (note.author==='teacher'?'🟢 Ghi chú giảng viên: ':'📝 Ghi chú học viên: ')+note.text
   ).join('\n\n');
   root.insertAdjacentElement('afterend',popover);
   const reviewHost=root.closest('#ctest-result-sections,#ldd-mlh7-teacher-review');
   const toggle=event=>{
     if(event){event.preventDefault();event.stopPropagation();}
     const shouldOpen=popover.hidden;
     reviewHost?.querySelectorAll('.ldd-teacher-inline-note-popover')
       .forEach(el=>{el.hidden=true;});
     popover.hidden=!shouldOpen;
   };
   marks.forEach(mark=>{
     mark.setAttribute('role','button');
     mark.setAttribute('tabindex','0');
     mark.setAttribute('aria-label','Đoạn văn bản có ghi chú. Nhấn để xem nội dung.');
     mark.setAttribute('title','Nhấn để xem ghi chú');
     mark.addEventListener('click',toggle);
     mark.addEventListener('keydown',event=>{
       if(event.key==='Enter'||event.key===' '){toggle(event);}
     });
   });
   return true;
 }
 function teacherInlineStatus(host,message,isError){
   if(!host)return;
   let status=host.querySelector('.ldd-teacher-inline-status');
   if(!status){
     status=document.createElement('div');
     status.className='ldd-teacher-inline-status';
     const banner=host.querySelector('.ctest-teacher-grading-banner');
     if(banner)banner.insertAdjacentElement('afterend',status);
     else host.prepend(status);
   }
   status.classList.toggle('is-error',!!isError);
   status.textContent=message;
 }
 function teacherReviewScope(data){
   const range=data?.range||data;
   if(!range?.startContainer||!range?.endContainer)return null;
   const node=range.startContainer;
   const el=node.nodeType===1?node:node.parentElement;
   const host=el?.closest?.('#ctest-result-sections[data-ldd-teacher-review="true"],#ldd-mlh7-teacher-review[data-ldd-teacher-review="true"]');
   if(!host)return null;
   const grade7=host.id==='ldd-mlh7-teacher-review';
   const targets=host._lddTeacherAnnotationTargets||[];
   const target=targets.find(item=>item.element&&
     item.element.contains(range.startContainer)&&item.element.contains(range.endContainer));
   if(!target)return null;
   return {host,target,range,testId:host.dataset.annotationTestId,
     studentEmail:host.dataset.annotationStudentEmail,
     attemptId:host.dataset.annotationAttemptId,
     testKey:grade7?host.dataset.annotationTestKey:'ctest:'+host.dataset.annotationTestId,
     rootId:grade7?host.dataset.annotationRootId:'ctest-take-sections'};
 }
 function teacherSelectionLocation(info,data){
   const selected=norm(data?.text||info.range.toString());
   if(!selected)return null;
   const approximate=charOffset(info.target.element,
     info.range.startContainer,info.range.startOffset);
   const matches=teacherFindInlineMatches(info.target.element,selected);
   if(!matches.length)return null;
   let best=matches[0],distance=Infinity;
   matches.forEach(match=>{
     const d=Math.abs(match.start-approximate);
     if(d<distance){best=match;distance=d;}
   });
   return {selected,start:Number(info.target.start)+best.start,
     end:Number(info.target.start)+best.end};
 }
 async function teacherOwnRows(info,uid){
   const {data,error}=await db().from(TABLE)
     .select('id,kind,selected_text,start_offset,end_offset,note_text')
     .eq('user_id',uid).eq('test_key',info.testKey).eq('root_id',info.rootId)
     .order('created_at',{ascending:true}).limit(500);
   if(error)throw error;
   return data||[];
 }
 async function refreshTeacherReview(info){
   if(!info?.host?.isConnected)return;
   await renderTeacherInline(info.testId,info.studentEmail,
     info.host._lddTeacherAnnotationTargets||[],info.host);
 }
 async function teacherHighlight(data){
   const info=teacherReviewScope(data);
   if(!info)return false;
   try{
     const loc=teacherSelectionLocation(info,data);
     if(!loc)throw Error('Không xác định được đoạn chữ trong câu hỏi này. Hãy quét lại đoạn văn.');
     const uid=await identity();
     if(!uid)throw Error('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
     const rows=await teacherOwnRows(info,uid);
     const old=rows.find(item=>item.kind==='highlight'&&
       norm(item.selected_text)===loc.selected&&Math.abs(Number(item.start_offset)-loc.start)<=2);
     if(old){
       const {error}=await db().from(TABLE).delete().eq('id',old.id).eq('user_id',uid);
       if(error)throw error;
       toast('Đã bỏ highlight xanh của giảng viên.');
     }else{
       const {error}=await db().from(TABLE).insert({
         user_id:uid,test_key:info.testKey,root_id:info.rootId,kind:'highlight',
         selected_text:loc.selected,start_offset:loc.start,end_offset:loc.end,note_text:null
       });
       if(error)throw error;
       toast('Đã lưu highlight xanh của giảng viên.');
     }
     await refreshTeacherReview(info);
   }catch(error){toast(error.message||'Không lưu được highlight của giảng viên.');}
   return true;
 }
 async function teacherNote(data){
   const info=teacherReviewScope(data);
   if(!info)return false;
   try{
     const loc=teacherSelectionLocation(info,data);
     if(!loc)throw Error('Không xác định được đoạn chữ trong câu hỏi này. Hãy quét lại đoạn văn.');
     const uid=await identity();
     if(!uid)throw Error('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
     const rows=await teacherOwnRows(info,uid);
     const old=rows.find(item=>item.kind==='note'&&
       norm(item.selected_text)===loc.selected&&Math.abs(Number(item.start_offset)-loc.start)<=2);
     editor(loc.selected,old?.note_text||'',async text=>{
       if(old){
         const {error}=await db().from(TABLE).update({note_text:text})
           .eq('id',old.id).eq('user_id',uid);
         if(error)throw error;
       }else{
         const {error}=await db().from(TABLE).insert({
           user_id:uid,test_key:info.testKey,root_id:info.rootId,kind:'note',
           selected_text:loc.selected,start_offset:loc.start,end_offset:loc.end,note_text:text
         });
         if(error)throw error;
       }
       await refreshTeacherReview(info);
     },info.range);
   }catch(error){toast(error.message||'Không mở được ghi chú của giảng viên.');}
   return true;
 }
 async function renderTeacherInline(testId,studentEmail,targets,host){
   const grade7=host?.id==='ldd-mlh7-teacher-review';
   if(!testId||(!grade7&&!studentEmail)||!Array.isArray(targets)||!targets.length||!db()){
     teacherInlineStatus(host,'Không thể khởi tạo phần tải highlight/ghi chú của học viên.',true);
     return;
   }
   teacherInlineStatus(host,'Đang tải highlight và ghi chú...',false);
   try{
     let studentRows=[];
     if(grade7){
       const attemptId=norm(host.dataset.annotationAttemptId);
       if(!attemptId)throw Error('Thiếu mã lần nộp bài lớp 7.');
       const {data,error}=await db().rpc('get_grade7_book_test_annotations_for_teacher',{
         p_attempt_id:attemptId
       });
       if(error)throw error;
       studentRows=(data||[]).map(entry=>Object.assign({},entry,{author:'student'}));
     }else{
       const {data,error}=await db().rpc('get_custom_test_annotations_for_teacher',{
         p_test_id:testId,p_student_email:studentEmail
       });
       if(error)throw error;
       studentRows=(data||[]).map(entry=>Object.assign({},entry,{author:'student'}));
     }
     let teacherRows=[];
     const uid=await identity();
     if(uid){
       const {data:ownData,error:ownError}=await db().from(TABLE)
         .select('id,kind,selected_text,start_offset,end_offset,note_text')
         .eq('user_id',uid)
         .eq('test_key',grade7?norm(host.dataset.annotationTestKey):'ctest:'+testId)
         .eq('root_id',grade7?norm(host.dataset.annotationRootId):'ctest-take-sections')
         .order('created_at',{ascending:true}).limit(500);
       if(ownError)throw ownError;
       teacherRows=(ownData||[]).map(entry=>Object.assign({},entry,{author:'teacher'}));
     }
     const rows=studentRows.concat(teacherRows)
       .filter(entry=>entry&&entry.selected_text&&Number.isFinite(Number(entry.start_offset)));
     clearTeacherInlineMarks(host);
     if(!rows.length){
       teacherInlineStatus(host,'Học viên chưa có highlight/ghi chú. Giảng viên hãy nhấp đúp vào đoạn chữ rồi chọn 🟢 Highlight xanh hoặc 📝 Ghi chú GV.',false);
       return;
     }
     if(!document.getElementById('ldd-teacher-inline-annotation-style')){
       const style=document.createElement('style');
       style.id='ldd-teacher-inline-annotation-style';
       style.textContent=[
        '.ldd-teacher-inline-status{margin:8px 0 12px;padding:8px 11px;border-radius:8px;background:var(--surface-2,#eef6ff);color:var(--text,#24466b);font-size:13px;line-height:1.45}',
        '.ldd-teacher-inline-status.is-error{background:var(--ldd-dk-bad,#fff0f0);color:var(--ldd-dk-bad-ink,#922d2d)}',
        '.ldd-teacher-inline-mark{padding:0 .04em;border-radius:.16em;box-decoration-break:clone;-webkit-box-decoration-break:clone}',
        '.ldd-teacher-inline-highlight{background-color:rgba(255,211,91,.68)!important;color:inherit}',
        '.ldd-teacher-inline-note{background-color:rgba(93,201,151,.5)!important;color:inherit;border-bottom:2px solid rgba(27,132,89,.8);cursor:pointer}',
        '.ldd-teacher-inline-teacher{background-color:rgba(70,190,116,.46)!important;color:inherit;border-bottom:2px solid rgba(28,130,70,.8)}',
        '.ldd-teacher-inline-has-note:after{content:" 📝";font-size:.72em;vertical-align:super}',
        '.ldd-teacher-inline-note:focus,.ldd-teacher-inline-teacher:focus{outline:2px solid rgba(27,132,89,.7);outline-offset:2px}',
        '.ldd-teacher-inline-note-popover{display:block;margin:7px 0 10px;padding:10px 12px;max-width:100%;border-left:3px solid #22986c;border-radius:7px;background:var(--surface-2,#edf8f1);color:var(--text,#183b2d);font:inherit;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}',
        '.ldd-teacher-inline-note-popover[hidden]{display:none!important}'
       ].join('');
       document.head.appendChild(style);
     }
     const prepared=[];
     let unmatched=0;
     rows.forEach(entry=>{
       const preferred=Number(entry.start_offset);
       let best=null,bestDistance=Infinity;
       targets.forEach(target=>{
         if(!target.element||!target.element.isConnected)return;
         teacherFindInlineMatches(target.element,entry.selected_text).forEach(found=>{
           const globalStart=Number(target.start)+found.start;
           const distance=Math.abs(globalStart-preferred);
           if(distance<bestDistance){
             best={entry,target,start:found.start,end:found.end};
             bestDistance=distance;
           }
         });
       });
       if(best)prepared.push(best);else unmatched++;
     });
     const byTarget=new Map();
     prepared.forEach(item=>{
       if(!byTarget.has(item.target))byTarget.set(item.target,[]);
       byTarget.get(item.target).push(item);
     });
     let rendered=0;
     byTarget.forEach((items,target)=>{
       items.sort((a,b)=>a.start-b.start||a.end-b.end);
       const groups=[];
       items.forEach(item=>{
         const last=groups[groups.length-1];
         if(last&&item.start<last.end){
           last.end=Math.max(last.end,item.end);
           if(item.entry.author==='teacher')last.hasTeacher=true;
           if(item.entry.kind==='note'&&item.entry.note_text)
             last.notes.push({author:item.entry.author,text:item.entry.note_text});
         }else{
           groups.push({
             start:item.start,end:item.end,
             hasTeacher:item.entry.author==='teacher',
             notes:item.entry.kind==='note'&&item.entry.note_text?
               [{author:item.entry.author,text:item.entry.note_text}]:[]
           });
         }
       });
       groups.sort((a,b)=>b.start-a.start);
       groups.forEach(group=>{
         if(target.element.isConnected&&teacherWrapInlineAnnotation(target.element,group.start,group.end,group))rendered++;
       });
     });
     const studentHighlights=studentRows.filter(x=>x.kind==='highlight').length;
     const studentNotes=studentRows.filter(x=>x.kind==='note'&&x.note_text).length;
     const teacherHighlights=teacherRows.filter(x=>x.kind==='highlight').length;
     const teacherNotes=teacherRows.filter(x=>x.kind==='note'&&x.note_text).length;
     if(unmatched){
       teacherInlineStatus(host,'Tìm thấy '+rows.length+' dấu, đã hiển thị '+rendered+'. Còn '+unmatched+' dấu chưa khớp với nội dung đang hiển thị.',true);
     }else{
       teacherInlineStatus(host,'Đã hiển thị '+rendered+' vị trí: học viên '+studentHighlights+' highlight, '+studentNotes+' ghi chú; giảng viên '+teacherHighlights+' highlight xanh, '+teacherNotes+' ghi chú. Bấm đoạn có 📝 để mở ghi chú. Muốn sửa/ghi chú trực tiếp, nhấp đúp vào đoạn chữ rồi chọn 🟢 Highlight xanh hoặc 📝 Ghi chú GV.',false);
     }
   }catch(error){
     teacherInlineStatus(host,'Không tải được highlight/ghi chú: '+(error.message||'Lỗi quyền truy cập hoặc kết nối.'),true);
     console.warn('[LDD annotations] Không thể hiển thị ghi chú trong màn hình chấm lại:',error);
   }
 }

 window.LDDTestAnnotations={highlight,isHighlighted,highlightStatus,note,openNoteAtPoint,teacherHighlightAtPoint,teacherHighlight,teacherNote,isTeacherReview:data=>!!teacherReviewScope(data),renderTeacherInline,refresh:()=>ROOTS.forEach(id=>{const r=document.getElementById(id);if(r)void refresh(r,true);})};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
 else boot();
})();