/* LDD English · Tìm từ còn thiếu · multiplayer word-cloud cloze */
(function(){
'use strict';
if(window.__LDDWordCloudGame)return;window.__LDDWordCloudGame=true;
const URL='https://ywqbaksmmtvwbojcgsdd.supabase.co';
const KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3cWJha3NtbXR2d2JvamNnc2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNjc3NTAsImV4cCI6MjA5Nzc0Mzc1MH0.vhgt7cB6w2elm-MXY57U_wJtYkJQHDFAEsJwAArOjhQ';
const $=id=>document.getElementById(id);
const norm=s=>String(s||'').toLowerCase().trim().replace(/\s+/g,' ');
const translateErr=e=>{const value=String(e&&e.message||e||'Lỗi không xác định.');
  const map={not_authenticated:'Hãy đăng nhập trước khi chơi.',room_not_found:'Không tìm thấy mã phòng.',room_full:'Phòng đã đủ người.',room_already_started:'Phòng đã bắt đầu.',need_2_to_4_players:'Cần 2–4 người để bắt đầu.',host_only:'Chỉ chủ phòng được bắt đầu.',invalid_cloud_questions:'Bộ câu hỏi không hợp lệ.',create_too_fast:'Bạn đã tạo quá nhiều phòng.'};
  return Object.keys(map).find(x=>value.includes(x))?map[Object.keys(map).find(x=>value.includes(x))]:value;
};
let sb=null,me=null,room=null,players=[],shots=new Map(),channel=null;
let opened=false,busy=false,pending=false,shown=-1,refreshing=false,syncBusy=false,liveTimer=0,lobbyTimer=0;
let lastBackgroundSync=0,revealUntil=0,revealTimer=0,revealedRound=-1;
let passedRound=-1,lastRoundCheck=0,roundChecking=false;
const ROUND_REVEAL_MS=5000;
let wrongCount=0,wrongRound=-1,wrongLoading=false;
const cloud=r=>!!(r&&r.word_list&&r.word_list[0]&&r.word_list[0].game_mode==='word_cloud');
const twoMisses=r=>cloud(r)&&r.word_list[0].cloud_rules==='two_misses_v1';
const storeKey=()=>me?'ldd-cloud-room-'+me.id:'';
function notify(msg,type){const el=$('ldd-cloud-notice');if(el){el.textContent=msg||'';el.dataset.type=type||'';}}
function client(){
 if(!sb){if(!window.supabase)throw Error('Chưa tải xong kết nối đăng nhập.');
  sb=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});}
 return sb;
}
function withTimeout(task,ms,message){
 let timer=0;
 return Promise.race([
  Promise.resolve().then(task),
  new Promise((_,reject)=>{timer=window.setTimeout(()=>reject(new Error(message)),ms);})
 ]).finally(()=>{if(timer)window.clearTimeout(timer);});
}
async function identity(){
 const {data,error}=await client().auth.getSession();if(error)throw error;
 const u=data&&data.session&&data.session.user;if(!u)throw Error('Hãy đăng nhập trước khi tham gia.');
 me={id:u.id,name:(u.user_metadata&&(u.user_metadata.display_name||u.user_metadata.full_name||u.user_metadata.name))||(u.email||'Học viên').split('@')[0]};
}
function boot(){
 const grid=$('entertainment-games-grid');if(!grid||$('ldd-cloud-card'))return;
 const card=document.createElement('button');card.type='button';card.id='ldd-cloud-card';card.className='folder-card ldd-cloud-card';
 card.innerHTML='<span class="ldd-cloud-icon" aria-hidden="true"></span><span><strong>Tìm từ còn thiếu</strong><small>5 lựa chọn · 1 người / 2–4 người</small></span>';
 grid.appendChild(card);
 const view=document.createElement('section');view.id='ldd-cloud-panel';view.className='ldd-cloud-panel';view.hidden=true;
 view.innerHTML=`
 <div class="ldd-cloud-shell">
 <div class="ldd-cloud-head"><button type="button" id="ldd-cloud-back" class="ldd-cloud-secondary">← Quay lại</button>
 <div><h3>☁️ TÌM TỪ CÒN THIẾU</h3><p>Chọn 1 trong 5 từ lớn nhỏ lộn xộn. Sai lần 2 sẽ mất lượt vòng đó.</p></div></div>
 <p id="ldd-cloud-notice" class="ldd-cloud-notice" role="status" aria-live="polite"></p>
 <button type="button" id="ldd-cloud-retry" class="ldd-cloud-secondary ldd-cloud-retry" hidden>↻ Thử tải lại</button>
 <div id="ldd-cloud-entry" class="ldd-cloud-entry">
   <div class="ldd-cloud-box"><h4>🎮 Tạo phòng</h4><p>30 lượt · Chơi một mình hoặc 2–4 người. Mỗi vòng sai 2 lần sẽ mất lượt.</p>
     <label class="ldd-cloud-topic-field">Số người chơi<select id="ldd-cloud-players"><option value="4">👥 Chơi nhiều người (2–4)</option><option value="1">👤 Chơi một mình</option></select></label>
     <label class="ldd-cloud-topic-field">Chủ đề từ vựng
       <select id="ldd-cloud-topic"><option value="">Đang tải chủ đề…</option></select></label>
     <button type="button" id="ldd-cloud-create" class="ldd-cloud-primary">Tạo phòng 30 câu</button>
   </div>
   <div class="ldd-cloud-box"><h4>🔑 Tham gia</h4><p>Chỉ cần mã phòng để vào ván nhiều người. Chọn đúng nhanh nhất được điểm.</p>
     <div class="ldd-cloud-code-line"><input id="ldd-cloud-code" maxlength="6" placeholder="MÃ PHÒNG" autocomplete="off" aria-label="Mã phòng">
       <button type="button" id="ldd-cloud-join" class="ldd-cloud-primary">Vào phòng</button></div>
   </div>
 </div>
 <div id="ldd-cloud-lobby" class="ldd-cloud-lobby" hidden>
   <div class="ldd-cloud-room-top"><div>MÃ PHÒNG<strong id="ldd-cloud-room-code"></strong></div>
     <button type="button" id="ldd-cloud-copy" class="ldd-cloud-secondary">Sao chép mã</button></div>
   <p id="ldd-cloud-lobby-hint"></p><div id="ldd-cloud-roster" class="ldd-cloud-roster"></div>
   <div class="ldd-cloud-actions"><button type="button" id="ldd-cloud-start" class="ldd-cloud-primary">🚀 Bắt đầu</button>
     <button type="button" id="ldd-cloud-leave" class="ldd-cloud-secondary">Rời phòng</button></div>
 </div>
 <div id="ldd-cloud-playing" hidden>
   <div class="ldd-cloud-round-head"><strong id="ldd-cloud-round"></strong><span id="ldd-cloud-topic-label"></span></div>
   <div id="ldd-cloud-scores" class="ldd-cloud-scores"></div>
   <div class="ldd-cloud-question"><small id="ldd-cloud-kind"></small>
     <div id="ldd-cloud-sentence" class="ldd-cloud-sentence"></div><p id="ldd-cloud-hint"></p></div>
   <div id="ldd-cloud-words" class="ldd-cloud-words" aria-label="Nhấn chọn từ đúng"></div>
   <small id="ldd-cloud-chances" class="ldd-cloud-chances"></small>
   <p id="ldd-cloud-feedback" class="ldd-cloud-feedback" role="status" aria-live="polite"></p>
   <button type="button" id="ldd-cloud-next" class="ldd-cloud-primary ldd-cloud-next" hidden>➡ Câu tiếp theo</button>
   <small id="ldd-cloud-next-note" class="ldd-cloud-next-note" hidden></small>
 </div>
 <div id="ldd-cloud-finished" class="ldd-cloud-finished" hidden>
   <div class="ldd-cloud-trophy">🏆</div><h3>HOÀN THÀNH 30 CÂU!</h3>
   <p>Người trả lời đúng nhanh nhất mỗi lượt nhận 1 điểm chăm chỉ.</p>
   <div id="ldd-cloud-results"></div>
   <p id="ldd-cloud-autoreturn" class="ldd-cloud-autoreturn" aria-live="polite"></p>
   <button type="button" id="ldd-cloud-again" class="ldd-cloud-primary">Tạo ván mới</button>
 </div></div>`;
 grid.insertAdjacentElement('afterend',view);
 if(window.LDDGameGrammar)window.LDDGameGrammar.mount('cloud','ldd-cloud-topic');
 card.addEventListener('click',openPanel);
 registerExit(0);
 $('ldd-cloud-back').addEventListener('click',()=>{
  if(isMultiPlaying()&&!window.confirm('Thoát trò chơi? Bạn sẽ rời phòng; nếu trong phòng chỉ còn 1 người thì ván kết thúc.'))return;
  exitGame(false);
 });
 $('ldd-cloud-retry').addEventListener('click',openPanel);
 $('ldd-cloud-create').addEventListener('click',createRoom);
 $('ldd-cloud-join').addEventListener('click',joinRoom);
 $('ldd-cloud-code').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-F0-9]/g,'').slice(0,6);});
 $('ldd-cloud-code').addEventListener('keydown',e=>{if(e.key==='Enter')joinRoom();});
 $('ldd-cloud-start').addEventListener('click',startRoom);
 $('ldd-cloud-leave').addEventListener('click',leaveRoom);
 $('ldd-cloud-again').addEventListener('click',resetRoom);
 $('ldd-cloud-next').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();advanceRound(true);});
 $('ldd-cloud-copy').addEventListener('click',async()=>{if(!room)return;try{await navigator.clipboard.writeText(room.code);notify('Đã sao chép mã phòng.','success');}catch(_){notify('Mã phòng: '+room.code);}});
 document.addEventListener('visibilitychange',()=>{if(!opened)return;if(document.hidden)stopLive();else resume();});
 window.addEventListener('online',()=>{if(opened&&room)resume();});
 document.addEventListener('click',e=>{
  if(!opened||!e.target.closest)return;
  const nav=e.target.closest('[data-main-target]');if(nav&&nav.dataset.mainTarget!=='tab-giai-tri')exitGame(false);
  if(e.target.closest('#ldd-ent-games-back'))exitGame(false);
  const other=e.target.closest('.folder-card');if(other&&other.id!=='ldd-cloud-card')exitGame(!!other.closest('#entertainment-games-grid'));
 },true);
}
function stopLive(){
 clearInterval(liveTimer);liveTimer=0;clearInterval(lobbyTimer);lobbyTimer=0;
 clearTimeout(revealTimer);revealTimer=0;revealUntil=0;revealedRound=-1;
 updateNextCountdown();
 if(channel&&sb){sb.removeChannel(channel);channel=null;}
}
// Thoát trò chơi (nút Thoát, chuyển tab, panel bị ẩn).
// Chơi đơn: xóa phiên chưa hoàn tất; nhiều người: giữ nguyên luật rời phòng hiện tại.
function isMultiPlaying(){return !!(room&&me&&room.status==='playing'&&Number(room.capacity)>1);}
function isSoloPlaying(){return !!(room&&me&&room.status==='playing'&&Number(room.capacity)===1&&String(room.host_user_id)===String(me.id));}
async function exitGame(keepHidden){
 const r=room;
 if(isMultiPlaying()){
  try{await client().rpc('ldd_shooter_leave_play',{p_room:r.id});}catch(_){}
  resetRoom();
 }else if(isSoloPlaying()){
  try{
   const {error}=await client().rpc('ldd_shooter_abandon_solo',{p_room:r.id});
   if(error)console.warn('[Word cloud] Không thể hủy phiên chơi đơn:',error.message||error);
  }catch(e){console.warn('[Word cloud] Không thể hủy phiên chơi đơn:',e&&e.message||e);}
  resetRoom();
 }
 closePanel(!!keepHidden);
}
function registerExit(n){
 if(window.LDDGameExit){
  window.LDDGameExit.register({id:'cloud',panelId:'ldd-cloud-panel',
   active:()=>!!(room&&room.status==='playing'),exit:()=>exitGame(false),
   unload:()=>{
    if(isMultiPlaying())window.LDDGameExit.beaconRpc('ldd_shooter_leave_play',{p_room:room.id});
    else if(isSoloPlaying()){
     window.LDDGameExit.beaconRpc('ldd_shooter_abandon_solo',{p_room:room.id});
     try{localStorage.removeItem(storeKey());}catch(_){}
    }
   }});
 }else if(n<60)setTimeout(()=>registerExit(n+1),250);
}
function closePanel(keepHidden){
 opened=false;stopLive();$('ldd-cloud-panel').hidden=true;
 if(!keepHidden)$('entertainment-games-grid').style.display='';
}
async function openPanel(){
 if(opened)return;
 opened=true;
 $('entertainment-games-grid').style.display='none';
 $('ldd-cloud-panel').hidden=false;
 const retry=$('ldd-cloud-retry');
 if(retry)retry.hidden=true;
 render();
 notify('Đang kiểm tra tài khoản…','info');
 try{
  await withTimeout(identity,10000,'Hệ thống xác thực không phản hồi sau 10 giây. Bạn có thể thử lại.');
  notify('Đã xác thực tài khoản. Đang tải danh sách chủ đề…','info');
  await withTimeout(loadTopics,15000,'Tải danh sách chủ đề quá lâu. Hãy thử tải lại.');
  if(!room){
   notify('Đang kiểm tra phòng đã lưu…','info');
   const old=localStorage.getItem(storeKey());
   if(old&&/^[A-F0-9]{6}$/.test(old)){
    try{await withTimeout(()=>attachCode(old),10000,'Không thể khôi phục phòng đã lưu. Hãy thử tải lại.');}
    catch(_){localStorage.removeItem(storeKey());}
   }
  }
  if(room&&room.status==='finished')resetRoom();
  if(room){
   notify('Đã tìm thấy phòng. Đang đồng bộ dữ liệu…','info');
   await withTimeout(resume,12000,'Đồng bộ phòng quá lâu. Hãy thử tải lại.');
  }else{
   render();
   notify('Sẵn sàng. Chọn nội dung để tạo phòng hoặc nhập mã tham gia.','success');
  }
 }catch(e){
  opened=false;
  stopLive();
  notify('Không thể mở trò chơi: '+translateErr(e),'error');
  if(retry)retry.hidden=false;
 }
}
async function loadTopics(){
 const select=$('ldd-cloud-topic');if(select.dataset.loaded==='1')return;
 if(!window.LDDCloudBank||typeof window.LDDCloudBank.topics!=='function')throw Error('Danh sách chủ đề chưa sẵn sàng. Hãy tải lại trang rồi thử lại.');
 const list=await window.LDDCloudBank.topics(),all=window.LDDCloudBank.vocabulary(list);
 select.replaceChildren();
 const top=document.createElement('option');top.value='__mixed';top.textContent='🌎 Tổng hợp các chủ đề ('+all.length+' từ)';select.appendChild(top);
 list.forEach(t=>{
  const n=window.LDDCloudBank.fromTopic(t).length,option=document.createElement('option');
  option.value=String(t.id||'');option.textContent=(t.icon||'📚')+' '+(t.title||'Chủ đề')+' ('+n+' từ)';
  option.disabled=!option.value||n<30;select.appendChild(option);
 });
 select.value='__mixed';select.dataset.loaded='1';
}
const STATUS_RANK={lobby:0,playing:1,finished:2};
// Cập nhật trực tiếp có thể thiếu cột lớn không đổi (word_list), còn phản hồi đến chậm
// có thể cũ hơn màn hình: gộp vào phòng đang có và không bao giờ lùi vòng.
function mergeRoom(next){
 if(!room||!next||next.id!==room.id)return next;
 const merged=Object.assign({},room,next);
 if(!merged.word_list)merged.word_list=room.word_list;
 if(STATUS_RANK[room.status]>STATUS_RANK[merged.status])merged.status=room.status;
 merged.cloud_round_index=Math.max(Number(room.cloud_round_index)||0,Number(next.cloud_round_index)||0);
 return merged;
}
// Trạng thái phòng mới từ máy chủ; nếu vòng đã qua thì hiện đáp án vòng đang xem.
function applyRoom(next){
 if(!room||!next||next.id!==room.id)return false;
 const previous=nextIndex();
 room=mergeRoom(next);
 const advanced=twoMisses(room)&&nextIndex()>previous;
 if(advanced&&room.status==='playing'&&previous<30){
  const done=room.word_list&&room.word_list[previous];
  showRoundReveal(previous,'✅ Vòng đã hoàn thành. Đáp án: '+(done&&done.en||''));
  if(room.status==='playing')$('ldd-cloud-round').textContent='Câu '+(previous+1)+'/30';
  renderScores();
 }else render();
 return advanced;
}
// Đọc một dòng rất nhỏ để người chơi không phải chờ khi kênh trực tiếp bị chậm.
async function checkRound(){
 if(!room||!sb||roundChecking||!opened||document.hidden||!twoMisses(room))return;
 roundChecking=true;const id=room.id;lastRoundCheck=Date.now();
 try{
  const {data,error}=await sb.from('ldd_shooter_rooms').select('id,status,cloud_round_index,host_user_id').eq('id',id).maybeSingle();
  if(error||!data||!room||room.id!==id)return;
  if(data.status!==room.status||data.host_user_id!==room.host_user_id||Number(data.cloud_round_index)>nextIndex()){applyRoom(data);await snapshot();}
 }catch(_){}
 finally{roundChecking=false;}
}
function announceRound(){
 if(!channel||!room)return;
 const p=channel.send({type:'broadcast',event:'cloud-advanced',payload:{room:room.id}});if(p&&p.catch)p.catch(()=>{});
}
function setRoom(r){
 if(!cloud(r))throw Error('Mã phòng thuộc một trò chơi khác.');
 const changed=!room||room.id!==r.id;room=changed?r:mergeRoom(r);localStorage.setItem(storeKey(),room.code);
 if(changed){shots.clear();players=[];shown=-1;pending=false;wrongCount=0;wrongRound=-1;passedRound=-1;}
 render();
}
async function createRoom(){
 if(busy)return;busy=true;$('ldd-cloud-create').disabled=true;
 try{
  if(!me)await identity();
  const grammar=window.LDDGameGrammar&&window.LDDGameGrammar.isGrammar('cloud');
  notify('Đang tạo 30 câu hỏi…');
  const bank=grammar?window.LDDCloudBank.makeGrammar(window.LDDGameGrammar.selectedGrade('cloud')):
   window.LDDCloudBank.makeVocabulary(await window.LDDCloudBank.topics(),$('ldd-cloud-topic').value);
  const validated=window.LDDCloudBank.markRoom(bank);
  const {data,error}=await client().rpc('ldd_cloud_create_v2',{p_words:validated.words,p_topic:validated.topic,p_name:me.name,p_capacity:Number($('ldd-cloud-players').value)});
  if(error)throw error;stopLive();setRoom(data);players=[{user_id:me.id,display_name:me.name,slot:1}];
  notify('Đã tạo phòng! Mời 1–3 người vào cùng mã.','success');await resume();
 }catch(e){notify(translateErr(e),'error');}
 finally{busy=false;$('ldd-cloud-create').disabled=false;}
}
async function attachCode(code){
 if(!me)await identity();
 const {data,error}=await client().rpc('ldd_cloud_join',{p_code:code,p_name:me.name});
 if(error)throw error;stopLive();setRoom(data);
}
async function joinRoom(){
 if(busy)return;const code=$('ldd-cloud-code').value.trim().toUpperCase();
 if(!/^[A-F0-9]{6}$/.test(code))return notify('Mã phòng gồm 6 chữ/số từ A–F và 0–9.','error');
 busy=true;$('ldd-cloud-join').disabled=true;
 try{await attachCode(code);notify('Đã vào phòng!','success');await resume();sendJoin();}
 catch(e){notify(translateErr(e),'error');}
 finally{busy=false;$('ldd-cloud-join').disabled=false;}
}
function subscribe(){
 if(!room||channel||!opened||document.hidden)return;const id=room.id;
 channel=client().channel('ldd-cloud-'+id,{config:{broadcast:{ack:true}}})
 .on('postgres_changes',{event:'INSERT',schema:'public',table:'ldd_shooter_claims',filter:'room_id=eq.'+id},p=>{
  if(p.new&&p.new.room_id===id)applyShot(p.new);
 })
 .on('postgres_changes',{event:'*',schema:'public',table:'ldd_shooter_players',filter:'room_id=eq.'+id},()=>snapshot())
 .on('postgres_changes',{event:'UPDATE',schema:'public',table:'ldd_shooter_rooms',filter:'id=eq.'+id},p=>{
  if(!room||!p.new||p.new.id!==id)return;
  applyRoom(p.new);
  if(room.status==='finished'){updateNextCountdown();snapshot();}
 })
 .on('broadcast',{event:'cloud-advanced'},()=>checkRound())
 .on('broadcast',{event:'cloud-joined'},()=>snapshot())
 .subscribe(status=>{
  if(status==='SUBSCRIBED'){snapshot();sendJoin();}
  if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')notify('Kết nối trực tiếp gián đoạn.','error');
 });
}
function sendJoin(){if(!channel||!room)return;const p=channel.send({type:'broadcast',event:'cloud-joined',payload:{room:room.id}});if(p&&p.catch)p.catch(()=>{});}
async function snapshot(){
 if(!room||refreshing||!sb)return;refreshing=true;const id=room.id;
 try{
  const [a,b]=await Promise.all([
    sb.from('ldd_shooter_players').select('room_id,user_id,slot,display_name').eq('room_id',id).order('slot').limit(4),
    sb.from('ldd_shooter_claims').select('room_id,word_index,user_id,claimed_at').eq('room_id',id).limit(30)
  ]);
  if(a.error)throw a.error;if(b.error)throw b.error;
  if(!room||room.id!==id)return;
  players=a.data||[];for(const s of b.data||[])shots.set(Number(s.word_index),s);
  render();
  if(twoMisses(room))await refreshOwnWrong();
 }catch(e){notify('Không tải được danh sách người chơi: '+translateErr(e),'error');}
 finally{refreshing=false;}
}
async function refreshOwnWrong(){
 if(!room||!me||!twoMisses(room)||wrongLoading)return;
 const id=room.id,index=nextIndex();if(index>=30)return;
 wrongLoading=true;
 try{
  const {data,error}=await client().from('ldd_cloud_wrong_attempts').select('wrong_count')
    .eq('room_id',id).eq('round_index',index).eq('user_id',me.id).maybeSingle();
  if(error)throw error;
  if(room&&room.id===id&&nextIndex()===index&&!pending){
   wrongRound=index;wrongCount=Math.max(wrongCount,Number(data&&data.wrong_count||0));
   updateChances();
  }
 }catch(e){notify('Không tải được số lượt sai: '+translateErr(e),'error');}
 finally{wrongLoading=false;}
}
function setText(el,text){if(el.textContent!==text)el.textContent=text;}
function updateChances(){
 const el=$('ldd-cloud-chances');if(!el)return;
 const current=nextIndex();
 if(!room||!twoMisses(room)){setText(el,'');return;}
 if(wrongRound!==current){wrongRound=current;wrongCount=0;}
 setText(el,wrongCount>=2?'⛔ Đã mất lượt vòng này. Chờ người khác hoặc câu tiếp theo.':
  wrongCount===1?'⚠️ Sai 1/2: chỉ còn 1 cơ hội chọn.':'✅ Bạn có thể chọn sai tối đa 1 lần. Sai lần 2 sẽ mất lượt.');
 const lock=wrongCount>=2;
 $('ldd-cloud-words').querySelectorAll('button').forEach(b=>{if(lock)b.disabled=true;});
}
async function sync(){
 if(!room||syncBusy||!opened||document.hidden)return;
 syncBusy=true;const id=room.id;
 try{
  const {data,error}=await client().rpc('ldd_cloud_join',{p_code:room.code,p_name:me.name});
  if(error)throw error;if(!room||room.id!==id)return;
  if(cloud(data))applyRoom(data);await snapshot();
 }catch(e){notify('Lỗi đồng bộ: '+translateErr(e),'error');}
 finally{syncBusy=false;}
}
async function resume(){
 if(!room||!opened||document.hidden)return;
 subscribe();await sync();
 clearInterval(liveTimer);liveTimer=setInterval(()=>{if(room&&room.status==='playing'&&opened&&!document.hidden){render();}},350);
 clearInterval(lobbyTimer);lobbyTimer=setInterval(()=>{
  if(!opened||document.hidden||!room)return;
  if(room.status==='lobby'){sync();return;}
  if(room.status==='playing'&&Date.now()-lastBackgroundSync>=12000){
    lastBackgroundSync=Date.now();sync();return;
  }
  if(room.status==='playing'&&Number(room.capacity)>1&&Date.now()-lastRoundCheck>=3000)checkRound();
 },1800);
}
async function startRoom(){
 if(!room||!me||busy||room.host_user_id!==me.id)return;busy=true;$('ldd-cloud-start').disabled=true;
 try{
  const {data,error}=await client().rpc('ldd_shooter_start',{p_room:room.id});
  if(error)throw error;room=mergeRoom(data);render();notify('Bắt đầu! Hãy chọn từ đúng nhanh nhất.','success');await resume();
 }catch(e){notify(translateErr(e),'error');}
 finally{busy=false;$('ldd-cloud-start').disabled=false;}
}
function nextIndex(){if(twoMisses(room))return Math.min(30,Math.max(0,Number(room.cloud_round_index)||0));for(let i=0;i<30;i++)if(!shots.has(i))return i;return 30;}
function render(){
 if(!$('ldd-cloud-entry'))return;
 $('ldd-cloud-entry').hidden=!!room;
 $('ldd-cloud-lobby').hidden=!room||room.status!=='lobby';
 $('ldd-cloud-playing').hidden=!room||room.status!=='playing';
 $('ldd-cloud-finished').hidden=!room||room.status!=='finished';
 if(room&&room.status==='finished')startAutoReturn();else stopAutoReturn();
 $('ldd-cloud-panel').classList.toggle('is-cloud-playing',!!room&&room.status==='playing');
 const backBtn=$('ldd-cloud-back');if(backBtn)backBtn.textContent=room&&room.status==='playing'?'🚪 Thoát':'← Quay lại';
 if(!room)return;
 if(room.status==='lobby')renderLobby();
 if(room.status==='playing')renderPlaying();
 if(room.status==='finished')renderFinished();
}
function renderLobby(){
 $('ldd-cloud-room-code').textContent=room.code;
 $('ldd-cloud-lobby-hint').textContent=(room.topic_title||'')+' · '+players.length+'/'+room.capacity+' người · '+(Number(room.capacity)===1?'Chơi 1 người — bắt đầu ngay':players.length<2?'Cần thêm ít nhất 1 người':'Có thể bắt đầu');
 $('ldd-cloud-start').textContent=Number(room.capacity)===1?'▶ Bắt đầu một mình':'🚀 Bắt đầu';
 $('ldd-cloud-start').hidden=!(me&&room.host_user_id===me.id);
 const out=$('ldd-cloud-roster');out.replaceChildren();
 for(let i=1;i<=room.capacity;i++){
  const p=players.find(x=>Number(x.slot)===i),item=document.createElement('div');item.className='ldd-cloud-person';
  const name=document.createElement('strong');name.textContent=p?p.display_name||'Học viên':'Chỗ trống';
  const note=document.createElement('small');note.textContent=p?(p.user_id===room.host_user_id?'Chủ phòng':'Người chơi '+i):'Đang chờ';
  item.append(name,note);out.appendChild(item);
 }
}
function scoreMap(){const m=new Map(players.map(p=>[p.user_id,0]));shots.forEach(s=>m.set(s.user_id,(m.get(s.user_id)||0)+1));return m;}
function renderScores(){
 const m=scoreMap(),out=$('ldd-cloud-scores');out.replaceChildren();
 for(const p of players){
  const chip=document.createElement('div');chip.className='ldd-cloud-score'+(me&&p.user_id===me.id?' own':'');
  const name=document.createElement('span');name.textContent=p.display_name||'Học viên';
  const score=document.createElement('b');score.textContent=m.get(p.user_id)||0;chip.append(name,score);out.appendChild(chip);
 }
}
function renderSentence(q,answer){
 const el=$('ldd-cloud-sentence');el.replaceChildren();
 String(q.prompt||'').split('____').forEach((part,i,list)=>{
  el.appendChild(document.createTextNode(part));
  if(i<list.length-1){const blank=document.createElement('mark');blank.className='ldd-cloud-blank';blank.textContent=answer||' ? ';el.appendChild(blank);}
 });
}
function renderPlaying(){
 const current=nextIndex();if(current>=30)return;
 if(revealUntil){
  if(revealUntil>Date.now()){updateNextCountdown();return;}
  advanceRound();return;
 }
 updateNextCountdown();
 const q=room.word_list[current];if(!q)return;
 $('ldd-cloud-round').textContent='Câu '+(current+1)+'/30';
 $('ldd-cloud-topic-label').textContent=room.topic_title||'';
 $('ldd-cloud-kind').textContent=q.cloud_mode==='grammar'?'✏️ Ngữ pháp':'📖 Từ vựng';
 if(shown===current){updateChances();return;}
 renderScores();shown=current;pending=false;passedRound=Math.max(passedRound,current-1);
 if(wrongRound!==current){wrongRound=current;wrongCount=0;}
 $('ldd-cloud-feedback').textContent='Chọn 1 trong '+q.choices.length+' từ để hoàn thiện câu.';
 $('ldd-cloud-hint').textContent=q.hint||q.vi||'';
 renderSentence(q,null);
 const out=$('ldd-cloud-words');out.replaceChildren();
 const tones=['blue','purple','teal','gold','rose','green'];
 q.choices.forEach((value,i)=>{
  const btn=document.createElement('button');btn.type='button';btn.className='ldd-cloud-word';btn.textContent=value;
  // Use a coefficient coprime to 17; i*17 made every word the same size.
  btn.style.setProperty('--word-size',(13+((i*11+current*13+Number(room.seed||0))%17))+'px');
  btn.style.setProperty('--word-turn',(((i*7+current*3)%13)-6)+'deg');
  btn.style.setProperty('--word-lift',(((i*3+current)%11)-5)+'px');
  btn.dataset.tone=tones[(i+current)%tones.length];
  btn.addEventListener('click',()=>selectWord(btn,value,current));out.appendChild(btn);
 });
 updateChances();
}
async function selectWord(button,value,index){
 if(!room||room.status!=='playing'||pending||index!==nextIndex())return;
 if(twoMisses(room)&&wrongCount>=2)return;
 const q=room.word_list[index],id=room.id,strict=twoMisses(room);
 // Old rooms keep their original unlimited-guess 16-choice behaviour.
 if(!strict&&norm(q.en)!==norm(value)){
  button.classList.remove('wrong');void button.offsetWidth;button.classList.add('wrong');
  $('ldd-cloud-feedback').textContent='Chưa đúng! Hãy chọn từ khác.';return;
 }
 pending=true;
 // Phản hồi ngay khi chạm, không đợi máy chủ; điểm vẫn do máy chủ quyết định.
 const mark=norm(q.en)===norm(value)?'is-right':'wrong',unmark=()=>button.classList.remove('is-right','wrong');
 button.classList.add(mark);
 $('ldd-cloud-feedback').textContent='⏳ Đang kiểm tra đáp án…';
 $('ldd-cloud-words').querySelectorAll('button').forEach(b=>b.disabled=true);
 try{
  const call=strict
   ?client().rpc('ldd_cloud_answer',{p_room:id,p_round:index,p_choice:value})
   :client().rpc('ldd_shooter_claim',{p_room:id,p_word_index:index,p_typed:value});
  const {data,error}=await call;if(error)throw error;
  if(!room||room.id!==id)return;
  if(strict){
   if(!data||!data.ok){
    unmark();$('ldd-cloud-feedback').textContent='Đang cập nhật vòng chơi…';
    if(data&&Number(data.round_index)>nextIndex())applyRoom(Object.assign({},room,{cloud_round_index:Number(data.round_index)}));
    sync();return;
   }
   const result=data.result;
   // Phản hồi về một vòng mình đã rời đi thì không được ghi đè lên câu mới.
   if(result!=='correct'&&result!=='round_skipped'&&nextIndex()!==index)return;
   wrongRound=index;wrongCount=Number(data.wrong_count||0);
   if(result==='correct'){
    room.cloud_round_index=Math.max(nextIndex(),Number(data.round_index)||0);
    if(Number(data.round_index)===30)room.status='finished';
    applyShot({room_id:id,word_index:index,user_id:me.id,claimed_at:new Date().toISOString()});
    announceRound();
   }else if(result==='wrong_once'){
    button.classList.add('wrong');
    $('ldd-cloud-feedback').textContent='⚠️ Sai lần 1. Chỉ còn 1 cơ hội!';
   }else if(result==='lost_round'||result==='round_skipped'){
    button.classList.add('wrong');
    $('ldd-cloud-feedback').textContent=result==='round_skipped'
      ?'⛔ Sai lần 2. Tất cả đã mất lượt — chuyển câu mới.'
      :'⛔ Sai lần 2 — bạn mất lượt vòng này, chờ người khác.';
    if(result==='round_skipped'){
      room.cloud_round_index=Math.max(nextIndex(),Number(data.round_index)||0);
      if(Number(data.round_index)===30){room.status='finished';render();}
      else showRoundReveal(index,'⛔ Tất cả đã hết lượt. Đáp án đúng: '+q.en);
      announceRound();
    }
   }
   updateChances();
  }else if(data&&data.ok){
   applyShot({room_id:id,word_index:index,user_id:me.id,claimed_at:new Date().toISOString()});
  }else{
   unmark();$('ldd-cloud-feedback').textContent='⚡ Có người chọn nhanh hơn, đang chuyển câu…';
   await sync();
  }
 }catch(e){unmark();notify('Lỗi chấm điểm: '+translateErr(e),'error');await sync();}
 finally{
  pending=false;
  if(room&&room.id===id&&room.status==='playing'&&nextIndex()===index){
   $('ldd-cloud-words').querySelectorAll('button').forEach(b=>{b.disabled=(strict&&wrongCount>=2)||(strict&&b.classList.contains('wrong'));});
  }
 }
}
function updateNextCountdown(){
 const button=$('ldd-cloud-next'),note=$('ldd-cloud-next-note');if(!button||!note)return;
 if(!revealUntil){button.hidden=true;note.hidden=true;return;}
 const seconds=Math.max(0,Math.ceil((revealUntil-Date.now())/1000));
 button.hidden=false;note.hidden=false;
 setText(button,'➡ Câu tiếp theo');
 setText(note,seconds>0?'Tự động chuyển sau '+seconds+' giây nếu bạn chưa bấm.':'Đang chuyển sang câu tiếp theo…');
}
function showRoundReveal(index,feedback){
 if(!room||!room.word_list||!room.word_list[index]||index<=passedRound)return;
 if(revealedRound===index&&revealUntil>Date.now()){if(feedback)setText($('ldd-cloud-feedback'),feedback);updateNextCountdown();return;}
 const q=room.word_list[index];revealedRound=index;shown=index;pending=false;
 $('ldd-cloud-kind').textContent=q.cloud_mode==='grammar'?'✏️ Ngữ pháp':'📖 Từ vựng';
 $('ldd-cloud-hint').textContent=q.hint||q.vi||'';
 renderSentence(q,q.en);
 $('ldd-cloud-feedback').textContent=feedback||('✅ Đáp án đúng: '+q.en);
 $('ldd-cloud-words').querySelectorAll('button').forEach(b=>{b.disabled=true;});
 revealUntil=Date.now()+ROUND_REVEAL_MS;
 clearTimeout(revealTimer);
 updateNextCountdown();
 revealTimer=setTimeout(advanceRound,ROUND_REVEAL_MS);
}
function advanceRound(force){
 // Manual click advances even if a realtime refresh already cleared the reveal timer.
 if(!revealUntil&&!force)return;
 clearTimeout(revealTimer);revealTimer=0;revealUntil=0;revealedRound=-1;
 shown=-1;pending=false;updateNextCountdown();
 if(!room)return;
 // Render the next prompt synchronously instead of waiting for polling/realtime.
 if(room.status==='playing'){
  const next=nextIndex();
  if(next<30)renderPlaying();
  else render();
 }else render();
}
function applyShot(s){
 if(!room||s.room_id!==room.id)return;const i=Number(s.word_index);
 if(!Number.isInteger(i)||i<0||i>=30||shots.has(i))return;
 shots.set(i,s);
 if(twoMisses(room)){
  room.cloud_round_index=Math.max(Number(room.cloud_round_index)||0,i+1);
 }
 if(i===29)room.status='finished';
 if(room.status==='finished'){render();renderScores();return;}
 if(i<=passedRound){renderScores();return;}
 if(shown===i||nextIndex()>i){
  const q=room.word_list[i];
  showRoundReveal(i,(me&&s.user_id===me.id?'🎯 Bạn nhanh nhất! +1 điểm — ':'⚡ Một người chơi đã trả lời đúng — ')+q.en);
  renderScores();
 }else{shown=-1;render();}
}
function renderFinished(){
 const m=scoreMap(),out=$('ldd-cloud-results');out.replaceChildren();
 const early=Number(room.capacity)>1&&nextIndex()<30,head=document.querySelector('#ldd-cloud-finished h3');
 if(head)head.textContent=early?'VÁN CHƠI KẾT THÚC':'HOÀN THÀNH 30 CÂU!';
 players.slice().sort((a,b)=>(m.get(b.user_id)||0)-(m.get(a.user_id)||0)).forEach((p,i)=>{
  const div=document.createElement('div');div.className='ldd-cloud-result';
  const name=document.createElement('span');name.textContent=(['🥇','🥈','🥉','🏅'][i]||'🏅')+' '+(p.display_name||'Học viên');
  const score=document.createElement('strong');score.textContent=(m.get(p.user_id)||0)+' điểm';
  div.append(name,score);out.appendChild(div);
 });
 if(early){const note=document.createElement('p');note.innerHTML='<b>Ván kết thúc sớm vì các bạn khác đã thoát khỏi phòng.</b>';out.appendChild(note);}
}
async function leaveRoom(){
 if(!room)return;const old=room;resetRoom();
 if(old.status==='lobby'){try{await client().rpc('ldd_shooter_leave',{p_room:old.id});}catch(_){}}
}
// Hết ván: hiện bảng điểm vài giây rồi tự về màn chuẩn bị chơi (nút vẫn bấm được ngay).
const AUTO_RETURN_SECONDS=8;let returnTimer=null,returnEndsAt=0;
function stopAutoReturn(){if(returnTimer){clearInterval(returnTimer);returnTimer=null;}}
function startAutoReturn(){
 if(returnTimer)return;
 returnEndsAt=Date.now()+AUTO_RETURN_SECONDS*1000;
 const tick=()=>{
  const left=Math.ceil((returnEndsAt-Date.now())/1000),note=$('ldd-cloud-autoreturn');
  if(note)note.textContent='Tự động quay lại màn chuẩn bị sau '+Math.max(0,left)+' giây';
  if(left<=0){stopAutoReturn();resetRoom();}
 };
 tick();returnTimer=setInterval(tick,500);
}
function resetRoom(){
 stopAutoReturn();stopLive();if(me)localStorage.removeItem(storeKey());
 room=null;players=[];shots.clear();shown=-1;pending=false;wrongCount=0;wrongRound=-1;lastBackgroundSync=0;passedRound=-1;lastRoundCheck=0;render();notify('Chọn nội dung và tạo phòng mới.');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();