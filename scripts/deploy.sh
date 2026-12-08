#!/bin/sh

set -e # Exit on error

if [ -n "$(git status --porcelain)" ]; then
    echo "Error: Cannot deploy uncommitted changes" >&2
    git status --short >&2
    exit 1
fi

astro build

wrangler deploy --message $(git rev-parse --short HEAD)
