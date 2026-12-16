#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
destination=${1:-public-dist}
mkdir "$destination"
cp .nojekyll robots.txt *.html *.js *.css discord-activity.json "$destination/"
cp -R data experiences fakesite skills oedro-editor rclone-macmini r show "$destination/"
rsync -a --exclude='/onboarding/*.webp' --exclude='/loyalty/M02.png' --exclude='/loyalty/S02.png' assets/ "$destination/assets/"
python3 -B scripts/build-team-pages.py "$destination"
