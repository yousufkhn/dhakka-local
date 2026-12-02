# Dhakka Local (3D)

Wobbly-ragdoll party game in a packed Mumbai local. Push, dropkick and throw everyone out of the doors; the last one inside wins.

- `index.html`: the 3D game (Three.js 0.160 + cannon-es 0.20 loaded from jsDelivr; all models, textures and sounds are generated in code). Plays vs bots.
- `dhakka-local-2d.html`: the earlier 2D version (Matter.js), which also has room-code multiplayer if hosted on a normal website.

Moves: joystick/WASD to walk, KOODO/Space jump, DHAKKA/J (tap = shove, hold and release = super shove, in the air = dropkick, while holding someone = throw), PAKDO/K hold to grab straps, the door pole or people (grip runs out).
Events: curves and brakes, khamba past the doors, vendor, TC ticket check, monsoon, a fast local passing on the next track (wind gust), station crowds with the platform on either side, Dadar/Andheri/Borivali rush, vada pav and cutting chai power-ups.

Phase 1 upgrade (2026-11-27, see the Upgrade Plan doc):
- Game feel: hit-stop on big hits, comic word bursts (DHISHOOM!, KHATAAK!), dust puffs, camera kick, phone vibration, landing thuds.
- Things fly off on big hits (chappals, glasses, caps, phones, tiffins, newspapers) and stay on the floor; the character really loses them.
- Clutch save: pressing PAKDO near the door pole while flying out catches it ("BACH GAYA!").
- Characters: bigger heads, faces that react (angry, scared, smug, KO), 8 player outfits (tie, dupatta that flaps in the wind, headphones, cap, glasses...), yellow ring under you.
- Look: each round is a different time of day (morning, noon, golden hour, dusk, night with warm tube lights and lit windows); scenery changes along the route (city walls with ads, blue-tarp rooftops, sea with boats, green suburbs); monsoon puddles and splashes; chai stall and waving crowd on platforms.
- Readability pass (same day): 4 players by default (3/4/6), max 4 crowd NPCs, action camera that frames the players still in (52° elevation), see-through near wall, fans moved to the back wall, coloured ring under every player, aim arrow while charging, shockwave on shove, PAKDA! on grabs, slow-mo + dust trail the moment someone flies out of a door. Bots keep personal space and spread their targets.
- UI: ticket-style menu, Bangers + Baloo 2 fonts (Google Fonts), route strip and player chips in the HUD, letterbox during slow-mo falls, confetti for the winner.
- Debug hooks: `__look(todIndex, theme, rain)` and `__lamp(intensity)` for screenshots.

