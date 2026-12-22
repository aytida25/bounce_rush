# Bounce Rush

An original endless 3D browser runner. Roll a red ball through Emerald Highlands, Copper Pipeworks, and Wildroot Ravine. The world changes every 120 meters, looping endlessly while the level and speed increase. The terrain physically morphs from stone slabs into rounded pipe lanes and back. Snaproots have animated jaws, stems and leaves. Avoid pipe obstacles and snapping plants, jump over gaps, collect gems, and blink under low hurdles.

## Play
Use left/right arrows or swipe left/right to change one lane. Up or swipe up jumps; Down or swipe down blinks. P or Escape pauses. Tap Play to enable original looping music, and use the sound toggle to mute.
How to Play and Options are available from both the main and pause menus. Tutorials use animated visual gestures, context-sensitive slow motion, and a safe hold when needed. Successfully performed gestures are remembered locally and do not repeat; use Options > Replay tutorials to relearn them. Action popup settings, best scores, and saved runs are stored locally. The HUD shows level, score and the next score target. Beating the previous best (or reaching the initial 1,000-point goal) triggers a 4.5-second slow-motion celebration and an obstacle-free stretch, once per run. Score history is paginated; every menu fits without a scroll panel.

## GitHub Pages
This repository is a buildless static site. In Settings > Pages, choose Deploy from a branch, main, and /(root), then Save. No build or dependencies are required.

## Feedback
The three-step game-themed feedback form submits to Formspree asynchronously. Delivery is configured through the public Formspree endpoint in the form action in `index.html`. Change that URL if you create a replacement form. The recipient email address is not committed.

## Development
Run a local web server (for example, python -m http.server 8000) from the project root and open http://localhost:8000. Run node test.mjs for physics and world-generation tests. tools/make_music.py regenerates the original MP3 with NumPy and FFmpeg.
