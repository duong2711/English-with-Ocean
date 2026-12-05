import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SPEECH_KEY = Deno.env.get("AZURE_SPEECH_KEY") || "";
const SPEECH_REGION = Deno.env.get("AZURE_SPEECH_REGION") || "";
const SPEECH_TIER = (Deno.env.get("AZURE_SPEECH_TIER") || "").toUpperCase();
const SPEECH_ENABLED = Deno.env.get("AZURE_SPEECH_ENABLED") === "1";
const TEACHERS = new Set(["lddbaiu@gmail.com"]);
const PODCAST_ID = 16;
const SOURCE_VIDEO = "https://www.youtube.com/watch?v=FRI8QjViK7s";
const AUDIO_BUCKET = "listening_stage_audio";
const json = (data: unknown, status = 200, headers: Record<string,string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type":"application/json", "Cache-Control":"no-store", ...headers } });
const allowedOrigins = new Set(["https://lddenglish.page","https://www.lddenglish.page","https://duong2711.github.io"]);
function cors(req: Request) {
  const origin = req.headers.get("origin") || "";
  return {
    ...(allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin":origin, "Vary":"Origin" } : {}),
    "Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods":"POST, OPTIONS"
  };
}
function xmlEscape(value: string) {
  return value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
function parseMp3(bytes: Uint8Array) {
  let offset = 0;
  if (bytes.length > 10 && String.fromCharCode(...bytes.slice(0,3)) === "ID3") {
    const tagSize = ((bytes[6]&127)<<21)|((bytes[7]&127)<<14)|((bytes[8]&127)<<7)|(bytes[9]&127);
    offset = 10 + tagSize + ((bytes[5]&16) ? 10 : 0);
  }
  const frame = (at: number) => {
    if (at + 4 > bytes.length) return null;
    const h = ((bytes[at]<<24)|(bytes[at+1]<<16)|(bytes[at+2]<<8)|bytes[at+3]) >>> 0;
    if ((h & 0xffe00000) !== 0xffe00000) return null;
    const version=(h>>>19)&3, layer=(h>>>17)&3, bi=(h>>>12)&15, si=(h>>>10)&3, pad=(h>>>9)&1;
    if (version===1 || layer!==1 || bi===0 || bi===15 || si===3) return null;
    const mpeg1=version===3;
    const bitrates=mpeg1?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0]:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0];
    const sampleRate=[44100,48000,32000][si]/(version===2?2:version===0?4:1);
    const frameLength=Math.floor((mpeg1?144:72)*bitrates[bi]*1000/sampleRate)+pad;
    if (at+frameLength>bytes.length) return null;
    return {frameLength,sampleRate,samples:mpeg1?1152:576};
  };
  while (offset+4<bytes.length && !frame(offset)) offset++;
  if (offset+4>=bytes.length) throw new Error("Azure did not return a valid MP3 stream.");
  const start=offset;
  let frames=0,totalSamples=0,sampleRate=0;
  while (offset+4<=bytes.length) {
    const f=frame(offset);
    if (!f || (sampleRate && f.sampleRate!==sampleRate)) break;
    sampleRate=f.sampleRate;
    totalSamples+=f.samples;
    frames++;
    offset+=f.frameLength;
  }
  if (frames<10) throw new Error("MP3 output is incomplete.");
  return {audio:bytes.slice(start,offset),duration:totalSamples/sampleRate};
}
async function generatePodcastAudio(admin: ReturnType<typeof createClient>) {
  let uploadedPath = "";
  try {
    const {data:pod,error:readError}=await admin.from("podcast_content")
      .select("id,title,audio_url,segments,video_url,resource_url")
      .eq("id",PODCAST_ID).maybeSingle();
    if (readError || !pod) throw new Error("Could not load Podcast 16.");
    if (pod.video_url!==SOURCE_VIDEO) throw new Error("The saved YouTube source no longer matches this generator.");
    if (String(pod.audio_url || "").trim()) {
      await admin.from("podcast_content").update({
        audio_generation_status:"ready",
        audio_generation_error:null,
        audio_generation_updated_at:new Date().toISOString()
      }).eq("id",PODCAST_ID);
      return;
    }

    const segments=Array.isArray(pod.segments)?pod.segments:[];
    if (segments.length<10 || segments.length>60) throw new Error("The B1 script must contain between 10 and 60 lines before audio generation.");
    const english=segments.map((s:any)=>String(s?.en || "").trim());
    if (english.some(s=>!s || s.length>500)) throw new Error("A transcript line is empty or too long. Please review the script.");
    const fullText=english.join(" ");
    if (fullText.length>6000) throw new Error("The script exceeds the safe F0 length limit.");

    const ssmlText=english.map(s=>xmlEscape(s)+"<break time='320ms'/>").join(" ");
    const ssml="<speak version='1.0' xml:lang='en-GB'><voice name='en-GB-SoniaNeural'><prosody rate='95%'>"+ssmlText+"</prosody></voice></speak>";
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),110000);
    let tts:Response;
    try {
      tts=await fetch("https://"+SPEECH_REGION+".tts.speech.microsoft.com/cognitiveservices/v1",{
        method:"POST",
        headers:{
          "Ocp-Apim-Subscription-Key":SPEECH_KEY,
          "Content-Type":"application/ssml+xml",
          "X-Microsoft-OutputFormat":"audio-16khz-128kbitrate-mono-mp3",
          "User-Agent":"LDD-English-Podcast-Generator"
        },
        body:ssml,
        signal:controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }
    if (!tts.ok) {
      const detail=(await tts.text()).slice(0,350);
      throw new Error("Azure TTS returned HTTP "+tts.status+": "+detail);
    }
    const mp3=parseMp3(new Uint8Array(await tts.arrayBuffer()));
    if (mp3.audio.length<12000 || mp3.duration<60 || mp3.duration>600) throw new Error("Generated MP3 did not pass size or duration validation.");

    const weights=english.map(s=>s.split(/\\s+/).length*0.4+0.32);
    const totalWeight=weights.reduce((a,b)=>a+b,0);
    let elapsedWeight=0;
    const timedSegments=segments.map((s:any,i:number)=>{
      const seconds=Math.round(mp3.duration*elapsedWeight/totalWeight);
      elapsedWeight+=weights[i];
      return {...s,start:Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0"),speaker:s.speaker || "Maya"};
    });

    uploadedPath="podcast/generated/weekends-b1-ldd-"+crypto.randomUUID()+".mp3";
    const {error:uploadError}=await admin.storage.from(AUDIO_BUCKET).upload(uploadedPath,mp3.audio,{
      contentType:"audio/mpeg",cacheControl:"31536000",upsert:true
    });
    if (uploadError) throw new Error("Audio storage upload failed: "+uploadError.message);
    const audioUrl=admin.storage.from(AUDIO_BUCKET).getPublicUrl(uploadedPath).data.publicUrl;
    const publicResponse=await fetch(audioUrl,{method:"HEAD"});
    if (!publicResponse.ok) throw new Error("MP3 URL verification failed with HTTP "+publicResponse.status);

    const {data:updated,error:updateError}=await admin.from("podcast_content")
      .update({
        audio_url:audioUrl,
        segments:timedSegments,
        audio_generation_status:"ready",
        audio_generation_error:null,
        audio_generation_updated_at:new Date().toISOString()
      })
      .eq("id",PODCAST_ID).eq("video_url",SOURCE_VIDEO).eq("audio_url","")
      .select("id,title,audio_url,video_url,resource_url,segments")
      .maybeSingle();
    if (updateError || !updated) throw new Error("The podcast row changed during generation; the uploaded MP3 was rolled back.");
    console.log("[podcast-synthesize] Podcast 16 MP3 ready", JSON.stringify({
      bytes:mp3.audio.length,
      duration_seconds:Math.round(mp3.duration),
      voice:"en-GB-SoniaNeural",
      tier:"F0"
    }));
  } catch (error) {
    const message=String(error instanceof Error ? error.message : error).slice(0,700);
    console.error("[podcast-synthesize] Background generation failed:",message);
    if (uploadedPath) {
      try { await admin.storage.from(AUDIO_BUCKET).remove([uploadedPath]); } catch (_) {}
    }
    await admin.from("podcast_content").update({
      audio_generation_status:"failed",
      audio_generation_error:message,
      audio_generation_updated_at:new Date().toISOString()
    }).eq("id",PODCAST_ID);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method==="OPTIONS") return new Response(null,{headers:cors(req)});
  if (req.method!=="POST") return json({error:"Method not allowed"},405,cors(req));
  const auth=req.headers.get("Authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return json({error:"Please sign in again."},401,cors(req));
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SERVICE_ROLE_KEY) return json({error:"Supabase service is not configured."},503,cors(req));

  const authClient=createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{global:{headers:{Authorization:auth}}});
  const {data:{user},error:authError}=await authClient.auth.getUser(auth.slice(7));
  if (authError || !user || user.is_anonymous || !user.email || !TEACHERS.has(user.email.toLowerCase()))
    return json({error:"Only an authorised LDD English teacher can generate podcast audio."},403,cors(req));

  if (!SPEECH_ENABLED || SPEECH_TIER!=="F0") return json({error:"Azure Speech is not explicitly enabled on the F0 free tier. No audio was generated and no paid tier was used."},412,cors(req));
  if (!SPEECH_KEY || !/^[a-z0-9-]{2,32}$/.test(SPEECH_REGION)) return json({error:"Azure Speech credentials are missing or invalid."},503,cors(req));

  const body=await req.json().catch(()=>null);
  if (Number(body?.podcast_id)!==PODCAST_ID) return json({error:"This generator is currently assigned only to Podcast 16."},400,cors(req));

  const admin=createClient(SUPABASE_URL,SERVICE_ROLE_KEY,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:pod,error:readError}=await admin.from("podcast_content")
    .select("id,title,audio_url,video_url,audio_generation_status,audio_generation_updated_at")
    .eq("id",PODCAST_ID).maybeSingle();
  if (readError || !pod) return json({error:"Could not load Podcast 16."},503,cors(req));
  if (pod.video_url!==SOURCE_VIDEO) return json({error:"The saved YouTube source no longer matches this generator."},409,cors(req));
  if (String(pod.audio_url || "").trim()) return json({
    ok:true,status:"ready",already_exists:true,audio_url:pod.audio_url
  },200,cors(req));

  const status=String(pod.audio_generation_status || "idle");
  const updatedAt=pod.audio_generation_updated_at ? new Date(pod.audio_generation_updated_at).getTime() : 0;
  const stillFresh=updatedAt>0 && (Date.now()-updatedAt)<15*60*1000;
  if (status==="processing" && stillFresh) return json({
    ok:true,status:"processing",message:"Audio generation is already running."
  },202,cors(req));

  const {error:claimError}=await admin.from("podcast_content").update({
    audio_generation_status:"processing",
    audio_generation_error:null,
    audio_generation_updated_at:new Date().toISOString()
  }).eq("id",PODCAST_ID).eq("audio_url","");
  if (claimError) return json({error:"Could not start the audio generation job: "+claimError.message},503,cors(req));

  // Return immediately. Supabase keeps this task alive after the HTTP response.
  EdgeRuntime.waitUntil(generatePodcastAudio(admin));
  return json({
    ok:true,status:"processing",
    message:"Podcast MP3 generation has started in the background."
  },202,cors(req));
});