Phase 2 (2026-11-27): matches and modes
- A match is 5 rounds (MATCH_N). Points: last one inside +5, 2nd +3, 3rd +1, each push-out +2 (+1 style for throw, dropkick or platform revenge), clutch save +1. Scoreboard after each round lists who earned what.
- End of match: podium inside the coach (gold/silver/bronze), awards (Asli Mumbaikar, Dhakka Master, Khamba Magnet, Chappal Chor, Clutch King, Paidal Yatri, Platform ka Badla), Play again / Menu.
- Platform revenge: once out, you aim a reticle with the joystick; DHAKKA throws a vada pav (shoves people near the impact), KOODO drops a banana peel (slip). Out bots do it too.
- Modes (menu): Classic, Seat Wars (stand on the glowing seat 10 s; contested seats don't count; time-up at 75 s), Virar Fast (no stops, rougher curves, uncles keep coming from the next coach), Monsoon (wet floor all round).

Phase 3 (2026-11-27): online with friends
- Menu button "Dosto ke saath": create a room (4-letter code) or join by code / `?room=CODE` link; WhatsApp invite and link copy; up to 6 people, empty seats get bots; host picks players, mode and bot level on the ticket and presses "Train chalao!".
- Host-authoritative over PeerJS 1.5.4 (loaded on demand, peer id `dhakkalocal-CODE`, PeerJS cloud server + its TURN). Host sends 20 snapshots/s (Int16 body transforms + JSON state + effect events); phones draw 100 ms behind and send joystick/buttons ~30/s with tap latching.
- Personal effects (BACH GAYA, +points, pickup banner, revenge hint, vibration) go only to that player.
- Drop-outs: a player whose phone disconnects (or goes silent 9 s) becomes a bot. Late joiners watch and take a bot's seat when the next match starts. If the host leaves, everyone goes back to the lobby with a message.
- Hosted at https://yousufkhn.github.io/dhakka-local/ (repo yousufkhn/dhakka-local, deployed from main). Online does not work on the Claude artifact link; it says so.
- Debug: `__NET`, `__podium()`, `__newMatch()`. Test harness with a fake PeerJS: scratchpad `test/fakepeer.js`, `test/net.js`, `test/net2.js`.

## Polish pass (2026-11-27)
- **Feel:** aim assist, charge-based shove (missing makes you stumble), tiredness when you spam push, holding GRAB braces you, fewer random events.
- **Progress:** Monthly Pass (16 stamps, 100 km each), wardrobe with live preview, titles, 3 daily tasks, lifetime record. Saved on the phone (`dl_prof`, `dl_set`, `dl_match`).
- **Sound:** synthesized, phone-speaker friendly. Mixer = sfx/music/ambience buses -> compressor -> master, small reverb, music ducks under announcements and big moments. Dhol + brass band music in four moods (menu, match, final two, podium). iPhone plays through the silent switch.
- **Menu:** your character in a showcase scene, big PLAY, mode picker cards, profile/pass chip, quick links (wardrobe, pass, tasks, tutorial).
- **Tutorial + tips:** 6-step tutorial on an empty morning train; fading tips for the first 3 matches; easier bots for new players and after losing streaks.
- **Less clutter:** at most two speech bubbles, banners only for events you must react to, big headlines only when you are involved.
- **Friends lobby:** player cards with ping, host picks mode and seat fill, kick, 3-2-1 countdown, version check (`PROTO`), screen kept awake. Guests who drop reconnect automatically and get their seat back.
- **Install + sharing:** manifest, icons, service worker (hosted site only), WhatsApp/OG preview (`og.jpg`), share-a-moment snapshot on the podium.
- Tests (scratchpad): `test/netreal3.js` (real PeerJS + local server, includes a drop/reconnect check), `test/aud.js` (per-sound loudness in the phone band).

## Phase 1: "that's me" + first impressions (2026-11-28)
- **Finding yourself:** your floor marker is in your shirt colour (same as your HUD chip and name) with a white rim, a notch showing where you face and a soft glow on the floor. A see-through silhouette of you shows through anyone or anything in front of you (drawn after the world, before your own body). Each round opens close on you and pulls back to the coach. The marker swells in a crowd and pops when you touch the controls after standing still; a "YOU" tag shows at round start and then. Your name label never leaves the screen. Other players' rings are fainter. Code: `meMarker`, `updMe`, `meIntro`, `ME`.
- **Camera:** leans toward your side of the coach; phones in landscape frame tighter so characters are bigger.
- **Rush hour:** after 60 s (`RUSH_AT`) the train sways harder and harder so rounds can't stall (not in Seat Wars).
- **First visit:** no menu; straight into a match vs gentle bots (sound starts on first touch/key). Not with `?room=`.
- **After a match:** reward card (km earned, pass bar fills, stamp pops, "next unlock in N km") and Rematch (Enter or R on PC).
- **CrazyGames build:** progress also saved with the CrazyGames data module (cloud save); `crazygames/build.py` now uses libraries in `crazygames/lib/`.

## Commuter Career (2026-11-29)
- **12 levels from your km.** Lv 1 is a small shove and straps; each level adds a move or perk: 2 jump, 3 grab and throw, 4 super shove (+ Seat Wars), 5 **bag swing** (full charge hits everyone around you), 6 dropkick (+ Virar Fast, 4-rider trains), 7 **umbrella hook** (tap GRAB at someone 1 to 2.8 m away), 8 counter-shove, 9 **tiffin throw** (JUMP, then PUSH in the air) (+ Monsoon), 10 iron grip (+ 6-rider trains), 11 rock steady (20% less knockback), 12 **Virar charge** (run straight, then PUSH to ram a line). Thresholds `LV_KM` (Lv 2 at 30 km so the first match always levels up, Lv 5 at 400, Lv 12 at 2200), table `CAREER`, check `canMove(ch, key)`.
- **Bots learn with you:** they use the moves of your level (bag swings, hooks, tiffins), and get sharper (`botSkill`). Lv 1 to 5 trains have 3 riders and no uncle.
- **Level-up moment:** the reward card puts LEVEL N at the top with a fanfare (`sfx('levelup')`); next match opens with NEW MOVE, pulses its button, bots go easy that round (`GAME.tryIt`), and a small cheer the first time you pull it off (`triedIt`).
- **Upgrades:** you earn ₹1 per km (`PROF.cash`); spend it in Career on push power, grip and charge speed, 5 levels each (`UPG`, `UPG_COST`). Players from before the career start with half their km as ₹.
- **Online and tutorial:** everyone plays the classic moves (push, jump, grab, super shove, dropkick, counter) at equal strength; upgrades and new moves are solo only.
- Menu: profile chip shows your level, "Career" button opens the Career tab (next unlock, upgrades, the 12-level ladder). Locked modes show "Unlocks at Lv N". Debug: `__PROF`, `__CAR`.

## Daily Commute: every round plays differently (2026-11-30)
- **New default mode, Daily Commute.** A match is 5 rounds with 5 different goals (`GAME.plan`, built by `planMatch()`; the round type is `GAME.rt`, the menu choice stays in `GAME.mode`):
  1. **Push-out** (the classic round) as a warm-up.
  2. to 4. **Seat Wars**, **Your Stop** and **Dabba Chase**, shuffled every match (a player's first match uses the order Your Stop, Dabba Chase, Seat Wars).
  5. **Virar Fast final**: no stops, and every point counts double (`GAME.final`).
- **Your Stop (`stop`):** the next station (always a big one) and its platform side are announced at the start, and green glows mark the doors. When the train stops, four commuters try to board at those doors. Get past them onto the platform before the train leaves (`STOP_DUR`). The first three off get 5, 3 and 1 points. Falling out before the stop, or out of the wrong side, puts you out. Riders who got off (`ch.safe`) walk down the platform and can't be touched.
- **Dabba Chase (`dabba`):** a steel tiffin sits in the coach. Walk into it to pick it up and you carry it on your head, moving a little slower. Any shove from a rider makes you drop it, and a grab snatches it (+1 for a snatch). The first to hold it for 12 s in total (`DABBA_WIN`) wins, or whoever held it longest by 55 s.
- The scoreboard between rounds says what's next. The HUD line under the route says what this round is about. Round chips show ✓ for riders who got off.
- The old single-type modes (Classic, Seat Wars, Virar Fast, Monsoon) are still in the menu. Players whose saved mode was the old default (Classic) move to Daily Commute once.
- Online: the host picks Daily Commute in the lobby. Guests get the round type, the next round, the dabba and who got off from the host's snapshots (`m.G`, `m.db`, roster field 12).
- Bots know every round type: they line up at the right door and shove through it, and they hunt whoever has the dabba or run away with it.
- Test hook: `window.__PLAN = ['stop', 'dabba', ...]` before a match picks the rounds.

## Line Run: the Western line map (2026-12-02)
- **New default mode, Line Run.** PLAY opens a map of the Western line, Churchgate to Dadar (8 stations, `LINE`). Your train waits before the next station; tap BOARD to ride it. Later stretches (Bandra, Andheri, Virar) show as "coming soon".
- **Every station is one round with its own twist:** Churchgate first train (3 riders), Marine Lines sea breeze (gusts toward a door), Charni Road dabba chase, Grant Road leaky roof (wet floor), Mumbai Central your stop, Mahalaxmi race-day seat, Lower Parel pole alley (poles every 6-7 s), Dadar boss.
- **Pass rules:** push-out rounds: be one of the last two inside; seat/dabba: top two; your stop: get off. Win for 2★, win under par time for 3★ (`par`). Once you are out the station ends at once.
- **Run:** 3 tickets (❤️). Miss a station, lose one and retry it; no tickets left, the run is over. Clear a station and pick 1 of 3 perks for the rest of the run (`PERKS`: power, kb, grip, charge, speed, chai, bless, ticket; `perkN(ch, k)`).
- **Boss: Dada 👑 at Dadar.** Heavier (`o.boss`: mass x1.35, takes 70% knockback, shorter stuns), hits 30% harder, knows moves up to counter-shove, hunts you, other bots mostly leave him to you. Push him out while you're still in and you clear the line.
- **Saved:** `PROF.line` = stars per station, best, runs, clears, and the run in progress (so you can leave and continue). km and ₹ are paid per cleared station (25 + 10/star, +60 boss); level-ups show on the map.
- **Ragdoll feel:** light shoves (power < 6) make you stagger on your feet instead of flopping (`stunPose`), big hits knock you down and you scramble back up near the end of the stun, and you windmill your arms in the air.
- Online and the old modes are unchanged (opening the friends lobby switches Line Run to Daily Commute, and back when you leave). Test hooks: `window.__LINE`.

### Map as home + polish (2026-12-02, later)
- **The map is the home screen.** The game opens on the Western line map (`openMenu()` redirects there while the mode is Line Run; `openMenu(true)` shows the old menu). Top bar: ☰ menu (other modes, friends), wardrobe, career (shows your level), settings, tickets, stars.
- **Living, tappable map:** boats, birds and clouds drift; stations bounce on hover; a locked station shakes; tap the train to hear the horn.
- **First-time walkthrough** (`lineTour`, saved as `PROF.line.tour`): three taps that show your train, the tickets and BOARD.
- **Train doors close over the screen** (`doorWipe`) between the map and a ride.
- **Every ride starts at the platform** (except Your Stop): doors open, whistle, horn, then a jolt as the train pulls out (`TR.phase = 'accel'` with a short hold).
- **Less text:** a yellow station board (`stBoard`) with one short goal line replaces the big headlines; the result is a small card where the stars pop in one by one (`lineResCard`); twist banners are one or two words.
- **Bots** have a temper (`PERS`): bully (shoves more), sneak (hunts riders standing near a door), steady (holds on, hits back). All bots hold grudges against whoever just hit them, grab straps harder near a door when the train lurches, and back off for a moment after being knocked about.

### Fight pass + tougher bots (2026-12-02, evening)
Measured with bot-only rounds first (`window.__FIGHT` counts shoves, hits and supers). Before: a round lasted about 11 s, throws caused 2 of 3 outs and there was almost no shoving. After: about 25 s rounds with 7 shoves a round and push-outs as the main way out.
- **Break free** (`struggleTick`, `breakFree`): when someone carries you, mash PUSH or GRAB (or wriggle the stick) to slip out; the carrier stumbles. Bots struggle too, faster the better they are. A grab on a person lasts at most 2.8 s and carrying slows you down.
- **Throws finish at the door.** In the middle of the coach a throw only tosses someone into the crowd.
- **Bots end their idling at the coach ends:** they no longer chase the NPC uncle into the end bays, their spot behind a target never sits against an end wall, and they only hold a strap when the train really lurches.
- **Bots are tougher:** they shove as soon as they are lined up, shove harder and more often when you stand at a door or the train lurches, step aside from a wound-up shove, counter wound-up shoves more often, grab you mainly to finish you at a door, and no more than two of them pile on one rider. Station difficulty climbs from 0.28 at Churchgate to 0.74 at Dadar.
