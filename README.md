# Wunderkammer

*or, The Cabinet of Curiosities made a Museum.* A game of collecting, set in the 1740s, when
princes' cabinets of curiosities were becoming the first public museums. Draft real works from
the world's open collections, every one made by 1750, and hang them in the five rooms of your
cabinet. Works that share a culture, an age, a kind, a region, a subject or a material shine
beside each other.

Play: https://ingmmo.com/wunderkammer/ · Engine: [OpenCurator](https://ingmmo.com/opencurator/)
([sirmmo/opencurator](https://github.com/sirmmo/opencurator))

For children aged four to six: [Little Wonders](https://ingmmo.com/little-wonders/) (*Piccole
meraviglie*, [sirmmo/little-wonders](https://github.com/sirmmo/little-wonders)), a little museum of
works from this dataset to fill, with no reading; the title page links to it.

## How to play

Alone, against a target; two to four curators on one device, passing it between turns behind a
curtain; or online, each on their own device (below, *Playing together*). A game is four rounds of
five picks, and fills the cabinet's twenty places.

- **The draft.** Each round, every curator is dealt a hand of seven works. Take one and hang it on
  an empty place of your cabinet, then pass the rest on: to the left in the first round, to the
  right in the next, and so on; after five picks the last two are sold off. Alone, a fresh hand of
  four comes for every pick, and the other three are sold.
- **Neighbours.** Two works side by side (not across a corner) score a point for each tag they
  share: kind, age, region, subject, material; a shared **culture** is worth two. The **Rotunda**,
  the two places in the middle of the Grand Gallery, doubles every edge that touches it.
- **Sequences.** Three works in a straight line sharing a tag score 2; four, 5; five, 8. Each tag
  counts on its own.
- **Rooms.** The cabinet has five rooms: the Cabinet of Naturalia, the Antique Room, the Library,
  the Print Room, and the Grand Gallery between them. A finished room scores its best theme: all
  one culture (4 a work), one subject across three ages (4), all from one region (3), all of one
  kind (3), one material from three cultures (3), one subject (2), one age (2), no two of a kind
  (1), no two from the same region (1).
- **Goal cards.** Three are dealt face up from twenty-nine ("An East Asian gallery", "The Grand
  Tour", "A corridor of portraits", "A walk through time"...); every curator who meets one scores it.
- **The Salon.** The taste of the day moves between rounds (in GlassBox, on the world's regions):
  antiquity is the rage since Herculaneum, chinoiserie spreads, and the works everyone hangs raise
  their own tags. At the end, the three tags most in vogue score a point for every work carrying one.
- **Rehanging.** A hung work stays put, but once a game you may exchange two.
- **Ties** go to more goal points, then rooms, then sequences, then neighbours, then the earlier seat.

### The guide

The page says what to do as you play (`js/guide.js`, drawn by `js/guide-ui.js`), in English, or
in Italian in an Italian browser. A strip lists the steps of the moment and ticks each as you do
it: in a game, take a work, hang it, fill a room (a new round says the vogue has moved and which way
the hands pass; the rehang, a visit to another cabinet and the wait online have their own line;
the exhibition at the end says how to read it); in the campaign, the dealers' fair first, then the
turn: hang what is stored, bid, send an expedition, answer the questions, end the turn. Beside each
step, *Show* lights the real control (opening its tab or drawer), and a "?" beside the game's
words (tags, neighbours, lines, rooms, goal cards, the vogue, the target, the draft, the rehang;
quality, visitors, reputation, the storeroom, the auction, expeditions, wings, the fair, questions,
the ages, claims, excavated finds) explains them. The first game, and the first campaign, open with
a walkthrough of four steps, each outlining its control; it can be skipped, and replayed from the
menu (*Show me round*) or from *How to play* on the title page.

It never lies over a control or a work: in a game on a wide screen it heads the side column, on a
narrower one it is a row above the plan, on a phone a one-line strip that opens; in the campaign a
row under the tabs. *Guide: on/off* (on by default) is in the menu, in the strip and under *How to
play*; the setting is kept in this browser (`wunderkammer.guide`). The guide only reads the page's
state: games, saves, online rooms and their fingerprints are the same with it as without
(`tests/guide.test.mjs`).

What just happened ("Round II. Fresh hands. In vogue…", "… hung. +3") is written in a line of
its own under the bar of a game or the campaign, where it covers nothing, and stays there, quieter,
until the next; on the other pages the notice floats at the foot (on a phone, a slim strip at the
top). The campaign's figures in the bar each have their word under them (money, reputation,
visitors, quality, condition), and a "?". On a phone its tabs scroll on their own, and *End the
turn* stands beside them, over none.

Some open-collection titles carry markup (the Met's "Ceremonial Arrowhead (&lt;i&gt;Yanone&lt;/i&gt;)"):
every work is made plain text once, when its engine loads or a find is registered (`js/titles.js`),
its italics kept apart and set as italics, escaped, on the cards and the full card; raw data never
reaches the page as markup (`tests/titles.test.mjs`).

### The campaign, 1750 to 1850

Chosen on the title page instead of a game: run a museum for a century, three years a turn
(thirty-four turns), against three rival museums (Dresden's Electoral Cabinets, the Hermitage, the
Vatican Museums). History happens as it did, or as a shuffled "history of chance" told as fiction.

- **Quality** is the cabinet's score, as in a game (neighbours, lines, rooms, three goal cards, the
  vogue), plus the **fame** of the works hung: a known maker, a work or maker on Wikidata, its age,
  a rare culture or kind; every point is explained on the work's card.
- **Visitors** come for quality and for the public's taste, which history moves (the Grand Tour,
  neoclassicism, Egyptomania after 1798, Romanticism, the Gothic Revival...); reputation and the
  public's appetite for museums (the British Museum opens in 1759, the Louvre in 1793...) multiply
  them, and each pays a ticket. Works hung, works stored, wings and expeditions cost upkeep.
- **Works** are hung (free on an empty wall; taking down or moving costs £10), stored (upkeep, no
  visitors), lent (a fee each turn and renown), sold (money now, reputation lost) or returned.
- **Wings**: the East Wing £1,200, the Sculpture Court £3,360, the Egyptian Hall £9,408, the
  Picture Gallery £26,342, each dearer to keep than the last. The price is shown before you build.
- **Expeditions** go by the world's routes to one of twelve regions and bring back works made there
  by the year it is: with permission (slower, dearer) or for **spoils** (cheaper, faster, four works
  instead of three, at a cost in reputation; their owners will ask for them back, and keeping them
  is debated in public). The map shows each route's danger and every expedition's odds.
- **The auction**: three lots a turn, sealed bids against the rivals' agents, the winner paying the
  second bid and a step; the saleroom shows who is keen and your odds. Dealers call, collectors
  give and bequeath (more to a museum with a good name), and new works can be commissioned.
- **In 1850** the century is judged: quality, visitors over the century, reputation, the breadth of
  the collection, money; a ranking against the rivals and an epilogue.
- **The dealers' fair** (a switch when you found the museum: off alone, on for two or more, either
  way as you like): every season opens with a draft, the quick game's inside the campaign. The
  dealers deal each museum a hand of four works, the rivals' too, drawn from the works nobody holds
  (the more the public at home likes a work, the likelier); everyone takes one at once, at its
  price, hung where you choose (every empty place shows the quality it would add) or sent to the
  storeroom, or takes nothing; the hands pass on, three times. A work costs its value × 1.6, 15% less
  each time its hand is passed on; you cannot take what you cannot pay for, and what nobody takes
  goes back to the market. Meanwhile you may hang what your storeroom holds.

The campaign is saved after every command and continued from the title page.

### The long campaign, 1750 to today and on

The third mode on the title page: the campaign with no last turn, from 1750 to the present (2026)
and beyond, three years a turn, until you retire the museum (in the menu: its lifetime record is
then final). Start in 1750 for the whole story, or in **1850**, **1914**, **1945**, **1975** or
**today (2020)**: a later start brings a collection gathered over the years before (each work with
how, when and from where it came), wings, money and a name, so nobody must play ninety turns to
reach the present. Three years a turn throughout: the wars (1914–18, 1939–45) need that
resolution, and the economy's turn stays comparable from age to age; the later starts are the
short way in.

- **The works** are 3,482 (`data/artworks-long.json`): the century's 2,000 and 1,482 made after
  1750, arriving as their years come, at the auction, the fair, on expeditions, as gifts and
  commissions. Works still in copyright (made from 1926 on, 382 of them) come as data-only cards:
  their record, their links, and an engraved empty frame instead of the picture, everywhere a
  work is shown (the hand, the plan, the storeroom, the auction, the fair, the exports). Two
  regions more, North America and Oceania (a continent of its own on the goal cards).
- **Money** is counted in guineas of 1750's value (gns): a fixed unit, so that prices compare
  across the ages. What changes in real terms is in each era's numbers: tourism (×1.8 in the age of
  the great museums, ×6 in the blockbuster's, ×9 today), the art market (×1.3 to ×5), wages
  (conservation, the storeroom's keepers, upkeep: by tiers in `game/long.gbx`), insurance, grants
  (from 1914) and sponsors (from 1970).
- **The ages** each have their rules (`game/long-campaign.toml`, `[[campaign.era]]`): *the age of
  cabinets* (1750); *the great museums* (1850: world's fairs, photography, spoils still taken); *the
  wars* (1914: no more spoils; evacuate the collection or risk bombs and seizures; looted works on
  the market, cheap); *the public museum* (1945: grants, claims for looted art, climate control);
  *the blockbuster* (1970: the UNESCO rule, partnerships instead of expeditions, touring
  exhibitions, sponsors, the shop); *repatriation and open access* (2000: digitisation from 1995 and
  open access from 2012, timed tickets); *after the present* (2026: the issues of the age, by
  chance, `game/future.cur`). When an age ends, every museum's place in it is recorded.
- **History**, 1851 to 2025 (`game/history-modern.cur`; texts and sources in `game/long.json`,
  written by `tools/long-texts.py`): the Great Exhibition, the Museum of Manufactures, Perry in
  Japan, the Summer Palace, the Met, Japonisme, the Impressionists, the Berlin Conference, Kodak, the
  sack of Benin City, the Mona Lisa stolen, the Armory Show, the two world wars and their
  evacuations, the Monuments Men, ICOM, the Hague Convention, the Mona Lisa in America, the 1970
  UNESCO Convention, Tutankhamun's treasures on tour, NAGPRA, the Washington Principles, the
  Declaration on universal museums (2002), Rijksstudio (2012), the Met's Open Access (2017), the
  Ouagadougou speech, the Sarr–Savoy report, the Benin Bronzes going home (2022)... Every card is
  dated and sourced, and every event changes a rule or asks a question.
- **Provenance** on every work: how it came, from where, when, and what its source records. Spoils,
  colonial-era acquisitions, works looted in a war and works bought without papers after 1970 come
  back as **claims**, decades later: return it (reputation, goodwill: partners lend you works and
  partnerships cost less), return it and borrow it back for a time, share its custody, or keep it
  (reputation falls, and a contested work on the walls keeps visitors away). A work with a real
  claim in the data (the Benin Bronzes) is asked about with that claim and its source; the game's
  own claims are its fiction, "a letter from…".
- **The building**: conservation by material and age (paper and photographs need more than stone),
  climate control (it halves it), insurance on the value hung, the storeroom's keepers; crowds over
  what the hung places hold wear the building's condition, and visitors fall with it. Timed tickets
  cap the crowds. Deaccessioning (selling) costs more reputation as the ages go on; a sold work
  comes back to the market later.
- **Projects** of each age (the museum's side panel, *The institution*): climate control,
  digitisation (online visitors), open access (releasing the public-domain works' images CC0:
  reputation and three times the online visitors; works in copyright cannot be released), the shop,
  timed tickets, a touring exhibition of your most famous works.
- **Rivals**: Dresden, the Hermitage and the Vatican, then the Smithsonian (from 1846), the Met
  (1870), the Tokyo National Museum (1872) and the Louvre Abu Dhabi (2017).
- **The record**, when you retire: your place in every age, your best decade, your finest hour and
  best name, claims and returns, works lost in war, and the firsts you achieved (the first with
  climate control, the first to release its images...).
- **The look** changes a little with the ages: wartime typewriting, then a cleaner chart of the
  world and plainer type for the page's furniture; the engraved style stays.

Alone, together on one device or online (up to four museums), with or without the fair. It saves in
its own slots (with a snapshot of the state, so a long game loads at once) and is continued from the
title page with the long campaign chosen.

### The campaign together

- **On one device**: choose two, three or four museums on the title page and sign each curator's
  name; each runs one of the age's collections (the Ashmolean, the Royal Kunstkammer, the Palazzo
  Poggi, the Kunsthaus) against the three rivals. Each curator takes their turn behind the curtain,
  as in a game: their ledger, storeroom, bids and answers are their own; *End the turn, pass the
  device* hands it on, and when everyone has ended the turn it resolves for all, sealed bids opened
  together. At the fair each picks in turn behind the curtain and the picks are made together. It is
  saved after every move in its own place (a campaign played alone keeps its own) and continued
  with *Continue the campaign at this table*.
- **Online**: *Play online…*, then *The campaign* (below).

Choose a card, then a place: every empty place shows what the work would bring there, and the one
you point at shows why (the neighbours it matches, the lines and rooms it completes, the goals it
advances). On a desktop you can also drag a card onto the plan; on a phone, tap a place to see
it, then tap again (or "Hang it here"). Open any work, in the hand, on the plan or at the end, for
its full card: a bigger image, its maker, date, medium, museum, a link to its source, and the
credit for its image.

The game is saved after every move (its seed and its moves) and can be continued; the same seed
deals the same game.

## Playing together

*Play online…* on the title page, each curator on their own device, through the
[Lilienstern room server](https://github.com/sirmmo/lilienstern/tree/main/crates/lilienstern-server)
(`wss://lilienstern.fantasymaps.org/ws`). It plays both modes: the dialog opens with a choice
between **The draft** and **The campaign**, each with its own settings (it starts on the one the
title page has chosen).

- **The room.** *Open a room* with your name: two to twenty cabinets, how the computer's curators
  play (masters, collectors, magpies or novices: the simulator's planner, goals, greedy and random
  strategies), the pace (no time limit, 30 seconds, a minute or two minutes a pick) and the seed.
  You get a code and a link (`?join=CODE`); friends type the code or open the link. Above six
  cabinets the pace goes to a minute a pick, and the dialog and the lobby warn if you choose no
  limit (every pick would wait for the slowest curator).
- **The lobby.** Each person signs their name and sits at a cabinet, each with its city, colour
  and crest (a shield of its own shape with its initials, so that no cabinet is told by its colour
  alone). The host can change the pace, and begins; empty cabinets are the computer's. Above six
  cabinets the seats are a grid of tiles. The twenty, in the order a table fills them: the
  Ashmolean (Oxford), the Royal Kunstkammer (Copenhagen), the Palazzo Poggi (Bologna), the
  Kunsthaus (Kassel), the Green Vault (Dresden), Ambras Castle (Innsbruck), Rudolf II's Kunstkammer
  (Prague), Peter the Great's Kunstkamera (St Petersburg), the Museo Kircheriano (Rome), Ole Worm's
  Museum (Copenhagen), Sir Hans Sloane's Collection (London), the Tribuna of the Uffizi (Florence),
  Tradescant's Ark (Lambeth), the Museo Settala (Milan), the Amerbach Cabinet (Basel), Levinus
  Vincent's Wonder Theatre (Haarlem), Calzolari's Museum (Verona), the Gottorf Kunstkammer
  (Schleswig), the Kunstkammer of Munich and the Cabinet du Roi (Paris). Several were gone or
  merged by 1748 (Worm's, Tradescant's, Calzolari's, Rudolf's); they sit here as the famous
  cabinets they were (js/cabinets.js has a line on each).
- **The draft is simultaneous.** Each pick, everyone chooses a work from their hand and where to
  hang it; the bar shows who has chosen. When all have (or the clock runs out), every pick is hung at
  once and the hands pass: left, then right, by round, as at one table. A pick the clock overtakes
  is made for the curator: the move that scores most now, the same in every browser. The
  once-a-game rehang is there too.
- **What you see.** Your cabinet, and the others' (a click on their name in the bar): works on the
  walls are public. Your hand is yours alone, as in a real draft. The goal cards, the Salon's vogue
  and every curator's score, live. At the end the exhibition ranks every cabinet, each shown as a
  gallery.
- **Big tables.** Above six cabinets the bar becomes a strip: how many have chosen ("14 of 20 have
  chosen"), your rank and score, the top three and the clock; *Standings* opens a drawer of every
  cabinet (crest, name, score, chosen or not), each one tap from a visit. At the end the podium's
  three cabinets are shown in full and the rest in a hall to scroll, each to open.
- **Missing picks.** A curator the clock overtakes two picks in a row is handed to the computer
  (the planner, as the masters play), by a rule every browser applies alike from the room's log; the
  others see "away" by their name, and the room no longer waits for them. They take their cabinet
  back by choosing a work again, or by coming back to the room (a reload, the link: their page asks
  for it, a `claim`); the host can give it back from the menu (*… missed two picks: give the
  cabinet back*).
- **Coming back.** A reload, or a dropped line, rebuilds the game from the room's log, a pick
  already chosen and all. A curator who leaves for good can be replaced by the computer (the host's
  menu: *… has left: let the computer curate*); someone else can take a cabinet over from the lobby.
- **The campaign online.** With *The campaign* chosen: two to four museums in the same century, with
  all, some or none of the three rival museums, history as it happened or by chance, the dealers'
  fair (on unless you turn it off), and three, five or ten minutes a turn (or no limit; a pick at
  the fair has the same time). At the fair everyone picks at once, as in the draft: choose a work
  and its place (or the storeroom), or take nothing; when all have (or the clock runs out: then your
  assistant picks as a careful curator would, the same in every browser) every pick is made and the
  hands pass; after three, the rest of the turn. Every curator's turn happens at once: hanging, building,
  lending, selling, bidding, sending expeditions, answering requests. *End the turn* says you are
  done; when everyone is (or the clock runs out) one step resolves it for all: sealed bids opened
  together, people against each other and the rivals; expeditions to the same region sharing its
  works (the nearest first, then by seat); the timeline's events. Each sees their own ledger; *The
  others* shows the other museums as visitors do. A museum whose curator left is run by the
  computer.
- **Everyone plays the same game.** The server keeps the commands in order and sends them to
  everyone; every browser runs the engine (OpenCurator's table) on them. After each pick, or turn,
  every browser sends a fingerprint of its game, and the server has everyone replay the log if they
  differ. A hand is private in the page, not from a determined player: every browser runs the
  whole game.
- **Alone and at one table** (one to eight curators) the game is as it was: saved on the device,
  its seeds dealing as before. Seven or eight at one table get the strip and the drawer too.
- **How quick.** At a table of twenty with fourteen computer masters, a step (every pick made and
  the hands passed) takes about 15 ms on a desktop and well under a tenth of a second on a phone;
  rebuilding the whole game from the log after a reload, a fraction of a second.

`?server=ws://127.0.0.1:8080/ws` plays on another room server (a local one, for testing:
`LIL_ADDR=127.0.0.1:8080 LIL_DATA= cargo run -p lilienstern-server` in Lilienstern).

## Discord

Wunderkammer is also a **Discord Activity** (application `1588084298362261668`): opened from a voice
channel, everyone in the call plays at one table, without codes or links. Discord frames the page on
`https://1588084298362261668.discordsays.com` with its launch parameters (`frame_id`, `instance_id`,
`platform`...); only then does the page load `js/activity.js` and Discord's
[Embedded App SDK](https://github.com/discord/embedded-app-sdk) (2.5.0, MIT, bundled by
`tools/vendor-discord-sdk.sh` into `vendor/discord-sdk/`, which only the site's build carries).
Anywhere else the page is as it was: no SDK, no request to Discord.

- **Signing in.** The SDK starts (`ready`), asks Discord to authorize the game with the `identify`
  scope only (a first time, Discord asks the player), sends the code to our small service
  ([wunderkammer-activity](#the-service-wunderkammer-activity)), which exchanges it for a token with
  the application's secret, and `authenticate`s with it: the curator's name (their server nickname,
  else their display name) and picture.
- **The call's room.** Everyone in a call shares the Activity's instance; its room id is eight
  characters from a SHA-256 of the application and the instance (`roomCode`,
  `js/activity-core.js`). Lilienstern makes its own room codes, so the service remembers which
  Lilienstern room each call plays in. On the title page, *Set the table for this call* opens the
  online dialog (the draft or the campaign, as many cabinets as the call has people, no code and no
  name to type); the others see who is setting the table, and are brought to the lobby as soon as
  the room is open, each sitting at a free cabinet (`seatFor`: in the order of their Discord ids,
  the same in every browser). *Invite to the call…* opens Discord's invitations. The host begins;
  empty cabinets are the computer's, as online.
- **Late comers** follow the online rules: in the lobby they sit at a free cabinet; once the game is
  under way they see the lobby, and take over a cabinet the computer plays or one whose curator is
  away. Lilienstern sends a game only to seated people, so watching a game in play would need a
  watcher's seat there (not built). A curator who closes and reopens the Activity keeps their
  cabinet (their room token is kept on the device for that call).
- **The end of the call's game.** When the game is over, every page tells the service the room is
  `done` (with `stale`, for a service without it): the call's table is free again, and that room
  is never the call's table again (the service remembers the call's finished rooms, and so does
  the device: `overRooms`), so a reload or a relaunch lands on the title page with *Set the table*,
  never back in the finished game. The end screen has the call's choices under the verdict: *Set a
  new table for this call* (whoever sets it brings everyone along: those still at the end screen,
  in a lobby or on the title page) and *Back to the title page* (to play alone meanwhile).
  Discord's own button closes the Activity at any time.
- **Dead tables.** A lobby whose host has left before beginning cannot begin: it says so and offers
  *Set a new table for this call*, which brings the others there. A curator who left a game under
  way sees *Back to the call's table* on the title page, or *Set a new table instead* (those still
  playing at the old one play on); a watcher in the lobby of a game under way has that choice too.
  A room Lilienstern has closed is forgotten (`stale`), as before.
- **The call's faces.** Each cabinet is signed with its curator's Discord name; the bar, the
  standings and the campaign's museums show their picture on the crest (Discord's CDN; people with
  no picture of their own keep the crest: Discord's default pictures are Discord's artwork, and the
  game shows no Discord logo or artwork anywhere, only the name).
- **Leaving Discord.** A link to another site (a work's museum, Wikidata, Little Wonders...) opens
  with the SDK's `openExternalLink`, which asks first; so do the terms and the privacy policy, at
  their address on the site ([Terms and privacy](#terms-and-privacy): their URLs are the ones for the
  Developer Portal). The exports (files to save or print) are not
  offered inside Discord: play them from the site. Reloads keep Discord's parameters, and the
  frame remembers the Discord client it talks to (`clientReferrer`): a page that reloads itself is
  its own referrer, which the SDK would otherwise answer.
- **The layout.** The title page tightens in a short frame, the call's line comes first; in a wide,
  short desktop frame the hand is lower; on a phone the game's phone layout. In a very short desktop
  frame (under about 600 pixels) the plan scrolls under the hand: Discord's full-screen view is better.

### Discord's proxy: the URL mappings

Inside an Activity every request goes through Discord's proxy, to the application's own host. The
game asks for hosts other than its own in two places, the room server and our service, and the SDK's
`patchUrlMappings` rewrites both (`MAPPINGS` in `js/activity-core.js`): `wss://lilienstern.fantasymaps.org/ws`
becomes `wss://1588084298362261668.discordsays.com/.proxy/lil/ws`. Everything else (the works'
images, the data, the fonts) is the site's own, so three mappings are all it takes. In the
Developer Portal, *Activities → URL Mappings*:

| Prefix | Target |
|---|---|
| `/` (the root mapping) | `ingmmo.com/wunderkammer` |
| `/lil` | `lilienstern.fantasymaps.org` |
| `/wk` | `wk-activity.fantasymaps.org` |

The works' images are packed with the game (data/packs), so nothing is fetched from the museums at
play. The service's image proxy (`/.proxy/wk/img/<host>/<path>`) is there for any later use of the
originals (the hosts of the data's `image_url`: images(2).metmuseum.org, www.artic.edu/iiif,
iiif.micr.io, upload. and thumb.wikimedia.org).

Lilienstern must let the Activity's pages connect: `https://1588084298362261668.discordsays.com`
in its `LIL_ORIGINS` (Lilienstern's `deploy/server/stack.yml`), else it refuses them (403).

### The service: wunderkammer-activity

A small Python service (standard library only; its own repository, local for now:
`/srv/games/wunderkammer-activity`), at `https://wk-activity.fantasymaps.org` behind Traefik:
`POST /token` (the OAuth2 code for an access token; the client secret is the Docker secret
`discord_wunderkammer_secret`; the refresh token is never passed on), `POST /room` (the call's room:
signed-in Discord users only, checked with Discord's `/users/@me`), `GET /img/...` (allowlisted
hosts and paths, GET only, image types only and no SVG, 8 MB at most, cached), `GET /health`. Its
DEPLOY.md has the steps.

### Tests

`tests/activity.test.mjs` (in `npm test`): the launch parameters, the room id, the mappings against
the SDK's own rewriting, seating and faces, links, reloads, and that the SDK is loaded only inside
Discord. `sh tests/activity/run.sh` runs the whole Activity headless (Docker): a fake Discord
client (`tests/activity/parent.html`, the SDK's postMessage RPC: the handshake, READY, AUTHORIZE,
AUTHENTICATE, the participants and their updates, links, invitations) and API
(`fake_discord.py`), Discord's proxy emulated by nginx, a local Lilienstern and the service; three
people in one call (desktop and phone) set a table, sit, pick, see one fingerprint, and one reloads;
then they play the draft to its end: the call's table is free, *Back to the title page* and a reload
after the end land on the title page with *Set the table*, a new table set from the end screen brings
the others (from the end screen and the title page) and the finished room is never joined again;
the new table's host leaves before beginning, and another sets a third table from the lobby.
The test guild for trying it in Discord is `816974264108187708`.

## Exporting a collection

At the end of a game (your cabinet, or any other at the table: each gallery, and each card of the
hall, has its *Export…*) and in the campaign (the menu, and the end: the museum's holdings, hung,
stored and lent), *Export* offers:

- **A catalogue to print**: an eighteenth-century sale catalogue in IM Fell, with a title page
  (the cabinet's name, crest, date and score), an entry for each work by room (its number, its
  plate, title, maker, date, medium, museum and accession, where to see it, Wikidata, the image's
  licence) and a page of sources and licences. It opens the browser's print dialog (*Save as PDF*
  for a PDF), A4 or US Letter; *Save the page* keeps it as one HTML file, fonts and plates inside.
- **A picture of the cabinet**: a PNG of the plan with its works, the name and the score.
- **A spreadsheet (CSV)** and **the data (JSON)**: each work's full open-data record (the same
  fields as `data/export/`: museum, accession, object URL, Wikidata, maker IDs, licences, image
  credit, the citation), with its room and place, and the cabinet's name, seed, score and date.
  UTF-8 with a byte-order mark, so a spreadsheet reads the accents right.
- **An IIIF collection** (Presentation 3), named after the cabinet: a manifest for each work whose
  museum serves IIIF images (the Art Institute of Chicago, the Rijksmuseum), or pointing at the
  full image on Wikimedia Commons; the Met's works, which have no IIIF, are listed in the
  collection's metadata with their links. Viewers such as Mirador open it.

The files are named after the cabinet and the date and made in the page, offline (the IIIF images
themselves come from the museums). On a game site whose frame refuses downloads, the dialog offers
the same file in a new tab. The data and the IIIF are OpenCurator's (`src/export.js`), the look is
this game's (`js/export.js`).

## Excavated finds from ArchaeoDig

*Import a find register…* on the title page (*Importa un registro dei reperti…* in an Italian
browser) takes the find register that [ArchaeoDig](https://ingmmo.com/archaeodig/), the excavation
game, exports as a Wunderkammer collection (a `.json` file: `"format": "wunderkammer-collection"`,
version 1; a sample is `tests/fixtures/archaeodig-collection.json`). Choose the file or drop it on
the dialog: it is read and checked in the page and kept in this browser (localStorage), never
uploaded; the dialog lists the registers kept, each to remove.

- **What is checked.** The format and version, at most 300 finds a register (20 registers, 600 finds
  kept), 8 MB a file; each find's id (`dig-…`), title, years (made by 1750, as every work of the
  classic set), its tags (only Wunderkammer's own vocabulary: an unknown age is found from its
  years, an unknown subject becomes *everyday life*, any other unknown tag leaves the find out), its
  drawing (a PNG or WebP data URI of at most 64 KB, else the find stays with no drawing) and its
  excavation record. Every find left out or changed is listed with the reason, in Italian or English.
- **In a game**, a switch under the curators, off until you turn it on: *Bring my excavated finds*,
  either **mixed into the deck** (among the 2,000 works: some may come, some not) or as **a dig's
  deck** (every find is dealt, with as many works of the collections as the table needs, chosen by
  the seed). Alone or at one table.
- **In a campaign played alone** (the century or the long one), the switch *Excavated finds in the
  storeroom*: the finds wait in your storeroom from the first turn, excavated, to hang, lend or sell;
  they never come to the auction, the fair or the rivals.
- **On the cards** a find wears a ribbon, *Excavated find* (and *Fictional reconstruction* when the
  dig is imagined), a tag on the plan, and its full card shows ArchaeoDig's drawing and the dig's
  record: the site (with its Wikidata item and OpenStreetMap feature when it has them), the trench,
  the stratigraphic unit and what it is, the find and its bag, where it lay (x, y, z in metres) or
  that it came from the sieve, how it was recovered, its dates, the excavator, the deposit, the
  dig's seed and fingerprint; *Open data* is the find's own record.
- **Saves and fingerprints.** A game without finds is dealt, played, saved and fingerprinted exactly
  as before (`tests/finds.test.mjs` replays the recorded fingerprints with finds imported). A game
  with them records `setup.finds` (the mode, the finds' ids and a hash of their data), and its save
  keeps the finds' records (all but the drawings), so it replays exactly even after the register is
  removed.
- **Online** rooms are played without finds: every browser in a room runs the same game from the
  room's log, and the others do not have your register. (Making the host's finds part of the room's
  setup would be the way to allow it.) The campaign at one table is played without them too.

### From an OpenDorf realm

[OpenDorf](https://ingmmo.com/opendorf/), the game of a realm's hex tiles, sends its players to
ArchaeoDig to dig the ruins on their tiles, and from the realm's Academy here:

```
https://ingmmo.com/wunderkammer/?from=opendorf&realm=<realm seed>&realmName=<realm name>&back=<url back to the realm>
```

The three games are served from the same origin, so they share localStorage: ArchaeoDig keeps the
finds of each dig of a realm under `opendorf.finds` (`{ v: 1, realms: { <realm seed>: { name, back,
updated, digs: { <dig seed>: { site, name, updated, collection } } } } }`, each collection exactly
as its export makes it). Coming from the realm, a dialog offers them: *Finds from Vallombrosa: 23
finds from 3 excavations. Bring them into your museum?* (in Italian in an Italian browser). Each dig
comes in as a register like any imported file, through the same checks, titled with the realm's
name (*Vallombrosa: Porto di Sotto*); its id is the realm's and the dig's, so coming again (with
more finds dug since) replaces those registers and never doubles them. A realm with no finds yet
gets a note: dig its ruins in ArchaeoDig first. A *Back to your realm* link (only an http(s) URL is
taken) stays on the title page. Without `?from=opendorf` nothing of this shows, and nothing else
changes: deals, saves and fingerprints are as they were (`tests/opendorf.test.mjs`).

## The works

3,482 real works from collections that give their data to everyone under CC0, in two sets.

**The classic set** (what the quick game deals and the first campaign collects): 2,000 works,
every one made by 1750, all with public-domain images, from [The Metropolitan Museum of
Art](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) (1,119 works),
the [Art Institute of Chicago](https://www.artic.edu/open-access/open-access-images) (534),
[Wikidata](https://www.wikidata.org/) and [Wikimedia Commons](https://commons.wikimedia.org/)
(301) and the [Rijksmuseum](https://data.rijksmuseum.nl/) (46). It is balanced so that
combinations are interesting, not all European paintings: twelve kinds (from paintings and coins
to astrolabes, nautilus cups and armour), 23 cultures (none above 8 % as selected, 8.2 % after the curated corrections in
`data/overrides.tsv`), six ages from Antiquity
to 1750, twelve world regions, ten subjects and fourteen materials.

**The modern set** (for the long campaign, from 1750 to the present; in
`data/artworks-long.json`): 1,482 works begun after 1750. 1,100 of them, made by about 1925, come
with public-domain images (the Met 587, the AIC 299, Wikidata and Commons 151, the Rijksmuseum 63):
early photographs and posters among the paintings, prints, furniture, instruments and arms, works
from five new cultures (American, Native North American, Latin American, Russian & Soviet, Oceanic
& Australian) and two new regions (North America, Oceania), in four ages from the Enlightenment to
the First World War. 382 later works, still in copyright, come as **data-only** records (the Met
248, the AIC 90, Wikidata 44): title, maker, date, medium, the museum and its page, Wikidata, the
tags, and no image at all; the game shows an engraved empty frame, "Image in copyright · see it
at" the museum.

Every work carries its real-world references: its museum and the object's page there, its
accession number, its Wikidata item (for 1,764 works), its maker's Wikidata, ULAN and VIAF
identifiers when known, the source's own description next to our tags, the source's whole record,
shown in the game under "Open data", and its **provenance**: the source's own provenance text (or
its credit line), with flags (colonial-era acquisition, wartime displacement, excavated,
restituted, gaps) set only where that text says so, and known restitution claims with their
source.

**Open data.** The dataset is also published in its own right, under CC0:
[`data/export/wunderkammer-artworks.csv`](data/export/wunderkammer-artworks.csv) and
[`data/export/wunderkammer-artworks.json`](data/export/wunderkammer-artworks.json), one row per
work with every field and a citation line. It is built by
[OpenCurator's dataset builder](https://github.com/sirmmo/opencurator/tree/main/tools/dataset),
which can extend it incrementally; see [DATA.md](DATA.md) for the fields, sources, licences, how to
cite it and how to grow it, and [the data page](https://ingmmo.com/opencurator/data.html) for the
vocabulary and its mapping.

Every work's card names its source and links to it; `data/CREDITS.md` lists them all. The data's
licences are in [DATA.md](DATA.md).

## The engine

Wunderkammer is a game folder (`game/`) on [OpenCurator](https://github.com/sirmmo/opencurator),
copied into `vendor/opencurator/` by `tools/vendor-opencurator.sh` (its version is in
`vendor/opencurator/VERSION`). `game/game.toml` says everything: the six facets and their weights,
the floor plan, the Rotunda, the draft, the sequences, the nine room themes, the twenty-nine goal
cards, the ties, the solo target and its ranks, the world's twelve regions with the routes between
them, the taste; `game/params.toml` has every number; `game/taste.gbx` the GlassBox rules of the
Salon. The campaign's tables are in `game/campaign.toml` (included from `game.toml`), its GlassBox
rules in `game/campaign.gbx`, its history in `game/history.cur`, a museum's fortunes in
`game/museum.cur`, and the texts of every card (each with its fictional twin) in
`game/campaign.json`. The page (`index.html`, `style.css`, `js/`; the campaign's in
`js/campaign.js`, online play in `js/online.js` and `js/net.js`) only shows the engine's state and
sends the player's commands.

```sh
npm test                                              # the data, the game folder, whole games, replays, balance
npm run check                                         # load the game folder
node vendor/opencurator/tools/simulate.mjs game --games 200 --set culture_weight=3
node vendor/opencurator/tools/simulate.mjs game --campaign --games 20    # the campaign's strategies
node vendor/opencurator/tools/simulate.mjs game --campaign --games 20 --fair   # the same, with the dealers' fair
python3 -m http.server 8000                           # then open http://localhost:8000/
```

The balance (what each part of the score is worth to a good player, how often each goal is met)
is measured with OpenCurator's simulator: see
[Measuring](https://ingmmo.com/opencurator/measuring.html).

## Builds

- **Every build** is assembled by `sh tools/assemble.sh <folder>`: the page, code, game folder and
  data, with the works' images and raw records **packed** by `tools/pack-assets.mjs` (Node) into
  about two hundred files (images twelve works to a pack, records fifty), instead of one file per
  work: itch.io takes at most 1,000 files, and the build has about 260. The page (`js/assets.js`)
  fetches a pack when one of its works is first needed and slices each image into a Blob URL;
  without `data/packs/` (in development, before `node tools/pack-assets.mjs`) it reads
  `data/img/` and `data/raw/` directly. The open-data exports stay as they are.
- **Web**: `.github/workflows/pages.yml` tests, then assembles and deploys the site to GitHub
  Pages (https://ingmmo.com/wunderkammer/), stamping `sw.js` with the commit. The page is an
  installable app that plays offline: the code, rules and data are kept when it is installed; each
  work's pack of images is kept the first time it is fetched (packs are named by their content, so
  they outlive a deploy), and the menu can keep them all (about 29 MB).
- **Wavedash**: `sh tools/wavedash.sh` (and the Wavedash workflow, by hand) builds `_wavedash/`
  without `sw.js`, checks it (every path it names is in it; at most 900 files, `MAX_FILES`) and
  pushes it; set `game_id` in `wavedash.toml` (now `SET-ME`) or the repository
  variable `WAVEDASH_GAME_ID_WUNDERKAMMER`, and the secret `WAVEDASH_TOKEN`.
- **itch.io**: `sh tools/itch.sh` (and the Itch workflow, by hand) pushes the same build to
  `sirmmo/wunderkammer:html5` with butler; the page must exist first, and the secret
  `BUTLER_API_KEY` must be set.

## Roadmap

Three phases, all built ([OpenCurator's roadmap](https://ingmmo.com/opencurator/roadmap.html)):

1. **The simple game**: rounds, a draft, rooms where tags combine; solo and pass-and-play.
2. **The long campaign, 1750 to 1850**: a museum's century, above.
3. **Online play** on the Lilienstern room server (this too): the quick game and the campaign,
   each curator's commands replayed by everyone; see *Playing together*. Then the campaign on one
   device, and the dealers' fair.

## Terms and privacy

Two plain pages, at lasting addresses (Discord's Developer Portal asks for both: *General
Information → Terms of Service URL* and *Privacy Policy URL*):

- **Terms of service**: <https://ingmmo.com/wunderkammer/terms.html> (Italian:
  <https://ingmmo.com/wunderkammer/terms.html?lang=it>)
- **Privacy policy**: <https://ingmmo.com/wunderkammer/privacy.html> (Italian:
  <https://ingmmo.com/wunderkammer/privacy.html?lang=it>)

Each file holds both languages; `js/legal.js` shows one (`?lang=en`, `?lang=it`, else the browser's
language, as the game's Italian words do); without scripts both show, English first. They are linked
from the title page (under *Little Wonders*, and in *The works and their credits*), from the menus
of the game and the campaign, and from the online dialog; inside Discord they open through
`openExternalLink` at their address on the site (`outsideHref`, `js/activity-core.js`), not in the
Activity's frame. Every build carries them (`tools/assemble.sh`), and the offline copy keeps them
(`sw.js`). `tests/legal.test.mjs` checks the two languages match section for section, the links, the
builds, and that the policy names the keys and hosts the code uses.

The privacy policy is written from the code; when one of these changes, change it too:

- **In the browser** (localStorage): `wunderkammer.game` (`js/main.js`), `wunderkammer.campaign`,
  `.campaign.table`, `wunderkammer.long`, `.long.table` (`js/campaign.js`), `wunderkammer.name`
  (`js/online.js`), `wunderkammer.guide` (`js/guide.js`), `wunderkammer.finds` and ArchaeoDig's
  `opendorf.finds` (`js/finds.js`), `wunderkammer.discord.<room>` (`js/activity.js`); per tab
  (sessionStorage) `wunderkammer.token` (`js/net.js`) and `wunderkammer.discord.client`; the service
  worker's caches (`sw.js`). No cookies, no analytics, no third-party scripts or fonts; the works'
  images are packed with the game (only the IIIF export names the museums' image addresses).
- **Wavedash** hears only the loading progress and `init` (`js/wavedash.js`); itch.io nothing.
- **Online rooms** (Lilienstern, `crates/lilienstern-server`: `store.rs`, `main.rs`): the room's
  settings, seats (random tokens), signed names and command log, on the `data` volume, deleted 14
  days after the last change (pruned hourly), out of memory after 6 idle hours; no IP addresses
  logged; Traefik runs without an access log.
- **The Activity's service** (`wunderkammer-activity`, `server.py`): the access token passed back and
  never stored (no refresh token), call → room and the host's Discord id and name in memory (12 h
  after last use), token → user cached in memory 10 minutes under a SHA-256, rate limits by address in
  memory per minute, a log of methods and paths only.
- **Hosting**: GitHub Pages for ingmmo.com; the room server and the service on a Scaleway server in
  Paris (51.15.160.236).

## Licence

The code is under GPL-3.0-or-later (`LICENSE`). The data's metadata is CC0 from its sources, and
its images are in the public domain as their sources mark them: see [DATA.md](DATA.md). The type is
IM Fell English, English SC and DW Pica by Igino Marini, under the SIL Open Font License
(`fonts/OFL.txt`).
