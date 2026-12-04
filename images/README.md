# Game images

Put your pictures here:

- `images/ai/`: AI-generated images
- `images/real/`: real photographs

JPEG, PNG, WebP, AVIF, GIF (first frame) and TIFF all work. Filenames don't matter
and are never shown to players.

When you run `npm run dev` or `npm run build` (Vercel runs the build on every push),
each picture is resized, stripped of metadata and given a random-looking name. The
answer key stays on the server.

Tips for a fair game:

- Avoid images with watermarks, captions or tool logos (e.g. "Made with …").
- Crop out obvious giveaways like six-fingered hands only if you want an easier game.
- Try to keep roughly the same number of AI and real images.
- Use school-appropriate pictures only: the game is public.
