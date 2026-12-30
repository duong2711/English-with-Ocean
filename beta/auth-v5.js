(async()=>{
'use strict'
const $=s=>document.querySelector(s),form=$('form'),status=$('.status36'),frame=$('iframe'),panel=$('#test'),gate=$('main'),pwd=$('#pass36')
let client,busy=false,serial=0
function lock(){who44=null;close44();instructor43=false;serial++;frame.removeAttribute('srcdoc');panel.hidden=true;gate.hidden=false;form.reset();pwd.type='password';$('[data-act=eye]').textContent='Hiện'}
let instructor43=false
let who44=null,exam44=null,loading44=false
function close44(){exam44?.remove();exam44=null;loading44=false;frame.hidden=false}
async function show44(){
 if(exam44||loading44||!who44||panel.hidden)return
 const stamp=serial
 loading44=true
 try{
 const response=await fetch('./private-v1.bin',{cache:'no-store'})
 if(!response.ok)throw Error()
 const html=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).text()
 if(stamp!==serial||panel.hidden)return
 const nonce=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(22))))
 const f=exam44=document.createElement('iframe')
 f.title='Bài kiểm tra riêng';f.setAttribute('sandbox','allow-scripts allow-modals');f.referrerPolicy='no-referrer'
 f.style.cssText='position:fixed;inset:0;height:100dvh;width:100%;z-index:50;background:#f7f4ec'
 f.srcdoc=html.replaceAll('NONCE44',nonce).replace('USER44',()=>JSON.stringify(who44).replaceAll('<','\\u003c'))
 panel.appendChild(f);frame.hidden=true
 }catch{alert('Chưa tải được bài kiểm tra riêng. Hãy thử lại.')}finally{loading44=false}
}
async function query44(q,user){
 const {teacher,email,id}=user
 const fail=()=>{throw Error('Không đủ quyền hoặc dữ liệu chưa hợp lệ.')}
 const result=async request=>{const r=await request;if(r.error)throw Error(r.error.message);return r.data}
 const pages=async (rpc,n)=>{let rows=[],batch;do{batch=await result(client.rpc(rpc,{start_at:rows.length}));rows.push(...batch)}while(batch.length===n);return {data:rows}}
 if(q.rpc){
 if(q.rpc==='audio'){
 const url=new URL(q.params.url)
 if(url.origin!=='https://ywqbaksmmtvwbojcgsdd.supabase.co'||!url.pathname.startsWith('/storage/v1/object/public/'))fail()
 const r=await client.functions.invoke('get-secure-media',{body:{publicUrl:url.href}})
 if(r.error||!r.data?.signedUrl)throw Error('Chưa phát được bản thu. Hãy kiểm tra quyền truy cập tệp.')
 return {data:r.data}
 }
 if(q.rpc==='roster'&&teacher)return pages('ldd_beta_roster_v4',50)
 if(q.rpc==='catalog')return pages('ldd_beta_tests_page_v4',30)
 if(q.rpc==='get_custom_test_annotations_for_teacher'&&teacher||q.rpc==='ldd_beta_ctest_scope'&&teacher)return {data:await result(client.rpc(q.rpc,q.params))}
 if(q.rpc==='get_custom_test_teacher_annotations_for_student'&&!teacher){
 const [general,individual]=await Promise.all([result(client.rpc(q.rpc,q.params)),result(client.rpc('ldd_beta_ctest_feedback',q.params))])
 return {data:general.concat(individual)}
 }
 fail()
 }
 const {table,action,values,eq={},inside={},single}=q
 const tests=table==='custom_tests',subs=table==='custom_test_submissions',marks=table==='student_test_annotations'
 if(!tests&&!subs&&!marks)fail()
 const tableClient=client.from(table)
 const read=action==='read'
 if(tests&&read&&!eq.id)return pages('ldd_beta_tests_page_v4',30)
 const pick=(v,keys)=>Object.fromEntries(keys.split(' ').filter(k=>Object.hasOwn(v,k)).map(k=>[k,v[k]]))
 let payload=values
 if(!read){
 if(!['update','delete','insert','upsert'].includes(action))fail()
 if(['update','delete'].includes(action)&&!eq.id&&!(marks&&inside.id?.length))fail()
 if(tests){
 if(!teacher||action==='upsert')fail()
 if(values){payload=pick(values,'student_emails title notes_html duration_minutes sections status');if(action==='insert')payload.teacher_email=email}
 }else if(subs){
 if(teacher){
 if(action==='update')payload=pick(values,'teacher_overrides score_correct score_total teacher_graded_at')
 else if(action!=='delete')fail()
 }else{
 if(action==='delete')fail()
 payload=pick(values,'answers violation_count status submitted_at score_correct score_total')
 if(action!=='update'){
 const test=await result(client.from('custom_tests').select('id').eq('id',values.test_id).eq('status','published').contains('student_emails',[email]).single())
 Object.assign(payload,{test_id:test.id,student_email:email,started_at:values.started_at,attempt_number:values.attempt_number||1})
 }
 }
 }else{
 if(action==='upsert')fail()
 if(action==='update')payload=pick(values,'note_text')
 if(action==='insert')payload=[].concat(values).map(v=>{
 if(!/^ctest:[a-f0-9-]{36}(:[a-f0-9-]{36})?$/.test(v.test_key))fail()
 return {...pick(v,'test_key kind selected_text start_offset end_offset note_text'),user_id:id,root_id:'ctest-take-sections'}
 })
 }
 }
 const cols=marks?'id,kind,selected_text,start_offset,end_offset,note_text,created_at':subs&&read&&!eq.id?'id,test_id,student_email,status,submitted_at,started_at,score_correct,score_total,updated_at,teacher_overrides,teacher_graded_at,attempt_number':tests&&!teacher?'id,title,duration_minutes,notes_html,sections,status,created_at':'*'
 let req=read?tableClient.select(cols,q.head?{head:true,count:'exact'}:{}):action==='delete'?tableClient.delete():action==='upsert'?tableClient.upsert(payload,{onConflict:'test_id,student_email',ignoreDuplicates:true}):tableClient[action](payload)
 if(action!=='insert'&&action!=='upsert'){
 if(tests)req=teacher?req.eq('teacher_email',email):req.eq('status','published').contains('student_emails',[email])
 if(subs&&!teacher){req=req.eq('student_email',email);if(!read)req=req.eq('status','in_progress')}
 if(marks)req=req.eq('user_id',id).eq('root_id','ctest-take-sections')
 for(const name of ['id','test_id','student_email','status','test_key'])if(eq[name]!=null)req=req.eq(name,eq[name])
 for(const name of ['id','test_id'])if(inside[name])req=req.in(name,inside[name])
 }
 if(!read&&q.returning)req=req.select(cols)
 if(read&&marks)req=req.order('created_at').limit(500)
 if(single)req=single==='maybe'?req.maybeSingle():req.single()
 const {data,error,count}=await req
 if(error)throw Error(error.message)
 return {data,count,error:null}
}
let writes44=Promise.resolve()
window.addEventListener('message',async e=>{
 if(e.origin!=='null'||panel.hidden||!who44)return
 if(e.source===frame.contentWindow&&e.data==='open44'){show44();return}
 if(!exam44||e.source!==exam44.contentWindow)return
 if(e.data==='close44'){close44();return}
 const port=e.ports?.[0]
 if(!port||e.data?.type!=='db44')return
 const q=e.data.q,stamp=serial,user=who44
 try{
 const run=()=>{if(stamp!==serial||user!==who44)throw Error('Phiên đã kết thúc');return query44(q,user)}
 const job=writes44.then(run)
 if(q.action&&q.action!=='read')writes44=job.catch(()=>{})
 const data=await job
 if(stamp===serial&&e.source===exam44?.contentWindow)port.postMessage(data)
 }catch(err){port.postMessage({error:{message:err.message}})}finally{port.close()}
})



