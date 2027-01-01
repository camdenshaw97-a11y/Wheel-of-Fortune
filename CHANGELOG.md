# Friend Wheel: what changed, and when

Every change to the game gets an entry here, newest first. The version number is the same one
shown in small print on the TV's start screen and on the phone join screen, so you can tell at a
glance which version a screen is running.

Times are Pacific.

## 1.12 · January 1, 2027

- The launcher's "Manage running games" panel can now watch this game: with the admin PIN it opens the TV's
  view of a room, without sound and without any controls. A watcher doesn't count as a TV or a player.

## 1.11 · January 1, 2027

- Game Night's launcher can now end a game that was left running. With the admin PIN, its "Manage running
  games" panel lists the rooms open here and ends any of them. Every TV and phone in an ended room shows
  "This game was ended" and forgets it, so the room can't come back by itself. Saved games are kept.
- The same panel shows who is connected right now, by name.

## 1.10 · December 26, 2026

**A walkthrough for first-time hosts**
- The TV now walks people through the start, one step at a time: one person scans in first and picks host or player, then everyone else joins,
  and it says who has to tap start. It leaves by itself when the game starts.
- On phones, a card asks "Are you the host?" (having no host is still fine) and then says what to do
  next, with a start button when the game is ready.
- "Skip the walkthrough" (TV) and "Hide" (phone) are remembered. A small button brings it back.
- Opening the TV page on a phone now offers to set that phone up as the TV, full screen, from Game Night.
- It is the same file, guide.js, in every game. It only reads the lobby and presses its buttons.

## 1.9 · December 23, 2026

- **Black Pack** (new pack, 64 puzzles): FIXING A PLATE TO GO, WE GOT FOOD AT HOME, PLASTIC ON THE GOOD COUCH. Food, family, church, hair, music, TV and sayings, with just a little history. It is written to be funny and playable for the whole table, whoever is sitting at it.
- Like every pack except Classic, it is off until you switch it on.

## 1.8 · December 19, 2026

- **Phones only.** No TV needed any more. On the join screen, type your name and tap **No TV? Start a phones-only game**: that phone starts the room and joins it, and everyone else joins with its code as usual.
- In a phones-only game every phone gets a **Board** button that shows the TV screen right on the phone, full size and turned sideways. The phone that started the game sees the real TV screen there, so its settings and buttons work; everyone else sees a view-only copy with the sound off.
- The starting phone keeps the TV screen running out of sight, so the room keeps its big-screen controls, sound and backup: a refresh, or a server restart, brings the game back from that phone.
- A game started on a TV works exactly as before; the Board button only shows in phones-only games.
- Shared code: `phones.js` (the same file in every TV-led game), a few lines in `tv.html` (`?frame=own|view`), and a `phones` flag on the room in `server.js`.

## 1.7 · December 17, 2026

- **Player profiles.** A phone with a Game Night profile now shows a "Play as" switch on the join screen: Guest (the default) or the player's own profile. Phones without a profile get a small "Track your stats" link to the hub.
- When a game ends, the results of everyone who played as their profile are saved to their stats on the Game Night hub (win or loss, score, and a few numbers from this game). Guests and bots are never saved, and nothing is sent when nobody played as a profile.
- Saving needs `RESULTS_KEY` on Render (the `game-night-profiles` env group). Without it the game plays exactly as before.
- Shared code: `profiles.js` (the server side) and the "Game Night profiles" block at the end of `common.js`. Master copies live in the Game-Night repo under `profiles/`.

## 1.6 · December 17, 2026

**Back to Game Night**
- Every phone and TV page now has a way back to the Game Night page (friendgamenight.onrender.com) to switch games. It is the same in every game on Game Night.
- Phone: a small house button next to the room code at the top while you're in a game, and in the top-left corner on the join screen.
- TV: a "Game Night" tab at the top. It fades away after a few seconds so it stays off the screen, and comes back when you move the mouse.
- If the page is in a room it asks first ("Switch games?"), since leaving takes this phone out of the game, or takes the big screen away. On the join screen it goes straight back.

## 1.5 · December 12, 2026

**The wheel**
- A new wheel: a dark rim with a gold edge and a ring of marquee bulbs that chase while it spins, glossy wedges with a foil top prize, gold dividers, brass pegs, and a jewelled hub. The TV adds a fixed shine on top, so it looks lit from above.
- A real flapper: the pointer is now a red flapper on a gold pin. Every peg pushes it aside and it snaps back, chattering at speed and clacking hard as the wheel crawls. Phones have the same flapper on the spin pad.
- Real spin physics: the wheel slows hard at first (drag), then rolls to a stop (friction), and the flapper nudges it back a hair against the last peg. It still always lands where the server says.
- The peg sound follows the speed: a light chatter when it's flying, a heavier clack with a low thud as it stops.

**Setup**
- **Any number of rounds**, from 1 to 10. Quick picks are 2, 3, 4 and 5; **Any #** opens a picker for the rest.

