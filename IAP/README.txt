IAP COMBAT DOJO — WEBSITE PACKAGE R02

This is the complete portable static website from the corrected second
release. No build, npm installation, API keys, or CDN dependencies are
required. The website uses WebGL and modern browser JavaScript.

DEPLOY
1. Extract the ZIP.
2. Upload index.html, style.css, game.js, assets/ and vendor/ together
   to the same web directory (usually your host's public_html directory).
3. Open the website URL. Keep the relative directory structure intact.
   Do not separately gzip or rewrite .motion.gz files.

LOCAL TEST
Open a terminal in the extracted folder and run:
    python -m http.server 8000
Then open http://localhost:8000/ in a modern browser.
On Windows, "py -m http.server 8000" also works if Python is installed.
For VS Code, a local static-server extension is another option.
Opening index.html directly using file:// is not recommended: browsers
may block the ES modules and fetched animation data.
Tap or click to enable the music and action sound.

FILES
index.html           Main website entry point
style.css            Responsive portrait/landscape layout
game.js              Game logic, Three.js scene and animation player
assets/              Meshes, motion clips, texture maps, blade transforms,
                     asset metadata, sound effects, vocals and original music
vendor/              Bundled Three.js and OrbitControls + MIT license

The motion streams are runtime vertex-animation caches, not Blender/FBX
source rigs. This distribution preserves the actual R02 web build,
including the revised uppercut articulation, shout sync and mouth mesh.

ATTRIBUTION
The original IAP design and character assets belong to the project.
The source metadata identifies adapted idle and roundhouse motion from
the ACCAD Open Motion Project (CC BY 3.0), adapted via KinemIQ.
Three.js is distributed under the MIT license included in vendor/.
