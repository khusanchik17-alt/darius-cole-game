# textures/

No image files are shipped. Building windows, road markings and lamp glow are
generated at runtime on canvas (see `js/world.js`), and character colours are
flat materials baked into `models/character.glb`. This keeps the download small
and avoids high-resolution assets on entry-level phones.
