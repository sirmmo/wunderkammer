// The in-line guide's words and rules (js/guide-ui.js draws them): what to do now, step by step,
// for each phase of each mode (a pick of the draft, the rehang, a visit, the exhibition at the end;
// the campaign's turn, the dealers' fair, the century's verdict), the first game's walkthrough, and
// the "?" explanations of the game's own words. English and Italian, with the same keys; the
// language is the browser's, as for the excavated finds (js/finds.js).
//
// Nothing here touches the game: the guide reads a plain view of the state (quickView,
// campaignView), never the engine's commands, so the rules, saves, online rooms and their
// fingerprints are exactly as without it (tests/guide.test.mjs). Its one setting, on or off, and
// whether the walkthrough has been shown, are kept in this browser (readPrefs, writePrefs).

export const PREFS = 'wunderkammer.guide';

export const WORDS = {
  en: {
    'ui.region': 'The guide: what to do now',
    'ui.on': 'Guide: on',
    'ui.off': 'Guide: off',
    'ui.on.title': 'Turn the guide off (the menu ☰ turns it on again)',
    'ui.show': 'Show',
    'ui.steps': 'Steps',
    'ui.more': 'All steps',
    'ui.close': 'Close',
    'ui.opt': 'if you like',
    'ui.term': 'Explain: {what}',
    'ui.tour': 'Show me round',
    'ui.tour.queued': 'The walkthrough will show you round at your next game.',
    'ui.tour.step': 'Walkthrough · {n} of {of}',
    'ui.next': 'Next',
    'ui.skip': 'Skip',
    'ui.finish': 'Done',
    'ui.title.label': 'The guide in play',
    'ui.title.note': 'what to do now, step by step, and “?” beside the game’s words',
    'ui.title.tour': 'Show me round at the next game',
    'dir.left': 'left',
    'dir.right': 'right',

    'quick.title': 'Round {r} of {rs} · pick {p} of {ps}',
    'quick.solo': 'Alone: twenty places to fill, and a target of {target} points to beat. {?target}',
    'quick.table': 'At one table: after your pick, pass the device. {?draft}',
    'quick.online': 'Online: everyone picks at once; the hands pass when all have chosen. {?draft}',
    'quick.finds': 'Your excavated finds are in the deck. {?find}',
    'quick.last': 'The last pick: the exhibition opens after it.',
    'quick.round': 'A new round: the Salon’s vogue has moved; “Show” opens the Salon’s gazette, with the tags in vogue. {?vogue}',
    'quick.round.pass': 'A new round: the Salon’s vogue has moved (“Show” opens the gazette, with the tags in vogue), and the hands now pass to the {dir}. {?vogue}',
    'quick.choose': 'Take one of the works offered below. The coloured tags on its card are what score. {?tags}',
    'quick.hang': 'Hang it on an empty place: each shows the points it would bring there, the gilt one the most. {?neighbours}',
    'quick.hang.touch': 'Tap an empty place to see what it brings, then tap it again, or press “Hang it here”. {?neighbours}',
    'quick.room': 'Fill a room’s four places on one theme, make lines, and work towards the goal cards. {?rooms} {?sequence} {?goals}',
    'quick.rehang': 'Choose two hung works to exchange them; “Cancel the rehang” leaves them be. {?rehang}',
    'quick.visit': 'You are visiting another cabinet. Your own is one click away, on your name in the bar above.',
    'quick.wait': 'Chosen: it is hung when every curator has chosen. Meanwhile, visit the others’ cabinets from the bar.',
    'end.title': 'The exhibition opens',
    'end.1': 'The tally, cabinet by cabinet: neighbours, sequences (lines), rooms, goals and the vogue. {?tally}',
    'end.2': 'The best of each cabinet is outlined in gold; open any work for its full card.',
    'end.3': 'Play another game, the same seed again, or export your cabinet.',
    'end.3.online': 'Export your cabinet, or go back to the title page.',

    'camp.title': 'Anno {year}: your turn',
    'camp.long': 'The age: {era}. {?eras}',
    'camp.finds': 'Your excavated finds wait in the storeroom. {?find}',
    'camp.hang': 'Hang the works waiting in the storeroom below ({n} there): free on an empty wall. Quality brings visitors. {?quality}',
    'camp.hung': 'The storeroom is empty: everything you own is on the walls. Quality brings visitors. {?quality}',
    'camp.full': 'Every place is hung: build a wing (the museum’s state), or keep works in the storeroom. {?wings}',
    'camp.bid': 'Bid at The auction: sealed bids, opened when the turn ends. {?auction}',
    'camp.expedition': 'Send an expedition from The world: it brings back works made in a far region. {?expedition}',
    'camp.questions': 'Answer the questions waiting in The timeline. {?questions}',
    'camp.questions.long': 'Answer the questions waiting in The timeline. {?questions} {?claims}',
    'camp.end': 'When you are done, press “End the turn”: visitors come and pay, the bids are opened, three years pass. {?visitors}',
    'camp.end.table': 'When you are done, press “End the turn”: the device passes on, and the turn resolves when all have ended it. {?visitors}',
    'camp.wait': 'You have ended the turn: it resolves when every curator has. Meanwhile, look round The others.',
    'fair.title': 'The dealers’ fair · pick {p} of {ps}',
    'fair.line': 'The fair comes first; the rest of the turn follows.',
    'fair.choose': 'Choose a work from the dealer’s offer below: its price is on the card. {?fair}',
    'fair.take': 'Hang it on an empty place to buy it, or press “To the storeroom”, or “Take nothing”.',
    'fair.wait': 'Chosen: the works are bought when every curator has chosen.',
    'cend.title': 'The century judged',
    'cend.title.long': 'The museum’s record',
    'cend.1': 'The verdict: quality, visitors, reputation, the breadth of the collection and money, against the rival museums. {?quality}',
    'cend.2': 'Another century, the title page, or export the collection.',

    'term.tags.h': 'Tags',
    'term.tags': 'Every work has six tags, the coloured labels on its card: its kind, culture, age, region, subject and material. Two works side by side score a point for each tag they share; a shared culture scores two.',
    'term.neighbours.h': 'Neighbours',
    'term.neighbours': 'Two works side by side (not across a corner) score a point for each tag they share, and two for a culture. The Rotunda, the two places in the middle of the Grand Gallery, doubles every edge that touches it.',
    'term.sequence.h': 'Sequences (lines)',
    'term.sequence': 'Three works in a straight line sharing a tag score 2; four score 5; five score 8. Each tag counts on its own.',
    'term.rooms.h': 'Rooms',
    'term.rooms': 'Five rooms of four places each: the Cabinet of Naturalia, the Antique Room, the Library, the Print Room, and the Grand Gallery between them; twenty places in all. A room with all four places hung scores its best theme: all one culture (4 a work), one subject across three ages, all one region or one kind, and more.',
    'term.goals.h': 'Goal cards',
    'term.goals': 'Three cards dealt face up at the start (“An East Asian gallery”, “A walk through time”…). Every curator who meets one scores its points; the dots show how far you are. In the campaign they are the trustees’ wishes.',
    'term.vogue.h': 'The vogue',
    'term.vogue': 'The Salon’s taste moves between rounds: antiquity is the rage after Herculaneum, chinoiserie spreads, and what everyone hangs grows fashionable. At the end, the three tags most in vogue score a point for every work that carries one. In the campaign the vogue brings visitors too.',
    'term.target.h': 'The target',
    'term.target': 'Alone, you play against a target of {target} points. The visitors judge your cabinet: {ranks}.',
    'term.draft.h': 'The draft',
    'term.draft': 'Each round every curator is dealt a hand of seven works, takes one and passes the rest on: to the left in the first round, to the right in the next. After five picks the last two are sold off. Alone, a fresh hand of four comes for every pick. Four rounds fill the twenty places.',
    'term.rehang.h': 'The rehang',
    'term.rehang': 'A hung work stays put, but once a game you may exchange two of them.',
    'term.tally.h': 'The tally',
    'term.tally': 'The score: neighbours (tags shared by works side by side), sequences (three or more in a line), rooms (the theme of a full room), goals (the cards) and the vogue (the fashionable tags, at the end).',
    'term.quality.h': 'Quality',
    'term.quality': 'The museum’s score: its plan scored as in a game (neighbours, lines, rooms, the trustees’ wishes, the vogue) plus the fame of the works hung (a known maker, a work on Wikidata, its age, a rare culture or kind). Quality brings visitors.',
    'term.visitors.h': 'Visitors',
    'term.visitors': 'They come for quality and for the public’s taste; reputation and the public’s appetite for museums multiply them. Each pays a ticket; works, wings and expeditions cost upkeep every turn.',
    'term.reputation.h': 'Reputation',
    'term.reputation': 'From 0 to 100 (❦). Lending raises it; selling, spoils and claims refused lower it. It multiplies visitors, and gifts go to a good name.',
    'term.storeroom.h': 'The storeroom',
    'term.storeroom': 'The works you own but have not hung: they cost upkeep and bring no visitors. Hang them, or open one to lend or sell it.',
    'term.auction.h': 'The auction',
    'term.auction': 'Three lots a turn. Your bid is sealed; when the turn ends the highest bid wins and pays the second-highest and a step. You pay only if you win, but you must have the money then.',
    'term.expedition.h': 'Expeditions',
    'term.expedition': 'Sent along the world’s routes to a region, they bring back works made there by the year it is: with permission (slower, dearer) or as spoils (cheap and fast, at a cost in reputation, and their owners will ask for them back). The map shows the odds.',
    'term.wings.h': 'Wings',
    'term.wings': 'New rooms and places for the museum, each far dearer than the last and dearer to keep. The price is shown before you build.',
    'term.fair.h': 'The dealers’ fair',
    'term.fair': 'Each turn opens with a draft: the dealers deal every museum a hand; take one and pay its price, hung or stored, or take nothing; the hands pass on, three times. A work is cheaper each time it is passed on.',
    'term.questions.h': 'Questions',
    'term.questions': 'History asks: an owner wants a work back, a donor makes an offer. Answer in The timeline; if you say nothing, the answer marked so stands when the turn ends.',
    'term.eras.h': 'The ages',
    'term.eras': 'The long campaign runs through ages with rules of their own: the great museums, the wars, the public museum, the blockbuster, repatriation and open access, and after 2026 the issues of the age. Money is counted in guineas of 1750 (gns).',
    'term.claims.h': 'Provenance and claims',
    'term.claims': 'Every work keeps how it came. Spoils, colonial-era acquisitions and works looted in a war come back as claims, decades later: return the work, share it, borrow it back, or keep it at a cost.',
    'term.stats.h': 'The museum at a glance',
    'term.stats': 'The figures in the bar: money (£, or gns in the long campaign) pays for works, wings and upkeep; reputation (❦, 0 to 100) multiplies visitors; visitors (☉) are those expected this turn, each paying a ticket; quality (✦) is the plan’s score and the fame of what is hung; in the long campaign, condition (⌂) is the state of the building. Point at a figure for its meaning.',
    'term.find.h': 'Excavated finds',
    'term.find': 'Finds dug in ArchaeoDig (in an OpenDorf realm’s ruins, too), imported from their find register: they wear a ribbon, and their full card keeps the dig’s record.',

    'tour.q.hand': 'Below, the works on offer: real works from the world’s open collections. Choose one; the coloured tags on its card are what score beside its neighbours.',
    'tour.q.plan': 'Your cabinet: five rooms, twenty places. Every empty place now shows the points the work would bring there. Hang it.',
    'tour.q.tally': 'The tally and the goal cards: what your cabinet scores so far, and three goals anyone may meet.',
    'tour.q.tally.solo': 'The tally and the goal cards: what your cabinet scores so far, and three goals anyone may meet. Alone, beat {target}.',
    'tour.q.guide': 'This strip always says what to do now, ticks each step as you do it, and “?” explains a word. Turn it off from the menu ☰, where “Show me round” replays this walkthrough.',
    'tour.c.store': 'The storeroom: works your museum owns but has not hung. Choose one, then a place on the plan above.',
    'tour.c.fair': 'The dealers’ fair opens the turn: choose a work from the offer below, then a place on the plan to buy it; or take nothing.',
    'tour.c.tabs': 'The museum’s affairs: the auction, the world (expeditions), the ledger (money) and the timeline (history and its questions).',
    'tour.c.stats': 'Money, reputation (❦), visitors (☉) and quality (✦): the museum at a glance.',
    'tour.c.end': 'When you are done, end the turn: three years pass, visitors come, the bids are opened.',
  },
  it: {
    'ui.region': 'La guida: cosa fare adesso',
    'ui.on': 'Guida: attiva',
    'ui.off': 'Guida: spenta',
    'ui.on.title': 'Spegni la guida (il menu ☰ la riaccende)',
    'ui.show': 'Mostra',
    'ui.steps': 'Passi',
    'ui.more': 'Tutti i passi',
    'ui.close': 'Chiudi',
    'ui.opt': 'a scelta',
    'ui.term': 'Spiega: {what}',
    'ui.tour': 'Giro guidato',
    'ui.tour.queued': 'Il giro guidato partirà alla prossima partita.',
    'ui.tour.step': 'Giro guidato · {n} di {of}',
    'ui.next': 'Avanti',
    'ui.skip': 'Salta',
    'ui.finish': 'Fatto',
    'ui.title.label': 'La guida durante il gioco',
    'ui.title.note': 'cosa fare, passo per passo, e «?» accanto alle parole del gioco',
    'ui.title.tour': 'Giro guidato alla prossima partita',
    'dir.left': 'sinistra',
    'dir.right': 'destra',

    'quick.title': 'Round {r} di {rs} · scelta {p} di {ps}',
    'quick.solo': 'Da solo: venti posti da riempire, e un obiettivo di {target} punti da battere. {?target}',
    'quick.table': 'Allo stesso tavolo: dopo la tua scelta, passa il dispositivo. {?draft}',
    'quick.online': 'Online: tutti scelgono insieme; le mani passano quando tutti hanno scelto. {?draft}',
    'quick.finds': 'I tuoi reperti di scavo sono nel mazzo. {?find}',
    'quick.last': 'L’ultima scelta: dopo, la mostra apre.',
    'quick.round': 'Un nuovo round: il gusto del Salon è cambiato; «Mostra» apre la gazzetta del Salon, con le etichette di moda. {?vogue}',
    'quick.round.pass': 'Un nuovo round: il gusto del Salon è cambiato («Mostra» apre la gazzetta, con le etichette di moda), e ora le mani passano a {dir}. {?vogue}',
    'quick.choose': 'Prendi una delle opere offerte qui sotto. Le etichette colorate sulla sua carta sono ciò che fa punti. {?tags}',
    'quick.hang': 'Appendila in un posto vuoto: ognuno mostra i punti che porterebbe, quello dorato il massimo. {?neighbours}',
    'quick.hang.touch': 'Tocca un posto vuoto per vedere cosa porta, poi toccalo di nuovo, o premi «Hang it here». {?neighbours}',
    'quick.room': 'Riempi i quattro posti di una sala con un tema, forma delle file, e lavora alle carte obiettivo. {?rooms} {?sequence} {?goals}',
    'quick.rehang': 'Scegli due opere appese per scambiarle; «Cancel the rehang» le lascia dove sono. {?rehang}',
    'quick.visit': 'Stai visitando un altro gabinetto. Il tuo è a un clic, sul tuo nome nella barra in alto.',
    'quick.wait': 'Scelta fatta: l’opera viene appesa quando tutti i curatori hanno scelto. Intanto visita i gabinetti degli altri dalla barra.',
    'end.title': 'La mostra apre',
    'end.1': 'Il conto, gabinetto per gabinetto: vicini, sequenze (file), sale, obiettivi e moda. {?tally}',
    'end.2': 'Il meglio di ogni gabinetto è contornato d’oro; apri un’opera per la sua scheda completa.',
    'end.3': 'Gioca un’altra partita, di nuovo lo stesso seme, o esporta il tuo gabinetto.',
    'end.3.online': 'Esporta il tuo gabinetto, o torna al frontespizio.',

    'camp.title': 'Anno {year}: tocca a te',
    'camp.long': 'L’epoca: {era}. {?eras}',
    'camp.finds': 'I tuoi reperti di scavo aspettano nel deposito. {?find}',
    'camp.hang': 'Appendi le opere che aspettano nel deposito qui sotto (ce ne sono {n}): gratis su una parete vuota. La qualità porta visitatori. {?quality}',
    'camp.hung': 'Il deposito è vuoto: tutto ciò che possiedi è alle pareti. La qualità porta visitatori. {?quality}',
    'camp.full': 'Ogni posto è occupato: costruisci un’ala (lo stato del museo), o tieni le opere in deposito. {?wings}',
    'camp.bid': 'Fai un’offerta all’asta, «The auction»: offerte sigillate, aperte a fine turno. {?auction}',
    'camp.expedition': 'Manda una spedizione da «The world»: riporta opere fatte in una regione lontana. {?expedition}',
    'camp.questions': 'Rispondi alle domande che aspettano in «The timeline». {?questions}',
    'camp.questions.long': 'Rispondi alle domande che aspettano in «The timeline». {?questions} {?claims}',
    'camp.end': 'Quando hai finito, premi «End the turn»: arrivano i visitatori e pagano, si aprono le offerte, passano tre anni. {?visitors}',
    'camp.end.table': 'Quando hai finito, premi «End the turn»: il dispositivo passa al prossimo, e il turno si risolve quando tutti l’hanno chiuso. {?visitors}',
    'camp.wait': 'Hai chiuso il turno: si risolve quando tutti i curatori l’hanno chiuso. Intanto guarda «The others».',
    'fair.title': 'La fiera dei mercanti · scelta {p} di {ps}',
    'fair.line': 'Prima la fiera; poi il resto del turno.',
    'fair.choose': 'Scegli un’opera dall’offerta del mercante qui sotto: il prezzo è sulla carta. {?fair}',
    'fair.take': 'Appendila in un posto vuoto per comprarla, oppure premi «To the storeroom», o «Take nothing».',
    'fair.wait': 'Scelta fatta: le opere si comprano quando tutti i curatori hanno scelto.',
    'cend.title': 'Il secolo giudicato',
    'cend.title.long': 'Il bilancio del museo',
    'cend.1': 'Il verdetto: qualità, visitatori, reputazione, ampiezza della collezione e denaro, contro i musei rivali. {?quality}',
    'cend.2': 'Un altro secolo, il frontespizio, o esporta la collezione.',

    'term.tags.h': 'Etichette',
    'term.tags': 'Ogni opera ha sei etichette, i bollini colorati sulla sua carta: tipo, cultura, epoca, regione, soggetto e materiale. Due opere affiancate fanno un punto per ogni etichetta in comune; una cultura in comune ne fa due.',
    'term.neighbours.h': 'Vicini',
    'term.neighbours': 'Due opere affiancate (non in diagonale) fanno un punto per ogni etichetta in comune, e due per la cultura. La Rotonda, i due posti al centro della Grande Galleria, raddoppia ogni lato che la tocca.',
    'term.sequence.h': 'Sequenze (file)',
    'term.sequence': 'Tre opere in linea retta con un’etichetta in comune fanno 2 punti; quattro ne fanno 5; cinque 8. Ogni etichetta conta per conto suo.',
    'term.rooms.h': 'Sale',
    'term.rooms': 'Cinque sale da quattro posti: il Gabinetto dei Naturalia, la Sala delle Antichità, la Biblioteca, la Sala delle Stampe e, tra loro, la Grande Galleria; venti posti in tutto. Una sala con tutti e quattro i posti occupati conta il suo tema migliore: tutta una cultura (4 a opera), un soggetto in tre epoche, tutta una regione o un tipo, e altri.',
    'term.goals.h': 'Carte obiettivo',
    'term.goals': 'Tre carte scoperte dall’inizio («An East Asian gallery», «A walk through time»…). Chi ne soddisfa una ne segna i punti; i pallini mostrano a che punto sei. Nella campagna sono i desideri dei fiduciari.',
    'term.vogue.h': 'La moda',
    'term.vogue': 'Il gusto del Salon cambia tra un round e l’altro: l’antichità va di moda dopo Ercolano, si diffonde la cineseria, e ciò che tutti appendono diventa di moda. Alla fine le tre etichette più di moda fanno un punto per ogni opera che ne porta una. Nella campagna la moda porta anche visitatori.',
    'term.target.h': 'L’obiettivo',
    'term.target': 'Da solo giochi contro un obiettivo di {target} punti. I visitatori giudicano il tuo gabinetto: {ranks}.',
    'term.draft.h': 'Il draft',
    'term.draft': 'A ogni round ogni curatore riceve una mano di sette opere, ne prende una e passa le altre: a sinistra nel primo round, a destra nel successivo. Dopo cinque scelte le ultime due si vendono. Da solo, a ogni scelta arriva una mano nuova di quattro. Quattro round riempiono i venti posti.',
    'term.rehang.h': 'Il riallestimento',
    'term.rehang': 'Un’opera appesa resta dov’è, ma una volta a partita puoi scambiarne due.',
    'term.tally.h': 'Il conto',
    'term.tally': 'Il punteggio: vicini (etichette in comune tra opere affiancate), sequenze (tre o più in linea), sale (il tema di una sala piena), obiettivi (le carte) e moda (le etichette di moda, alla fine).',
    'term.quality.h': 'Qualità',
    'term.quality': 'Il punteggio del museo: la pianta contata come in una partita (vicini, file, sale, desideri dei fiduciari, moda) più la fama delle opere appese (un autore noto, un’opera su Wikidata, l’epoca, una cultura o un tipo rari). La qualità porta visitatori.',
    'term.visitors.h': 'Visitatori',
    'term.visitors': 'Vengono per la qualità e per il gusto del pubblico; la reputazione e l’appetito del pubblico per i musei li moltiplicano. Ognuno paga un biglietto; opere, ali e spedizioni costano manutenzione a ogni turno.',
    'term.reputation.h': 'Reputazione',
    'term.reputation': 'Da 0 a 100 (❦). Prestare la alza; vendere, i bottini e le richieste respinte la abbassano. Moltiplica i visitatori, e i doni vanno a chi ha un buon nome.',
    'term.storeroom.h': 'Il deposito',
    'term.storeroom': 'Le opere che possiedi ma non hai appeso: costano manutenzione e non portano visitatori. Appendile, o aprine una per prestarla o venderla.',
    'term.auction.h': 'L’asta',
    'term.auction': 'Tre lotti a turno. La tua offerta è sigillata; a fine turno vince la più alta, che paga la seconda offerta più un rilancio. Paghi solo se vinci, ma allora devi avere il denaro.',
    'term.expedition.h': 'Spedizioni',
    'term.expedition': 'Partono per le rotte del mondo verso una regione e riportano opere fatte lì entro l’anno in corso: con permesso (più lente e care) o come bottino (economiche e rapide, ma costano reputazione e i proprietari le chiederanno indietro). La mappa mostra le probabilità.',
    'term.wings.h': 'Ali',
    'term.wings': 'Nuove sale e posti per il museo, ognuna molto più cara della precedente e più cara da mantenere. Il prezzo è mostrato prima di costruire.',
    'term.fair.h': 'La fiera dei mercanti',
    'term.fair': 'Ogni turno si apre con un draft: i mercanti danno a ogni museo una mano; prendi un’opera e pagala, appesa o in deposito, o non prendere niente; le mani passano, tre volte. Un’opera costa meno ogni volta che viene passata.',
    'term.questions.h': 'Domande',
    'term.questions': 'La storia chiede: un proprietario rivuole un’opera, un donatore fa un’offerta. Rispondi in «The timeline»; se taci, a fine turno vale la risposta indicata per il silenzio.',
    'term.eras.h': 'Le epoche',
    'term.eras': 'La campagna lunga attraversa epoche con regole proprie: i grandi musei, le guerre, il museo pubblico, il blockbuster, restituzioni e open access, e dopo il 2026 le questioni del tempo. Il denaro si conta in ghinee del 1750 (gns).',
    'term.claims.h': 'Provenienza e richieste',
    'term.claims': 'Ogni opera ricorda come è arrivata. Bottini, acquisti d’epoca coloniale e opere predate in guerra tornano come richieste di restituzione, decenni dopo: restituisci l’opera, condividila, riprendila in prestito, o tienila a un prezzo.',
    'term.stats.h': 'Il museo a colpo d’occhio',
    'term.stats': 'Le cifre nella barra: il denaro (£, o gns nella campagna lunga) paga opere, ali e manutenzione; la reputazione (❦, da 0 a 100) moltiplica i visitatori; i visitatori (☉) sono quelli attesi in questo turno, e ognuno paga un biglietto; la qualità (✦) è il punteggio della pianta più la fama delle opere appese; nella campagna lunga, la condizione (⌂) è lo stato dell’edificio. Punta una cifra per il suo significato.',
    'term.find.h': 'Reperti di scavo',
    'term.find': 'Reperti scavati in ArchaeoDig (anche nelle rovine di un regno OpenDorf), importati dal loro registro: portano un nastro, e la loro scheda conserva i dati dello scavo.',

    'tour.q.hand': 'Qui sotto, le opere offerte: opere vere dalle collezioni aperte del mondo. Scegline una; le etichette colorate sulla carta sono ciò che fa punti accanto ai vicini.',
    'tour.q.plan': 'Il tuo gabinetto: cinque sale, venti posti. Ora ogni posto vuoto mostra i punti che l’opera porterebbe lì. Appendila.',
    'tour.q.tally': 'Il conto e le carte obiettivo: quanto fa il tuo gabinetto finora, e tre obiettivi che chiunque può raggiungere.',
    'tour.q.tally.solo': 'Il conto e le carte obiettivo: quanto fa il tuo gabinetto finora, e tre obiettivi che chiunque può raggiungere. Da solo, batti {target}.',
    'tour.q.guide': 'Questa striscia dice sempre cosa fare, spunta ogni passo man mano, e «?» spiega una parola. Si spegne dal menu ☰, dove «Giro guidato» ripete questo giro.',
    'tour.c.store': 'Il deposito: opere del museo non ancora appese. Scegline una, poi un posto sulla pianta qui sopra.',
    'tour.c.fair': 'La fiera dei mercanti apre il turno: scegli un’opera dall’offerta qui sotto, poi un posto sulla pianta per comprarla; o non prendere niente.',
    'tour.c.tabs': 'Gli affari del museo: l’asta, il mondo (spedizioni), il libro dei conti e la cronologia (la storia e le sue domande).',
    'tour.c.stats': 'Denaro, reputazione (❦), visitatori (☉) e qualità (✦): il museo a colpo d’occhio.',
    'tour.c.end': 'Quando hai finito, chiudi il turno con «End the turn»: passano tre anni, arrivano i visitatori, si aprono le offerte.',
  },
};

