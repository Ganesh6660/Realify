# Game images

Put your pictures here:

- `images/ai/`: AI-generated images
- `images/real/`: real photographs

JPEG, PNG, WebP, AVIF, GIF (first frame) and TIFF all work. Filenames don't matter
and are never shown to players.

**These folders are not committed to Git.** The folder names are the answers, and
the repository is public. Keep your own copy of the originals.

To put them in the game, run:

```bash
npm run images:upload             # add new pictures
npm run images:upload -- --prune  # also remove pictures deleted from these folders
```

Each picture is resized, stripped of metadata and given a random-looking name, then
stored in a private Supabase bucket. The answers are stored in the database, readable
only by the server. The live site picks up changes within about a minute.

Tips for a fair game:

- Avoid images with watermarks, captions or tool logos (e.g. "Made with …").
- Try to keep roughly the same number of AI and real images. The game says "half of these are fake".
- Use school-appropriate pictures only: the game is public.
