// Single source of truth for multiplayer room games, categories, search keywords, and solo-try support.

export const MULTI_GAMES = [
  // Racing, Combat & Team Competition
  { id: 'tankwar', title: 'Tank War 3D', img: '/games/mp-tankwar.svg', min: 1, max: 20, tag: 'WAR 3D', group: 'party', cat: 'racewar', soloTry: true, soloLabel: 'Try vs 3 Bots', kw: 'tank shooter 3d battle arena combat bot ai' },
  { id: 'kartrace', title: 'Turbo Drift', img: '/games/mp-kartrace.svg', min: 1, max: 20, tag: 'RACE', group: 'party', cat: 'racewar', soloTry: true, soloLabel: 'Try Solo Race', kw: 'kart car race drift circuit speed bot ai' },
  { id: 'rash', title: 'Nitro Rash 3D', img: '/games/mp-rash.svg', min: 1, max: 20, tag: '20P', group: 'party', cat: 'racewar', soloTry: true, soloLabel: 'Try Solo Ride', kw: 'bike motorcycle highway road rash 3d race' },
  { id: 'arena', title: 'Arena Blaster', img: '/games/mp-arena.svg', min: 1, max: 20, tag: '20P', group: 'party', cat: 'racewar', kw: 'shooter arena battle gun combat laser' },
  { id: 'tug', title: 'Tug-of-War', img: '/games/mp-tug.svg', min: 2, max: 30, tag: 'Teams', group: 'party', cat: 'racewar', kw: 'team rope pull tap click war competition' },
  { id: 'typing', title: 'Typing Race', img: '/games/mp-typing.svg', min: 1, max: 30, tag: 'PC', desktopOnly: true, group: 'party', cat: 'racewar', kw: 'type keyboard wpm speed race desktop' },

  // Party & Social Deduction
  { id: 'impostor', title: 'Impostor', img: '/games/mp-impostor.svg', min: 3, max: 25, tag: '3+', group: 'party', cat: 'party', kw: 'spy undercover mafia word guess bluff vote social deduction' },
  { id: 'draw', title: 'Draw & Guess', img: '/games/mp-draw.svg', min: 2, max: 20, tag: '20P', group: 'party', cat: 'party', kw: 'skribbl sketch pictionary canvas art guess word' },
  { id: 'taboo', title: "Don't Say It!", img: '/games/mp-taboo.svg', min: 2, max: 30, tag: '🎙️ 30P', group: 'party', cat: 'party', kw: 'taboo voice talk clue forbidden word speak' },
  { id: 'bomb', title: 'Bomb Pass', img: '/games/mp-bomb.svg', min: 2, max: 20, tag: '20P', group: 'party', cat: 'party', kw: 'hot potato timer word explode fast' },
  { id: 'buzzer', title: 'Buzzer Blitz', img: '/games/mp-buzzer.svg', min: 2, max: 30, tag: '30P', group: 'party', cat: 'party', kw: 'buzz quiz host trivia fast hand' },
  { id: 'likely', title: 'Most Likely To', img: '/games/mp-likely.svg', min: 2, max: 30, tag: '30P', group: 'party', cat: 'party', kw: 'vote friends funny superlative party' },
  { id: 'never', title: 'Never Have I', img: '/games/mp-never.svg', min: 2, max: 30, tag: '✋ 30P', group: 'party', cat: 'party', kw: 'nhie confession drinking party questions' },
  { id: 'trivia', title: 'Trivia Sprint', img: '/games/mp-trivia.svg', min: 1, max: 30, tag: '30P', group: 'party', cat: 'party', kw: 'quiz knowledge question brain' },
  { id: 'rps', title: 'RPS Showdown', img: '/games/mp-rps.svg', min: 2, max: 30, tag: '30P', group: 'party', cat: 'party', kw: 'rock paper scissors duel' },
  { id: 'emoji', title: 'Emoji Code', img: '/games/mp-emoji.svg', min: 2, max: 30, tag: '30P', group: 'party', cat: 'party', kw: 'guess movie word emoji clue' },
  { id: 'highlow', title: 'Higher/Lower', img: '/games/mp-highlow.svg', min: 1, max: 30, tag: '30P', group: 'party', cat: 'party', kw: 'card number guess streak luck' },
  { id: 'wheel3d', title: '3D Spin Wheel', img: '/games/mp-wheel3d.svg', min: 1, max: 30, tag: '🎡 3D', group: 'party', cat: 'party', soloTry: true, soloLabel: 'Try 3D Wheel', kw: 'wheel spin picker random dare 3d' },

  // Speed & Reflex
  { id: 'reaction', title: 'Reaction Duel', img: '/games/mp-reaction.svg', min: 1, max: 30, tag: '30P', group: 'party', cat: 'action', kw: 'fast reflex tap green ms speed' },
  { id: 'stroop', title: 'Color Trap', img: '/games/mp-stroop.svg', min: 1, max: 30, tag: '30P', group: 'party', cat: 'action', kw: 'color brain trick reflex stroop fast' },
  { id: 'targets', title: 'Target Blitz', img: '/games/mp-targets.svg', min: 1, max: 30, tag: '30P', group: 'party', cat: 'action', kw: 'aim tap click bullseye fast reflex' },
  { id: 'nblitz', title: 'Number Blitz', img: '/games/mp-nblitz.svg', min: 1, max: 30, tag: '30P', group: 'party', cat: 'action', kw: 'numbers grid fast order tap speed' },
  { id: 'mduel', title: 'Memory Duel', img: '/games/mp-mduel.svg', min: 1, max: 30, tag: '30P', group: 'party', cat: 'action', kw: 'pattern flash simon memory speed' },

  // Couples & Conversation
  { id: 'lovematch', title: 'Love Match 3D', img: '/games/mp-lovematch.svg', min: 2, max: 2, tag: '💗 3D', group: 'duel', cat: 'couple', kw: 'couple romance heart compatibility 3d love' },
  { id: 'truthdare', title: 'Truth or Dare', img: '/games/mp-truthdare.svg', min: 2, max: 30, tag: '🔥 2P+', group: 'duel', cat: 'couple', kw: 'truth dare spicy couple party spin' },
  { id: 'deeptalk', title: 'Deep Talks', img: '/games/mp-deeptalk.svg', min: 1, max: 30, tag: '🌙 Talk', group: 'duel', cat: 'couple', soloTry: true, soloLabel: 'Browse Cards', kw: 'conversation questions deep late night couple talk' },
  { id: 'dice3d', title: '3D Date Dice', img: '/games/mp-dice3d.svg', min: 1, max: 20, tag: '🎲 3D', group: 'duel', cat: 'couple', soloTry: true, soloLabel: 'Try 3D Dice', kw: 'dice roll date idea 3d romantic' },
  { id: 'whois', title: 'Who Is More?', img: '/games/mp-whois.svg', min: 2, max: 2, tag: '💕 2P', group: 'duel', cat: 'couple', kw: 'couple vote partner quiz' },
  { id: 'finish', title: 'Finish Sentence', img: '/games/mp-finish.svg', min: 2, max: 2, tag: '💕 2P', group: 'duel', cat: 'couple', kw: 'couple prompt write creative funny' },
  { id: 'wavelength', title: 'Sync Wavelength', img: '/games/mp-wavelength.svg', min: 2, max: 2, tag: '💕 2P', group: 'duel', cat: 'couple', kw: 'spectrum clue mind sync guess' },
  { id: 'ttal', title: 'Two Truths & Lie', img: '/games/mp-ttal.svg', min: 2, max: 12, tag: '💕 2P+', group: 'duel', cat: 'couple', kw: 'lie truth bluff icebreaker' },
  { id: 'wyr', title: 'Would You Rather', img: '/games/mp-wyr.svg', min: 2, max: 2, tag: '💕 2P', group: 'duel', cat: 'couple', kw: 'choice dilemma couple debate' },
  { id: 'knowme', title: 'Know Me Better', img: '/games/mp-knowme.svg', min: 2, max: 2, tag: '💕 2P', group: 'duel', cat: 'couple', kw: 'couple quiz partner favorites' },

  // 2P Classic Duels
  { id: 'hockey', title: 'Air Hockey', img: '/games/mp-hockey.svg', min: 2, max: 2, tag: '2P', group: 'duel', cat: 'duel', kw: 'hockey puck paddle arcade 1v1' },
  { id: 'dots', title: 'Dots & Boxes', img: '/games/mp-dots.svg', min: 2, max: 2, tag: '2P', group: 'duel', cat: 'duel', kw: 'grid lines square paper classic 1v1' },
  { id: 'checkers', title: 'Checkers 1v1', img: '/games/mp-checkers.svg', min: 2, max: 2, tag: '2P', group: 'duel', cat: 'duel', kw: 'board draughts strategy 1v1' },
  { id: 'bagchal', title: 'Bagchal 1v1', img: '/games/bagchal.webp', min: 2, max: 2, tag: '2P', group: 'duel', cat: 'duel', soloTo: '/bagchal', soloLabel: 'Play vs AI', kw: 'nepal tiger goat board strategy ai' },
  { id: 'ttt', title: 'Tic-Tac-Toe', img: '/games/tic-tac-toe.svg', min: 2, max: 2, tag: '2P', group: 'duel', cat: 'duel', soloTo: '/tic-tac-toe', soloLabel: 'Play vs AI', kw: 'xo noughts crosses board ai' },
];

export const ROOM_CATS = [
  ['all', 'All'],
  ['racewar', 'Racing & War'],
  ['party', 'Party'],
  ['action', 'Reflex'],
  ['couple', 'Couples'],
  ['duel', '2P Duels'],
];

export function matchesGameSearch(game, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const hay = `${game.title} ${game.tag || ''} ${game.cat || ''} ${game.kw || ''}`.toLowerCase();
  return q.split(/\s+/).every((part) => hay.includes(part));
}

export function findMultiGame(id) {
  return MULTI_GAMES.find((g) => g.id === id) || null;
}
