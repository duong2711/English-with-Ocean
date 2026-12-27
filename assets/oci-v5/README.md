# Oci V5 deployment checklist

This branch deliberately keeps the old sprite until all four approved V5 textures are available. Upload the exact binary files from the companion release to assets/oci-v5/ before merging:

- oci.webp
- weight.png
- blink.webp
- mouth.webp

The runtime verifies the texture dimensions before replacing the sprite. It has no Supabase dependency. Check the home card at 320, 360, 390, 600, 768, 1024, 1440 and 1920 pixels on each theme, including disabled effects, reduced motion and touch. Existing cache stamp workflow runs after merging to main. Do not merge this draft before uploading and verifying the four texture files.

The default daily-task companion (internal key `owl`) is also upgraded when the textures load. Purchased cat/frog/wolf companions, equipped item persistence, progress ring, milestone counts and recommendation data remain unchanged. Check swapping purchased animals and returning to the default. The legacy friend controller owns dialogue and keyboard/click reactions; the texture rig owns gaze, blinking and visual reactions. The same four textures are shared by both locations.
