# aelitneg.com

## Deployment

_If not publishing blog post skip to step 4._

1. Upload audio file to R2
   ```sh
   pnpm exec wrangler r2 object put static/audio/<filename> \
   --file <path-to-file> \
   --content-type audio/mpeg \
   --cache-control "public, max-age=86400" \
   --remote
   ```
1. Get content-length of uploaded file
   ```sh
   curl -sI <url>
   ```
1. Set `audio.url` and `audio.length` in frontmatter
1. Commit and push changes
1. Run deploy script
   ```sh
   # IMPORTANT: must use run
   pnpm run deploy
   ```

## Accessibility

Tips for better accessibility:

- Use `aria-label` to describe the destination of links.
- Use `alt` to describe the content of images.
- Use "(opens in new tab)" to announce new tab to screen readers.

## Licensing

The source code of this website is licensed under the [MIT License](LICENSE-MIT.txt).

The content of this website (text, images, and other media) is licensed under [NON-AI CC0 1.0](LICENSE-NON-AI-CC0.txt).
