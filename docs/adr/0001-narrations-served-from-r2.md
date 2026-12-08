---
status: accepted
---

# Narrations are served from R2 and kept out of the repo

Workers Static Assets ignore `Range` headers and cap each file at 25 MiB, so narrations played from `public/audio/` couldn't seek and would soon hit the size limit (see `docs/r2-audio-range-requests.md`). The site must stay static, with no Worker running on any request. So narrations are served from the public R2 bucket `static` on the custom domain `static.aelitneg.com`, under `audio/`. Each post that has a narration names its full URL in frontmatter: `audio.url`, plus `audio.length` in bytes. These mirror the RSS enclosure's `url` and `length`.

Narrations are not stored in the repo, just as the DAW projects they come from are not. The repo holds the words, and R2 holds the published copy of the sound. The two MP3s that used to live in `public/audio/` were removed from git history as well, so the repo stays small.

## Considered options

- **Same-origin Astro endpoint reading R2 through a binding.** Rejected because it runs a Worker on every play and seek.
- **Workers Caching in front of static assets, or slicing ranges in the Worker.** Rejected because they need per-request compute and still hit the 25 MiB limit.
- **Narrations in the repo under `audio/`, uploaded from there.** Rejected because they would grow the repo by 12–20 MB per post for files that already have a home outside it.
- **Filenames derived from the post id.** Rejected because an explicit URL lets a narration be renamed or fixed without touching the post's id.

## Consequences

- Narrations are overwritten in place to fix them, so objects are uploaded with `Cache-Control: public, max-age=86400`, not `immutable`. To fix one: re-upload it to the same key, purge the URL at the edge, update `length` if the size changed, and deploy. Listeners who played the narration in the last day get the fix within 24 hours.
- `length` is read from the published copy's `content-length`, not from the local file.
- `public/_redirects` sends the two old `aelitneg.com/audio/*.mp3` URLs to R2 with `301`. Narrations published after this decision never had a same-origin URL.
- `astro dev` plays the production URLs, so a narration has to be uploaded before its post can be previewed with audio.
- Commit SHAs from before the history rewrite no longer exist.
