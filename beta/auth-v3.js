(async()=>{
'use strict'
const $=s=>document.querySelector(s),form=$('form'),status=$('.status36'),frame=$('iframe'),panel=$('#test'),gate=$('main'),pwd=$('#pass36')
let client,busy=false,serial=0
function lock(){serial++;frame.removeAttribute('srcdoc');panel.hidden=true;gate.hidden=false;form.reset();pwd.type='password';$('[data-act=eye]').textContent='Hiện'}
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
   const check=await client.from('ldd_beta_student_v4').select('release,unlock_key').eq('release','student-v1').maybeSingle()
   if(check.error)throw Error()
   data=check.data
 }
 if(!data){await logout();status.textContent=(user.user.email||'Tài khoản này')+' chưa được cấp quyền Beta. Hãy chọn lại tài khoản LDD.';return}
 $('header strong').textContent='V4.0 Beta · '+(student?'Học viên demo':'Giảng viên')+' · Dữ liệu thử, không lưu'
 status.textContent='Đang mở sổ tay…'
 const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(data.unlock_key),c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt'])
 const response=await fetch(student?'./student-v2.bin':'./teacher-v2.bin',{cache:'no-store'})
 if(!response.ok)throw Error()
 const bytes=new Uint8Array(await response.arrayBuffer())
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.subarray(12))
 const app=await new Response(new Blob([clear]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
 if(id!==serial)return
 form.reset();status.textContent='';frame.srcdoc=app;gate.hidden=true;panel.hidden=false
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
$('#exit').onclick=()=>run(async()=>{await logout();status.textContent='Đã thoát bản thử.'})
window.addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.data==='ldd-beta-logout'&&!panel.hidden)$('#exit').click()})
window.addEventListener('pagehide',lock)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
await run(async()=>{
 client=supabase.createClient('https://ywqbaksmmtvwbojcgsdd.supabase.co','sb_publishable_AQZ6Jc8ZGID7kfRYPe9fLQ_Wmy7ekp_',{auth:{storageKey:'ldd-beta-v4-auth',storage:sessionStorage,flowType:'pkce',detectSessionInUrl:false}})
 client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')lock()})
 const q=new URLSearchParams(location.search),code=q.get('code')
 if(location.search||location.hash)history.replaceState(null,'','/beta/')
 if(q.has('error'))throw Error()
 if(code){const {error}=await client.auth.exchangeCodeForSession(code);if(error)throw error}
 const {data:{session}}=await client.auth.getSession()
 if(session)await enter()
 else status.textContent=''
})
})()
