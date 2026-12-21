# Tempo-flavored Ethereum

## Dollhouse

[Miniature.blend](Miniature.blend) · [Detailed still](../docs/animation/miniature.png) · [Video](../public/brand/miniature.mp4) · [Homepage](http://127.0.0.1:5193/?motion=1)

This second study is a free-standing interpretation of [Liam Cobb’s city for ethereum.org](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/public/images/home/hero.png), shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The perspective, cutaway architecture, miniature visitors, plantings, relief, materials, lighting and motion are new. See the [credits](../docs/branding.md).

The camera uses a 72 mm lens 36° above the floor and a small, periodic azimuth sweep. A narrow focus range gives the roughly 18-unit stage the appearance of a tabletop model. Cycles uses glazed ceramic, satin metals and brilliant prism facets under warm and cool softboxes. The miniature sits against a white studio background. Its silhouette, including the upper arches, is visible at full opacity. The separate front view below is preserved for comparison.

- `miniature.py` sets the lens, focus, lighting, scene scale, model base, pedestal and floating crystal.
- `mini_arch.py` builds the fluted colonnade, tiled balconies, balustrades and recessed central vault.
- `mini_hills.py` forms a layered mountain relief in the archway.
- `mini_plants.py` creates leaning coconut palms, animated folded fronds, flowers and enamel planters.
- `mini_light.py` creates a light well with nested translucent cones. Phase-shifted violet and teal lights tint the plinth and the crystal. Shader waves move upward through the rays.
- `mini_figures.py` builds eleven stylized visitors and three pets. The visitors blink, turn and gesture. The pets move their tails. The cards, board pieces, tables, chairs and floating orbs are separate geometry.
- `studio.py` provides shared geometry primitives and periodic drivers. The Blender file is self-contained for rendering.

## Render the miniature

Use Blender 5.2.2 from the repository root. Metal is optional on Apple silicon. Omit `--metal` for a CPU render. Output goes into an ignored working directory. The first and last simulated poses, frames 1 and 193, close the loop. Export just frames 1–192 for eight seconds at 24 fps.

```sh
blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/miniature.py -- --metal --scale 50 --samples 16 --loop --save --out blender/output/court
ffmpeg -framerate 24 -i blender/output/court/mini-%04d.png -an -c:v libx264 -pix_fmt yuv420p -crf 15 -preset medium -threads 3 -movflags +faststart blender/output/court/miniature.mp4
cwebp -q 94 blender/output/court/mini-0001.png -o blender/output/court/miniature.webp
blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/miniature.py -- --scale 100 --samples 36 --metal --out blender/output/master
```

## Illustration

[Atelier.blend](Atelier.blend) · [Full frame](../docs/animation/atelier.png) · [Video](../public/brand/atelier.mp4) · [Homepage](http://127.0.0.1:5193/?motion=illustration)

This interpretation of Liam Cobb’s city illustration for ethereum.org uses a fixed 40 mm lens on a camera that glides sideways along a level 1.34 m rail. A matching horizontal lens shift keeps the plane through the centre of the court stationary. The palms and distant hills move at different speeds. The camera sits 27.2 m from its target and tilts downward 24° to show the courtyard floor and both balconies. Thirteen visitors and three pets inhabit a two-level gallery. The buildings, plants, people and landscape are three-dimensional geometry. The indigo contour pass uses a custom Pigment render output. Shading follows surface normals, with paper grain in camera space and mist in the distance. A 0.171 vertical lens shift opens up the top 42% of the 1920 × 1392 frame for the heading and search. The video plays without a CSS mask. The adaptation is shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The scene in `atelier.py` reuses the columns and plants from Dollhouse. The illustration adds the following details.

- `atelier_gallery.py` adds the upper masonry, capitals and reflections across the glazed roof.
- `atelier_garden.py` builds raised gardens, layered hedges and wind-driven palms.
- `atelier_people.py` animates shoulder and wrist gestures, glances, a folded swallow, a board game and two cats batting a ball.
- `atelier_trade.py` coordinates a spinning coin toss and a parcel changing hands across a striped counter. Both characters follow the exchange with their eyes.
- `atelier_orrery.py` choreographs a teacher and student around a dial. The teacher raises a mint-green planet and unfolds two rings of orbiting moons.
- `atelier_walk.py` animates a pair of dancers tossing a spinning star over the diamond. Each dancer jumps for a catch and turns on a planted foot. The star follows a ballistic arc between catches and tracks the palm during each recovery.
- `atelier_trail.py` samples the preceding nine frames of the star’s path to shape a tapered ribbon of light.
- `atelier_portal.py` places a curved refracting surface beyond the promenade. Two shape keys create a travelling ripple. Coloured transmission, arcs of light, stars and a reflection across the stone turn the existing landscape into a view through the glass.
- `atelier_light.py` layers violet and teal mist above a luminous pool. Five curved surfaces move at different phases with a soft falloff toward their edges. A circular path through a four-dimensional noise field gives the mist a changing texture that repeats seamlessly. The contour pass excludes the mist.
- `atelier_ink.py` provides the pigment shaders and compositor.

The camera takes 16 seconds to complete a round trip at a fixed tilt. The characters repeat their eight-second choreography twice during that time. Compare frames 97 and 289 to see the two ends of the rail. A point on the far ridge moves about 50 pixels across the 1920-pixel frame.

To check the loop, replace `--loop` with `--frames 1 97 289 385`. Frame 385 matches frame 1. Export only frames 1–384 at 24 fps.

To rebuild the 384-frame loop from the repository root, run the following commands.

```sh
blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/atelier.py -- --metal --save --loop
ffmpeg -framerate 24 -i blender/output/atelier/frame-%04d.png -frames:v 384 -an -c:v libx264 -pix_fmt yuv420p -crf 15 -preset medium -threads 3 -movflags +faststart blender/output/atelier/atelier.mp4
cwebp -q 94 blender/output/atelier/frame-0001.png -o blender/output/atelier/atelier.webp
```

### Responsive video

The [homepage](../src/Atrium.tsx) selects one 24 fps silent MP4 when it opens and reselects when crossing the 3:4 aspect ratio. [Quality selection](../src/heroQuality.ts) considers rendered pixels, observed startup transfers and browser network hints. These are estimates. A change in throughput during the 16-second loop does not restart playback.

| Framing | Data saver or below 3 Mbps | Standard | High density with sufficient bandwidth |
| --- | --- | --- | --- |
| Portrait, up to 3:4 | 600 × 800 | 810 × 1080 | 1044 × 1392 from 5.5 Mbps |
| Wider | 960 × 696 | 1280 × 928 | Original 1920 × 1392 from 10 Mbps |

Regenerate from the desktop export in `public/brand/atelier.mp4`. The centre crop matches the desktop framing with `object-fit: cover`.

```sh
ffmpeg -threads 2 -i public/brand/atelier.mp4 -filter_threads 1 -vf 'crop=1044:1392' -frames:v 384 -an -c:v libx264 -profile:v high -level:v 4.0 -pix_fmt yuv420p -crf 16 -maxrate 4000k -bufsize 7000k -preset slow -threads 3 -movflags +faststart public/brand/atelier-portrait.mp4
ffmpeg -v error -threads 1 -i public/brand/atelier-portrait.mp4 -frames:v 1 -f image2pipe -vcodec png - | cwebp -quiet -q 86 -m 6 -sharp_yuv -o public/brand/atelier-portrait.webp -- -
ffmpeg -threads 3 -i public/brand/atelier.mp4 -filter_threads 3 -vf 'crop=1044:1392,scale=810:1080:flags=lanczos' -an -c:v libx264 -profile:v main -level:v 3.1 -pix_fmt yuv420p -crf 19 -preset slow -threads 3 -movflags +faststart public/brand/atelier-mobile.mp4
ffmpeg -threads 2 -i public/brand/atelier.mp4 -filter_threads 2 -vf 'crop=1044:1392,scale=600:800:flags=lanczos' -an -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 22 -preset slow -threads 3 -movflags +faststart public/brand/atelier-lite.mp4
ffmpeg -threads 2 -i public/brand/atelier.mp4 -filter_threads 2 -vf 'scale=1280:928:flags=lanczos' -an -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 21 -preset slow -threads 3 -movflags +faststart public/brand/atelier-wide.mp4
ffmpeg -threads 2 -i public/brand/atelier.mp4 -filter_threads 2 -vf 'scale=960:696:flags=lanczos' -an -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 24 -preset slow -threads 3 -movflags +faststart public/brand/atelier-wide-lite.mp4
```

The [portrait](../public/brand/atelier-portrait-loop.webp) and [wide](../public/brand/atelier-loop.webp) animated fallbacks load only when video playback fails. Alternating frame durations keep each 12 fps loop at 16 seconds.

```sh
python3 - <<'PYTHON'
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

for name, filters, quality, method in [
    ('atelier', 'fps=12,scale=800:580:flags=lanczos', '65', '4'),
    ('atelier-portrait', 'fps=12:round=up,crop=1044:1392,scale=810:1080:flags=lanczos', '72', '5'),
]:
    with TemporaryDirectory() as folder:
        run(['ffmpeg', '-threads', '2', '-i', 'public/brand/atelier.mp4', '-filter_threads', '2',
             '-vf', filters, '-threads', '1', folder + '/%03d.ppm'], check=True)
        args = ['img2webp', '-loop', '0', '-lossy', '-q', quality, '-m', method]
        for index, frame in enumerate(sorted(Path(folder).glob('*.ppm'))):
            args.extend(['-d', str((83, 83, 84)[index % 3]), str(frame)])
        run([*args, '-o', 'public/brand/' + name + '-loop.webp'], check=True)
PYTHON
```

## Original front-facing study

[Editable Blender file](Atrium.blend) · [Full frame](../docs/animation/atrium.png) · [Eight-second loop](../public/brand/atrium.mp4) · [Homepage preview](http://127.0.0.1:5193/?motion=original)

This first pass reconstructs the atrium in [Liam Cobb’s ethereum.org illustration](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/public/images/home/hero.png). Credit to [Liam Cobb](https://liamcobb.com/) and [ethereum.org](https://ethereum.org/assets/). The illustration and this animated adaptation are shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The scene adds modeled geometry, depth, illustrated materials and cyclical motion. See the [asset notes](../docs/branding.md).

### Working scene

Open `Atrium.blend` in Blender 5.2.2. The locked camera matches the 2850 × 1200 composition. Use rendered mode for the colour treatment and play frames 1–192 at 24 fps. The diamond rocks and rises, palm fronds sway in different phases, demonstration objects float and the resting cat moves its tail. Frame 193 matches frame 1 and is intentionally excluded from the video.

The seven collections separate the camera, floor, plinth, sculpture, architecture, garden and people. The scripts build dimensional meshes and splines. The shader uses surface normals and a colour ramp to avoid flickering shadows. The background image is a composition reference only. Projected contours, exaggerated perspective and the simplified people are designed for this camera. Character faces, clothing and poses remain the most useful areas for a future detail pass.

| File | Responsibility |
| --- | --- |
| `atrium.py` | Camera, render settings, floor, plinth, diamond and scene assembly |
| `studio.py` | Perspective conversion, material nodes, geometry constructors and periodic drivers |
| `pavilion.py` | Fluted columns, vaulted arch, glazed mezzanines and mountain silhouettes |
| `garden.py` | Layered foliage, palm trunks and wind motion |
| `figures.py` | Visitors, card and board games, tables, pets and levitating props |

### Rebuild

Run these commands from the repository root. The default generated files go into the ignored `blender/output` directory so manual work in the checked-in scene stays intact. The preview used four CPU threads and about 320 MB of intermediate images.

```sh
blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/atrium.py -- --save --scale 100 --samples 16
blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/atrium.py -- --scale 60 --samples 8 --loop --out blender/output/frames
ffmpeg -framerate 24 -i blender/output/frames/atrium-%04d.png -an -c:v libx264 -pix_fmt yuv420p -threads 3 -preset medium -crf 16 -movflags +faststart blender/output/atrium.mp4
```

The browser preview is a silent 1710 × 720 H.264 file. To review only a few poses, replace `--loop` with `--frames 1 49 97 145 193`. The homepage uses a CSS mask to fade the top into white and shows the original still while the video loads or if the device prefers reduced motion.