/** The words explained by a "?": each has a title (`term.<k>.h`) and a text (`term.<k>`). */
export const TERMS = ['tags', 'neighbours', 'sequence', 'rooms', 'goals', 'vogue', 'target', 'draft', 'rehang', 'tally',
  'quality', 'visitors', 'reputation', 'storeroom', 'auction', 'expedition', 'wings', 'fair', 'questions', 'eras', 'claims', 'find', 'stats'];

/** A text in a language, its {values} filled in; "{?term}" marks are left for parts(). */
export function t(lang, key, vars = {}) {
  const text = (WORDS[lang] || WORDS.en)[key] ?? WORDS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
}

/** A text cut into its words and its "?" marks: [{ text } | { term }]. */
export function parts(text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(/\s*\{\?(\w+)\}/g)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ term: m[1] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

// ------------------------------------------------------------------------------------- the setting

const DEFAULTS = { on: true, toured: { quick: false, campaign: false }, open: false };

/** The guide's setting in this browser: on (the default) or off, the walkthroughs shown, the phone strip open. */
export function readPrefs(storage = globalThis.localStorage) {
  try {
    const p = JSON.parse(storage?.getItem(PREFS) || 'null');
    if (!p || typeof p !== 'object') return structuredClone(DEFAULTS);
    return { on: p.on !== false, toured: { quick: !!p.toured?.quick, campaign: !!p.toured?.campaign }, open: !!p.open };
  } catch { return structuredClone(DEFAULTS); }
}

export function writePrefs(prefs, storage = globalThis.localStorage) {
  try { storage?.setItem(PREFS, JSON.stringify({ on: !!prefs.on, toured: { quick: !!prefs.toured?.quick, campaign: !!prefs.toured?.campaign }, open: !!prefs.open })); } catch { /* a private window: the setting lasts the visit */ }
}

// ------------------------------------------------------------------------------------- views

const filled = (cells) => cells.filter((x) => x !== null && x !== undefined).length;

/**
 * A quick game as the guide sees it: plain numbers and flags, read from the state and the page's
 * choices (`ui`), never the engine's commands. `o`: { online, picked, touch, screen, finds, seat }.
 */
export function quickView(engine, st, ui, o = {}) {
  const W = engine.world;
  const seat = o.seat ?? ui.seat ?? 0;
  const cells = st.museums[seat].cells;
  const roomsDone = W.grid.rooms.filter((r) => r.cells.every((c) => cells[c] !== null && cells[c] !== undefined)).length;
  const solo = st.players.length === 1;
  return {
    mode: 'quick',
    screen: o.screen || 'play',
    solo,
    online: !!o.online,
    over: !!st.over,
    round: st.round,
    rounds: W.draft.rounds,
    pick: st.pick,
    picks: W.draft.picks,
    selected: ui.selected !== null && ui.selected !== undefined,
    pending: ui.pending !== null && ui.pending !== undefined,
    swap: !!ui.swap,
    viewingOther: ui.viewing !== undefined && ui.viewing !== seat,
    picked: !!o.picked,
    hung: filled(cells),
    places: cells.length,
    roomsDone,
    target: W.solo?.target ?? null,
    dir: solo ? null : W.draft.pass[st.round % W.draft.pass.length],
    seat,
    touch: !!o.touch,
    finds: !!o.finds,
  };
}

/** A campaign as the guide sees it. `o`: { seat, online, ended, chosen, local, screen, finds, era }. */
export function campaignView(st, ui, o = {}) {
  const seat = o.seat ?? 0;
  const m = st.museums[seat];
  const f = st.fair;
  const fair = !!(f && f.open && f.seats.includes(seat));
  const hand = fair ? f.hands[f.seats.indexOf(seat)] : [];
  const sel = ui.selected ?? null;
  return {
    mode: o.long ? 'long' : 'campaign',
    screen: o.screen || 'campaign',
    tab: ui.tab || 'museum',
    over: !!st.over,
    turn: st.turn,
    year: st.year,
    fair,
    fairPick: fair ? f.pick : 0,
    fairPicks: fair ? f.picks : 0,
    selected: sel !== null,
    selectedInHand: sel !== null && hand.includes(sel),
    chosen: !!o.chosen,
    ended: !!o.ended,
    online: !!o.online,
    local: !!o.local,
    store: m.store.length,
    empty: m.cells.filter((x) => x === null).length,
    bids: (st.lots || []).filter((l) => l.bids && l.bids[seat]).length,
    lots: (st.lots || []).length,
    expeditions: m.expeditions.length,
    questions: (st.pending || []).filter((q) => q.seat === seat).length,
    era: o.era || null,
    finds: !!o.finds,
  };
}

// ------------------------------------------------------------------------------------- the steps

const step = (key, done, show, extra = {}) => ({ key, vars: extra.vars || {}, done: !!done, opt: !!extra.opt, show });

/**
 * What to do now: { kind, phase, title: { key, vars }, lines: [{ key, vars }], steps: [{ key, vars, done, opt, show }] }.
 * `show` points at the real control: { target (a selector), narrow (on a narrow screen), tab (the campaign's), side (a drawer to open) }.
 * `mem` is the guide's own memory of the turn (whether questions were waiting at its start).
 */
export function guideModel(v, mem = {}) {
  return v.mode === 'quick' ? quickModel(v) : campaignModel(v, mem);
}

function quickModel(v) {
  const base = { kind: 'quick', lines: [] };
  if (v.screen === 'end' || v.over) {
    return {
      ...base, phase: 'end', title: { key: 'end.title', vars: {} },
      steps: [
        step('end.1', false, { target: '#standings' }),
        step('end.2', false, { target: '#galleries' }),
        step(v.online ? 'end.3.online' : 'end.3', false, { target: v.online ? '#end-export' : '#again-btn' }),
      ],
    };
  }
  const title = { key: 'quick.title', vars: { r: roman(v.round + 1), rs: roman(v.rounds), p: v.pick + 1, ps: v.picks } };
  const lines = [];
  if (v.solo) lines.push({ key: 'quick.solo', vars: { target: v.target } });
  else lines.push({ key: v.online ? 'quick.online' : 'quick.table', vars: {} });
  if (v.finds) lines.push({ key: 'quick.finds', vars: {} });
  if (v.round === v.rounds - 1 && v.pick === v.picks - 1) lines.push({ key: 'quick.last', vars: {} });
  if (v.swap) return { ...base, phase: 'rehang', title, lines, steps: [step('quick.rehang', false, { target: '#plan' })] };
  if (v.viewingOther) return { ...base, phase: 'visit', title, lines, steps: [step('quick.visit', false, { target: `#curators [data-seat="${v.seat}"], #curators` })] };
  if (v.online && v.picked) return { ...base, phase: 'wait', title, lines, steps: [step('quick.choose', true, { target: '#hand' }), step('quick.wait', false, { target: '#curators' })] };
  const steps = [];
  if (v.round > 0 && v.pick === 0) {
    steps.push(step(v.solo ? 'quick.round' : 'quick.round.pass', v.selected, { target: '.gazette', narrow: '#side-btn', side: 'side' }, { vars: { dir: v.dir } }));
  }
  steps.push(step('quick.choose', v.selected || v.picked, { target: '#hand' }));
  steps.push(step(v.touch ? 'quick.hang.touch' : 'quick.hang', v.picked, { target: v.pending ? '#confirm' : '#plan' }));
  steps.push(step('quick.room', v.roomsDone > 0, { target: '#goals', narrow: '#side-btn', side: 'side' }, { opt: true }));
  return { ...base, phase: 'pick', title, lines, steps };
}

function campaignModel(v, mem) {
  const base = { kind: 'campaign', lines: [] };
  if (v.screen === 'c-end' || v.over) {
    return {
      ...base, phase: 'cend', title: { key: v.mode === 'long' ? 'cend.title.long' : 'cend.title', vars: {} },
      steps: [step('cend.1', false, { target: '#c-standings' }), step('cend.2', false, { target: '#c-again-btn' })],
    };
  }
  const lines = [];
  if (v.mode === 'long' && v.era) lines.push({ key: 'camp.long', vars: { era: v.era } });
  if (v.finds) lines.push({ key: 'camp.finds', vars: {} });
  const museum = { tab: 'museum' };
  if (v.fair) {
    lines.unshift({ key: 'fair.line', vars: {} });
    const title = { key: 'fair.title', vars: { p: v.fairPick + 1, ps: v.fairPicks } };
    if (v.chosen || v.ended) return { ...base, phase: 'fairwait', title, lines, steps: [step('fair.choose', true, { ...museum, target: '#c-store' }), step('fair.wait', false, { target: '#c-curators' })] };
    return {
      ...base, phase: 'fair', title, lines,
      steps: [
        step('fair.choose', v.selectedInHand, { ...museum, target: '#c-store' }),
        step('fair.take', false, { ...museum, target: v.selectedInHand ? '#c-plan' : '#c-fair-bar' }),
      ],
    };
  }
  const title = { key: 'camp.title', vars: { year: v.year } };
  if (v.ended) return { ...base, phase: 'cwait', title, lines, steps: [step('camp.wait', false, { target: '#c-curators' })] };
  const steps = [];
  if (v.empty > 0 || v.store === 0) steps.push(step(v.store === 0 ? 'camp.hung' : 'camp.hang', v.store === 0, { ...museum, target: '#c-store' }, { vars: { n: v.store } }));
  else steps.push(step('camp.full', false, { ...museum, target: '.wings-panel', narrow: '#c-side-btn', side: 'c-side' }, { opt: true }));
  steps.push(step('camp.bid', v.bids > 0 || v.lots === 0, { tab: 'auction', target: '#c-auction .lots' }, { opt: true }));
  steps.push(step('camp.expedition', v.expeditions > 0, { tab: 'world', target: '#c-world' }, { opt: true }));
  if (v.questions > 0 || mem.questions) steps.push(step(v.mode === 'long' ? 'camp.questions.long' : 'camp.questions', v.questions === 0, { tab: 'timeline', target: '#c-timeline .questions, #c-timeline' }));
  steps.push(step(v.local ? 'camp.end.table' : 'camp.end', false, { target: '#c-end-turn' }));
  for (const s of steps) if (s.show.tab && s.show.tab !== 'museum' && s.show.tab === v.tab) s.here = true;
  return { ...base, phase: 'turn', title, lines, steps };
}

/** The step to do now (the phone's strip shows it): the one of the tab the curator is on, else the first undone, else the last. */
export function current(model) {
  return model.steps.find((s) => s.here && !s.done) || model.steps.find((s) => !s.done && !s.opt) || model.steps.find((s) => !s.done) || model.steps[model.steps.length - 1];
}

// ------------------------------------------------------------------------------------- the walkthrough

/**
 * The first game's walkthrough, and the first campaign's: a few steps, each lighting a real control.
 * A step ends when the player does it (`until`), or with "Next"; it can always be skipped.
 */
export const TOURS = {
  quick: [
    { key: 'tour.q.hand', target: '#hand', until: 'selected' },
    { key: 'tour.q.plan', target: '#plan', until: 'hung' },
    { key: 'tour.q.tally', soloKey: 'tour.q.tally.solo', target: '.score-panel', narrow: '#side-btn', next: true },
    { key: 'tour.q.guide', target: '.guide', next: true },
  ],
  campaign: [
    { key: 'tour.c.store', fairKey: 'tour.c.fair', target: '#c-store', tab: 'museum', next: true, until: 'stored' },
    { key: 'tour.c.tabs', target: '#c-tabs', next: true },
    { key: 'tour.c.stats', target: '#c-stats', next: true },
    { key: 'tour.c.end', target: '#c-end-turn', next: true },
  ],
};

/** Whether a walkthrough's step is done by the player's own move, against the view when it began. */
export function tourDone(s, v, base) {
  if (s.until === 'selected') return v.selected || v.picked || v.hung > base.hung;
  if (s.until === 'hung') return v.hung > base.hung || v.picked || v.over;
  if (s.until === 'stored') return v.store < base.store || v.fair !== base.fair || v.fairPick !== base.fairPick;
  return false;
}

function roman(n) {
  const r = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [k, x] of r) while (n >= k) { s += x; n -= k; }
  return s;
}
