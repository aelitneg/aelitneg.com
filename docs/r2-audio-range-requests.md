# Serving blog audio with HTTP Range support (R2 vs. Workers Static Assets)

Research notes, 2026-12-08. Repo state at the time: `wrangler` 4.171.0, `@astrojs/cloudflare` 14.4.10, `astro` 7.4.14 (CLAUDE.md still says Astro 6). Audio files are `public/audio/creating-for-humans.mp3` (11.97 MB) and `public/audio/good-enough-v2-final-edit.mp3` (17.6 MB). They are referenced as `/audio/${post.id}.mp3` in `src/pages/blog/[id].astro` (`<audio controls>`) and `src/pages/rss.xml.ts` (the RSS `enclosure`).

Note: the brief mentioned staged `src/worker.ts` and `worker-configuration.d.ts` files. Neither exists in the working tree and nothing is staged (`git status` is clean). Commit `911ade8` ("Enable range requests support ... via run_worker_first") only removes a trailing comma from `wrangler.jsonc`, so `run_worker_first` is not configured today.

## TL;DR

- **The premise is correct.** Workers Static Assets do not support byte-range requests. A `Range` header is ignored and the whole file comes back as a `200`. This holds in `wrangler dev`, in `vite preview` and in production. Cloudflare stated this on 2026-11-13 and moved the request to a feature discussion ([workers-sdk#8967](https://github.com/cloudflare/workers-sdk/issues/8967), [discussion #16894](https://github.com/cloudflare/workers-sdk/discussions/16894)). `run_worker_first` does not help on its own: the Worker still gets the asset from the same asset service.
- **Wrangler does not upload anything to R2 as part of `wrangler deploy`.** Its only object upload command is `wrangler r2 object put`. It sends one object at a time, up to 315 MB, and there is no bulk or sync command ([R2 upload docs](https://developers.cloudflare.com/r2/objects/upload-objects/); local `wrangler r2 object --help` lists only `get`, `put` and `delete`).
- **Recommendation:** keep audio in R2 and treat uploading it as a separate, rare step. Audio changes once per post (about monthly), not on every deploy. You run one `wrangler r2 object put` command per new episode, by hand or as a pre-deploy step in CI. Serve it either:
  - **(A)** through an R2 custom domain (`static.aelitneg.com`, objects under `audio/`), which needs no Worker code, or
  - **(B)** through a same-origin Astro endpoint, `/audio/[file].ts`, that uses an R2 binding and returns `206` (about 30 lines, following the documented R2 pattern).

  The deploy pipeline itself (`astro build && wrangler deploy`) does not change in either case.

- **Size limit:** each static asset can be at most 25 MiB ([Workers limits](https://developers.cloudflare.com/workers/platform/limits/)), and the newest episode is already 17.6 MB. Longer episodes will hit that limit no matter how Range is handled, which is a separate reason to move audio off static assets.
- **Untested option without R2:** Workers Caching (`"cache": { "enabled": true }`) slices `Range` requests out of a cached full `200` response. It might cover `/audio/*` if a `run_worker_first` route returns `env.ASSETS.fetch(...)`. The docs don't say whether this works for asset responses, so it needs a test. It also does nothing about the 25 MiB limit.

## Decision (2026-12-08)

**Option A: serve audio from a public R2 bucket on a custom domain.**

- **Why:** the site should stay static, with no compute (no Worker invocation) on any request. Option B would run a Worker on every audio request, and so would C and D. Option A serves the files straight from R2 and Cloudflare's cache, with no code.
- **What it costs:**
  - Audio URLs become absolute, both in `<audio src>` and in the RSS `enclosure`.
  - `astro dev` needs a base URL for the audio, or a local copy that is not deployed.
  - Uploading each new episode is a separate manual step: one `wrangler r2 object put`.
- **Validated:** a test bucket on a custom domain behaved correctly. See "Validation results" below.

**Implementation decisions (2026-12-08, later the same day).** These are recorded in `docs/adr/0001-narrations-served-from-r2.md` and `docs/adr/0002-deploy-with-wrangler-from-laptop.md`, and the checklist is tracked in a GitHub issue. They replace parts of this document:

- **Naming:** the bucket is named `static`, not `aelitneg-audio`, and it is served at `static.aelitneg.com/audio/`.
- **Cache policy:** objects use `Cache-Control: public, max-age=86400`, not the `immutable` value in section 4, so a narration can be fixed in place.
- **Frontmatter:** each post names its full narration URL in `audio.url`. The URL is no longer built from `post.id`, so no shared base-URL constant is needed.
- **Master files:** they stay out of the repo, and `public/audio` is removed from git history. This answers open question 4: a person uploads, not CI.
- **Deploys:** they run with `wrangler deploy` from the laptop. Workers Builds is disconnected.
- **Commit SHAs:** the history rewrite changes every SHA quoted in this document, such as `911ade8`.

## Validation results (2026-12-08)

Test object: `https://test.aelitneg.com/test.mp3`. This is a public R2 bucket on a proxied custom domain. The object is 17,608,232 bytes and was uploaded with `Content-Type: audio/mpeg`.

### curl

`HEAD` with no `Range` header returned `200`, `accept-ranges: bytes`, `content-type: audio/mpeg`, an `etag` and `cf-cache-status: DYNAMIC`.

Each `GET` with a `Range` header was run twice. The first request of the first pass was a cache `MISS`; every request after that was a `HIT`.

| Range                                       | Status | `Content-Range`                    | `Content-Length` |
| ------------------------------------------- | ------ | ---------------------------------- | ---------------- |
| `bytes=0-1` (Safari's first probe)          | 206    | `bytes 0-1/17608232`               | 2                |
| `bytes=0-` (how other browsers open a file) | 206    | `bytes 0-17608231/17608232`        | 17608232         |
| `bytes=1000000-2000000` (a seek)            | 206    | `bytes 1000000-2000000/17608232`   | 1000001          |
| `bytes=-1000` (the last 1000 bytes)         | 206    | `bytes 17607232-17608231/17608232` | 1000             |
| `bytes=0-17608231` (a full-length range)    | 206    | `bytes 0-17608231/17608232`        | 17608232         |

- **Same result from R2 and from the cache:** R2 answered the cache miss itself with `206`, and so did every cached response.
- **The 2022 problem did not occur:** that community report said a full-length range came back as `200` with no `Content-Range`. Here it came back as `206`.
- **Headers on the `206` responses:** they don't include `Accept-Ranges`. That is allowed: RFC 9110 doesn't require the header on a `206`.

### Browser

Playback was tested with a throwaway local HTML page holding a plain `<audio controls>` element. It loaded the test URL across origins, with no `crossorigin` attribute. The page tracked media events, the buffered and seekable ranges, and whether each seek landed where it was asked to. The duration loaded without downloading the whole file. Seeks to 25%, 50%, 90% and the last 5 seconds landed correctly and played back with no errors or stalls. The user opened the page locally in Safari on macOS and reported that every check passed. iOS Safari was not tested.

## 1. Verifying the premise: Static Assets and Range

| Claim                                                                                                                          | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Static assets ignore `Range` and return a full `200`                                                                           | Cloudflare's reply on [workers-sdk#8967](https://github.com/cloudflare/workers-sdk/issues/8967) (opened 2025-04-16, closed 2026-11-13): "Workers static assets don't currently support byte-range requests, so a `Range` header is ignored and the whole file is returned with a `200` in `wrangler dev`, `vite preview` and production alike." The feature request is tracked at [discussion #16894](https://github.com/cloudflare/workers-sdk/discussions/16894) (1 upvote as of today). |
| Docs list only `Content-Type`, `Cache-Control`, `ETag` and `CF-Cache-Status` as default asset headers, with no `Accept-Ranges` | [Static assets headers](https://developers.cloudflare.com/workers/static-assets/headers/). `Cache-Control` is sent only "when the request does not have an `Authorization` or `Range` header."                                                                                                                                                                                                                                                                                             |
| The local asset worker has no range code                                                                                       | `miniflare@5.20261201.0-beta/.../workers/assets/assets.worker.js` (bundled from `workers-shared/asset-worker`) mentions `Range` only in `isCacheable()`. Nothing in it produces `206` or `Content-Range`.                                                                                                                                                                                                                                                                                  |
| `vite dev` / `astro dev` behaves differently                                                                                   | Per #8967, `vite dev` returns `206` because Vite serves `public/` itself. This explains why playback works locally in `astro dev` but not in production.                                                                                                                                                                                                                                                                                                                                   |
| `run_worker_first`                                                                                                             | This setting only decides whether your Worker runs before the asset lookup ([binding docs](https://developers.cloudflare.com/workers/static-assets/binding/)). `env.ASSETS.fetch()` goes to the same asset service, which ignores `Range`. To get a `206` you would have to slice the body yourself (Option D below).                                                                                                                                                                      |

## 2. R2 Range support

**Worker binding.** `R2GetOptions.range` accepts an `R2Range` or a `Headers` object, and `onlyIf` accepts an `R2Conditional` or `Headers` ([Workers API reference](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/)). Passing `Headers` for `range` has been supported since 2022-08-12 (Workers changelog, via [llms-full.txt](https://developers.cloudflare.com/workers/llms-full.txt)). The documented range example in [Workers API usage](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/) works like this:

- It passes `request.headers` as `range`.
- It ignores `Range` when `If-Range` is present.
- It returns `200` when the range covers the whole object, and otherwise `206` with `Content-Range` built from `object.range`.
- It maps the R2 error `(10039)` to `416` with `Content-Range: bytes */<size>`.

R2 does not set `Content-Range` for you, and an older docs example left it out ([cloudflare-docs#5087](https://github.com/cloudflare/cloudflare-docs/issues/5087)). A sketch of the handler, based on that pattern (not tested):

```ts
// e.g. src/pages/audio/[file].ts  (export const prerender = false)
import { env } from 'cloudflare:workers';

export async function GET({ params, request }) {
  const key = params.file!;
  const ifRange = request.headers.has('If-Range');
  let obj;
  try {
    obj = await env.AUDIO.get(key, {
      onlyIf: request.headers,
      range: ifRange ? undefined : request.headers,
    });
  } catch (e) {
    if (String(e).includes('(10039)')) {
      const head = await env.AUDIO.head(key);
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${head?.size ?? 0}` },
      });
    }
    throw e;
  }
  if (obj === null) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  obj.writeHttpMetadata(headers); // Content-Type etc. from upload metadata
  headers.set('ETag', obj.httpEtag);
  headers.set('Accept-Ranges', 'bytes');
  if (!('body' in obj)) return new Response(null, { status: 304, headers }); // precondition failed

  const r = obj.range as { offset?: number; length?: number } | undefined;
  if (r && r.length !== undefined && r.length !== obj.size) {
    const start = r.offset ?? 0;
    headers.set(
      'Content-Range',
      `bytes ${start}-${start + r.length - 1}/${obj.size}`,
    );
    headers.set('Content-Length', String(r.length));
    return new Response(obj.body, { status: 206, headers });
  }
  return new Response(obj.body, { status: 200, headers });
}
```

The docs example returns `412` when a precondition fails. For `If-None-Match` from a browser, `304` is the appropriate response, and the sketch returns that instead. Suffix ranges (`bytes=-500`) report `range.suffix` rather than `offset`. The sketch doesn't handle them yet. Access to bindings through `import { env } from 'cloudflare:workers'` is the documented Astro method ([Astro Cloudflare guide](https://docs.astro.build/en/guides/integrations-guide/cloudflare/)).

**Public bucket (custom domain or r2.dev).**

- Custom domains must be a zone in the same Cloudflare account. They can use Cloudflare Cache, but by default only some file extensions are cached, so you need a Cache Rule ([public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/)).
- r2.dev is "intended for non-production traffic" and is rate-limited (same page).
- The public-bucket docs don't mention Range at all. **Unverified from first-party docs.** A community report found that a public bucket returned `200` without `Content-Range` when the requested range covered the whole object, which upset Safari ([community thread, 2022](https://community.cloudflare.com/t/public-r2-bucket-doesnt-handle-range-requests-well/434221)). Test it yourself with `curl -sI -H 'Range: bytes=0-1' https://audio.example/x.mp3`, and again with a full-length range.
- On a proxied custom domain, the Cloudflare cache can serve ranges "from complete or partial cached files" ([Cache range requests](https://developers.cloudflare.com/cache/reference/range-requests/)).

## 3. Options compared

| Option                                                                                   | Deploy complexity                                                                                                                                                                              | Local dev                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | URL / CORS                                                                                                                                                                                                                                                                                                      | Cost (small site)                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. R2 public bucket on custom domain** (`static.aelitneg.com`, objects under `audio/`) | One-time: create the bucket and connect the domain. Per episode: one `r2 object put`. No code, no `wrangler.jsonc` change.                                                                     | `astro dev` cannot reach the bucket unless the URL points at the production domain. Use an env-based base URL, or keep a local copy in `public/` that is not deployed.                                                                                                                                                                                                                                                                                                                      | Cross-origin, absolute URL in both `<audio src>` and the RSS enclosure. Playing media in `<audio>` without `crossorigin` needs no CORS ([MDN crossorigin](https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/crossorigin)). You only need a bucket CORS policy if you later use `fetch` or Web Audio. | Egress is free. Free tier covers 10 GB-month and 10M Class B reads per month ([R2 pricing](https://developers.cloudflare.com/r2/pricing/)).                                                                                        |
| **B. R2 via binding + Astro endpoint** (same origin `/audio/*`)                          | One-time: create the bucket, add `r2_buckets` to `wrangler.jsonc`, add an endpoint of about 30 lines, remove `public/audio`. Per episode: one `r2 object put`. `wrangler deploy` is unchanged. | Works locally. Miniflare simulates R2 in `.wrangler/state`. Seed it with `wrangler r2 object put --local`, or set `"remote": true` on the binding to read the real bucket ([dev/testing](https://developers.cloudflare.com/workers/development-testing/), [local data](https://developers.cloudflare.com/workers/development-testing/local-data/)). The adapter passes `remoteBindings` and `persistState` through to the Cloudflare Vite plugin (`@astrojs/cloudflare` `dist/index.d.ts`). | Same origin, so URLs and the RSS feed don't change and there is no CORS.                                                                                                                                                                                                                                        | Each play hits the Worker: Worker requests plus R2 Class B reads per range request. Both are far inside free limits (100k requests/day on Workers Free, per [limits](https://developers.cloudflare.com/workers/platform/limits/)). |
| **C. Keep static assets + Workers Caching**                                              | Config only: `"cache": {"enabled": true}` (Wrangler ≥ 4.69), `run_worker_first: ["/audio/*"]`, and a handler that returns `env.ASSETS.fetch(req)` with a `Cache-Control` header.               | `astro dev` already serves ranges through Vite, but this setup cannot be tested locally.                                                                                                                                                                                                                                                                                                                                                                                                    | Same origin, nothing changes.                                                                                                                                                                                                                                                                                   | No separate pricing ([Workers Cache](https://developers.cloudflare.com/workers/cache/)).                                                                                                                                           |
| **D. Slice in the Worker** from `env.ASSETS.fetch()`                                     | Custom range parsing and streaming code, all yours to maintain.                                                                                                                                | Testable with `wrangler dev`.                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Same origin.                                                                                                                                                                                                                                                                                                    | Worker CPU per request.                                                                                                                                                                                                            |
| **E. Cloudflare Stream**                                                                 | Separate upload API and product. Video-oriented. Not researched further.                                                                                                                       | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Embed/player URLs.                                                                                                                                                                                                                                                                                              | Paid product.                                                                                                                                                                                                                      |

Notes on C:

- Workers Caching strips `Range` before calling the Worker, caches the full `200`, and returns `206` or `416` from the cache. If the Worker returns its own `206`, that response is not cached ([Workers Cache configuration](https://developers.cloudflare.com/workers/cache/configuration/)).
- **Unverified:** whether this applies to responses that come from `env.ASSETS.fetch()`. The docs don't mention assets.
- Responses are capped at the Free plan cache size "at launch" ([limitations](https://developers.cloudflare.com/workers/cache/limitations/)).
- The 25 MiB asset limit still applies.

Notes on D: it doesn't fix the 25 MiB limit, and it rebuilds what R2 already provides. Not recommended.

## 4. Deploy pipeline (the main concern)

**Short answer:** R2 adds one rarely-run command. Your normal deploy stays the same.

- `wrangler deploy` uploads the Worker and the `assets.directory` contents only. No config key syncs files into R2. Upload is done with `wrangler r2 object put <bucket>/<key> --file <path>`, which handles "files up to 315 MB and only allows one object at a time" ([upload objects](https://developers.cloudflare.com/r2/objects/upload-objects/), [Wrangler R2 commands](https://developers.cloudflare.com/workers/wrangler/commands/r2/)).
- Wrangler 4.171.0 has no `r2 bulk` or `r2 object sync` command (`pnpm exec wrangler r2 --help` lists only `object` and `bucket`). For directories, Cloudflare points you to rclone or another S3-compatible tool (same upload page). The page also mentions a newer `cf r2 objects put` CLI, which has the same one-object-at-a-time model.
- `put` needs `--remote` to write to the real bucket. Use `--local` to seed the dev bucket (`wrangler r2 object put --help`). The docs don't state the default.

**One-time setup (A or B):**

```sh
pnpm exec wrangler r2 bucket create aelitneg-audio
# A: connect custom domain in dashboard (R2 > bucket > Settings > Custom Domains)
#    or: pnpm exec wrangler r2 bucket domain add aelitneg-audio --domain static.aelitneg.com --zone-id <id>   (verify flags with --help)
# B: add to wrangler.jsonc:  "r2_buckets": [{ "binding": "AUDIO", "bucket_name": "aelitneg-audio" }]
#    then: pnpm generate-types
```

**Per new episode, by hand:**

```sh
pnpm exec wrangler r2 object put aelitneg-audio/audio/<post-id>.mp3 \
  --file ./audio/<post-id>.mp3 --content-type audio/mpeg \
  --cache-control "public, max-age=31536000, immutable" --remote
pnpm build && pnpm exec wrangler deploy   # unchanged
```

The `--content-type` value matters. `writeHttpMetadata` and the public bucket both serve whatever metadata was stored at upload.

**Bulk or idempotent (optional), with rclone** ([R2 rclone example](https://developers.cloudflare.com/r2/examples/rclone/); config `type = s3`, `provider = Cloudflare`, `endpoint = https://<accountid>.r2.cloudflarestorage.com`):

```sh
rclone copy ./audio r2:aelitneg-audio/audio --header-upload "Content-Type: audio/mpeg"
```

`rclone copy` only uploads changed files. The docs show `copy`, not `sync`.

**In CI:**

- **Workers Builds:** the deploy command defaults to `npx wrangler deploy` and can be changed. For example: `npx wrangler r2 object put ... --remote && npx wrangler deploy`. The default build token includes "Workers R2 Storage (edit)" ([Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)).
- **GitHub Actions:** [`cloudflare/wrangler-action`](https://github.com/cloudflare/wrangler-action) (v4.1.3, 2026-09-24) has `preCommands` and `postCommands` inputs for running extra `wrangler` commands before or after `deploy`.

The audio source files must live somewhere that CI can read: in the repo outside `public/`, or not in the repo at all if you upload by hand.

## 5. Local dev and URLs

- **Today:** `astro dev` serves `public/audio` through Vite, which supports Range, so local playback hides the production bug. `astro preview` / `wrangler dev` reproduce production behavior (#8967).
- **Option B:** the bucket is simulated locally and persisted in `.wrangler/state`, which Wrangler and the Vite plugin share. Seed it with `wrangler r2 object put aelitneg-audio/<key> --file <f> --local`, or use `"remote": true` on the binding to read production data in dev ([local data](https://developers.cloudflare.com/workers/development-testing/local-data/)). Remove `public/audio/*.mp3` so the assets layer doesn't serve those paths first (assets-first is the default routing, per [binding docs](https://developers.cloudflare.com/workers/static-assets/binding/)).
- **Option A:** `<audio src>` and the RSS `enclosure.url` become absolute (`https://static.aelitneg.com/audio/<id>.mp3`). Keep the base URL in one constant. No CORS is needed for plain `<audio>` playback (see table).

## 6. Cost and limits (small personal site)

- **R2 free tier:** 10 GB-month of storage, 1M Class A operations, 10M Class B operations per month. Egress is free ([pricing](https://developers.cloudflare.com/r2/pricing/)). Two episodes take about 30 MB.
- **R2 object size:** up to 5 GiB per single PUT and 5 TiB per object ([limits](https://developers.cloudflare.com/r2/platform/limits/)). Wrangler uploads are capped at 315 MB.
- **Workers Static Assets:** 25 MiB per file, and 20,000 files per version on Free ([limits](https://developers.cloudflare.com/workers/platform/limits/)).
- **Workers Free:** 100,000 requests per day. This matters only for Option B, where each seek is one request.
- **Billing detail:** the pricing page doesn't say explicitly whether binding reads count as Class B operations. GetObject is listed as Class B with no exception for bindings.

## Open questions

1. ~~Does a public R2 custom domain return a correct `206` with `Content-Range` for full-length ranges in Safari?~~ **Resolved 2026-12-08: yes.** See "Validation results".
2. ~~Does Workers Caching (Option C) apply to `env.ASSETS.fetch()` responses on a `run_worker_first` route?~~ No longer relevant: Option C would run a Worker on every request.
3. ~~Is Workers Caching GA or beta, and on which plans?~~ No longer relevant, for the same reason.
4. ~~Where should the master audio files live: in the repo outside `public/`, or only in R2?~~ **Resolved 2026-12-08: outside the repo.** A person uploads them from the laptop (ADR 0001).
5. CLAUDE.md says "Astro 6", but `astro` 7.4.14 is installed.

## Sources

- workers-sdk issue #8967: https://github.com/cloudflare/workers-sdk/issues/8967 ; discussion #16894: https://github.com/cloudflare/workers-sdk/discussions/16894
- Static assets headers: https://developers.cloudflare.com/workers/static-assets/headers/ ; binding / run_worker_first: https://developers.cloudflare.com/workers/static-assets/binding/
- Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Workers Caching: https://developers.cloudflare.com/workers/cache/ , /configuration/ , /limitations/
- Cache range requests: https://developers.cloudflare.com/cache/reference/range-requests/
- R2 Workers API reference: https://developers.cloudflare.com/r2/api/workers/workers-api-reference/ ; usage: https://developers.cloudflare.com/r2/api/workers/workers-api-usage/
- R2 public buckets: https://developers.cloudflare.com/r2/buckets/public-buckets/ ; limits: https://developers.cloudflare.com/r2/platform/limits/ ; pricing: https://developers.cloudflare.com/r2/pricing/
- R2 upload objects: https://developers.cloudflare.com/r2/objects/upload-objects/ ; rclone: https://developers.cloudflare.com/r2/examples/rclone/
- Wrangler R2 commands: https://developers.cloudflare.com/workers/wrangler/commands/r2/
- Dev/testing and local data: https://developers.cloudflare.com/workers/development-testing/ , https://developers.cloudflare.com/workers/development-testing/local-data/
- Workers Builds config: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
- wrangler-action: https://github.com/cloudflare/wrangler-action
- Astro Cloudflare adapter: https://docs.astro.build/en/guides/integrations-guide/cloudflare/
- Community (unofficial): https://community.cloudflare.com/t/public-r2-bucket-doesnt-handle-range-requests-well/434221 ; https://github.com/cloudflare/cloudflare-docs/issues/5087
- MDN crossorigin: https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/crossorigin
- Local: `wrangler --version` (4.171.0), `wrangler r2 --help`, `wrangler r2 object put --help`, miniflare `assets.worker.js`
