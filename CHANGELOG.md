# Friend Wheel: what changed, and when

Every change to the game gets an entry here, newest first. The version number is the same one
shown in small print on the TV's start screen and on the phone join screen, so you can tell at a
glance which version a screen is running.

Times are Pacific.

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
