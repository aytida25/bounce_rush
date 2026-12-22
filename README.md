# Bounce Rush

An original endless 3D browser runner through colorful floating islands. Roll a red ball, collect gems, dodge obstacles, bounce over gaps, and blink underneath low hurdles.

## Play
Use left/right arrows or swipe left/right to change one lane. Up or swipe up jumps; Down or swipe down blinks. P or Escape pauses. Tap Play to enable the original looping background music; use the sound toggle to mute.

## GitHub Pages
This repository is a buildless static site. In Settings > Pages, choose Deploy from a branch, main, and /(root), then Save. No build or dependencies are required. .nojekyll ensures static assets are served unchanged. All scores and progress are local to the browser.

## Development
Run a local web server (for example, python -m http.server 8000) from the project root and open http://localhost:8000. Run node test.mjs to test physics and procedural generation. tools/make_music.py regenerates the included original MP3 with NumPy and FFmpeg.