window.addEventListener('message',async e=>{
 const port=e.ports?.[0]
 if(!port||panel.hidden||e.source!==frame.contentWindow||e.origin!=='null'||e.data?.type!=='read43')return
 const {op,arg}=e.data,stamp=serial
 try{
 let result
 if(op==='roster'&&instructor43&&Number.isSafeInteger(arg)&&arg>=0)result=await client.rpc('ldd_beta_roster_v4',{start_at:arg})
 else if(op==='assigned'&&instructor43&&typeof arg==='string'&&arg.length<=320){
 const [tests,subs]=await Promise.all([client.from('custom_tests').select('id,title').contains('student_emails',[arg]).eq('status','published').order('created_at',{ascending:false}),client.from('custom_test_submissions').select('test_id,status,score_correct,score_total').eq('student_email',arg).order('updated_at',{ascending:false})])
 if(tests.error||subs.error)throw Error()
 result={data:tests.data.map(t=>{
 const sub=subs.data.find(s=>s.test_id===t.id)
 return {title:t.title,progress:sub?.status==='submitted'?'Đã nộp'+(sub.score_total?' · '+sub.score_correct+' / '+sub.score_total:''):sub?'Đang làm':'Chưa làm'}
 })}
 }

 else if(op==='schedule')result=await client.rpc('get_my_schedule')
 else if(op==='frames'&&Number.isInteger(arg?.grade)&&arg.grade>=1&&arg.grade<=12&&/^u[0-9]{1,2}$/.test(arg.unit))result=await client.from('thcs_story_frames').select('frame_index,image_url,content_html,keywords').eq('grade',arg.grade).eq('unit_id',arg.unit).order('frame_index').limit(24)
 else if(op==='news')result=await client.from('news_articles').select('id,title,date,thumb').order('date',{ascending:false}).order('id',{ascending:false})
 else if(op==='podcasts')result=await client.from('podcast_content').select('id,title').order('id')
 else if(['article','audio'].includes(op)&&/^[a-z\d-]{1,70}$/i.test(String(arg))){
 result=await (op==='article'?client.from('news_articles').select('content'):client.from('podcast_content').select('audio_url,segments,video_url')).eq('id',arg).single()
 }
 if(!result||result.error||stamp!==serial||panel.hidden)throw Error()
 let data=result.data
 if(op==='schedule')data=(data||[]).map(s=>({day:s.day,times:s.times||[s.time],note:s.note||'',people:instructor43?s.studentEmails||[s.studentEmail].filter(Boolean):[]}))
 port.postMessage({data})
 }catch{port.postMessage({error:true})}finally{port.close()}
})


