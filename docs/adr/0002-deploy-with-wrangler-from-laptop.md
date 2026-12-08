---
status: accepted
---

# Deploys run with `wrangler deploy` from the laptop, not Workers Builds

Publishing a post already requires running wrangler from the laptop, to upload its narration to R2 (ADR 0001). Since that can't move to CI, deploying moved to the laptop too, with a script that builds and runs `wrangler deploy`. The Workers Builds Git integration is disconnected, which removes GitHub from the deploy path. Pushing to GitHub now only backs up the source.

## Consequences

- The deploy script refuses to run while the working tree has uncommitted changes, so production always matches a commit.
- Run the script with `pnpm run deploy`, or give it another name, because `pnpm deploy` is a pnpm built-in.
- A force push to `main` (such as the history rewrite in ADR 0001) no longer triggers a deploy.
