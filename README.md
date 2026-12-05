# Faithful Learner

Interactive family learning library for Asher, Joseph and Caleb. No private child records are stored in this public repository.

## Wonder City 2.0

A static, browser-based educational adventure. Explore with Axel the axolotl,
visit Wonder Academy, complete short lessons, and play in the school playground.

Production site: https://wonder-city-adventure.onrender.com/

### Play

- Choose Asher, Joseph, or Caleb. Every explorer has independent local progress.
- Tap or click the ground to walk around obstacles. WASD, arrow keys, and the
  on-screen direction buttons also work and immediately take over from a route.
- Press Space or Jump to jump. Press E or the action button to talk, enter, or play.
- Press M or the map button to travel to Town Square, Wonder Academy, Discovery
  Park, Story Library, River Walk, or the playground.
- Pause opens learning level, sound, and profile controls.

The school has separate hallway, classroom, and recess spaces. Reading, math,
science, and geography have 48 questions across two selectable levels. Lessons
use three questions, explanations, optional device speech, and an explicit Next
button. Incorrect answers never deduct progress. A correct question or passport
stamp is rewarded only once.

Recess includes an eight-ring route with two jumping pickups, a slide ride, a
swing ride, free play, and replay. Discovery Park has four plants to water. Five
city destinations support exploration; six passport stamps provide goals.

### Run locally

No dependency installation or build is required. The pinned Three.js engine
and its MIT license ship in `game/vendor/`; the game does not request a graphics
library from a separate CDN during play.

```sh
python3 -m http.server 8080
```

Open `http://localhost:8080/` to play. The primary entry page is `index.html`;
`4d.html` remains a compatible entry point for existing bookmarks. Both contain
the same tested game as `next.html`, which remains available as a preview route.

Open `http://localhost:8080/tests/browser.html` for the device preview. It displays
the game inside a selectable phone, small-phone, landscape, or desktop viewport
to check controls and panels at different screen sizes.

### Verify

Use Node.js 20 or newer:

```sh
npm test
npm run check
```

Tests cover validated progress storage, profile isolation, duplicate awards,
partial destination visits, jump physics, collision sliding, reachable routes,
scene boundaries, question data, and finite character/world transforms.

Browser verification must include all three profiles, a complete lesson,
school/recess/city transitions, movement/jumping, ring collection/replay,
garden watering, settings, reload persistence, and narrow-screen controls.

### Rendering and camera

The main renderer uses WebGL with soft shadows and an automatic orthographic
camera. Buildings that obscure the explorer fade automatically. A Canvas 2D
compatibility renderer projects the same 3D world when WebGL is unavailable;
all activities remain available. `?view=compatibility` deliberately selects
this mode for testing. It uses simpler lighting and shadows.

### Project structure

- `game/app.js`: application states, input, activities, camera, speech, and UI.
- `game/world.js`: city, hallway, classroom, playground, and collision data.
- `game/characters.js`: articulated children, teacher, and Axel.
- `game/renderer.js`: WebGL and compatibility rendering.
- `game/core.js`: pure movement, collision, and persistence functions.
- `game/navigation.js`: bounded pathfinding for tap-to-walk routes.
- `game/content.js`: learning profiles and question banks.
- `game/style.css`: responsive controls and panels.
- `tests/`: behavior and scene-route tests.
- `tests/browser.html`: selectable device sizes for the game preview.
- `archive/faithful-learner-v1.html`: the previous `index.html`, preserved unchanged.
- `archive/wonder-city-v1.html`: the previous `4d.html`, preserved unchanged.
- `archive/living-atlas-legacy.html`: the earlier Living Atlas game and startup fallback.

### Progress and privacy

Progress lives only in this browser's `localStorage`, under
`wonder-city.progress.v1`. It includes each profile's difficulty, completed
question IDs, stamps, and visited destinations, plus the sound preference.
There are no accounts, analytics, chats, purchases, or server-stored child
records. Clearing browser site data removes saved progress. If storage is
unavailable the game continues and displays that progress lasts only for
the current visit.

### Deployment

The existing Render static site publishes the repository root. Its configured
build command does not compile assets; run both verification commands before
publishing. Save a preview route before replacing the entry pages, wait for the
specific Render deploy to become `live`, and verify the served files and the
actual game flow. A queued or building deploy is not a completed release.