const AVATARS='https://ywqbaksmmtvwbojcgsdd.supabase.co/storage/v1/object/public/avatars/'
window.addEventListener('message',async e=>{
 const port=e.ports?.[0]
 if(!port||panel.hidden||!who44||e.source!==frame.contentWindow||e.origin!=='null'||e.data?.type!=='me50')return
 const {op,arg}=e.data,stamp=serial,user=who44
 const ours=url=>String(url||'').startsWith(AVATARS)?String(url):''
 const check=r=>{if(r.error)throw r.error;return r.data}
 try{
  let data
  if(op==='profile'){
   const [state,auth]=await Promise.all([client.rpc('shop_get_state'),client.auth.getUser()])
   const s=check(state),m=check(auth).user.user_metadata||{}
   data={earned:Number(s.earned_points)||0,spent:Number(s.spent_points)||0,balance:Number(s.balance)||0,name:String(m.display_name||m.full_name||'').slice(0,40),avatar:ours(m.avatar_url)}
  }else if(op==='board'){
   const rows=check(await client.from('diligence_scores').select('display_name,diligence_score').eq('excluded',false).order('diligence_score',{ascending:false,nullsFirst:false}).limit(10))
   data=rows.map(r=>({name:String(r.display_name||'Học viên'),score:Math.floor(Number(r.diligence_score)||0)}))
  }else if(op==='avatar'&&typeof arg==='string'&&arg.length<400000&&arg.startsWith('data:image/jpeg;base64,')){
   const bytes=Uint8Array.from(atob(arg.slice(23)),c=>c.charCodeAt(0)),path=user.id+'/beta-'+Date.now()+'.jpg',bucket=client.storage.from('avatars')
   check(await bucket.upload(path,new Blob([bytes],{type:'image/jpeg'}),{contentType:'image/jpeg'}))
   if(stamp!==serial||user!==who44)return
   data=bucket.getPublicUrl(path).data.publicUrl
   check(await client.auth.updateUser({data:{avatar_url:data}}))
   const mirror=await client.from('diligence_scores').update({avatar_url:data}).eq('user_id',user.id)
   if(mirror.error)console.warn('Chưa đồng bộ ảnh lên bảng xếp hạng')
  }else throw Error()
  if(stamp===serial&&user===who44)port.postMessage({data})
 }catch{port.postMessage({error:true})}
})
function working(v){busy=v;for(const b of form.querySelectorAll('button'))b.disabled=v}
async function logout(){
 lock()
 try{await client.auth.signOut({scope:'local'})}finally{sessionStorage.removeItem('ldd-beta-v4-auth')}
}
async function enter(){
 const id=++serial
 const {data:user,error:e}=await client.auth.getUser()
 if(e||!user.user)throw Error()
 let {data,error}=await client.from('ldd_beta_access_v4').select('release,unlock_key').eq('release','beta-4-0-v1').maybeSingle()
 if(error)throw Error()
 const student=!data
 if(student){
   const check=await client.rpc('ldd_beta_student_access_v4').maybeSingle()
   if(check.error)throw Error()
   data=check.data
 }
 if(!data){await logout();status.textContent=(user.user.email||'Tài khoản này')+' chưa có tài khoản LDD đang hoạt động. Hãy liên hệ thầy Dương.';return}
 instructor43=!student
 status.textContent='Đang mở sổ tay…'
 const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(data.unlock_key),c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt'])
 const response=await fetch(student?'./student-v5.bin':'./teacher-v5.bin',{cache:'no-store'})
 if(!response.ok)throw Error()
 const bytes=new Uint8Array(await response.arrayBuffer())
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.subarray(12))
 const app=await new Response(new Blob([clear]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
 if(id!==serial)return
 form.reset();status.textContent='';who44={id:user.user.id,email:user.user.email.toLowerCase(),teacher:!student};frame.srcdoc=app;gate.hidden=true;panel.hidden=false
}
async function run(fn){
 if(busy)return
 working(true);status.textContent='Đang kiểm tra quyền…'
 try{await fn()}catch{lock();status.textContent='Không mở được bản thử. Hãy kiểm tra kết nối và đăng nhập lại trên trình duyệt mới nhất.'}
 finally{pwd.value='';working(false)}
}
form.onsubmit=e=>{e.preventDefault();run(async()=>{
 const {error}=await client.auth.signInWithPassword({email:$('#mail36').value.trim(),password:pwd.value})
 if(error){status.textContent='Đăng nhập chưa thành công. Hãy kiểm tra email và mật khẩu.';return}
 await enter()
})}
$('[data-act=eye]').onclick=e=>{pwd.type=pwd.type==='text'?'password':'text';e.currentTarget.textContent=pwd.type==='text'?'Hiện':'Ẩn'}
$('[data-act=google]').onclick=()=>run(async()=>{
 const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/beta/',queryParams:{prompt:'select_account'}}})
 if(error)throw error
})
const exit43=()=>run(async()=>{await logout();status.textContent='Đã thoát bản thử.'})
window.addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.data==='ldd-beta-logout'&&!panel.hidden)exit43()})
window.addEventListener('pagehide',lock)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
await run(async()=>{
 client=supabase.createClient('https://ywqbaksmmtvwbojcgsdd.supabase.co','sb_publishable_AQZ6Jc8ZGID7kfRYPe9fLQ_Wmy7ekp_',{auth:{storageKey:'ldd-beta-v4-auth',storage:sessionStorage,flowType:'pkce',detectSessionInUrl:false}})
 client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(who44&&session?.user?.id!==who44.id))lock()})
 const q=new URLSearchParams(location.search),code=q.get('code')
 if(location.search||location.hash)history.replaceState(null,'','/beta/')
 if(q.has('error'))throw Error()
 if(code){const {error}=await client.auth.exchangeCodeForSession(code);if(error)throw error}
 const {data:{session}}=await client.auth.getSession()
 if(session)await enter()
 else status.textContent=''
})
})()
