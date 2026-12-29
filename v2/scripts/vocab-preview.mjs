// Added only to the generated local host script inside the existing vocabulary closure.
export function addWords(source) {
  const anchor = 'window.vocabTap = {'
  if (source.split(anchor).length !== 2) throw Error('Review LDD vocabulary integration')
  return source.replace(
    anchor,
    () =>
      `
 window.lddPreviewWords={
   list:async()=>{
     const owner=currentUserId
     if(!owner)return []
     await ensureMyVocabLoaded()
     if(owner!==currentUserId) return []
     return myVocabList.map(v=>({id:'account/'+v.id,en:v.word,vi:v.meaning,ipa:v.phonetic,
       ex:v.example_en,tr:v.example_vi,usage:v.usage_note,source:v.source_title,
       type:v.word_type?formatMyVocabWordType(v.word_type):'', learned:isVocabWordLearned(v.id),
       score:recordedPronunciationForWord(v.word_norm||v.word)?.score}))
   },
   frames:async(grade,unit)=>{
     const owner=currentUserId
     if(!owner||!Number.isInteger(grade)||grade<1||grade>12||!unit)return []
     const {data,error}=await sb.from('thcs_story_frames')
      .select('frame_index,image_url,content_html,keywords').eq('grade',grade)
      .eq('unit_id',unit).order('frame_index',{ascending:true}).limit(24)
     if(error||owner!==currentUserId)throw Error('Unavailable')
     return data||[]
   },
   score:async(text,clip,signal,singleWord)=>{
     const owner=currentUserId
     if(!owner||!text||!clip.size||signal.aborted)throw Error('Unavailable')
     if(singleWord){
       const audio=await blobToBase64(clip)
       if(signal.aborted||owner!==currentUserId)throw Error('Session changed')
       const result=await scorePronunciationCF(text,audio,clip.type)
       if(signal.aborted||owner!==currentUserId||!Number.isFinite(result.score))throw Error('Unavailable')
       return {score:result.score,transcript:result.transcript||''}
     }
     const context=new (window.AudioContext||window.webkitAudioContext)()
     let audio
     try{ audio=await blobToBase64(encodeAzureWordWav(await context.decodeAudioData(await clip.arrayBuffer()))) }
     finally{await context.close()}
     if(signal.aborted||owner!==currentUserId)throw Error('Session changed')
     const {data,error}=await sb.functions.invoke('azure-pronounce-sentence',{
       body:{mode:'sentence',word:text,audio,mimeType:'audio/wav'},signal
     })
     if(error||owner!==currentUserId||data?.error||data?.code||data?.scoring!=='azure-pronunciation-assessment-v1'||!data.transcript||!Number.isFinite(Number(data.score)))throw Error('No score')
     return {score:Math.max(0,Math.min(100,Number(data.score))),transcript:data.transcript}
   }
 }
 ` + anchor,
  )
}