**Admin controls**
- A small **Admin** link at the bottom of every phone, unlocked with a PIN set on the server (`ADMIN_PIN` on Render, never in the code). An admin keeps playing and gets the host's tools (undo, skip turn, nobody gets it, count it as solved, fix a score, give the turn, remove a player, skip to the final scores, end the game) and the lobby setup, but never sees the answer. Wrong tries are limited. The link stays hidden until the PIN is set.

**Fixes**
- Phones: the toss-up screen now fits a small phone (375×667) without scrolling: the BUZZ button and the spin pad size themselves to the screen's height.
- TV: the "go to …" line under the QR code was cut off with the long game address. It now shows the full address on its own line.

## 1.4 · December 11, 2026

**Phones**
- A new screen now always opens at its top. Before, the scroll from the join page (or from the phone's keyboard) carried over after joining, so the top of the lobby or the game (your name, the room code) could open cut off.

**Join a game list**
- The Game Night page's "Join a game" list no longer offers a room that everyone has left. The `/rooms` list now counts only the phones connected right now, and leaves off a room with no phone and no TV open. Before, a finished or abandoned game stayed on the list, with its old player count, for up to 45 minutes.

## 1.3 · December 11, 2026

**Join from the Game Night page**
- Every room code now starts with this game's own letter, **W** (for example WKMT). The other
  three letters are still random. That first letter is how the Game Night page
  (friendgamenight.onrender.com) knows which game a code belongs to, so a friend can tap
  "Join a game" there, type the code, and land in this room without being sent this game's link.
- New `/rooms` address: lists the rooms open right now (code, how many people are in, and whether
  the game has started; no names) for that "Join a game" button. Only the Game Night page may read
  it from another site. Rooms quiet for 45 minutes are left off the list.
- Nothing else changed: same rules, same screens.

## 1.2 · November 26, 2026 (Thanksgiving)

**207 new puzzles and a holiday pack**
- **Holidays & Family** (new pack, 60 puzzles): TURKEY WITH ALL THE TRIMMINGS, GOBBLE TILL YOU
  WOBBLE, THE KIDS' TABLE, BREAKING THE WISHBONE, THE DESIGNATED DISHWASHER.
- **More in every other pack**: Classic +31 (100), Food & Drink +16, Before & After +14 (TURKEY LEG
  WARMERS, SWEET POTATO HEAD), What Are You Doing? +11, Fun & Games +12, Show Biz +15, Rhyme Time
  +14, On the Map +14 (a few San Diego ones), Late Night +20.
- 459 puzzles in all (it was 252). Every one is checked to fit the board, and none repeats an
  old puzzle.
- Late Night is still the only pack for grown-ups, and still off until you switch it on.

## 1.1 · October 17, 2026

**Fixes from the first play test**
- **Bigger alphabet on the phones.** The used-letter alphabet under the board is now two rows of
  big letter tiles (A to M, N to Z) instead of one line of small print. Vowels have a gold tint,
  and letters already called are crossed out and faded.
- **Join after the game has started.** Anyone who opens the game mid-game now gets two buttons:
  **Jump in and play** (they start at $0 and take a turn when it comes round) and **Be the
  host** (if nobody is hosting). The TV shows "NAME JUMPS IN!" when someone joins.
- **The host can switch to playing mid-game**: Host menu (**More…**) > **Join as a player**.
  The game keeps running on its own without a host.

## 1.0 · October 14, 2026

**The first version**
- Third game in the collection, built the same way as Friend Feud and Friend Jeopardy: the board
  on the TV, a 4-letter room code or QR code to join, the same reconnecting and "survives a
  server restart" behavior.
- 2 to 8 players, each on their own phone. Swipe the wheel on your phone to spin (a harder flick
  spins it harder), tap a letter to call it, type to solve. The game checks everything itself,
  so a host is optional: with no host, the first player is the captain and starts the game.
- Follows the show: a toss-up before every round ($1,000 / $2,000 / $3,000, straight into your
  total), $250 vowels, Bankrupt and Lose a Turn, calling a letter that isn't there passes the
  turn, solving banks at least $1,000, three wheels ($2,500, $3,500 and $5,000 tops), and the
  bonus round: a sealed envelope from the gold wheel, R S T L N E free, three consonants and a
  vowel, 10 seconds to solve. A tie for the lead gets a tiebreaker toss-up.
- Typed solves forgive spaces, punctuation and a typo in a long puzzle.
- 252 original puzzles in nine packs (including an 18+ Late Night pack), no repeats across
  games, and an editor for your own puzzles with a live board preview.
- Optional host tools: see the answer, undo, skip a turn, count a solve the game didn't accept,
  nobody-gets-it, fix scores, give the turn to someone, remove a player, end early.
- Setup: 2, 3 or 4 rounds, a letter clock (10, 15, 20 seconds or off), bonus round on or off.
- Awards on the closing screen: Most Solves, Best Letter Caller, Biggest Single Call, Bankrupt
  Magnet. Each phone shows that player's own numbers.
- `npm test` plays a full game against the server and checks the rules.
