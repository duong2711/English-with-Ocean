import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Podcast MP3 synthesis has been intentionally disabled. Playback now uses
// an authorized, pre-existing MP3 URL stored in podcast_content.audio_url.
Deno.serve(async () => {
  return new Response(JSON.stringify({
    error: "Podcast MP3 synthesis is disabled. Attach an authorized MP3 URL instead.",
    code: "PODCAST_SYNTHESIS_DISABLED",
  }), {
    status: 410,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
});
