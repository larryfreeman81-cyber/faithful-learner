# Faithful Learner

Interactive family learning library for Asher, Joseph and Caleb. No private child records are stored in this public repository.

## Wonder City 3.0

A static, browser-based educational adventure. Explore with Axel the axolotl,
visit Wonder Academy, complete short lessons, and play in the school playground.

Production site: https://wonder-city-adventure.onrender.com/

### Play

- Choose Asher, Joseph, or Caleb. Every explorer has independent local progress.
- Tap or click the ground to walk around obstacles. WASD, arrow keys, and the
  on-screen direction buttons also work and immediately take over from a route.
- Press Space or Jump to jump. Press E or the action button to talk, enter, or play.
- Press M or Places to choose from thirteen city landmarks and the playground.
  The youngest stage shows four large destination pictures per page.
- Pause opens learning stage, assistance, lesson level, sound, and profile controls.

The school has separate hallway, classroom, and recess spaces. Judah the Lion,
wearing a plain forehead wrap, teaches in the classroom; Axel remains the
exploration companion. Reading, math,
science, and geography have 48 questions across two selectable levels. Lessons
use three questions, explanations, optional device speech, and an explicit Next
button. All 48 questions have local SVG teaching illustrations. Spoken questions
include every displayed choice; choices and practice questions vary between lessons.
Closing a lesson keeps a resumable draft for the current visit. Incorrect answers never deduct progress. A correct question or passport
stamp is rewarded only once.

Recess includes an eight-ring route with two jumping pickups, a slide ride, a
swing ride, free play, and replay. Discovery Park has four plants to water. Five
original city destinations retain their six passport stamps alongside the new
city discovery badges.


### A whole day in the city

The city now has twelve explorable scenes. In addition to the city, school
hallway, classroom, and playground, enter the museum, City Hall, café, clinic,
police station, fire station, zoo, and an apartment home. Every venue has real
walkable geometry, activity markers, an activity chooser, and an exit. Museum
stations explore fossils, space, inventions, art, rocks, and evidence from the
past. Six zoo stations introduce animal features and habitats. Civic activities
include listening, shared services, and a fictional vote.

Twenty local computer-controlled characters stroll, talk, and can accompany the
child within the current scene. Eight cars/buses travel along lanes and wait at
nine signals, yielding to pedestrians. This is a single-player game with local
characters; it does not connect children to strangers online.

My day connects classroom learning, recess, a school bell, a bus or family-car
ride, homework, a bedtime story, sleep, and the next day. The bell becomes ready
after a classroom lesson and recess activity, or eight minutes of active play.
The child can finish exploring, leave early, or skip the ride animation. Menus
and hidden browser tabs do not advance the school-day clock. Discoveries remain
saved when a new city day begins.

Recess adds a playable basketball court, ball trajectories, counting, and
stage-adjusted aiming help. The café has a seat for study, a five-note listening
and memory activity, free keyboard play, and original short radio arrangements.
The same radio is available in the family car. All music is synthesized locally;
no external media or account is needed. The clinic's interactive checkup is a
pretend anatomy lesson, never a medical measurement or diagnosis.

### Ages and accessible controls

Asher starts with the age-7 city activities and independent exploration;
Joseph starts with age-5 activities and moderate help; Caleb starts with age-3
picture activities and guided movement. These are adjustable starting points,
not claims to assess a child's abilities. Pause → Age & help settings changes
the stage and assistance separately for each child. Existing school lesson
Starter/Explorer preferences are preserved.

There are 26 city discovery stations, each with three distinct age forms (78
forms total). Early learners receive two pictured choices, short spoken prompts,
a four-place map page, larger buttons, and assisted basketball. Caleb's school
lessons use 16 simple picture tasks, including counting, matching, first words,
animals, and familiar places. Completed picture questions save individual stars
and unseen questions are preferred on future visits. Ages 5 and 7 receive
increasing comparison and reasoning tasks. Wrong answers never remove earned
work. All new learning tasks can be replayed without timers.

The day, age/help preferences, and city discoveries are stored separately under
`wonder-city.life.v1`, with a merged recovery copy at
`wonder-city.life.v1.backup`. The device preview prefixes both original and new
save keys with `preview.`. No child birth dates, health measurements, messages,
or private records are collected.

### Additional modules

- `game/adventure.js`: venues, day UI, music, basketball, checkup, ride, home and stories.
- `game/city-content.js`: 26 sourced stations, three age forms, inline SVGs, original stories.
- `game/city-life.js`: validated day state, stage preferences, discovery merging and recovery.
- `game/preschool.js`: early picture tasks and unseen-first lesson selection.
- `game/population.js`: local people, companions, traffic, signals, safe vehicle control.
- `game/audio.js`: gesture-unlocked notes, short original radio music, and school bell.

Factual exhibits include their primary-source links. Wonder City's residents,
monument, civic vote and bedtime stories are fictional and identified as such.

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
to check controls and panels at different screen sizes. Its `?preview=1` links
use separate test progress and do not change children's real passports.

### Verify

Use Node.js 20 or newer:

```sh
npm test
npm run check
```

The 120 automated checks cover validated progress storage, profile isolation,
duplicate awards, partial destination visits, jump physics, collision sliding,
reachable routes, scene boundaries, age-specific question data, city-day
transitions, audio scheduling, traffic signals, full bus and family-car journeys,
and finite character/world transforms. Journey checks include slow frames so
traffic cannot lose elapsed time or deadlock at the boarding stop.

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
- `game/learning.js`: varied question selection and complete spoken choices.
- `game/lesson-visuals.js`: accessible local illustrations and question hints.
- `game/adventure.js`: city activities, day flow, basketball, rides, music, and age controls.
- `game/preschool.js`: sixteen picture activities for the youngest stage.
- `game/city-content.js`: age-adjusted discoveries, stories, and factual source links.
- `game/city-life.js`: independent city-day progress, preferences, and merged backups.
- `game/population.js`: local residents, walking companions, vehicles, and signals.
- `game/audio.js`: original local music, keyboard notes, and the school bell.
- `scripts/prepare-release.mjs`: versioned asset preparation and entry-page promotion.
- `releases/`: published asset snapshots, kept unchanged once prepared.
- `game/style.css`: responsive controls and panels.
- `tests/`: behavior and scene-route tests.
- `tests/browser.html`: selectable device sizes for the game preview.
- `archive/faithful-learner-v1.html`: the previous `index.html`, preserved unchanged.
- `archive/wonder-city-v1.html`: the previous `4d.html`, preserved unchanged.
- `archive/living-atlas-legacy.html`: the earlier Living Atlas game and startup fallback.

### Progress and privacy

Progress lives only in this browser's `localStorage`, under
`wonder-city.progress.v1`, with a merged backup at `wonder-city.progress.v1.backup`.
Earned work is merged across tabs and recovered if an older open game writes a
stale save. It includes each profile's difficulty, completed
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

Run `npm run release:preview` to copy game assets into `releases/<version>/`
and point `next.html` at that version. Deploy only the new release folder and
preview page for browser review; existing production assets remain intact.
After verification, run `npm run release:promote` to update `index.html` and
`4d.html` together. The script refuses to overwrite an existing release with
different assets: change the version in package.json and app.js first. This
keeps cached entry pages paired with their original graphics and code.

The Help button explains movement and offers a safe return to the current
scene's starting point. Playground help can guide children to a remaining
ring; garden guidance stops beside solid planters, and only flowers grow
when watered. Both activities can be replayed without duplicate rewards.
