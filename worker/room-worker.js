// Real-time multiplayer arcade engine powered by Cloudflare Durable Objects (WebSockets).
// Supports 2 to 30+ players simultaneously in one office room with zero database cost.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const DRAW_WORDS = [
  'Laptop', 'Coffee', 'Router', 'Keyboard', 'Headphones', 'Printer', 'Sandwich', 'Guitar',
  'Mountain', 'Bicycle', 'Camera', 'Rocket', 'Pizza', 'Umbrella', 'Sunglasses', 'Clock',
  'Book', 'Cactus', 'Bridge', 'Lighthouse', 'Trophy', 'Balloon', 'Backpack', 'Microscope',
  'Hammer', 'Key', 'Candle', 'Dolphin', 'Volcano', 'Snowman', 'Compass', 'Telescope',
  'Momo', 'Temple', 'Teapot', 'Notebook', 'Drone', 'Submarine', 'Castle', 'Anchor',
  'Tractor', 'Skateboard', 'Crown', 'Waterfall', 'Lantern', 'Helicopter', 'Stethoscope', 'Magnet',
  'Diamond', 'Popcorn', 'Windmill', 'Pyramid', 'Elephant', 'Penguin', 'Octopus',
  'Volleyball', 'Ladder', 'Wrench', 'Hourglass', 'Feather', 'Mailbox', 'Flashlight',
  'Cupcake', 'Avocado', 'Pineapple', 'Strawberry', 'Noodles', 'Burger', 'Sushi', 'Donut',
  'Rainbow', 'Cloud', 'Tornado', 'Campfire', 'Tent', 'Igloo', 'Cabin', 'Boat',
  'Train', 'Ambulance', 'Subway', 'Airplane', 'Parachute', 'Skate', 'Surfboard', 'Helmet',
  'Shield', 'Sword', 'Dice', 'Chess', 'Microphone', 'Drum', 'Violin', 'Joystick',
  'Dragon', 'Robot', 'Ninja', 'Pirate', 'Mermaid', 'Astronaut', 'Vampire', 'Ghost',
  'Unicorn', 'Butterfly', 'Peacock', 'Shark', 'Whale', 'Turtle', 'Flamingo', 'Giraffe',
  'Kangaroo', 'Hedgehog', 'Squirrel', 'Crocodile', 'Flute', 'Piano', 'Saxophone', 'Trumpet',
  'Satellite', 'Meteor', 'Saturn', 'Galaxy', 'Scooter', 'Tank', 'Jetpack', 'Sailboat',
  'Hotdog', 'Croissant', 'Waffle', 'Taco', 'Pretzel', 'Coconut', 'Watermelon', 'Broccoli',
  'Fountain', 'Hammock', 'Treehouse', 'Ferris Wheel', 'Rollercoaster', 'Trampoline', 'Treadmill', 'Binoculars',
  'Snowflake', 'Lightning', 'Bonfire', 'Fireworks', 'Cupid', 'Ring', 'Bouquet', 'Letter',
  'Kite', 'Boomerang', 'Bowtie', 'Sunglass', 'Scarf', 'Boots', 'Tuxedo', 'Handbag',
];

function isCloseGuess(a, b) {
  const s = String(a || '').toLowerCase().trim();
  const t = String(b || '').toLowerCase().trim();
  if (!s || !t || s === t || Math.abs(s.length - t.length) > 1) return false;
  let diffs = 0; let i = 0; let j = 0;
  while (i < s.length && j < t.length) {
    if (s[i] === t[j]) { i += 1; j += 1; }
    else {
      diffs += 1;
      if (diffs > 1) return false;
      if (s.length > t.length) i += 1;
      else if (t.length > s.length) j += 1;
      else { i += 1; j += 1; }
    }
  }
  return diffs + (s.length - i) + (t.length - j) === 1;
}

const RASH_THEMES = ['sunset', 'neon', 'alpine', 'desert'];
const TANK_THEMES = ['canyon', 'neon', 'snow', 'desert'];
const KART_CIRCUITS = ['kathmandu', 'neon', 'emerald', 'sunset'];

const TYPING_PROMPTS = [
  'Production deployed cleanly on Friday afternoon and nobody had to roll back.',
  'Good code reads like a calm conversation while rushed hacks scream for attention.',
  'Steam rises from fresh momo plates as the Kathmandu morning sun lights the peaks.',
  'Debugging is twice as hard as writing the code so keep every function simple.',
  'The fastest keyboard in the office just unlocked unlimited bragging rights today.',
  'Measure twice, cache once, and always test the checkout flow before launching.',
  'A quiet sprint with clear tickets beats ten urgent standups about missing specs.',
  'Coffee fuels the compiler while curiosity keeps the whole engineering team sharp.',
  'Every great product starts ugly until someone refuses to stop polishing details.',
  'Small commits save hours later when tracking down an unexpected production bug.',
  'Never trust client input when the server can validate every number in milliseconds.',
  'Typing fast feels amazing until a single missing semicolon breaks the whole build.',
  'The cloud is just someone else computer running Linux quietly in another country.',
  'Morning tea at the rooftop cafe sparked the cleanest architecture idea this year.',
  'Automate the boring chores once so your brain stays free for creative engineering.',
  'Real progress happens when teams focus deeply on finishing one great feature well.',
  'A bright green test suite is the most relaxing sound before a weekend shutdown.',
  'Fast networks hide slow queries until ten thousand users click at the same second.',
  'Clear error messages turn frustrated users into loyal fans who trust your software.',
  'Always leave the codebase slightly cleaner than the moment you first opened it.',
  'Snow glitters along the Himalayan ridge while developers push commits from the valley.',
  'Simplicity wins over clever tricks every single time someone reads code at midnight.',
  'Great design whispers clarity while noisy clutter forces every visitor to think hard.',
  'Speed matters, accuracy matters more, and consistency quietly beats talent every month.',
];

const IMPOSTOR_PLACES = [
  // Deliberately broad category hints ONLY — never word-linked so players cannot reverse-engineer locations!
  { place: 'Thamel Cafe', hint: 'Food & Drink' },
  { place: 'Server Room', hint: 'Work & Study' },
  { place: 'Sprint Standup', hint: 'Work & Study' },
  { place: 'Pokhara Lakeside', hint: 'Outdoors' },
  { place: 'Airport Gate', hint: 'Travel' },
  { place: 'Dentist Clinic', hint: 'Indoors' },
  { place: 'Wedding Party', hint: 'Event' },
  { place: 'Movie Theater', hint: 'Leisure' },
  { place: 'Supermarket', hint: 'Public Place' },
  { place: 'Rooftop Chai Stall', hint: 'Food & Drink' },
  { place: 'Gym Floor', hint: 'Indoors' },
  { place: 'Library', hint: 'Work & Study' },
  { place: 'Bus Station', hint: 'Travel' },
  { place: 'Hospital ER', hint: 'Public Place' },
  { place: 'Bakery Kitchen', hint: 'Food & Drink' },
  { place: 'Art Museum', hint: 'Public Place' },
  { place: 'Cricket Stadium', hint: 'Outdoors' },
  { place: 'Submarine', hint: 'Travel' },
  { place: 'Bowling Alley', hint: 'Leisure' },
  { place: 'Bank Vault', hint: 'Indoors' },
  { place: 'Train Cabin', hint: 'Travel' },
  { place: 'Rooftop Garden', hint: 'Outdoors' },
  { place: 'Hair Salon', hint: 'Indoors' },
  { place: 'Space Station', hint: 'Travel' },
  { place: 'Courtroom', hint: 'Public Place' },
  { place: 'Coffee Roastery', hint: 'Food & Drink' },
  { place: 'Night Market', hint: 'Outdoors' },
  { place: 'Police Station', hint: 'Public Place' },
  { place: 'Music Concert', hint: 'Event' },
  { place: 'Amusement Park', hint: 'Leisure' },
  { place: 'Beach Resort', hint: 'Outdoors' },
  { place: 'University Hall', hint: 'Work & Study' },
  { place: 'Botanical Garden', hint: 'Outdoors' },
  { place: 'Pet Clinic', hint: 'Indoors' },
  { place: 'Gas Station', hint: 'Travel' },
  { place: 'Ice Cream Shop', hint: 'Food & Drink' },
  { place: 'Car Wash', hint: 'Outdoors' },
  { place: 'Film Studio', hint: 'Work & Study' },
  { place: 'Ski Lodge', hint: 'Leisure' },
  { place: 'Hotel Lobby', hint: 'Indoors' },
  { place: 'Swimming Pool', hint: 'Leisure' },
  { place: 'Fire Station', hint: 'Public Place' },
  { place: 'Arcade Center', hint: 'Leisure' },
  { place: 'Radio Booth', hint: 'Work & Study' },
  { place: 'Bookshop', hint: 'Indoors' },
  { place: 'Flower Market', hint: 'Public Place' },
  { place: 'Yoga Studio', hint: 'Indoors' },
  { place: 'Campground', hint: 'Outdoors' },
  { place: 'Cruise Ship', hint: 'Travel' },
  { place: 'Escape Room', hint: 'Leisure' },
  { place: 'Farm Barn', hint: 'Outdoors' },
  { place: 'Rooftop Bar', hint: 'Event' },
  { place: 'Subway Platform', hint: 'Travel' },
  { place: 'Pharmacy', hint: 'Public Place' },
  { place: 'Aquarium', hint: 'Leisure' },
  { place: 'Post Office', hint: 'Public Place' },
  { place: 'Sushi Bar', hint: 'Food & Drink' },
  { place: 'Bike Shop', hint: 'Indoors' },
  { place: 'Greenhouse', hint: 'Outdoors' },
  { place: 'Recording Studio', hint: 'Work & Study' },
  { place: 'Birthday Party', hint: 'Event' },
  { place: 'Tattoo Parlor', hint: 'Indoors' },
  { place: 'Zoo', hint: 'Outdoors' },
  { place: 'Food Court', hint: 'Food & Drink' },
  { place: 'Observatory', hint: 'Public Place' },
  { place: 'Laundromat', hint: 'Indoors' },
  { place: 'Mountain Camp', hint: 'Outdoors' },
  { place: 'Karaoke Room', hint: 'Leisure' },
  { place: 'Bakery Counter', hint: 'Food & Drink' },
  { place: 'Wedding Stage', hint: 'Event' },
  { place: 'Cable Car', hint: 'Travel' },
  { place: 'Science Lab', hint: 'Work & Study' },
  { place: 'Tea House', hint: 'Food & Drink' },
  { place: 'Harbor Pier', hint: 'Outdoors' },
  { place: 'Coworking Space', hint: 'Work & Study' },
  { place: 'Drive-In Cinema', hint: 'Leisure' },
  { place: 'Street Festival', hint: 'Event' },
  { place: 'Antique Shop', hint: 'Indoors' },
  // Extra imposter.app-style Everyday, Nature, Animals, Tech & Pop Culture packs!
  { place: 'Red Panda', hint: 'Animals & Nature' },
  { place: 'Snow Leopard', hint: 'Animals & Nature' },
  { place: 'Dolphin', hint: 'Animals & Nature' },
  { place: 'Volcano', hint: 'Animals & Nature' },
  { place: 'Waterfall', hint: 'Animals & Nature' },
  { place: 'Penguin', hint: 'Animals & Nature' },
  { place: 'Flamingo', hint: 'Animals & Nature' },
  { place: 'Chameleon', hint: 'Animals & Nature' },
  { place: 'Polar Bear', hint: 'Animals & Nature' },
  { place: 'Thunderstorm', hint: 'Animals & Nature' },
  { place: 'Smartwatch', hint: 'Objects & Tech' },
  { place: 'Power Bank', hint: 'Objects & Tech' },
  { place: 'Drone', hint: 'Objects & Tech' },
  { place: 'Bluetooth Speaker', hint: 'Objects & Tech' },
  { place: 'Telescope', hint: 'Objects & Tech' },
  { place: 'Projector', hint: 'Objects & Tech' },
  { place: 'Coffee Grinder', hint: 'Objects & Tech' },
  { place: 'Mechanical Keyboard', hint: 'Objects & Tech' },
  { place: 'VR Headset', hint: 'Objects & Tech' },
  { place: 'Polaroid Camera', hint: 'Objects & Tech' },
  { place: 'Dal Bhat', hint: 'Nepal Specials' },
  { place: 'Pashupatinath', hint: 'Nepal Specials' },
  { place: 'Boudhanath', hint: 'Nepal Specials' },
  { place: 'Nagarkot', hint: 'Nepal Specials' },
  { place: 'Chitwan Safari', hint: 'Nepal Specials' },
  { place: 'Swayambhu', hint: 'Nepal Specials' },
  { place: 'Juju Dhau', hint: 'Nepal Specials' },
  { place: 'Pathao Ride', hint: 'Nepal Specials' },
  { place: 'Dashain Tika', hint: 'Nepal Specials' },
  { place: 'Annapurna Base', hint: 'Nepal Specials' },
];

const UNDERCOVER_PAIRS = [
  ['Coffee', 'Tea'], ['Momo', 'Dumpling'], ['Beach', 'Island'], ['Cat', 'Tiger'],
  ['Laptop', 'Tablet'], ['Pizza', 'Burger'], ['Guitar', 'Violin'], ['Snow', 'Rain'],
  ['Sunrise', 'Sunset'], ['Movie', 'Series'], ['Football', 'Futsal'], ['Cake', 'Cupcake'],
  ['River', 'Lake'], ['Bus', 'Train'], ['Hotel', 'Resort'], ['Doctor', 'Nurse'],
  ['Dog', 'Wolf'], ['Honey', 'Sugar'], ['Chai', 'Latte'], ['Bicycle', 'Scooter'],
  ['Library', 'Bookshop'], ['Helmet', 'Cap'], ['Ocean', 'Pool'], ['Boots', 'Sneakers'],
  ['Lemon', 'Lime'], ['Butter', 'Cheese'], ['Pancake', 'Waffle'], ['Spider', 'Ant'],
  ['Mirror', 'Window'], ['Campfire', 'Fireplace'], ['Jacket', 'Hoodie'], ['Passport', 'Visa'],
  ['Balloon', 'Bubble'], ['Clock', 'Watch'], ['Apple', 'Pear'], ['Gold', 'Silver'],
];

const BUZZER_PROMPTS = [
  'Name a programming language that starts with P',
  'Name something every office desk has too much of',
  'Name a famous dish in Nepal besides Dal Bhat',
  'Name a shortcut you use 50 times a day',
  'Name a reason someone is 5 minutes late to standup',
  'Name a country whose name starts with S',
  'Name a movie everyone pretends they have watched',
  'Name something that drains a phone battery fastest',
  'Name a database engine developers actually enjoy using',
  'Name a city in Nepal outside Kathmandu Valley',
  'Name a snack that disappears fastest in an office kitchen',
  'Name a word you hear on every single Zoom call',
  'Name a tool you open right after booting your laptop',
  'Name a sport played with a racket',
  'Name an HTTP status code besides 200 or 404',
  'Name a fruit that starts with M',
  'Name a mountain peak above 8,000 meters',
  'Name something people forget to bring when traveling',
  'Name an open-source app you would install on a fresh PC',
  'Name a superhero without superpowers',
  'Name a board game that ruins friendships fastest',
  'Name a drink people order at 4 PM to survive work',
];

const TRIVIA_BANK = [
  { q: 'Which HTTP status code means "Too Many Requests"?', opts: ['403', '429', '502', '408'], a: 1 },
  { q: 'What is the highest mountain in the world above sea level?', opts: ['K2', 'Kangchenjunga', 'Mount Everest', 'Lhotse'], a: 2 },
  { q: 'Which data structure operates in LIFO order?', opts: ['Queue', 'Stack', 'Heap', 'Graph'], a: 1 },
  { q: 'Which language runs natively inside every web browser?', opts: ['Python', 'Rust', 'JavaScript', 'Go'], a: 2 },
  { q: 'Which planet is known as the Red Planet?', opts: ['Venus', 'Jupiter', 'Mars', 'Mercury'], a: 2 },
  { q: 'What does DNS stand for?', opts: ['Data Network Service', 'Domain Name System', 'Digital Node Switch', 'Direct Name Server'], a: 1 },
  { q: 'Which country has the only non-rectangular national flag?', opts: ['Switzerland', 'Nepal', 'Bhutan', 'Vatican City'], a: 1 },
  { q: 'What is the time complexity of binary search?', opts: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], a: 1 },
  { q: 'Which port does HTTPS use by default?', opts: ['80', '22', '443', '8080'], a: 2 },
  { q: 'How many bits are in 1 byte?', opts: ['4', '8', '16', '32'], a: 1 },
  { q: 'Which ocean is the largest on Earth?', opts: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], a: 3 },
  { q: 'What does "git stash" do?', opts: ['Deletes untracked files', 'Saves uncommitted work temporarily', 'Pushes to remote', 'Merges branches'], a: 1 },
  { q: 'Which SQL clause filters grouped rows?', opts: ['WHERE', 'ORDER BY', 'HAVING', 'LIMIT'], a: 2 },
  { q: 'What is the chemical symbol for Gold?', opts: ['Gd', 'Au', 'Ag', 'Go'], a: 1 },
  { q: 'Which company originally created TypeScript?', opts: ['Google', 'Meta', 'Microsoft', 'Apple'], a: 2 },
  { q: 'What is the capital of Australia?', opts: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], a: 2 },
  { q: 'Which timezone is Nepal Standard Time (NPT)?', opts: ['UTC+5:30', 'UTC+5:45', 'UTC+6:00', 'UTC+5:00'], a: 1 },
  { q: 'How many tigers start on a Bagchal board?', opts: ['2', '3', '4', '5'], a: 2 },
  { q: 'Which protocol is used for real-time full-duplex browser chat?', opts: ['SMTP', 'WebSocket', 'FTP', 'IMAP'], a: 1 },
  { q: 'Which key exits Vim?', opts: ['Ctrl+Z', ':q!', 'Esc+X', 'Alt+Q'], a: 1 },
  { q: 'Which HTTP method is defined as idempotent and replaces a resource?', opts: ['POST', 'PUT', 'PATCH', 'CONNECT'], a: 1 },
  { q: 'What is the default port for PostgreSQL?', opts: ['3306', '5432', '6379', '27017'], a: 1 },
  { q: 'Which gas makes up roughly 78% of Earth’s atmosphere?', opts: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Argon'], a: 1 },
  { q: 'Which artist painted the Mona Lisa?', opts: ['Michelangelo', 'Raphael', 'Leonardo da Vinci', 'Van Gogh'], a: 2 },
  { q: 'Which continent has the largest number of countries?', opts: ['Asia', 'Europe', 'Africa', 'South America'], a: 2 },
  { q: 'What does JSON stand for?', opts: ['Java Standard Object Notation', 'JavaScript Object Notation', 'Joined Syntax Output Node', 'Java Source Open Network'], a: 1 },
  { q: 'Which animal is the largest living mammal?', opts: ['Elephant', 'Blue Whale', 'Giraffe', 'Orca'], a: 1 },
  { q: 'What is the default port for Redis?', opts: ['6379', '5432', '8080', '9200'], a: 0 },
  { q: 'How many bones are in an adult human body?', opts: ['196', '206', '214', '228'], a: 1 },
  { q: 'Which river is the longest in South America?', opts: ['Orinoco', 'Parana', 'Amazon', 'Magdalena'], a: 2 },
  { q: 'What does "CSS" stand for?', opts: ['Color Style System', 'Cascading Style Sheets', 'Computer Style Syntax', 'Core Sheet Standard'], a: 1 },
  { q: 'In binary, what decimal number is 1010?', opts: ['8', '10', '12', '14'], a: 1 },
  { q: 'Which country is famous as the Land of the Rising Sun?', opts: ['China', 'South Korea', 'Japan', 'Thailand'], a: 2 },
  { q: 'Which planet has the most prominent ring system?', opts: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'], a: 1 },
  { q: 'What is the boiling point of water at sea level?', opts: ['90°C', '95°C', '100°C', '110°C'], a: 2 },
  { q: 'Which data structure uses FIFO order?', opts: ['Stack', 'Queue', 'Tree', 'Set'], a: 1 },
  { q: 'What is the capital of Canada?', opts: ['Toronto', 'Vancouver', 'Ottawa', 'Montreal'], a: 2 },
  { q: 'Which CSS property creates space inside an element’s border?', opts: ['margin', 'padding', 'gap', 'outline'], a: 1 },
  { q: 'Which element has chemical symbol "Fe"?', opts: ['Fluorine', 'Iron', 'Fermium', 'Lead'], a: 1 },
  { q: 'How many squares are on a standard chessboard?', opts: ['49', '56', '64', '72'], a: 2 },
  { q: 'Which Linux command displays running processes live?', opts: ['ls', 'top', 'mkdir', 'cat'], a: 1 },
  { q: 'Which city is called the City of Lakes in Nepal?', opts: ['Biratnagar', 'Pokhara', 'Janakpur', 'Butwal'], a: 1 },
  { q: 'How many players per side are on a standard football (soccer) pitch?', opts: ['9', '10', '11', '12'], a: 2 },
  { q: 'What is the square root of 144?', opts: ['11', '12', '13', '14'], a: 1 },
  { q: 'Which HTML tag defines a clickable hyperlink?', opts: ['<link>', '<a>', '<href>', '<url>'], a: 1 },
  { q: 'What does TLS protect?', opts: ['Disk partitions', 'Encrypted network transport', 'CSS stylesheets', 'CPU clock speed'], a: 1 },
  { q: 'Which country hosted the 2024 Summer Olympics?', opts: ['Japan', 'France', 'USA', 'UK'], a: 1 },
  { q: 'Which metal is liquid at room temperature?', opts: ['Zinc', 'Sodium', 'Mercury', 'Tin'], a: 2 },
  { q: 'Which HTTP status code means "Unauthorized"?', opts: ['400', '401', '403', '404'], a: 1 },
  { q: 'Who wrote the Linux kernel originally?', opts: ['Ken Thompson', 'Linus Torvalds', 'Richard Stallman', 'Dennis Ritchie'], a: 1 },
];

const EMOJI_PROMPTS = [
  'Spider-Man', 'Coffee Break', 'Everest Trek', 'Pizza Night', 'Traffic Jam', 'Momo Party',
  'Bug Fix', 'Rainy Day', 'Space Rocket', 'Movie Night', 'Birthday Cake', 'Late Flight',
  'Football Match', 'Midnight Code', 'Power Cut', 'Cold Morning', 'Guitar Solo', 'Road Trip',
  'Ice Cream', 'Campfire', 'Beach Sunset', 'Server Crash', 'Gold Medal', 'Magic Trick',
  'Sushi Roll', 'Bicycle Race', 'Jungle Safari', 'Snowfall', 'Tea Time', 'Treasure Map',
  'Time Travel', 'Hot Spring', 'Karaoke Night', 'Moon Walk', 'Haunted House', 'Lunch Break',
  'Zoom Call', 'Fireworks', 'Desert Storm', 'Ninja Move', 'Book Club', 'Weekend Nap',
];

const STROOP_COLORS = [
  { name: 'RED', hex: '#ef4444' },
  { name: 'BLUE', hex: '#3b82f6' },
  { name: 'GREEN', hex: '#22c55e' },
  { name: 'YELLOW', hex: '#eab308' },
];

const MDUEL_SYMBOLS = ['🚀', '🔥', '💎', '🎯', '⚡', '🐼', '🎸', '🍕'];

function makeStroopRound(round) {
  const word = randFrom(STROOP_COLORS);
  const ink = randFrom(STROOP_COLORS.filter((c) => c.name !== word.name));
  // Surprise twist from round 3+: sometimes ask for the WORD instead of the INK color!
  const mode = round >= 3 && Math.random() < 0.32 ? 'word' : 'ink';
  return {
    round, maxRounds: 10, word: word.name, inkName: ink.name, inkHex: ink.hex,
    mode, targetName: mode === 'word' ? word.name : ink.name,
    phase: 'playing', answered: {}, winnerName: '',
  };
}

function makeTarget(scoreMap) {
  const r = Math.random();
  const kind = r < 0.14 ? 'bolt' : r < 0.30 ? 'gold' : r < 0.44 ? 'bomb' : 'green';
  return {
    id: `${Date.now()}-${Math.random()}`,
    x: 12 + Math.floor(Math.random() * 76),
    y: 14 + Math.floor(Math.random() * 72),
    kind,
    points: kind === 'bolt' ? 30 : kind === 'gold' ? 20 : kind === 'bomb' ? -10 : 10,
    scores: scoreMap || {},
    lastHit: '',
    winnerName: '',
  };
}

function makeDeckCard() {
  const val = 1 + Math.floor(Math.random() * 13);
  const suit = randFrom(['♠', '♥', '♦', '♣']);
  return { val, label: ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[val] || String(val)), suit };
}

function makeMduelCards() {
  return shuffle(MDUEL_SYMBOLS.flatMap((sym, i) => [
    { id: `${i}a`, sym, matchedBy: null, color: null },
    { id: `${i}b`, sym, matchedBy: null, color: null },
  ]));
}

const ARENA_COLORS = ['#f97316', '#3b82f6', '#10b981', '#ec4899', '#eab308', '#a855f7', '#06b6d4', '#ef4444'];
const VALID_GAMES = new Set([
  'lobby', 'typing', 'arena', 'tug', 'impostor', 'bomb', 'buzzer',
  'draw', 'trivia', 'reaction', 'rps', 'ttt', 'bagchal',
  'emoji', 'highlow', 'stroop', 'targets', 'mduel', 'rash',
  'wyr', 'knowme', 'dots', 'likely', 'nblitz',
  'wavelength', 'hockey', 'ttal', 'checkers', 'whois', 'finish',
  'truthdare', 'deeptalk', 'never', 'lovematch', 'dice3d', 'wheel3d',
  'taboo', 'tankwar', 'kartrace',
]);

const TABOO_CARDS = [
  { word: 'COFFEE', banned: ['TEA', 'MORNING', 'CUP', 'CAFFEINE'], cat: 'Everyday' },
  { word: 'MOMO', banned: ['DUMPLING', 'STEAM', 'ACHAR', 'NEPAL'], cat: 'Food' },
  { word: 'SUNSET', banned: ['SUN', 'EVENING', 'SKY', 'ORANGE'], cat: 'Romance' },
  { word: 'WIFI', banned: ['INTERNET', 'ROUTER', 'SIGNAL', 'PASSWORD'], cat: 'Tech' },
  { word: 'KISS', banned: ['LIPS', 'LOVE', 'ROMANTIC', 'TOUCH'], cat: 'Romance' },
  { word: 'EVEREST', banned: ['MOUNTAIN', 'HIGHEST', 'SNOW', 'NEPAL'], cat: 'Travel' },
  { word: 'SLEEP', banned: ['BED', 'NIGHT', 'DREAM', 'EYES'], cat: 'Everyday' },
  { word: 'PIZZA', banned: ['CHEESE', 'SLICE', 'ITALY', 'DOUGH'], cat: 'Food' },
  { word: 'IPHONE', banned: ['APPLE', 'PHONE', 'MOBILE', 'IOS'], cat: 'Tech' },
  { word: 'CUDDLE', banned: ['HUG', 'BLANKET', 'HOLD', 'WARM'], cat: 'Romance' },
  { word: 'AIRPORT', banned: ['PLANE', 'FLIGHT', 'PASSPORT', 'TRAVEL'], cat: 'Travel' },
  { word: 'BUG', banned: ['CODE', 'ERROR', 'FIX', 'INSECT'], cat: 'Tech' },
  { word: 'CHAI', banned: ['TEA', 'MILK', 'CUP', 'HOT'], cat: 'Food' },
  { word: 'WEDDING', banned: ['MARRY', 'BRIDE', 'RING', 'PARTY'], cat: 'Romance' },
  { word: 'RAIN', banned: ['WATER', 'UMBRELLA', 'CLOUD', 'WET'], cat: 'Everyday' },
  { word: 'KARAOKE', banned: ['SING', 'MIC', 'SONG', 'MUSIC'], cat: 'Party' },
  { word: 'POKHARA', banned: ['LAKE', 'NEPAL', 'BOAT', 'MOUNTAIN'], cat: 'Travel' },
  { word: 'SELFIE', banned: ['PHOTO', 'CAMERA', 'PHONE', 'FACE'], cat: 'Everyday' },
  { word: 'GUITAR', banned: ['MUSIC', 'STRINGS', 'PLAY', 'SONG'], cat: 'Everyday' },
  { word: 'NETFLIX', banned: ['MOVIE', 'SHOW', 'WATCH', 'CHILL'], cat: 'Party' },
  { word: 'CHOCOLATE', banned: ['SWEET', 'COCOA', 'BROWN', 'CANDY'], cat: 'Food' },
  { word: 'ALARM', banned: ['WAKE', 'MORNING', 'RING', 'CLOCK'], cat: 'Everyday' },
  { word: 'FIREWORKS', banned: ['SKY', 'BOOM', 'NIGHT', 'SPARK'], cat: 'Party' },
  { word: 'VACATION', banned: ['TRIP', 'HOLIDAY', 'BEACH', 'TRAVEL'], cat: 'Travel' },
  { word: 'HEADPHONES', banned: ['MUSIC', 'EAR', 'SOUND', 'LISTEN'], cat: 'Tech' },
  { word: 'SURPRISE', banned: ['GIFT', 'SHOCK', 'SECRET', 'BIRTHDAY'], cat: 'Romance' },
  { word: 'TRAFFIC', banned: ['CAR', 'ROAD', 'JAM', 'HONK'], cat: 'Everyday' },
  { word: 'RAMEN', banned: ['NOODLES', 'SOUP', 'BOWL', 'JAPAN'], cat: 'Food' },
  { word: 'DATABASE', banned: ['SQL', 'TABLE', 'DATA', 'STORE'], cat: 'Tech' },
  { word: 'MOONLIGHT', banned: ['NIGHT', 'GLOW', 'SKY', 'STARS'], cat: 'Romance' },
  { word: 'GYM', banned: ['WORKOUT', 'WEIGHT', 'MUSCLE', 'RUN'], cat: 'Everyday' },
  { word: 'CAMPFIRE', banned: ['FIRE', 'WOOD', 'TENT', 'WARM'], cat: 'Travel' },
  { word: 'MEME', banned: ['FUNNY', 'INTERNET', 'JOKE', 'IMAGE'], cat: 'Party' },
  { word: 'MIRROR', banned: ['GLASS', 'FACE', 'LOOK', 'REFLECT'], cat: 'Everyday' },
  { word: 'POPCORN', banned: ['MOVIE', 'CORN', 'BUTTER', 'SNACK'], cat: 'Food' },
  { word: 'DEPLOY', banned: ['SERVER', 'LAUNCH', 'LIVE', 'CODE'], cat: 'Tech' },
  { word: 'BLANKET', banned: ['BED', 'WARM', 'SLEEP', 'COVER'], cat: 'Everyday' },
  { word: 'HONEYMOON', banned: ['TRIP', 'MARRY', 'LOVE', 'COUPLE'], cat: 'Romance' },
];

const BOMB_SCRAMBLES = [
  { q: 'Unscramble: OMOM', opts: ['MOMO', 'MOOM', 'OMMO', 'MOME'], ans: 'MOMO' },
  { q: 'Unscramble: HIAC', opts: ['CHAI', 'CAHI', 'HACI', 'ICHA'], ans: 'CHAI' },
  { q: 'Unscramble: EDOC', opts: ['CODE', 'DECO', 'CDOE', 'OCED'], ans: 'CODE' },
  { q: 'Unscramble: ELVO', opts: ['LOVE', 'EVOL', 'VOLE', 'LVOE'], ans: 'LOVE' },
  { q: 'Unscramble: AAPM', opts: ['PAMA', 'MAPA', 'AMPA', 'MAAP'], ans: 'PAMA' },
  { q: 'Unscramble: KACI', opts: ['CAKI', 'KICA', 'AKCI', 'ICKA'], ans: 'CAKI' },
  { q: 'Unscramble: TNIS', opts: ['TINS', 'NITS', 'SNIT', 'INST'], ans: 'TINS' },
  { q: 'Unscramble: RSTA', opts: ['STAR', 'ARTS', 'RATS', 'TARS'], ans: 'STAR' },
];

const BOMB_ODD = [
  { q: 'Pick the ODD one out!', opts: ['🍎 Apple', '🍌 Banana', '🚗 Car', '🍇 Grape'], ans: '🚗 Car' },
  { q: 'Pick the ODD one out!', opts: ['React', 'Vue', 'Momo', 'Svelte'], ans: 'Momo' },
  { q: 'Pick the ODD one out!', opts: ['Mars', 'Jupiter', 'Nepal', 'Venus'], ans: 'Nepal' },
  { q: 'Pick the ODD one out!', opts: ['🐶 Dog', '🐱 Cat', '🍕 Pizza', '🐼 Panda'], ans: '🍕 Pizza' },
  { q: 'Pick the ODD one out!', opts: ['HTTP', 'TCP', 'USB', 'DNS'], ans: 'USB' },
  { q: 'Pick the ODD one out!', opts: ['Guitar', 'Piano', 'Hammer', 'Drums'], ans: 'Hammer' },
];

const BOMB_TRIVIA = [
  { q: 'Capital of Japan?', opts: ['Tokyo', 'Osaka', 'Seoul', 'Kyoto'], ans: 'Tokyo' },
  { q: 'Bytes in 16 bits?', opts: ['2', '4', '8', '16'], ans: '2' },
  { q: 'HTTPS default port?', opts: ['443', '80', '22', '5432'], ans: '443' },
  { q: 'Largest ocean?', opts: ['Pacific', 'Atlantic', 'Indian', 'Arctic'], ans: 'Pacific' },
  { q: 'Symbol for Gold?', opts: ['Au', 'Ag', 'Go', 'Gd'], ans: 'Au' },
  { q: 'Nepal TZ offset?', opts: ['UTC+5:45', 'UTC+5:30', 'UTC+6:00', 'UTC+5:00'], ans: 'UTC+5:45' },
];

const DATE_DICE_THEMES = {
  classic: {
    label: 'Classic',
    activity: ['Sunset Walk', 'Movie Marathon', 'Cook Together', 'Board Game Night', 'Stargazing', 'Photo Walk'],
    food: ['Hot Momo', 'Wood-Fire Pizza', 'Ramen Bowls', 'Rooftop Chai', 'Ice Cream Run', 'Tacos & Salsa'],
    vibe: ['Cozy Blanket', 'Dressed Fancy', 'No-Phone Rule', 'Playlist Battle', 'Spontaneous', 'Extra Sweet'],
  },
  cozy: {
    label: 'Cozy In',
    activity: ['Pillow Fort', 'Draw Each Other', '2-Player Arcade', 'Deep Talks', 'Bake Cookies', 'Old Photos Night'],
    food: ['Cheese Pasta', 'Popcorn + Soda', 'Hot Chocolate', 'Spicy Noodles', 'Pancake Stack', 'Garlic Bread'],
    vibe: ['Rain Sounds', 'Candlelight', 'Matching PJs', 'Zero Alarms', 'Slow Acoustic', 'Extra Cuddles'],
  },
  adventure: {
    label: 'Adventure',
    activity: ['Sunrise Hike', 'Scooty Ride', 'Thrift Hunt', 'New Cafe Hop', 'Arcade Battle', 'Night Drive'],
    food: ['Street Sekuwa', 'Cold Brew', 'Bakery Croissant', 'New Cuisine', 'Night Market', 'Boba Tea'],
    vibe: ['No GPS', 'Golden Hour', 'Flip a Coin', 'Film Camera', 'Sing Loud', 'Say Yes Only'],
  },
};

const TRUTH_DECK = {
  couples: [
    'What was the exact moment you realized you liked me?',
    'What is a tiny thing I do that secretly makes your day?',
    'What is one memory of us you replay in your head the most?',
    'What song immediately reminds you of me?',
    'What is one place you dream about waking up next to me?',
    'Have you ever had a funny dream about us? Tell the truth!',
    'What outfit of mine is your absolute favorite?',
    'What is one thing you were shy to tell me at the beginning?',
    'If we vanished for a week with zero phones, where would you take me?',
    'What is the best compliment I ever gave you?',
    'What made you nervous before our first hangout?',
    'What is one habit of mine that you secretly find adorable?',
  ],
  party: [
    'What is the most embarrassing text you accidentally sent?',
    'What is the worst haircut or fashion choice you ever rocked?',
    'What is a secret talent nobody in this room knows about?',
    'What is the funniest lie you told to skip a class or meeting?',
    'Who in this room would you trust to bail you out at 3 AM?',
    'What is the weirdest food combo you genuinely enjoy?',
    'What is the longest you have gone without replying to someone?',
    'What is your most chaotic travel story?',
    'What app on your phone would embarrass you most if read aloud?',
    'What movie scene always makes you tear up?',
    'What was your most ridiculous childhood fear?',
    'What is the pettiest thing you have ever done?',
  ],
};

const DARE_DECK = {
  couples: [
    'Give your partner a 15-second slow dramatic compliment right now!',
    'Sing the chorus of your favorite love song on voice (or type it dramatically).',
    'Describe your partner using only 3 emojis in chat — then explain why!',
    'Send a sweet 1-line voice note or say "I appreciate you because…" live!',
    'Rename your profile emoji to the one that reminds you of your partner for 2 rounds.',
    'Do your best impression of how your partner wakes up in the morning.',
    'Plan our next mini-date right now using only 3 words.',
    'Say 3 things you love about your partner in under 10 seconds!',
    'Send a 😘 Kiss nudge + pick our next game!',
    'Tell the funniest joke you know — no laughing allowed until they laugh!',
  ],
  party: [
    'Talk like a sports commentator for the entire next round!',
    'Type your next 3 chat messages with your eyes closed!',
    'Do your best dramatic movie trailer voice on live voice chat!',
    'Change your avatar to a random animal and keep it for 2 rounds.',
    'Give a heartfelt Oscar acceptance speech thanking the room host.',
    'Name 5 capitals in 10 seconds — go!',
    'Make up a ridiculous fake excuse for being late to work right now.',
    'Send a 🔥 hype compliment to the player right below you on the leaderboard.',
    'Act out your favorite emoji on voice or describe it without using nouns!',
    'Pitch a terrible startup idea in one sentence.',
  ],
};

const DEEP_TALKS = {
  warmup: [
    'What small joy happened to you this week that you did not share?',
    'If tomorrow had zero responsibilities, how would you spend every hour?',
    'What kind of weather matches your current mood?',
    'What is a simple comfort ritual you never want to give up?',
    'Which chapter of your life has felt the most fun so far?',
    'What is one thing that always instantly calms you down?',
    'What skill have you always wished you could learn overnight?',
    'What meal tastes like home to you?',
  ],
  romantic: [
    'When do you feel most loved and understood by me?',
    'What little everyday moment with me feels unexpectedly magical?',
    'How do you imagine an ordinary Sunday morning for us five years from now?',
    'What is one way we can make each other feel even safer and closer?',
    'What adventure should be at the very top of our couple bucket list?',
    'What is something I do that makes you feel truly seen?',
    'If you could freeze one moment between us forever, which one?',
    'What kind of love story do you think we are writing together?',
  ],
  deep: [
    'What belief about life has changed the most for you in the last 3 years?',
    'What is a fear you rarely talk about out loud?',
    'What makes a friendship or relationship feel truly irreplaceable to you?',
    'What is a piece of advice you would give your 18-year-old self?',
    'When do you feel proudest of the person you are becoming?',
    'What is something people often misunderstand about you?',
    'What do you want people to feel when they leave a room with you?',
    'What dream feels both exciting and terrifying at the same time?',
  ],
  funny: [
    'If we had a reality TV show together, what would it be called?',
    'Which movie character would survive the longest in our friend group?',
    'What is the most unnecessarily dramatic opinion you hold firmly?',
    'If you had to eat one Nepali dish forever, what breaks you first?',
    'What useless trivia fact lives rent-free in your brain?',
    'Which fictional world would you immediately get kicked out of?',
    'What is the funniest misunderstanding you have ever been part of?',
    'If our lives had a laugh track, when would it play the loudest?',
  ],
};

const NEVER_DECK = {
  couples: [
    'Never have I ever stalked my partner’s old photos before we started talking.',
    'Never have I ever smiled at my phone in public because of a text from them.',
    'Never have I ever re-read our old chats late at night.',
    'Never have I ever pretended to like a movie just to spend time together.',
    'Never have I ever stolen my partner’s hoodie or blanket.',
    'Never have I ever practiced what to say before calling them.',
    'Never have I ever gotten jealous over a silly dream.',
    'Never have I ever saved a silly screenshot of them just because it was cute.',
    'Never have I ever fallen asleep mid-call.',
    'Never have I ever planned a surprise and barely kept it secret.',
    'Never have I ever said "I am not hungry" and then eaten half their food.',
    'Never have I ever missed someone literally 5 minutes after saying goodbye.',
  ],
  party: [
    'Never have I ever sent a message to the wrong group chat.',
    'Never have I ever pretended my Wi-Fi cut out to leave a meeting.',
    'Never have I ever laughed so hard I cried in public.',
    'Never have I ever ordered food just because I was too lazy to walk to the kitchen.',
    'Never have I ever stayed up until 4 AM doom-scrolling.',
    'Never have I ever forgotten someone’s name right after they told me.',
    'Never have I ever waved back at someone who was waving behind me.',
    'Never have I ever blamed lag for losing a game.',
    'Never have I ever pulled an all-nighter and regretted it immediately.',
    'Never have I ever broken production or pushed directly to main.',
    'Never have I ever eaten street momo two days in a row.',
    'Never have I ever sung full volume thinking nobody could hear me.',
  ],
};

const LOVEMATCH_DECK = [
  { q: 'Morning Vibe', a: 'Early Sunrise 🌅', b: 'Late Night Owls 🌙' },
  { q: 'Dream Escape', a: 'Snowy Mountains 🏔️', b: 'Sunny Beach 🏖️' },
  { q: '4 PM Drink', a: 'Hot Milk Chai ☕', b: 'Iced Coffee 🧋' },
  { q: 'Communication', a: 'Long Voice Calls 📞', b: 'Cute Text Essays 💬' },
  { q: 'Pet Pick', a: 'Playful Dog 🐶', b: 'Cozy Cat 🐱' },
  { q: 'Date Night', a: 'Cook & Movie In 🎬', b: 'Street Food Out 🥟' },
  { q: 'Love Style', a: 'Big Hugs & Cuddles 🫂', b: 'Sweet Letters & Gifts 💌' },
  { q: 'Trip Planning', a: 'Detailed Itinerary 🗺️', b: 'Wing It Wildly 🎲' },
  { q: 'Movie Pick', a: 'Rom-Com / Laughs 😂', b: 'Thriller / Mystery 🕵️' },
  { q: 'Food Heat', a: 'Extra Spicy 🌶️', b: 'Mild & Savory 🧀' },
  { q: 'Music Mood', a: 'Slow Acoustic 🎸', b: 'Loud Sing-Along 🎤' },
  { q: 'Weekend Goal', a: 'Out & Exploring 🚀', b: 'Blanket & Nap 😴' },
];

const DATE_DICE = {
  activity: ['Sunset Walk', 'Movie Marathon', 'Cook Together', 'Board Game Night', 'Stargazing', 'Photo Walk'],
  food: ['Hot Momo', 'Wood-Fire Pizza', 'Ramen Bowls', 'Rooftop Chai', 'Ice Cream Run', 'Tacos & Salsa'],
  vibe: ['Cozy Blanket', 'Dressed Fancy', 'No-Phone Rule', 'Playlist Battle', 'Spontaneous', 'Extra Sweet'],
};

const WHEEL_PRESETS = {
  players: { label: "Who's Next?", items: [] },
  sweet: { label: 'Sweet Acts', items: ['Give a Hug 🫂', 'Sweet Compliment 💕', 'Hold Hands 🤝', 'Cute Selfie 📸', 'Forehead Kiss 😘', 'Pick Next Song 🎵'] },
  date: { label: 'Date Night', items: ['Chai & Walk ☕', 'Momo Hunt 🥟', 'Movie Night 🎬', 'Cook Together 🍝', 'Rooftop Talks 🌙', 'Drive & Music 🚗'] },
  dare: { label: 'Party Dare', items: ['Sing 1 Line 🎤', 'Tell a Secret 🤫', 'Funny Voice 😂', 'Compliment Host 👑', '3-Emoji Story ✨', 'Do 5 Squats 💪'] },
};

const ICEBREAKERS = [
  'If we teleported anywhere for dinner tonight, where are we going?',
  'What is one tiny win you had this week?',
  'Hot take time: what popular food is secretly overrated?',
  'What song is stuck in your head right now?',
  'If you had a warning label, what would it say?',
  'Best memory from the last 6 months in one sentence?',
  'Would you rather pause time or rewind 10 minutes?',
  'What is one thing that always makes you smile instantly?',
  'Describe your weekend plans using only 3 emojis!',
  'Who in this room would survive longest in a zombie movie?',
  'What is your ultimate comfort show when you want to turn your brain off?',
  'Give the person you appreciate most here a quick shoutout!',
];

const MOODS = new Set(['', '💕 Date night', '☕ Chai time', '🔥 Competitive', '😂 Chaotic', '🎧 Vibing', '😴 Cozy', '✨ Hype']);

const WHOIS_PROMPTS = [
  'Who fell in love first?',
  'Who says "I love you" more often?',
  'Who apologizes first after a fight?',
  'Who is always 10 minutes late?',
  'Who gets hangry faster?',
  'Who spends more money online?',
  'Who is the better cook?',
  'Who falls asleep faster during movies?',
  'Who takes longer to reply to texts?',
  'Who steals the blanket at night?',
  'Who plans the better dates?',
  'Who is more dramatic when sick?',
  'Who takes more photos on trips?',
  'Who laughs at the worst possible moment?',
  'Who keeps the room cleaner?',
  'Who is more stubborn in an argument?',
  'Who cries faster during emotional movies?',
  'Who forgets where they put their phone?',
  'Who gets scared more easily?',
  'Who is better at keeping secrets?',
  'Who spends more time scrolling Reels?',
  'Who is more romantic?',
  'Who gets lost even with Google Maps?',
  'Who would survive longer in the wild?',
];

const FINISH_PROMPTS = [
  'Our ideal lazy Sunday is ___',
  'The first thing I noticed about you was ___',
  'The food we never get tired of is ___',
  'Our dream trip together is ___',
  'The funniest memory we share is ___',
  'You always make me laugh when you ___',
  'If we won $100,000 today we would ___',
  'Our song / vibe together feels like ___',
  'The cutest habit you have is ___',
  'At 2 AM we are most likely ___',
  'In 5 years I hope we are ___',
  'The one thing you always steal from me is ___',
  'Our perfect rainy day activity is ___',
  'When you are grumpy, the fastest fix is ___',
  'If we had a pet together, we would name it ___',
  'Our superpower as a team is ___',
  'The best surprise you could give me is ___',
  'A tiny thing that reminds me of you is ___',
  'Our next date night should be ___',
  'If our love story was a movie genre, it would be ___',
];

const WAVELENGTH_SPECTRUM = [
  ['Cheap Date', 'Luxury Date'],
  ['Harmless Lie', 'Dealbreaker'],
  ['Overrated', 'Underrated'],
  ['Early Bird', 'Night Owl'],
  ['Introvert Move', 'Extrovert Move'],
  ['Old School', 'Futuristic'],
  ['Cute Habit', 'Annoying Habit'],
  ['Safe Plan', 'Wild Risk'],
  ['Hot Take', 'Cold Fact'],
  ['Budget Snack', 'Gourmet Meal'],
  ['Boring', 'Addictive'],
  ['Chill Weekend', 'Chaotic Weekend'],
  ['Sweet Text', 'Cringe Text'],
  ['Forgivable', 'Unforgivable'],
  ['Low Effort', 'High Effort'],
  ['Common', 'Rare'],
  ['Quiet Vibe', 'Loud Energy'],
  ['Spontaneous', 'Overplanned'],
  ['Guilty Pleasure', 'Proud Flex'],
  ['Better Hot', 'Better Cold'],
  ['Small Talk', 'Deep Talk'],
  ['Street Classic', 'Fancy Fine Dining'],
  ['Red Flag', 'Green Flag'],
  ['Movie Night', 'Outdoor Adventure'],
  ['Nostalgic', 'Trendy'],
  ['Weird Food', 'Comfort Food'],
];

function initCheckers(p1, p2) {
  const board = Array(64).fill(null);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) board[r * 8 + c] = 'b'; // top player (p2)
        else if (r > 4) board[r * 8 + c] = 'r'; // bottom player (p1)
      }
    }
  }
  return { p1, p2, board, turn: 'r', winnerName: '', captured: { r: 0, b: 0 } };
}

const WYR_DECKS = {
  couples: [
    ['Cook a messy dinner together at home', 'Late-night street food hunt in Thamel'],
    ['Surprise weekend trip to Pokhara', 'Cozy movie marathon under a blanket'],
    ['Always hold hands in public', 'Secret inside jokes nobody else gets'],
    ['Know what your partner is thinking', 'Always know the perfect gift for them'],
    ['Sunrise hike to Nagarkot together', 'Midnight rooftop chai with rain sounds'],
    ['Swap phones for 24 hours', 'Delete all social media for 1 month together'],
    ['Travel the whole world in a van', 'Build a dream cabin in the mountains'],
    ['Receive a handwritten love letter', 'Receive a surprise playlist of 20 songs'],
    ['Relive your very first date', 'Fast-forward to your 10th anniversary trip'],
    ['Slow dance in the kitchen at 2 AM', 'Karaoke duet in front of strangers'],
    ['Matching hoodies every trip', 'Sharing one pair of headphones on buses'],
    ['Never forget an anniversary', 'Always pick the best restaurant first try'],
    ['Spend New Year on a snowy peak', 'Spend New Year on a quiet beach'],
    ['One big dream wedding', 'Tiny secret elopement + huge honeymoon'],
    ['Morning coffee in bed every day', 'Surprise dinner once a week'],
    ['Always agree on the movie', 'Always agree on what to eat'],
    ['Have a dog together', 'Have a cat together'],
    ['Take silly photo booth strips', 'Dress up fancy once a month'],
    ['Learn a new language together', 'Learn to cook 10 dishes together'],
    ['Watch every sunset for a month', 'Stargaze from a rooftop all night'],
    ['Live near the ocean forever', 'Live near the Himalayas forever'],
    ['Write letters to open in 5 years', 'Make a yearly photo scrapbook'],
    ['Surprise each other with flowers', 'Surprise each other with favorite snacks'],
    ['Road trip with no GPS', 'All-inclusive resort with zero plans'],
  ],
  friends: [
    ['Give up coffee/tea for a year', 'Give up fast food for a year'],
    ['Always be 10 minutes early', 'Always be 10 minutes late'],
    ['Fight one horse-sized duck', 'Fight 50 duck-sized horses'],
    ['Have unlimited free flights', 'Have unlimited free food forever'],
    ['Never use emojis again', 'Never use voice notes again'],
    ['Live without YouTube for a year', 'Live without music for a year'],
    ['Read every group chat from 2018', 'Share your last 10 Google searches'],
    ['Win a lottery ticket secretly', 'Be famous everywhere you walk'],
    ['Work 4 days × 10 hours', 'Work 5 days × 7 hours'],
    ['Only whisper when talking', 'Only shout when excited'],
    ['Lose all phone battery at 5 PM', 'Have slow 3G internet forever'],
    ['Time travel 100 years back', 'Time travel 100 years forward'],
    ['Speak every language fluently', 'Play every instrument perfectly'],
    ['Always step on wet socks', 'Always bite your tongue eating'],
    ['Live in a treehouse', 'Live in an underwater pod'],
    ['Never wait in traffic again', 'Never wait in airport lines again'],
    ['Swap jobs with your boss for a day', 'Have your mom review your memes'],
    ['Unlimited street momo for life', 'Unlimited iced coffee for life'],
    ['Be able to fly at walking speed', 'Teleport only once per week'],
    ['Delete all photos from before 2020', 'Never take a selfie again'],
    ['Only watch comedy movies', 'Only watch thriller movies'],
    ['Stay awake 48 hours straight', 'Sleep 16 hours every weekend'],
  ],
};

const KNOWME_PROMPTS = [
  { q: 'What is my ultimate comfort food?', opts: ['Hot Momo', 'Dal Bhat', 'Ramen / Noodles', 'Pizza'] },
  { q: 'My ideal Sunday looks like…', opts: ['Sleeping till noon', 'Cafe & books', 'Road trip / hike', 'Gaming & movies'] },
  { q: 'Which superpower would I pick first?', opts: ['Teleportation', 'Time travel', 'Read minds', 'Invisibility'] },
  { q: 'When I am stressed, I usually…', opts: ['Listen to music', 'Eat something good', 'Go quiet & sleep', 'Vent to someone'] },
  { q: 'My go-to drink at 4 PM?', opts: ['Milk tea / Chai', 'Iced coffee', 'Cold soda', 'Just water'] },
  { q: 'On vacation, I prefer…', opts: ['Mountains & cold', 'Beach & sun', 'Big city lights', 'Quiet village'] },
  { q: 'Which texting style is most me?', opts: ['Fast instant replies', 'Voice note essays', 'Meme / sticker king', 'Replies in my head'] },
  { q: 'My secret red flag?', opts: ['Always 5 mins late', 'Too many tabs open', 'Overthinks texts', 'Steals fries'] },
  { q: 'What makes me laugh fastest?', opts: ['Bad dad jokes', 'Sarcasm & roasts', 'Funny animal clips', 'Inside jokes'] },
  { q: 'My dream pet?', opts: ['Golden Retriever', 'Lazy cat', 'Red panda', 'No pets'] },
  { q: 'Movie night pick?', opts: ['Horror / Thriller', 'Rom-com', 'Sci-fi / Action', 'Documentary'] },
  { q: 'When shopping, I usually…', opts: ['Buy in 2 minutes', 'Compare 10 tabs', 'Window shop only', 'Impulse buy snacks'] },
  { q: 'My phone battery right now is probably…', opts: ['80–100%', '40–79%', '15–39%', 'Under 15%'] },
  { q: 'Morning alarm habit?', opts: ['Up on alarm #1', 'Snooze twice', '5 alarms, 5 mins apart', 'Wake up before alarm'] },
  { q: 'Which compliment hits me best?', opts: ['You are funny', 'You are reliable', 'You look great', 'You are smart'] },
  { q: 'If I won $10,000 today…', opts: ['Book a trip', 'Save / invest it', 'Upgrade my setup', 'Throw a feast'] },
  { q: 'Favorite weather?', opts: ['Rain & chai', 'Crisp winter sun', 'Cool mountain breeze', 'Warm summer night'] },
  { q: 'In a friend group, I am the…', opts: ['Planner', 'Meme sender', 'Therapist / listener', 'Chaos instigator'] },
  { q: 'First thing I notice about someone?', opts: ['Their smile', 'Their humor', 'Their shoes / style', 'Their vibe / energy'] },
  { q: 'My biggest weak spot?', opts: ['Late-night snacks', 'Staying up scrolling', 'Saying yes too fast', 'Over-apologizing'] },
];

const LIKELY_PROMPTS = [
  'Most likely to sleep through a 10 AM meeting?',
  'Most likely to adopt 5 stray dogs on the way home?',
  'Most likely to forget their own birthday?',
  'Most likely to spend their entire salary in 3 days?',
  'Most likely to survive a zombie apocalypse?',
  'Most likely to accidentally reply-all to the whole company?',
  'Most likely to laugh at the absolute worst moment?',
  'Most likely to book a spontaneous flight at 2 AM?',
  'Most likely to become a secret millionaire?',
  'Most likely to burn instant noodles?',
  'Most likely to win an argument against Google?',
  'Most likely to start a podcast and quit after 2 episodes?',
  'Most likely to get lost even with Google Maps open?',
  'Most likely to cry during a wholesome dog commercial?',
];

function checkDotsWinner(boxes) {
  const counts = {};
  for (const b of boxes) if (b) counts[b] = (counts[b] || 0) + 1;
  return counts;
}

const randFrom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Lightweight Bagchal server helpers for 1v1 online room play
function bagchalNeighbors(idx) {
  const r = Math.floor(idx / 5), c = idx % 5, out = [];
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  if ((r + c) % 2 === 0) dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
  for (const [dr, dc] of dirs) {
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5) out.push(nr * 5 + nc);
  }
  return out;
}
function bagchalJumps(idx) {
  const r = Math.floor(idx / 5), c = idx % 5, out = [];
  const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  if ((r + c) % 2 === 0) dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
  for (const [dr, dc] of dirs) {
    const mr = r + dr, mc = c + dc, lr = r + dr * 2, lc = c + dc * 2;
    if (lr >= 0 && lr < 5 && lc >= 0 && lc < 5) out.push({ mid: mr * 5 + mc, to: lr * 5 + lc });
  }
  return out;
}
function bagchalCanTigerMove(board) {
  for (let i = 0; i < 25; i++) {
    if (board[i] !== 'T') continue;
    if (bagchalNeighbors(i).some((n) => !board[n])) return true;
    if (bagchalJumps(i).some((j) => board[j.mid] === 'G' && !board[j.to])) return true;
  }
  return false;
}
function initBagchal(gId, tId) {
  const board = Array(25).fill(null);
  board[0] = 'T'; board[4] = 'T'; board[20] = 'T'; board[24] = 'T';
  return { board, goatsLeft: 20, captured: 0, turn: 'G', winner: null, gId, tId };
}

function checkTttWinner(b) {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const [a, c, d] of lines) if (b[a] && b[a] === b[c] && b[a] === b[d]) return { winner: b[a], line: [a, c, d] };
  if (b.every(Boolean)) return { winner: 'draw', line: [] };
  return null;
}

const IDLE_TTL_MS = 2 * 60 * 60 * 1000; // Keep hibernated room for 2h, then auto-wipe storage
const SOLO_LAUNCHABLE_GAMES = new Set([
  'tankwar', 'kartrace', 'rash', 'arena', 'typing',
  'nblitz', 'trivia', 'reaction', 'highlow', 'stroop',
  'targets', 'mduel', 'deeptalk', 'dice3d', 'wheel3d',
]);

export class GameRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.sessions = new Map();
    this.players = new Map();
    this.bags = new Map();
    this.hostId = null;
    this.game = 'lobby';
    this.pendingGame = null;
    this.chat = [];
    this.gameState = {};
    this.timers = [];
    this.lastImpostorIds = [];
    this._loaded = false;
    this._saveTimer = null;
  }

  async ensureLoaded() {
    if (this._loaded) return;
    this._loaded = true;
    try {
      const snap = await this.state.storage.get('room');
      if (!snap || typeof snap !== 'object') return;
      this.hostId = snap.hostId || null;
      this.game = snap.game && VALID_GAMES.has(snap.game) ? snap.game : 'lobby';
      this.pendingGame = snap.pendingGame && VALID_GAMES.has(snap.pendingGame) ? snap.pendingGame : null;
      this.chat = Array.isArray(snap.chat) ? snap.chat.slice(-25) : [];
      this.gameState = snap.gameState && typeof snap.gameState === 'object' ? snap.gameState : {};
      this.lastImpostorIds = Array.isArray(snap.lastImpostorIds) ? snap.lastImpostorIds : [];
      this.players = new Map();
      const now = Date.now();
      for (const pl of Array.isArray(snap.players) ? snap.players : []) {
        if (!pl?.id) continue;
        this.players.set(pl.id, {
          ...pl,
          connected: false,
          inVoice: false,
          speaking: false,
          disconnectedAt: pl.disconnectedAt || now,
        });
      }
    } catch { /* ignore corrupted snapshot */ }
  }

  buildSnapshot() {
    const gs = { ...(this.gameState || {}) };
    // Keep snapshots compact (never bloat storage with huge stroke arrays)
    if (Array.isArray(gs.strokes) && gs.strokes.length > 200) {
      gs.strokes = gs.strokes.slice(-200);
    }
    const players = [...this.players.values()].slice(0, 40).map((p) => ({
      id: p.id, name: p.name, avatar: p.avatar, score: p.score || 0, wins: p.wins || 0,
      mood: p.mood || '', connected: Boolean(p.connected), lastSeen: p.lastSeen || 0,
      disconnectedAt: p.disconnectedAt || null,
    }));
    return {
      hostId: this.hostId,
      game: this.game,
      pendingGame: this.pendingGame,
      chat: this.chat.slice(-25),
      gameState: gs,
      players,
      lastImpostorIds: this.lastImpostorIds,
      updatedAt: Date.now(),
    };
  }

  scheduleSave() {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.saveNow();
    }, 1500);
  }

  async saveNow() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    try {
      if (this.players.size === 0 && this.game === 'lobby' && !this.pendingGame) {
        await this.state.storage.delete('room');
        return;
      }
      await this.state.storage.put('room', this.buildSnapshot());
    } catch { /* ignore storage errors */ }
  }

  async alarm() {
    await this.ensureLoaded();
    if (this.sessions.size > 0 || this.connectedPlayers().length > 0) return;
    this.clearTimers();
    this.players.clear();
    this.chat = [];
    this.game = 'lobby';
    this.pendingGame = null;
    this.gameState = {};
    this.hostId = null;
    try {
      await this.state.storage.delete('room');
    } catch { /* ignore */ }
  }

  /**
   * Anti-repeat shuffle bag: deals every item in `pool` once before reshuffling,
   * guaranteeing zero back-to-back repeats across consecutive rounds & replays.
   */
  drawUnique(key, pool) {
    if (!Array.isArray(pool) || pool.length === 0) return null;
    let bag = this.bags.get(key);
    if (!bag || bag.length === 0) {
      const last = this.bags.get(`${key}:last`);
      bag = shuffle(pool);
      if (bag.length > 1 && bag[bag.length - 1] === last) {
        [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      }
      this.bags.set(key, bag);
    }
    const item = bag.pop();
    this.bags.set(`${key}:last`, item);
    return item;
  }

  track(event, game = '', device = '') {
    try {
      if (!this.env?.METRICS) return;
      const id = this.env.METRICS.idFromName('global');
      const stub = this.env.METRICS.get(id);
      const p = stub.fetch('https://metrics/inc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, game, device }),
      });
      this.state.waitUntil?.(p);
    } catch { /* ignore */ }
  }

  clearTimers() {
    while (this.timers.length) clearTimeout(this.timers.pop());
  }

  connectedPlayers() {
    return [...this.players.values()].filter((p) => p.connected);
  }

  /**
   * Hard invariant: a room with >= 1 live WebSocket ALWAYS has a connected host.
   * Auto-promotes the next active player if the previous host left, went stale, or lost socket.
   */
  ensureHost() {
    const activeIds = new Set(this.sessions.values());
    const cur = this.hostId ? this.players.get(this.hostId) : null;
    if (cur && cur.connected && activeIds.has(this.hostId)) return this.hostId;
    const prevId = this.hostId;
    const next = [...this.players.values()].find((p) => p.connected && activeIds.has(p.id))
      || this.connectedPlayers()[0]
      || null;
    this.hostId = next?.id || null;
    if (this.hostId && this.hostId !== prevId && prevId) {
      this.addSystemMsg(`👑 ${next.avatar} ${next.name} is now the host!`);
    }
    return this.hostId;
  }

  /**
   * Watchdog invoked on heartbeats/messages so a dropped DO timer can never leave a game stuck at 0s.
   */
  checkExpiredTimers() {
    const now = Date.now();
    const gs = this.gameState;
    if (!gs) return;
    if (this.game === 'impostor') {
      if (gs.phase === 'answer' && gs.endsAt && now > gs.endsAt + 1200) {
        this.advanceImpostorTurn(true);
      } else if (gs.phase === 'voting' && gs.endsAt && now > gs.endsAt + 1200) {
        this.resolveImpostorRound(false);
      } else if (gs.phase === 'impostor_guess' && gs.endsAt && now > gs.endsAt + 1200) {
        this.finishImpostorGuess('');
      }
    } else if (this.game === 'draw') {
      if (gs.phase === 'choosing' && gs.endsAt && now > gs.endsAt + 1500 && gs.wordChoices?.length) {
        this.lockDrawWord(gs.wordChoices[0]);
      } else if (gs.phase === 'drawing' && gs.endsAt && now > gs.endsAt + 1500 && gs.word) {
        gs.lastWord = gs.word;
        gs.phase = 'reveal';
        this.broadcastState();
      }
    } else if (this.game === 'taboo') {
      if (gs.phase === 'playing' && gs.endsAt && now > gs.endsAt + 1500 && gs.word) {
        gs.lastWord = gs.word;
        gs.lastResult = "Time's up!";
        gs.phase = 'reveal';
        this.broadcastState();
      }
    } else if (this.game === 'bomb') {
      if (gs.phase === 'ticking' && gs.explodesAt && now > gs.explodesAt + 1500) {
        const hp = this.players.get(gs.holderId);
        gs.boomName = hp?.name || 'Someone';
        gs.phase = 'boom';
        for (const pl of this.connectedPlayers()) if (pl.id !== gs.holderId) pl.score += 30;
        this.broadcastState();
      }
    }
  }

  send(ws, obj) {
    try { ws.send(JSON.stringify(obj)); } catch { /* ignore */ }
  }

  broadcast(obj) {
    const raw = JSON.stringify(obj);
    for (const ws of this.sessions.keys()) {
      try { ws.send(raw); } catch { /* ignore */ }
    }
  }

  publicState() {
    this.ensureHost();
    const players = [...this.players.values()].map((p) => ({
      id: p.id, name: p.name, avatar: p.avatar, score: p.score, wins: p.wins, connected: p.connected,
      mood: p.mood || '',
      inVoice: Boolean(p.inVoice),
      muted: Boolean(p.muted),
      speaking: Boolean(p.speaking),
    }));
    const gs = { ...this.gameState };
    if (this.game === 'draw') {
      if (gs.phase === 'drawing' && gs.word) {
        const rev = new Set(gs.revealedIdxs || []);
        gs.wordHint = gs.word
          .split('')
          .map((ch, i) => (/[A-Za-z]/.test(ch) ? (rev.has(i) ? ch.toUpperCase() : '_') : ch))
          .join(' ')
          .trim();
        gs.wordLen = gs.word.length;
        delete gs.word;
      }
      delete gs.wordChoices;
    }
    if (this.game === 'taboo' && gs.phase === 'playing') {
      gs.wordLen = String(gs.word || '').length;
      delete gs.word;
      delete gs.banned;
    }
    if (this.game === 'trivia' && gs.phase === 'question') delete gs.correctIndex;
    if (this.game === 'rps' && gs.phase === 'picking') {
      gs.pickedIds = Object.keys(gs.picks || {});
      delete gs.picks;
    }
    if (this.game === 'impostor' && gs.phase !== 'reveal') {
      delete gs.impostorIds;
      delete gs.impostorId;
      delete gs.undercoverId;
      delete gs.undercoverWord;
      delete gs.secretPlace;
      delete gs.secretHint;
    }
    if (this.game === 'emoji' && gs.phase === 'guessing') {
      const rev = new Set(gs.revealedIdxs || []);
      gs.wordHint = String(gs.word || '')
        .split('')
        .map((ch, i) => (/[A-Za-z]/.test(ch) ? (rev.has(i) ? ch.toUpperCase() : '_') : ch))
        .join('');
      delete gs.word;
    }
    return { hostId: this.hostId, game: this.game, pendingGame: this.pendingGame || null, players, chat: this.chat.slice(-25), gameState: gs };
  }

  broadcastState() {
    const base = this.publicState();
    this.scheduleSave();
    for (const [ws, pid] of this.sessions.entries()) {
      const payload = { type: 'state', ...base };
      if (this.game === 'draw' && this.gameState.drawerId === pid) {
        if (this.gameState.phase === 'drawing' && this.gameState.word) payload.secretWord = this.gameState.word;
        if (this.gameState.phase === 'choosing' && this.gameState.wordChoices) payload.wordChoices = this.gameState.wordChoices;
      }
      if (this.game === 'emoji' && this.gameState.giverId === pid && this.gameState.word) {
        payload.secretWord = this.gameState.word;
      }
      if (this.game === 'taboo' && this.gameState.giverId === pid && this.gameState.phase === 'playing') {
        payload.tabooCard = { word: this.gameState.word, banned: this.gameState.banned, cat: this.gameState.cat };
      }
      if (this.game === 'impostor' && this.gameState.phase !== 'reveal') {
        const gs = this.gameState;
        const isImp = Array.isArray(gs.impostorIds)
          ? gs.impostorIds.includes(pid)
          : gs.impostorId === pid;
        const isUndercover = Boolean(gs.undercoverId && gs.undercoverId === pid);
        const showHint = gs.config?.hintMode === 'vague';
        if (isUndercover) {
          // Undercover deliberately looks like a normal word card — no label spoiler!
          payload.impostorRole = { isImpostor: false, disguised: true, place: gs.undercoverWord };
        } else if (isImp) {
          payload.impostorRole = { isImpostor: true, hint: showHint ? gs.secretHint : '' };
        } else {
          payload.impostorRole = { isImpostor: false, place: gs.secretPlace };
        }
      }
      this.send(ws, payload);
    }
  }

  addSystemMsg(text) {
    this.chat.push({ id: `${Date.now()}-${Math.random()}`, system: true, text, at: Date.now() });
    if (this.chat.length > 40) this.chat.shift();
  }

  startGame(game) {
    this.clearTimers();
    this.game = game;
    if (game !== 'lobby') this.track('game_play', game);
    const online = this.connectedPlayers();

    if (game === 'lobby') { this.gameState = {}; this.broadcastState(); return; }

    if (game === 'typing') {
      this.gameState = { text: this.drawUnique('typing', TYPING_PROMPTS), progress: {}, finishOrder: [], startedAt: Date.now() + 2500, round: (this.gameState.round || 0) + 1 };
      this.broadcastState();
      return;
    }

    if (game === 'arena') {
      const entities = {};
      online.forEach((p, i) => {
        entities[p.id] = {
          x: 80 + ((i * 110) % 480),
          y: 80 + ((Math.floor(i / 4) * 140) % 240),
          color: ARENA_COLORS[i % ARENA_COLORS.length],
          hp: 3, kills: 0, deadUntil: 0,
        };
      });
      this.gameState = { entities, roundEndsAt: Date.now() + 90000 };
      this.broadcastState();
      return;
    }

    if (game === 'tug') {
      const teams = {};
      shuffle(online).forEach((p, i) => { teams[p.id] = i % 2 === 0 ? 'red' : 'blue'; });
      this.gameState = { rope: 0, teams, winner: null, taps: {} };
      this.broadcastState();
      return;
    }

    if (game === 'impostor') {
      this.startImpostorMatch(this.gameState?.config || {});
      return;
    }

    if (game === 'bomb') {
      const holder = online.length ? randFrom(online).id : null;
      this.startBombRound(holder, 14000);
      return;
    }

    if (game === 'buzzer') {
      this.gameState = { prompt: randFrom(BUZZER_PROMPTS), buzzes: [], open: true, openedAt: Date.now() };
      this.broadcastState();
      return;
    }

    if (game === 'ttt') {
      this.gameState = { board: Array(9).fill(null), xId: online[0]?.id || null, oId: online[1]?.id || null, turn: 'X', winner: null, winLine: [] };
      this.broadcastState();
      return;
    }

    if (game === 'bagchal') {
      this.gameState = initBagchal(online[0]?.id || null, online[1]?.id || null);
      this.broadcastState();
      return;
    }

    if (game === 'emoji') {
      const giverId = online[0]?.id || null;
      this.gameState = { giverId, word: randFrom(EMOJI_PROMPTS), clues: [], guessedIds: [], phase: 'guessing', lastWord: '' };
      this.addSystemMsg(`${this.players.get(giverId)?.name || 'Player'} is sending Emoji clues!`);
      this.broadcastState();
      return;
    }

    if (game === 'highlow') {
      this.gameState = { card: makeDeckCard(), prevCard: null, bets: {}, streaks: {}, phase: 'betting', round: 1, lastNote: 'Pick Higher or Lower!' };
      this.broadcastState();
      return;
    }

    if (game === 'stroop') {
      this.gameState = { ...makeStroopRound(1), roundScores: {} };
      this.broadcastState();
      return;
    }

    if (game === 'targets') {
      this.spawnNextTarget({});
      return;
    }

    if (game === 'rash') {
      const racers = {};
      online.forEach((p, i) => {
        racers[p.id] = {
          dist: 0,
          lane: ((i % 5) - 2) * 0.36, // -0.72 .. +0.72 across road width
          speed: 0,
          hp: 100,
          kos: 0,
          stunUntil: 0,
          weapon: null, // 'chain' | 'bat' | 'crowbar'
          attack: null, // 'punch' | 'kick'
          attackUntil: 0,
          color: ARENA_COLORS[i % ARENA_COLORS.length],
        };
      });
      const theme = this.drawUnique('rash_theme', RASH_THEMES) || 'sunset';
      const trackLen = 3600 + Math.floor(Math.random() * 1300);
      this.gameState = {
        phase: 'racing',
        trackLen,
        theme,
        seed: Math.floor(Math.random() * 99999),
        racers,
        finishOrder: [],
        lastEvent: `RACE ON (${theme.toUpperCase()})! Punch & kick rivals to the finish!`,
        round: (this.gameState.round || 0) + 1,
      };
      this.addSystemMsg(`🏍️ Nitro Rash (${theme.toUpperCase()}) started! Punch & kick rivals!`);
      this.broadcastState();
      return;
    }

    if (game === 'tankwar') {
      const theme = this.drawUnique('tank_theme', TANK_THEMES) || 'canyon';
      const kills = {};
      online.forEach((p) => { kills[p.id] = 0; });
      this.gameState = {
        phase: 'playing',
        theme,
        seed: Math.floor(Math.random() * 999999),
        kills,
        round: (this.gameState.round || 0) + 1,
        endsAt: Date.now() + 120000,
        lastEvent: `⚔️ Tank War (${theme.toUpperCase()}) — Destroy rivals & AI tanks!`,
      };
      this.addSystemMsg(`🪖 Tank War 3D (${theme.toUpperCase()}) started!`);
      this.broadcastState();
      return;
    }

    if (game === 'kartrace') {
      const circuit = this.drawUnique('kart_circuit', KART_CIRCUITS) || 'kathmandu';
      const laps = Math.random() < 0.5 ? 2 : 3;
      this.gameState = {
        phase: 'racing',
        circuit,
        laps,
        seed: Math.floor(Math.random() * 999999),
        finishOrder: [],
        round: (this.gameState.round || 0) + 1,
        lastEvent: `🏎️ ${circuit.toUpperCase()} · ${laps} Laps!`,
      };
      this.addSystemMsg(`🏎️ Turbo Drift (${circuit.toUpperCase()}, ${laps} laps) started!`);
      this.broadcastState();
      return;
    }

    if (game === 'mduel') {
      this.gameState = { cards: makeMduelCards(), scores: {}, winnerName: '', round: 1 };
      this.broadcastState();
      return;
    }

    if (game === 'wyr') {
      const deck = shuffle(WYR_DECKS.couples);
      this.gameState = {
        mode: 'couples', idx: 0, phase: 'voting', votes: {}, matches: 0, played: 0,
        pair: deck[0], deck, total: deck.length,
      };
      this.addSystemMsg('💕 Would You Rather started!');
      this.broadcastState();
      return;
    }

    if (game === 'knowme') {
      const online = this.connectedPlayers();
      const subjectId = online[Math.floor(Math.random() * Math.max(1, online.length))]?.id || this.hostId;
      const deck = shuffle(KNOWME_PROMPTS);
      const p = deck[0];
      this.gameState = {
        idx: 0, phase: 'answering', subjectId, secretChoice: null, guesses: {},
        matches: 0, played: 0, q: p.q, opts: p.opts, deck, total: deck.length,
      };
      this.addSystemMsg('💘 Know Me Better started!');
      this.broadcastState();
      return;
    }

    if (game === 'wavelength') {
      const online = this.connectedPlayers();
      const clueGiverId = online[Math.floor(Math.random() * Math.max(1, online.length))]?.id || this.hostId;
      const spec = randFrom(WAVELENGTH_SPECTRUM);
      this.gameState = {
        phase: 'clue', clueGiverId, left: spec[0], right: spec[1],
        target: 10 + Math.floor(Math.random() * 81), clue: '', guess: 50,
        lastScore: 0, round: 1,
      };
      this.addSystemMsg('📡 Sync Wavelength started!');
      this.broadcastState();
      return;
    }

    if (game === 'hockey') {
      const online = this.connectedPlayers();
      const p1 = online[0]?.id || this.hostId;
      const p2 = online[1]?.id || null;
      this.gameState = {
        p1, p2, score1: 0, score2: 0, winnerName: '', round: 1,
      };
      this.addSystemMsg('🏒 Air Hockey 1v1! First to 5 goals!');
      this.broadcastState();
      return;
    }

    if (game === 'ttal') {
      const online = this.connectedPlayers();
      const authorId = online[Math.floor(Math.random() * Math.max(1, online.length))]?.id || this.hostId;
      this.gameState = {
        phase: 'writing', authorId, statements: [], lieIdx: -1, votes: {}, round: 1,
      };
      this.addSystemMsg('🤥 Two Truths & a Lie started!');
      this.broadcastState();
      return;
    }

    if (game === 'checkers') {
      const online = this.connectedPlayers();
      this.gameState = initCheckers(online[0]?.id || this.hostId, online[1]?.id || null);
      this.addSystemMsg('♟️ Checkers 1v1 started! Red moves first.');
      this.broadcastState();
      return;
    }

    if (game === 'whois') {
      const deck = shuffle(WHOIS_PROMPTS);
      this.gameState = {
        idx: 0, deck, prompt: deck[0], total: deck.length,
        phase: 'voting', votes: {}, matches: 0, played: 0,
      };
      this.addSystemMsg('👉 Who Is More? started! Point secretly!');
      this.broadcastState();
      return;
    }

    if (game === 'finish') {
      const deck = shuffle(FINISH_PROMPTS);
      this.gameState = {
        idx: 0, deck, prompt: deck[0], total: deck.length,
        phase: 'writing', answers: {}, round: 1,
      };
      this.addSystemMsg('💬 Finish My Sentence started!');
      this.broadcastState();
      return;
    }

    if (game === 'dots') {
      const online = this.connectedPlayers();
      const p1 = online[0]?.id || this.hostId;
      const p2 = online[1]?.id || null;
      // 3x3 boxes => 12 horizontal edges (4 rows x 3 cols) + 12 vertical edges (3 rows x 4 cols)
      this.gameState = {
        p1, p2, turn: p1,
        h: Array(12).fill(null),
        v: Array(12).fill(null),
        boxes: Array(9).fill(null),
        winnerName: '',
      };
      this.addSystemMsg('✏️ Dots & Boxes started!');
      this.broadcastState();
      return;
    }

    if (game === 'taboo') {
      const giverId = online[0]?.id || this.hostId;
      this.startTabooRound(giverId, 1);
      return;
    }

    if (game === 'likely') {
      const deck = shuffle(LIKELY_PROMPTS);
      const first = this.drawUnique('likely', LIKELY_PROMPTS) || deck[0];
      const ordered = [first, ...deck.filter((x) => x !== first)];
      this.gameState = {
        idx: 0, phase: 'voting', votes: {},
        prompt: ordered[0], deck: ordered, total: ordered.length,
      };
      this.addSystemMsg('👀 Most Likely To started!');
      this.broadcastState();
      return;
    }

    if (game === 'truthdare') {
      const deckT = shuffle(TRUTH_DECK.couples);
      const deckD = shuffle(DARE_DECK.couples);
      this.gameState = {
        mode: 'couples', phase: 'pick', turnId: online[0]?.id || this.hostId,
        choice: null, prompt: '', doneCount: 0, chickenCount: 0,
        truthIdx: 0, dareIdx: 0, deckT, deckD, customQueue: [],
        lastAction: '',
      };
      this.addSystemMsg('🎲 Truth or Dare started! Spin or pick a card!');
      this.broadcastState();
      return;
    }

    if (game === 'deeptalk') {
      const deck = shuffle(DEEP_TALKS.romantic);
      this.gameState = {
        category: 'romantic', idx: 0, deck, prompt: deck[0], total: deck.length,
        turnId: online[0]?.id || this.hostId, flipped: false,
      };
      this.addSystemMsg('🌙 Deep Talks started! Open your hearts.');
      this.broadcastState();
      return;
    }

    if (game === 'never') {
      const deck = shuffle(NEVER_DECK.couples);
      const lives = {};
      online.forEach((p) => { lives[p.id] = 5; });
      this.gameState = {
        mode: 'couples', idx: 0, deck, prompt: deck[0], total: deck.length,
        phase: 'voting', votes: {}, lives,
      };
      this.addSystemMsg('✋ Never Have I Ever started! 5 fingers up!');
      this.broadcastState();
      return;
    }

    if (game === 'lovematch') {
      const deck = shuffle(LOVEMATCH_DECK).slice(0, 10);
      this.gameState = {
        idx: 0, deck, total: deck.length, phase: 'playing',
        answers: {}, history: [], matches: 0, round: 1,
      };
      this.addSystemMsg('💗 Love Match 3D started! Answer 10 quick picks!');
      this.broadcastState();
      return;
    }

    if (game === 'dice3d') {
      this.gameState = {
        mode: 'date', // 'date' | 'duel'
        rollSeq: 0,
        dice: [1, 4, 2],
        dateResult: null,
        duelRolls: {},
        roundWinner: '',
        rollerName: '',
      };
      this.addSystemMsg('🎲 3D Date & Duel Dice ready! Roll the dice!');
      this.broadcastState();
      return;
    }

    if (game === 'wheel3d') {
      const items = online.length >= 2
        ? online.map((p) => `${p.avatar} ${p.name}`)
        : ['Partner 1', 'Partner 2', 'Truth', 'Dare', 'Hug', 'Chai'];
      this.gameState = {
        mode: 'players',
        items,
        spinSeq: 0,
        angle: 0,
        targetIdx: 0,
        winnerText: '',
        spinnerName: '',
      };
      this.addSystemMsg('🎡 3D Spin Wheel ready! Spin for fate!');
      this.broadcastState();
      return;
    }

    if (game === 'nblitz') {
      const grid = shuffle(Array.from({ length: 16 }, (_, i) => i + 1));
      this.gameState = {
        grid, progress: {}, finishTimes: {}, startedAt: Date.now(), round: 1,
      };
      this.addSystemMsg('⚡ Number Blitz! Tap 1 → 16 fastest!');
      this.broadcastState();
      return;
    }

    if (game === 'reaction') { this.startReactionRound(1); return; }

    if (game === 'rps') {
      const isDouble = Math.random() < 0.25;
      this.gameState = { phase: 'picking', round: 1, picks: {}, lastResult: '', doubleStakes: isDouble, streaks: {} };
      this.broadcastState();
      return;
    }

    if (game === 'trivia') {
      const deck = Array.from({ length: 8 }, () => this.drawUnique('trivia', TRIVIA_BANK)).filter(Boolean);
      const isDouble = Math.random() < 0.25;
      this.gameState = { deck, idx: 0, phase: 'question', answers: {}, q: deck[0].q, opts: deck[0].opts, correctIndex: deck[0].a, qNum: 1, totalQ: deck.length, askedAt: Date.now(), doublePts: isDouble };
      this.broadcastState();
      return;
    }

    if (game === 'draw') {
      const drawerId = online[0]?.id || null;
      this.startDrawRound(drawerId);
      return;
    }
  }

  startImpostorMatch(rawCfg = {}) {
    this.clearTimers();
    const online = this.connectedPlayers();
    const maxImpAllowed = online.length >= 5 ? 2 : 1;
    const mode = ['classic', 'undercover', 'chaos'].includes(rawCfg.mode) ? rawCfg.mode : 'classic';
    const effectiveMode = mode === 'chaos' && online.length < 4 ? 'undercover' : mode;
    const config = {
      mode: effectiveMode,
      impostorCount: effectiveMode === 'undercover' ? 1 : Math.max(1, Math.min(maxImpAllowed, Number(rawCfg.impostorCount) || 1)),
      maxRounds: [2, 3, 4].includes(Number(rawCfg.maxRounds)) ? Number(rawCfg.maxRounds) : 3,
      hintMode: rawCfg.hintMode === 'vague' ? 'vague' : 'off',
      tieRule: rawCfg.tieRule === 'random' ? 'random' : 'skip',
      answerSec: [10, 15, 20, 30].includes(Number(rawCfg.answerSec)) ? Number(rawCfg.answerSec) : 15,
      voteSec: [15, 20, 30].includes(Number(rawCfg.voteSec)) ? Number(rawCfg.voteSec) : 20,
      lastChance: rawCfg.lastChance !== false,
      category: String(rawCfg.category || 'all'),
    };

    const customRaw = String(rawCfg.customWord || '').trim().slice(0, 60);
    let secretPlace = '';
    let secretHint = 'Custom';
    let undercoverWord = '';

    if (effectiveMode === 'undercover' || effectiveMode === 'chaos') {
      if (customRaw && customRaw.includes('/')) {
        const [a, b] = customRaw.split('/').map((s) => s.trim());
        secretPlace = a || 'Coffee';
        undercoverWord = b || 'Tea';
      } else {
        const pair = this.drawUnique('undercover_pairs', UNDERCOVER_PAIRS) || UNDERCOVER_PAIRS[0];
        const flip = Math.random() < 0.5;
        secretPlace = flip ? pair[0] : pair[1];
        undercoverWord = flip ? pair[1] : pair[0];
        secretHint = 'Twin Word';
      }
    } else if (customRaw) {
      secretPlace = customRaw;
      secretHint = 'Custom';
    } else {
      const catPool = config.category && config.category !== 'all'
        ? IMPOSTOR_PLACES.filter((x) => x.hint === config.category)
        : IMPOSTOR_PLACES;
      const poolPlaces = catPool.length >= 4 ? catPool : IMPOSTOR_PLACES;
      const pick = this.drawUnique(`impostor_places:${config.category}`, poolPlaces) || randFrom(poolPlaces);
      secretPlace = pick.place;
      secretHint = pick.hint;
    }

    // Avoid picking the exact same special role player back-to-back
    const pool = shuffle(online.map((p) => p.id));
    const freshPool = pool.filter((id) => !this.lastImpostorIds.includes(id));
    const orderedPool = [...freshPool, ...pool.filter((id) => this.lastImpostorIds.includes(id))];

    let impostorIds = [];
    let undercoverId = null;
    if (effectiveMode === 'undercover') {
      undercoverId = orderedPool[0] || null;
      impostorIds = undercoverId ? [undercoverId] : [];
    } else if (effectiveMode === 'chaos') {
      impostorIds = orderedPool.slice(0, 1);
      undercoverId = orderedPool[1] || null;
      if (undercoverId) impostorIds.push(undercoverId);
    } else {
      impostorIds = orderedPool.slice(0, Math.min(config.impostorCount, Math.max(1, online.length)));
    }
    this.lastImpostorIds = impostorIds;

    this.gameState = {
      phase: 'answer',
      round: 1,
      config,
      aliveIds: online.map((p) => p.id),
      eliminatedIds: [],
      impostorIds,
      impostorId: impostorIds[0] || null,
      undercoverId,
      secretPlace,
      secretHint,
      undercoverWord,
      turnOrder: [],
      turnIdx: 0,
      currentTurnId: null,
      clues: {},
      votes: {},
      voteOrder: shuffle(online.map((p) => p.id)),
      history: [],
      lastRound: null,
      winner: null,
      endsAt: null,
    };
    const modeLabel = effectiveMode === 'undercover' ? 'UNDERCOVER' : effectiveMode === 'chaos' ? 'CHAOS' : 'CLASSIC';
    this.addSystemMsg(`🕵️ ${modeLabel} Impostor started! R1/${config.maxRounds} · ${config.answerSec}s each`);
    this.startImpostorAnswerPhase();
  }

  startImpostorAnswerPhase() {
    this.clearTimers();
    const gs = this.gameState;
    const aliveOnline = (gs.aliveIds || []).filter((id) => this.players.get(id)?.connected);
    gs.phase = 'answer';
    gs.votes = {};
    gs.clues = {};
    gs.turnOrder = shuffle(aliveOnline);
    gs.turnIdx = 0;
    gs.voteOrder = shuffle(aliveOnline);
    this.startImpostorTurn();
  }

  startImpostorTurn() {
    this.clearTimers();
    const gs = this.gameState;
    // Skip any players who disconnected or were eliminated mid-round
    while (gs.turnIdx < (gs.turnOrder || []).length) {
      const cand = gs.turnOrder[gs.turnIdx];
      if ((gs.aliveIds || []).includes(cand) && this.players.get(cand)?.connected) break;
      gs.turnIdx += 1;
    }
    if (gs.turnIdx >= (gs.turnOrder || []).length) {
      this.startImpostorVotingPhase();
      return;
    }
    const sec = gs.config?.answerSec || 15;
    const turnId = gs.turnOrder[gs.turnIdx];
    const roundNow = gs.round;
    const idxNow = gs.turnIdx;
    gs.currentTurnId = turnId;
    gs.endsAt = Date.now() + sec * 1000;
    const tp = this.players.get(turnId);
    this.addSystemMsg(`🗣️ ${tp?.avatar || ''} ${tp?.name || 'Player'}'s turn to give a clue (${sec}s)!`);
    this.broadcastState();
    this.timers.push(setTimeout(() => {
      if (this.game === 'impostor' && this.gameState.phase === 'answer' && this.gameState.round === roundNow && this.gameState.turnIdx === idxNow) {
        this.advanceImpostorTurn(true);
      }
    }, sec * 1000));
  }

  advanceImpostorTurn(timedOut = false) {
    this.clearTimers();
    const gs = this.gameState;
    if (this.game !== 'impostor' || gs.phase !== 'answer') return;
    if (timedOut && gs.currentTurnId && !gs.clues[gs.currentTurnId]) {
      gs.clues[gs.currentTurnId] = '⏱️ (passed)';
    }
    gs.turnIdx = (gs.turnIdx || 0) + 1;
    this.startImpostorTurn();
  }

  startImpostorVotingPhase() {
    this.clearTimers();
    const gs = this.gameState;
    const sec = gs.config?.voteSec || 20;
    gs.phase = 'voting';
    gs.votes = {};
    gs.voteOrder = shuffle((gs.aliveIds || []).filter((id) => this.players.get(id)?.connected));
    gs.endsAt = Date.now() + sec * 1000;
    const roundNow = gs.round;
    this.addSystemMsg(`🗳️ Time's up! ${sec}s to vote out the Impostor!`);
    this.broadcastState();
    this.timers.push(setTimeout(() => {
      if (this.game === 'impostor' && this.gameState.phase === 'voting' && this.gameState.round === roundNow) {
        this.resolveImpostorRound(false);
      }
    }, sec * 1000));
  }

  resolveImpostorRound(force = false) {
    this.clearTimers();
    const gs = this.gameState;
    if (this.game !== 'impostor' || (gs.phase !== 'voting' && gs.phase !== 'answer')) return;
    const aliveOnline = (gs.aliveIds || []).filter((id) => this.players.get(id)?.connected);
    const counts = {};
    let skips = 0;
    for (const [voter, target] of Object.entries(gs.votes || {})) {
      if (!aliveOnline.includes(voter)) continue;
      if (!target || target === 'skip') skips += 1;
      else counts[target] = (counts[target] || 0) + 1;
    }

    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    let ejectedId = null;
    let outcome = 'skip'; // 'ejected' | 'tie' | 'skip'

    if (sorted.length > 0 && sorted[0][1] > skips) {
      const topVotes = sorted[0][1];
      const tied = sorted.filter(([, c]) => c === topVotes).map(([id]) => id);
      if (tied.length === 1) {
        ejectedId = tied[0];
        outcome = 'ejected';
      } else if (gs.config?.tieRule === 'random') {
        ejectedId = randFrom(tied);
        outcome = 'ejected';
      } else {
        outcome = 'tie';
      }
    } else if (force && sorted.length > 0) {
      ejectedId = sorted[0][0];
      outcome = 'ejected';
    }

    let ejectedRole = '';
    let ejectedName = '';
    if (ejectedId) {
      gs.aliveIds = (gs.aliveIds || []).filter((id) => id !== ejectedId);
      if (!gs.eliminatedIds.includes(ejectedId)) gs.eliminatedIds.push(ejectedId);
      ejectedRole = (gs.impostorIds || []).includes(ejectedId) ? 'impostor' : 'crew';
      ejectedName = this.players.get(ejectedId)?.name || 'Player';
    }

    const summary = {
      round: gs.round,
      counts,
      skips,
      outcome,
      ejectedId,
      ejectedName,
      ejectedRole,
    };
    gs.lastRound = summary;
    gs.history.push(summary);

    // Win condition checks!
    const aliveImps = (gs.aliveIds || []).filter((id) => (gs.impostorIds || []).includes(id) && this.players.get(id)?.connected);
    const aliveCrew = (gs.aliveIds || []).filter((id) => !(gs.impostorIds || []).includes(id) && this.players.get(id)?.connected);

    if (aliveImps.length === 0) {
      // Imposter.app signature twist: caught Impostor gets 1 dramatic Last-Chance Guess (15s) to steal the win!
      if (gs.config?.lastChance !== false && ejectedId && (gs.impostorIds || []).includes(ejectedId)) {
        gs.phase = 'impostor_guess';
        gs.caughtImpId = ejectedId;
        gs.endsAt = Date.now() + 15000;
        this.addSystemMsg(`🎯 ${ejectedName} was caught! 15s LAST-CHANCE GUESS to steal the win!`);
        const roundNow = gs.round;
        this.timers.push(setTimeout(() => {
          if (this.game === 'impostor' && this.gameState.phase === 'impostor_guess' && this.gameState.round === roundNow) {
            this.finishImpostorGuess('');
          }
        }, 15000));
        this.broadcastState();
        return;
      }
      gs.winner = 'crew';
      gs.phase = 'reveal';
      for (const pl of this.players.values()) {
        if (!(gs.impostorIds || []).includes(pl.id) && pl.connected) {
          pl.score += 80;
          pl.wins += 1;
        }
      }
      this.addSystemMsg(`🎉 CREW WINS! All impostors caught in Round ${gs.round}!`);
    } else if (aliveImps.length >= aliveCrew.length || gs.round >= (gs.config?.maxRounds || 3)) {
      gs.winner = 'impostor';
      gs.phase = 'reveal';
      for (const iid of (gs.impostorIds || [])) {
        const imp = this.players.get(iid);
        if (imp) { imp.score += 120; imp.wins += 1; }
      }
      this.addSystemMsg(`😈 IMPOSTOR${(gs.impostorIds || []).length > 1 ? 'S' : ''} WIN! Survived ${gs.round} round(s)!`);
    } else {
      gs.phase = 'round_result';
      this.addSystemMsg(
        ejectedId
          ? `Round ${gs.round}: ${ejectedName} was ejected (${ejectedRole.toUpperCase()})!`
          : `Round ${gs.round}: ${outcome === 'tie' ? 'Vote tied' : 'Skipped'} — nobody ejected!`
      );
    }
    this.broadcastState();
  }

  finishImpostorGuess(rawGuess = '') {
    this.clearTimers();
    const gs = this.gameState;
    if (this.game !== 'impostor' || gs.phase !== 'impostor_guess') return;
    const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const guess = String(rawGuess || '').trim().slice(0, 40);
    const stole = Boolean(guess) && clean(guess) === clean(gs.secretPlace);
    gs.impostorFinalGuess = guess || '(no guess)';
    if (stole) {
      gs.winner = 'impostor';
      for (const iid of (gs.impostorIds || [])) {
        const imp = this.players.get(iid);
        if (imp) { imp.score += 140; imp.wins += 1; }
      }
      this.addSystemMsg(`😱 IMPOSTOR STOLE THE WIN! Guessed "${gs.secretPlace}" correctly!`);
    } else {
      gs.winner = 'crew';
      for (const pl of this.players.values()) {
        if (!(gs.impostorIds || []).includes(pl.id) && pl.connected) {
          pl.score += 80;
          pl.wins += 1;
        }
      }
      this.addSystemMsg(`🎉 CREW WINS! "${guess || '—'}" was wrong — it was "${gs.secretPlace}"!`);
    }
    gs.phase = 'reveal';
    this.broadcastState();
  }

  disconnectPlayer(pid, reason = 'left') {
    const p = this.players.get(pid);
    if (!p) return;
    p.connected = false;
    p.disconnectedAt = Date.now();
    const wasInVoice = p.inVoice;
    p.inVoice = false;
    p.speaking = false;
    if (wasInVoice) this.broadcast({ type: 'voice_leave', pid });
    // Close any lingering sockets belonging to this player
    for (const [s, spid] of [...this.sessions.entries()]) {
      if (spid === pid) {
        this.sessions.delete(s);
        try { s.close(); } catch { /* ignore */ }
      }
    }
    const remaining = this.connectedPlayers();
    if (this.hostId === pid) {
      this.hostId = remaining[0]?.id || null;
      if (this.hostId) {
        const nh = this.players.get(this.hostId);
        this.addSystemMsg(`👑 ${nh?.avatar || ''} ${nh?.name || 'Player'} is now the host!`);
      }
    }
    if (reason === 'stale') this.addSystemMsg(`⚠️ ${p.name} lost connection.`);
    if (reason === 'kicked') {
      this.addSystemMsg(`🚪 ${p.name} was removed by host.`);
      this.players.delete(pid);
    }

    // Reassign active turn/seat owners automatically so rooms never stall
    if (this.game === 'emoji' && this.gameState.giverId === pid && this.gameState.phase === 'guessing' && remaining.length) {
      this.gameState.giverId = remaining[0].id;
      this.addSystemMsg(`${remaining[0].name} took over Emoji clues!`);
    }
    if (this.game === 'draw' && this.gameState.drawerId === pid && (this.gameState.phase === 'drawing' || this.gameState.phase === 'choosing') && remaining.length) {
      this.gameState.drawerId = remaining[0].id;
      this.addSystemMsg(`${remaining[0].name} took over drawing!`);
    }
    if (this.game === 'wavelength' && this.gameState.clueGiverId === pid && this.gameState.phase === 'clue' && remaining.length) {
      this.gameState.clueGiverId = remaining[0].id;
      this.addSystemMsg(`${remaining[0].name} took over Wavelength clue!`);
    }
    if (this.game === 'knowme' && this.gameState.subjectId === pid && this.gameState.phase === 'answering' && remaining.length) {
      this.gameState.subjectId = remaining[0].id;
      this.addSystemMsg(`${remaining[0].name} is now in the hot seat!`);
    }
    if (this.game === 'ttal' && this.gameState.authorId === pid && this.gameState.phase === 'writing' && remaining.length) {
      this.gameState.authorId = remaining[0].id;
      this.addSystemMsg(`${remaining[0].name} took over Two Truths & a Lie!`);
    }
    if (this.game === 'truthdare' && this.gameState.turnId === pid && remaining.length) {
      this.gameState.turnId = remaining[0].id;
      this.addSystemMsg(`${remaining[0].name} took over Truth or Dare!`);
    }
    if (this.game === 'taboo' && this.gameState.giverId === pid && this.gameState.phase === 'playing' && remaining.length) {
      this.gameState.giverId = remaining[0].id;
      this.addSystemMsg(`${remaining[0].name} took over Taboo card!`);
    }
    if (this.game === 'impostor' && this.gameState.phase === 'answer' && this.gameState.currentTurnId === pid && remaining.length) {
      this.advanceImpostorTurn(true);
    }
    if (['hockey', 'checkers', 'dots'].includes(this.game) && remaining.length) {
      if (this.gameState.p1 === pid) {
        this.gameState.p1 = remaining[0].id;
        if (this.gameState.p2 === remaining[0].id) this.gameState.p2 = remaining[1]?.id || null;
        if (this.game === 'dots' && this.gameState.turn === pid) this.gameState.turn = this.gameState.p1;
        this.addSystemMsg(`${remaining[0].name} took over Player 1!`);
      } else if (this.gameState.p2 === pid) {
        this.gameState.p2 = remaining.find((r) => r.id !== this.gameState.p1)?.id || null;
        if (this.game === 'dots' && this.gameState.turn === pid) this.gameState.turn = this.gameState.p1;
      }
    }

    // If room is now empty, pause all timers, save snapshot so nothing is lost on refresh, and schedule idle cleanup.
    if (remaining.length === 0) {
      this.clearTimers();
      this.state.waitUntil?.(this.saveNow());
      this.state.waitUntil?.(this.state.storage.setAlarm?.(Date.now() + IDLE_TTL_MS));
      return;
    }

    // Re-check stalled voting games so dropping ghosts never freeze a round!
    this.recheckRoundCompletion();
    this.broadcastState();
  }

  recheckRoundCompletion() {
    const gs = this.gameState;
    const online = this.connectedPlayers();
    if (!online.length) return;
    if (this.game === 'impostor' && gs.phase === 'voting') {
      const aliveOnline = (gs.aliveIds || []).filter((id) => this.players.get(id)?.connected);
      const voted = Object.keys(gs.votes || {}).filter((id) => aliveOnline.includes(id));
      if (aliveOnline.length > 0 && voted.length >= aliveOnline.length) {
        this.resolveImpostorRound(false);
      }
    } else if (this.game === 'wyr' && gs.phase === 'voting') {
      const voted = Object.keys(gs.votes || {}).filter((id) => this.players.get(id)?.connected);
      if (voted.length >= online.length && voted.length > 0) {
        gs.phase = 'reveal';
        gs.played += 1;
        const vals = voted.map((id) => gs.votes[id]);
        if (vals.length >= 2 && vals.every((v) => v === vals[0])) gs.matches += 1;
      }
    } else if (this.game === 'whois' && gs.phase === 'voting') {
      const voted = Object.keys(gs.votes || {}).filter((id) => this.players.get(id)?.connected);
      if (voted.length >= online.length && voted.length > 0) {
        gs.phase = 'reveal';
        gs.played += 1;
      }
    } else if (this.game === 'likely' && gs.phase === 'voting') {
      const voted = Object.keys(gs.votes || {}).filter((id) => this.players.get(id)?.connected);
      if (voted.length >= online.length && voted.length > 0) gs.phase = 'reveal';
    } else if (this.game === 'never' && gs.phase === 'voting') {
      const voted = Object.keys(gs.votes || {}).filter((id) => this.players.get(id)?.connected);
      if (voted.length >= online.length && voted.length > 0) gs.phase = 'reveal';
    } else if (this.game === 'finish' && gs.phase === 'writing') {
      const done = Object.keys(gs.answers || {}).filter((id) => this.players.get(id)?.connected);
      if (done.length >= online.length && done.length > 0) gs.phase = 'reveal';
    }
  }

  pruneStalePlayers() {
    const now = Date.now();
    const staleIds = [];
    for (const [id, pl] of this.players.entries()) {
      if (pl.connected && pl.lastSeen && now - pl.lastSeen > 32000) {
        staleIds.push(id);
      } else if (!pl.connected && pl.disconnectedAt && now - pl.disconnectedAt > 120000) {
        this.players.delete(id);
      }
    }
    for (const sid of staleIds) this.disconnectPlayer(sid, 'stale');
  }

  startTabooRound(giverId, round = 1) {
    this.clearTimers();
    const card = this.drawUnique('taboo', TABOO_CARDS) || TABOO_CARDS[0];
    this.gameState = {
      giverId, word: card.word, banned: card.banned, cat: card.cat,
      phase: 'playing', round, endsAt: Date.now() + 60000,
      lastWord: '', lastResult: '', guessedBy: '', skipped: 0, buzzedBy: '',
    };
    this.addSystemMsg(`🚨 ${this.players.get(giverId)?.name || 'Player'} is describing a Taboo card!`);
    this.broadcastState();
    this.timers.push(setTimeout(() => {
      if (this.game === 'taboo' && this.gameState.phase === 'playing' && this.gameState.round === round) {
        this.gameState.lastWord = this.gameState.word;
        this.gameState.lastResult = "Time's up!";
        this.gameState.phase = 'reveal';
        this.broadcastState();
      }
    }, 60000));
  }

  startDrawRound(drawerId) {
    this.clearTimers();
    const choices = [
      this.drawUnique('draw', DRAW_WORDS),
      this.drawUnique('draw', DRAW_WORDS),
      this.drawUnique('draw', DRAW_WORDS),
    ].filter(Boolean);
    const uniqueChoices = [...new Set(choices)];
    while (uniqueChoices.length < 3) uniqueChoices.push(randFrom(DRAW_WORDS));
    const round = (this.gameState.round || 0) + 1;
    this.gameState = {
      drawerId, word: '', wordChoices: uniqueChoices, strokes: [], guessedIds: [], revealedIdxs: [],
      phase: 'choosing', round, endsAt: Date.now() + 12000, lastWord: '',
    };
    this.addSystemMsg(`🎨 ${this.players.get(drawerId)?.name || 'Player'} is picking a word…`);
    this.broadcastState();
    this.timers.push(setTimeout(() => {
      if (this.game === 'draw' && this.gameState.phase === 'choosing' && this.gameState.round === round) {
        this.lockDrawWord(uniqueChoices[0]);
      }
    }, 12000));
  }

  lockDrawWord(word) {
    this.clearTimers();
    const gs = this.gameState;
    gs.word = word;
    gs.wordChoices = [];
    gs.strokes = [];
    gs.guessedIds = [];
    gs.revealedIdxs = [];
    gs.phase = 'drawing';
    gs.endsAt = Date.now() + 75000;
    this.broadcastState();
    const revealOneLetter = () => {
      if (this.game !== 'draw' || this.gameState.phase !== 'drawing' || this.gameState.word !== word) return;
      const rev = this.gameState.revealedIdxs || [];
      const candidates = [];
      for (let i = 0; i < word.length; i++) {
        if (/[A-Za-z]/.test(word[i]) && !rev.includes(i)) candidates.push(i);
      }
      if (candidates.length > 1) {
        rev.push(randFrom(candidates));
        this.gameState.revealedIdxs = rev;
        this.broadcastState();
      }
    };
    this.timers.push(setTimeout(revealOneLetter, 28000));
    this.timers.push(setTimeout(revealOneLetter, 52000));
    this.timers.push(setTimeout(() => {
      if (this.game === 'draw' && this.gameState.phase === 'drawing' && this.gameState.word === word) {
        this.gameState.lastWord = this.gameState.word;
        this.gameState.phase = 'reveal';
        this.broadcastState();
      }
    }, 75000));
  }

  spawnNextTarget(scores, lastHit = '') {
    this.clearTimers();
    const next = makeTarget(scores);
    next.lastHit = lastHit;
    this.gameState = next;
    this.broadcastState();
    // Auto-expire bomb decoys so the room never stalls waiting for a misclick!
    if (next.kind === 'bomb') {
      const bombId = next.id;
      this.timers.push(setTimeout(() => {
        if (this.game === 'targets' && this.gameState.id === bombId && !this.gameState.winnerName) {
          this.spawnNextTarget(this.gameState.scores, 'Bomb expired!');
        }
      }, 1900));
    }
  }

  resolveHighLowFlip() {
    const gs = this.gameState;
    if (!Object.keys(gs.bets || {}).length) return;
    const nextCard = makeDeckCard();
    const prev = gs.card;
    const diff = nextCard.val - prev.val;
    const winners = [];
    for (const [id, b] of Object.entries(gs.bets)) {
      const win = diff === 0 || (diff > 0 && b === 'higher') || (diff < 0 && b === 'lower');
      if (win) {
        gs.streaks[id] = (gs.streaks[id] || 0) + 1;
        const pl = this.players.get(id);
        if (pl) { pl.score += 15 + Math.min(20, gs.streaks[id] * 5); winners.push(pl.name); }
      } else {
        gs.streaks[id] = 0;
      }
    }
    gs.prevCard = prev;
    gs.card = nextCard;
    gs.bets = {};
    gs.round += 1;
    gs.lastNote = diff === 0 ? `Tie (${nextCard.label})! Everyone keeps streak.` : `${prev.label} → ${nextCard.label} (${diff > 0 ? 'HIGHER' : 'LOWER'}) · ${winners.length ? `${winners.join(', ')} ✓` : 'Nobody got it!'}`;
  }

  startBombRound(holderId, durationMs = 13000) {
    this.clearTimers();
    const r = Math.random();
    let kind = 'MATH';
    let question = '';
    let opts = [];
    let ans = '';
    if (r < 0.34) {
      const op = Math.random();
      if (op < 0.55) {
        const a = 3 + Math.floor(Math.random() * 19);
        const b = 3 + Math.floor(Math.random() * 19);
        ans = String(a + b);
        question = `${a} + ${b} = ?`;
        opts = shuffle([ans, String(a + b + 2), String(a + b - 1), String(a + b + 4)]);
      } else if (op < 0.8) {
        const a = 15 + Math.floor(Math.random() * 25);
        const b = 3 + Math.floor(Math.random() * 13);
        ans = String(a - b);
        question = `${a} − ${b} = ?`;
        opts = shuffle([ans, String(a - b + 2), String(a - b - 2), String(a - b + 3)]);
      } else {
        const a = 3 + Math.floor(Math.random() * 8);
        const b = 3 + Math.floor(Math.random() * 8);
        ans = String(a * b);
        question = `${a} × ${b} = ?`;
        opts = shuffle([ans, String(a * b + a), String(a * b - b), String(a * b + 3)]);
      }
    } else if (r < 0.56) {
      kind = 'SCRAMBLE';
      const sc = this.drawUnique('bomb_sc', BOMB_SCRAMBLES) || BOMB_SCRAMBLES[0];
      question = sc.q; opts = shuffle(sc.opts); ans = sc.ans;
    } else if (r < 0.78) {
      kind = 'ODD ONE';
      const od = this.drawUnique('bomb_od', BOMB_ODD) || BOMB_ODD[0];
      question = od.q; opts = shuffle(od.opts); ans = od.ans;
    } else {
      kind = 'TRIVIA';
      const tr = this.drawUnique('bomb_tr', BOMB_TRIVIA) || BOMB_TRIVIA[0];
      question = tr.q; opts = shuffle(tr.opts); ans = tr.ans;
    }
    this.gameState = {
      phase: 'ticking', kind, holderId, question, opts, answer: ans,
      explodesAt: Date.now() + durationMs, boomName: '',
    };
    this.broadcastState();
    this.timers.push(setTimeout(() => {
      if (this.game !== 'bomb' || this.gameState.phase !== 'ticking') return;
      const hp = this.players.get(this.gameState.holderId);
      this.gameState.boomName = hp?.name || 'Someone';
      this.gameState.phase = 'boom';
      for (const pl of this.connectedPlayers()) if (pl.id !== this.gameState.holderId) pl.score += 30;
      this.broadcastState();
    }, durationMs));
  }

  startReactionRound(round) {
    this.clearTimers();
    this.gameState = { phase: 'waiting', round, times: {}, falseStarts: [], goAt: null, fakeout: false };
    this.broadcastState();
    const doFakeout = round >= 2 && Math.random() < 0.34;
    if (doFakeout) {
      const fakeDelay = 1200 + Math.floor(Math.random() * 1400);
      this.timers.push(setTimeout(() => {
        if (this.game !== 'reaction' || this.gameState.phase !== 'waiting') return;
        this.gameState.phase = 'fakeout';
        this.gameState.fakeout = true;
        this.broadcastState();
        this.timers.push(setTimeout(() => {
          if (this.game !== 'reaction' || this.gameState.phase !== 'fakeout') return;
          this.gameState.phase = 'waiting';
          this.broadcastState();
          this.timers.push(setTimeout(() => {
            if (this.game !== 'reaction') return;
            this.gameState.phase = 'go';
            this.gameState.goAt = Date.now();
            this.broadcastState();
          }, 900 + Math.floor(Math.random() * 1700)));
        }, 700));
      }, fakeDelay));
    } else {
      const delay = 1800 + Math.floor(Math.random() * 2800);
      this.timers.push(setTimeout(() => {
        if (this.game !== 'reaction') return;
        this.gameState.phase = 'go';
        this.gameState.goAt = Date.now();
        this.broadcastState();
      }, delay));
    }
  }

  handleMessage(ws, pid, msg) {
    const p = this.players.get(pid);
    if (!p) return;
    p.lastSeen = Date.now();
    p.connected = true;
    this.pruneStalePlayers();
    this.ensureHost();
    this.checkExpiredTimers();
    if (msg.type === 'ping') { this.send(ws, { type: 'pong' }); return; }

    // Emergency host claim if current host is missing, disconnected, or idle > 22s
    if (msg.type === 'claim_host') {
      const curHost = this.hostId ? this.players.get(this.hostId) : null;
      const hostStale = !curHost || !curHost.connected || (curHost.lastSeen && Date.now() - curHost.lastSeen > 22000);
      if (hostStale || !this.hostId) {
        this.hostId = pid;
        this.addSystemMsg(`👑 ${p.avatar} ${p.name} took over as host!`);
        this.broadcastState();
      }
      return;
    }

    this.ensureHost();
    const hostName = this.players.get(this.hostId)?.name || 'Guest';
    if (msg.type === 'transfer_host' && pid === this.hostId && msg.targetId && msg.targetId !== pid) {
      const target = this.players.get(String(msg.targetId));
      if (target && target.connected) {
        this.hostId = target.id;
        this.addSystemMsg(`👑 ${hostName} passed host to ${target.avatar} ${target.name}!`);
        this.broadcastState();
      }
      return;
    }

    if (msg.type === 'kick_player' && pid === this.hostId && msg.targetId && msg.targetId !== pid) {
      this.disconnectPlayer(String(msg.targetId), 'kicked');
      return;
    }

    if (msg.type === 'clear_ghosts' && pid === this.hostId) {
      for (const [id, pl] of [...this.players.entries()]) {
        if (!pl.connected) this.players.delete(id);
      }
      this.recheckRoundCompletion();
      this.broadcastState();
      return;
    }

    if (msg.type === 'update_profile') {
      const cleanName = String(msg.name || '').trim().slice(0, 20);
      if (cleanName) p.name = cleanName;
      if (msg.avatar) p.avatar = String(msg.avatar).slice(0, 4);
      this.broadcastState();
      return;
    }

    if (msg.type === 'react') {
      const emoji = String(msg.emoji || '').slice(0, 6);
      const sfxKey = String(msg.sfx || '').slice(0, 16);
      if (emoji) {
        this.track('reaction');
        this.broadcast({ type: 'burst', name: p.name, avatar: p.avatar, emoji, sfx: sfxKey, superBurst: Boolean(msg.superBurst) });
      }
      return;
    }

    if (msg.type === 'set_mood') {
      const mood = String(msg.mood || '').slice(0, 24);
      if (MOODS.has(mood)) {
        p.mood = mood;
        this.broadcastState();
      }
      return;
    }

    if (msg.type === 'nudge') {
      const target = this.players.get(msg.targetId);
      const kindMap = {
        kiss: { emoji: '😘', verb: 'sent a kiss to', sfx: 'kiss' },
        hug: { emoji: '🫂', verb: 'sent a warm hug to', sfx: 'hug' },
        highfive: { emoji: '✋', verb: 'high-fived', sfx: 'clap' },
        chai: { emoji: '☕', verb: 'poured chai for', sfx: 'pop' },
        heart: { emoji: '💖', verb: 'sent love to', sfx: 'heart' },
      };
      const meta = kindMap[msg.kind] || kindMap.heart;
      if (target) {
        this.broadcast({
          type: 'nudge_event',
          from: p.name,
          fromAvatar: p.avatar,
          to: target.name,
          toId: target.id,
          emoji: meta.emoji,
          text: `${p.avatar} ${p.name} ${meta.verb} ${target.name} ${meta.emoji}`,
          sfx: meta.sfx,
          at: Date.now(),
        });
        this.addSystemMsg(`${meta.emoji} ${p.name} ${meta.verb} ${target.name}!`);
        this.broadcastState();
      }
      return;
    }

    if (msg.type === 'icebreaker') {
      const prompt = this.drawUnique('icebreakers', ICEBREAKERS) || randFrom(ICEBREAKERS);
      this.track('icebreaker');
      this.chat.push({
        id: `${Date.now()}-${Math.random()}`,
        playerId: pid,
        name: 'Icebreaker',
        avatar: '💬',
        text: prompt,
        icebreaker: true,
        at: Date.now(),
      });
      if (this.chat.length > 40) this.chat.shift();
      this.broadcastState();
      return;
    }

    // --- LIVE VOICE CHAT (WebRTC Mesh Signaling over Existing WebSocket) ---
    if (msg.type === 'voice_state') {
      p.inVoice = Boolean(msg.inVoice);
      p.muted = Boolean(msg.muted);
      p.speaking = Boolean(msg.inVoice && !msg.muted && msg.speaking);
      if (msg.justJoined) {
        this.track('voice_join');
        this.addSystemMsg(`🎙️ ${p.avatar} ${p.name} joined live voice!`);
        this.broadcast({ type: 'voice_join', pid, name: p.name, avatar: p.avatar });
      }
      if (msg.justLeft) {
        this.broadcast({ type: 'voice_leave', pid });
      }
      this.broadcastState();
      return;
    }

    if (msg.type === 'rtc_offer' || msg.type === 'rtc_answer' || msg.type === 'rtc_ice' || msg.type === 'voice_present') {
      const targetId = String(msg.targetId || '');
      if (!targetId) return;
      for (const [tws, tpid] of this.sessions.entries()) {
        if (tpid === targetId) {
          this.send(tws, { ...msg, fromId: pid });
        }
      }
      return;
    }

    // Ultra-thin fallback voice relay (G.711 mu-law chunks, only sent when WebRTC P2P is NAT-blocked)
    if (msg.type === 'voice_audio') {
      const b64 = String(msg.d || '');
      if (!b64 || b64.length > 12000 || !p.inVoice || p.muted) return;
      const packet = JSON.stringify({
        type: 'voice_audio',
        fromId: pid,
        d: b64,
        sr: Number(msg.sr) || 8000,
      });
      for (const [tws, tpid] of this.sessions.entries()) {
        if (tpid !== pid) {
          const tp = this.players.get(tpid);
          if (tp?.inVoice) {
            try { tws.send(packet); } catch { /* ignore */ }
          }
        }
      }
      return;
    }

    if (msg.type === 'select_game' && pid === this.hostId) {
      if (VALID_GAMES.has(msg.game)) {
        this.pendingGame = null;
        this.startGame(msg.game);
      }
      return;
    }

    if (msg.type === 'clear_pending_game' && pid === this.hostId) {
      this.pendingGame = null;
      this.broadcastState();
      return;
    }

    if (msg.type === 'suggest_game' && VALID_GAMES.has(msg.game) && msg.game !== 'lobby') {
      this.broadcast({ type: 'game_suggested', game: msg.game, by: p.name, avatar: p.avatar, at: Date.now() });
      this.addSystemMsg(`💡 ${p.avatar} ${p.name} suggested ${msg.game.toUpperCase()}!`);
      this.broadcastState();
      return;
    }

    if (msg.type === 'custom_prompt' && ['wyr', 'whois', 'finish', 'likely', 'truthdare', 'deeptalk', 'never'].includes(this.game)) {
      const gs = this.gameState;
      const playNow = Boolean(msg.playNow);
      if (this.game === 'wyr') {
        const a = String(msg.a || '').trim().slice(0, 75);
        const b = String(msg.b || '').trim().slice(0, 75);
        if (!a || !b) return;
        if (!Array.isArray(gs.deck)) gs.deck = shuffle(WYR_DECKS[gs.mode || 'couples']);
        const insertAt = Math.min(gs.deck.length, (gs.idx || 0) + 1);
        gs.deck.splice(insertAt, 0, [a, b]);
        gs.total = gs.deck.length;
        if (playNow) { gs.idx = insertAt; gs.pair = [a, b]; gs.votes = {}; gs.phase = 'voting'; }
      } else if (this.game === 'truthdare') {
        const text = String(msg.text || '').trim().slice(0, 110);
        if (!text) return;
        if (playNow) {
          gs.choice = gs.choice || 'truth';
          gs.prompt = text;
          gs.phase = 'card';
        } else {
          if (!Array.isArray(gs.customQueue)) gs.customQueue = [];
          gs.customQueue.push(text);
        }
      } else {
        const text = String(msg.text || '').trim().slice(0, 110);
        if (!text) return;
        if (!Array.isArray(gs.deck)) gs.deck = [];
        const insertAt = Math.min(gs.deck.length, (gs.idx || 0) + 1);
        gs.deck.splice(insertAt, 0, text);
        gs.total = gs.deck.length;
        if (playNow) {
          gs.idx = insertAt;
          gs.prompt = text;
          if (this.game === 'whois') { gs.votes = {}; gs.phase = 'voting'; }
          if (this.game === 'likely') { gs.votes = {}; gs.phase = 'voting'; }
          if (this.game === 'never') { gs.votes = {}; gs.phase = 'voting'; }
          if (this.game === 'deeptalk') { gs.flipped = true; }
          if (this.game === 'finish') { gs.answers = {}; gs.phase = 'writing'; gs.round = (gs.round || 1) + 1; }
        }
      }
      this.addSystemMsg(`✍️ ${p.avatar} ${p.name} added a custom question!`);
      this.broadcastState();
      return;
    }

    if (msg.type === 'reset_scores' && pid === this.hostId) {
      for (const pl of this.players.values()) { pl.score = 0; pl.wins = 0; }
      this.broadcastState();
      return;
    }

    if (msg.type === 'chat') {
      const text = String(msg.text || '').trim().slice(0, 120);
      if (!text) return;
      if (this.game === 'draw' && this.gameState.phase === 'drawing' && pid !== this.gameState.drawerId && !this.gameState.guessedIds.includes(pid)) {
        const target = String(this.gameState.word || '');
        if (text.toLowerCase() === target.toLowerCase()) {
          const bonus = Math.max(50, Math.round((this.gameState.endsAt - Date.now()) / 420));
          p.score += bonus;
          const drawer = this.players.get(this.gameState.drawerId);
          if (drawer) drawer.score += 35;
          this.gameState.guessedIds.push(pid);
          this.addSystemMsg(`🎉 ${p.name} guessed it! (+${bonus})`);
          const needed = Math.max(1, this.connectedPlayers().filter((x) => x.id !== this.gameState.drawerId).length);
          if (this.gameState.guessedIds.length >= needed) {
            this.clearTimers();
            this.gameState.lastWord = this.gameState.word;
            this.gameState.phase = 'reveal';
          }
          this.broadcastState();
          return;
        } else if (isCloseGuess(text, target)) {
          this.send(ws, { type: 'close_guess', text });
          return;
        }
      }
      if (this.game === 'emoji' && this.gameState.phase === 'guessing' && pid !== this.gameState.giverId && !this.gameState.guessedIds.includes(pid)) {
        const cleanGuess = text.toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanWord = String(this.gameState.word || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (cleanGuess && cleanGuess === cleanWord) {
          p.score += 40;
          const giver = this.players.get(this.gameState.giverId);
          if (giver) giver.score += 20;
          this.gameState.guessedIds.push(pid);
          this.addSystemMsg(`🎉 ${p.name} cracked the Emoji Code! (+40)`);
          const needed = Math.max(1, this.connectedPlayers().filter((x) => x.id !== this.gameState.giverId).length);
          if (this.gameState.guessedIds.length >= needed) {
            this.gameState.lastWord = this.gameState.word;
            this.gameState.phase = 'reveal';
          }
          this.broadcastState();
          return;
        }
      }
      if (this.game === 'taboo' && this.gameState.phase === 'playing' && pid !== this.gameState.giverId) {
        const cleanGuess = text.toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanWord = String(this.gameState.word || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (cleanGuess && cleanGuess === cleanWord) {
          this.clearTimers();
          p.score += 50;
          const giver = this.players.get(this.gameState.giverId);
          if (giver) giver.score += 35;
          this.gameState.lastWord = this.gameState.word;
          this.gameState.guessedBy = p.name;
          this.gameState.lastResult = `🎉 ${p.name} guessed "${this.gameState.word}"! (+50)`;
          this.gameState.phase = 'reveal';
          this.addSystemMsg(this.gameState.lastResult);
          this.broadcastState();
          return;
        }
      }
      if (this.game === 'impostor' && this.gameState.phase === 'answer' && this.gameState.currentTurnId === pid) {
        this.gameState.clues = this.gameState.clues || {};
        this.gameState.clues[pid] = text.slice(0, 60);
        this.chat.push({ id: `${Date.now()}-${Math.random()}`, playerId: pid, name: p.name, avatar: p.avatar, text, at: Date.now() });
        if (this.chat.length > 40) this.chat.shift();
        this.advanceImpostorTurn(false);
        return;
      }
      this.chat.push({ id: `${Date.now()}-${Math.random()}`, playerId: pid, name: p.name, avatar: p.avatar, text, at: Date.now() });
      if (this.chat.length > 40) this.chat.shift();
      this.broadcastState();
      return;
    }

    // --- EMOJI CODE ---
    if (this.game === 'emoji') {
      const gs = this.gameState;
      if (msg.type === 'emoji_clue' && pid === gs.giverId && gs.phase === 'guessing') {
        const em = String(msg.emoji || '').slice(0, 8);
        if (em && gs.clues.length < 6) {
          gs.clues.push(em);
          this.broadcastState();
        }
      } else if (msg.type === 'emoji_clear' && pid === gs.giverId) {
        gs.clues = [];
        this.broadcastState();
      } else if (msg.type === 'emoji_reveal') {
        gs.lastWord = gs.word;
        gs.phase = 'reveal';
        this.broadcastState();
      } else if (msg.type === 'emoji_hint' && pid === gs.giverId && gs.phase === 'guessing') {
        const w = String(gs.word || '');
        const rev = gs.revealedIdxs || [];
        const cands = [];
        for (let i = 0; i < w.length; i++) if (/[A-Za-z]/.test(w[i]) && !rev.includes(i)) cands.push(i);
        if (cands.length > 1) {
          rev.push(randFrom(cands));
          gs.revealedIdxs = rev;
          this.broadcastState();
        }
      } else if (msg.type === 'emoji_next') {
        const online = this.connectedPlayers();
        const idx = online.findIndex((x) => x.id === gs.giverId);
        const nextGiver = online[(idx + 1) % Math.max(1, online.length)]?.id || pid;
        this.gameState = { giverId: nextGiver, word: this.drawUnique('emoji', EMOJI_PROMPTS) || randFrom(EMOJI_PROMPTS), clues: [], guessedIds: [], revealedIdxs: [], phase: 'guessing', lastWord: '' };
        this.addSystemMsg(`${this.players.get(nextGiver)?.name || 'Player'} is sending Emoji clues!`);
        this.broadcastState();
      }
      return;
    }

    // --- TABOO: DON'T SAY IT! (Voice-First Party Game) ---
    if (this.game === 'taboo') {
      const gs = this.gameState;
      if (msg.type === 'taboo_buzz' && gs.phase === 'playing' && pid !== gs.giverId) {
        this.clearTimers();
        p.score += 25;
        gs.buzzedBy = p.name;
        gs.lastWord = gs.word;
        gs.lastResult = `🚨 ${p.name} buzzed a FORBIDDEN word!`;
        gs.phase = 'reveal';
        this.addSystemMsg(gs.lastResult);
        this.broadcastState();
      } else if (msg.type === 'taboo_skip' && gs.phase === 'playing' && (pid === gs.giverId || pid === this.hostId)) {
        const card = this.drawUnique('taboo', TABOO_CARDS) || TABOO_CARDS[0];
        gs.word = card.word;
        gs.banned = card.banned;
        gs.cat = card.cat;
        gs.skipped = (gs.skipped || 0) + 1;
        this.broadcastState();
      } else if (msg.type === 'taboo_got_it' && gs.phase === 'playing' && (pid === gs.giverId || pid === this.hostId)) {
        this.clearTimers();
        const giver = this.players.get(gs.giverId);
        if (giver) giver.score += 35;
        gs.lastWord = gs.word;
        gs.lastResult = `✅ Team got "${gs.word}" on voice! (+35)`;
        gs.phase = 'reveal';
        this.addSystemMsg(gs.lastResult);
        this.broadcastState();
      } else if (msg.type === 'taboo_next') {
        const online = this.connectedPlayers();
        const idx = online.findIndex((x) => x.id === gs.giverId);
        const nextGiver = online[(idx + 1) % Math.max(1, online.length)]?.id || pid;
        this.startTabooRound(nextGiver, (gs.round || 1) + 1);
      }
      return;
    }

    // --- HIGHER OR LOWER ---
    if (this.game === 'highlow') {
      const gs = this.gameState;
      if (msg.type === 'hl_bet' && gs.phase === 'betting') {
        const pick = msg.pick === 'higher' ? 'higher' : 'lower';
        gs.bets[pid] = pick;
        const needed = Math.max(1, this.connectedPlayers().length);
        if (Object.keys(gs.bets).length >= needed) this.resolveHighLowFlip();
        this.broadcastState();
      } else if (msg.type === 'hl_force_flip' && pid === this.hostId) {
        this.resolveHighLowFlip();
        this.broadcastState();
      } else if (msg.type === 'hl_next') {
        this.startGame('highlow');
      }
      return;
    }

    // --- COLOR TRAP (STROOP SPRINT) ---
    if (this.game === 'stroop') {
      const gs = this.gameState;
      if (msg.type === 'stroop_pick' && gs.phase === 'playing' && !gs.answered[pid]) {
        const expected = gs.targetName || gs.inkName;
        const ok = String(msg.color || '') === expected;
        gs.answered[pid] = ok ? 'ok' : 'bad';
        let shouldAdvance = false;
        if (ok) {
          const isFirst = Object.values(gs.answered).filter((v) => v === 'ok').length === 1;
          const pts = isFirst ? 25 : 12;
          p.score += pts;
          gs.roundScores[pid] = (gs.roundScores[pid] || 0) + pts;
          if (isFirst) {
            gs.winnerName = `${p.name} (+${pts})`;
            shouldAdvance = true;
          }
        } else {
          p.score = Math.max(0, p.score - 5);
          // Prevent soft-lock if EVERY connected player answers wrong!
          const onlineCount = Math.max(1, this.connectedPlayers().length);
          const anyCorrect = Object.values(gs.answered).some((v) => v === 'ok');
          if (!anyCorrect && Object.keys(gs.answered).length >= onlineCount) {
            gs.winnerName = 'Nobody got it!';
            shouldAdvance = true;
          }
        }
        if (shouldAdvance) {
          if (gs.round >= gs.maxRounds) {
            gs.phase = 'done';
            const top = Object.entries(gs.roundScores).sort((a, b) => b[1] - a[1])[0];
            if (top && this.players.get(top[0])) this.players.get(top[0]).wins += 1;
          } else {
            const roundNow = gs.round;
            this.timers.push(setTimeout(() => {
              if (this.game === 'stroop' && this.gameState.phase === 'playing' && this.gameState.round === roundNow) {
                this.gameState = { ...makeStroopRound(roundNow + 1), roundScores: gs.roundScores };
                this.broadcastState();
              }
            }, 820));
          }
        }
        this.broadcastState();
      } else if (msg.type === 'stroop_next') {
        this.startGame('stroop');
      }
      return;
    }

    // --- TARGET BLITZ ---
    if (this.game === 'targets') {
      const gs = this.gameState;
      if (msg.type === 'target_hit' && msg.id === gs.id && !gs.winnerName) {
        const delta = gs.points || 10;
        gs.scores[pid] = Math.max(0, (gs.scores[pid] || 0) + delta);
        p.score = Math.max(0, p.score + delta);
        if (gs.scores[pid] >= 120) {
          this.clearTimers();
          gs.winnerName = p.name;
          p.wins += 1;
          this.addSystemMsg(`🎯 ${p.name} won Target Blitz (120 pts)!`);
          this.broadcastState();
        } else {
          this.spawnNextTarget(gs.scores, `${p.name} ${delta > 0 ? `+${delta}` : delta}`);
        }
      } else if (msg.type === 'target_next') {
        this.startGame('targets');
      }
      return;
    }

    // --- NITRO RASH (Multiplayer Motorcycle Combat Racer!) ---
    if (this.game === 'rash') {
      const gs = this.gameState;
      if (!gs.racers[pid]) {
        gs.racers[pid] = {
          dist: 0, lane: 0, speed: 0, hp: 100, kos: 0, weapon: null,
          stunUntil: 0, attack: null, attackUntil: 0,
          color: randFrom(ARENA_COLORS),
        };
      }
      const me = gs.racers[pid];
      if (msg.type === 'rash_pickup' && ['chain', 'bat', 'crowbar'].includes(msg.weapon)) {
        me.weapon = msg.weapon;
        gs.lastEvent = `🔧 ${p.name} grabbed a ${msg.weapon.toUpperCase()}!`;
        this.addSystemMsg(gs.lastEvent);
        this.broadcast({
          type: 'rash_pos',
          id: pid, dist: me.dist, lane: me.lane, speed: me.speed,
          hp: me.hp, kos: me.kos, weapon: me.weapon, stunUntil: me.stunUntil, attack: null, color: me.color,
        });
        this.broadcastState();
      } else if (msg.type === 'rash_sync') {
        me.dist = Math.max(0, Math.min(gs.trackLen + 200, Number(msg.dist) || me.dist));
        me.lane = Math.max(-0.95, Math.min(0.95, Number(msg.lane) || 0));
        me.speed = Math.max(0, Math.min(260, Number(msg.speed) || 0));
        if (me.hp <= 0 && Date.now() > me.stunUntil) me.hp = 100;
        if (me.dist >= gs.trackLen && !gs.finishOrder.includes(pid)) {
          gs.finishOrder.push(pid);
          const rank = gs.finishOrder.length;
          p.score += rank === 1 ? 150 : rank === 2 ? 100 : rank === 3 ? 65 : 35;
          if (rank === 1) p.wins += 1;
          gs.lastEvent = `🏁 ${p.name} crossed #${rank}!`;
          this.addSystemMsg(gs.lastEvent);
          if (gs.finishOrder.length >= Math.max(1, Math.min(3, this.connectedPlayers().length))) {
            gs.phase = 'done';
          }
          this.broadcastState();
        } else {
          this.broadcast({
            type: 'rash_pos',
            id: pid,
            dist: me.dist,
            lane: me.lane,
            speed: me.speed,
            hp: me.hp,
            kos: me.kos,
            weapon: me.weapon || null,
            stunUntil: me.stunUntil,
            attack: me.attackUntil > Date.now() ? me.attack : null,
            color: me.color,
          });
        }
      } else if (msg.type === 'rash_attack' && gs.phase === 'racing') {
        if (Date.now() < me.stunUntil) return;
        const kind = msg.kind === 'kick' ? 'kick' : 'punch';
        const dir = msg.dir === 'left' ? -1 : 1; // -1 left, +1 right
        const w = me.weapon || null;
        me.attack = `${kind}_${dir < 0 ? 'l' : 'r'}`;
        me.attackUntil = Date.now() + 340;
        const reachBonus = w === 'chain' ? 5 : w === 'bat' ? 4 : w === 'crowbar' ? 3 : 0;
        const reachDist = (kind === 'kick' ? 14 : 11) + reachBonus;
        const reachLane = (kind === 'kick' ? 0.65 : 0.48) + (w ? 0.14 : 0);
        const dmg = w === 'crowbar' ? 40 : w === 'chain' ? 38 : w === 'bat' ? 34 : (kind === 'kick' ? 35 : 22);

        let hitSomeone = false;
        for (const [tid, other] of Object.entries(gs.racers)) {
          if (tid === pid || Date.now() < other.stunUntil) continue;
          const dDist = Math.abs(other.dist - me.dist);
          const dLane = other.lane - me.lane;
          if (dDist <= reachDist && Math.abs(dLane) <= reachLane && (dLane * dir >= -0.18)) {
            hitSomeone = true;
            other.hp = Math.max(0, other.hp - dmg);
            other.lane = Math.max(-0.95, Math.min(0.95, other.lane + dir * (kind === 'kick' ? 0.42 : 0.24)));
            other.speed = Math.max(0, other.speed - (kind === 'kick' ? 48 : 26));
            const targetName = this.players.get(tid)?.name || 'rival';
            let snatched = null;
            // OG Road Rash: snatch rival's weapon if you don't hold one!
            if (other.weapon && !me.weapon) {
              snatched = other.weapon;
              me.weapon = snatched;
              other.weapon = null;
            }
            if (other.hp <= 0) {
              other.stunUntil = Date.now() + 2100;
              other.hp = 100;
              other.weapon = null; // drop weapon on KO
              me.kos += 1;
              p.score += 45;
              gs.lastEvent = snatched
                ? `💥 ${p.name} KO'd ${targetName} & snatched ${snatched.toUpperCase()}!`
                : `💥 ${p.name} KO'd ${targetName}!`;
              this.addSystemMsg(gs.lastEvent);
            } else if (snatched) {
              gs.lastEvent = `🧲 ${p.name} snatched ${targetName}'s ${snatched.toUpperCase()}!`;
              this.addSystemMsg(gs.lastEvent);
            } else {
              gs.lastEvent = w
                ? `⚡ ${p.name} whacked ${targetName} with ${w.toUpperCase()}!`
                : `${kind === 'kick' ? '🦵' : '👊'} ${p.name} hit ${targetName}!`;
            }
            this.broadcast({
              type: 'rash_hit',
              attacker: pid,
              target: tid,
              kind,
              weapon: w,
              snatched,
              dir,
              hp: other.hp,
              stunUntil: other.stunUntil,
              lane: other.lane,
              lastEvent: gs.lastEvent,
            });
            break;
          }
        }
        this.broadcast({
          type: 'rash_pos',
          id: pid,
          dist: me.dist,
          lane: me.lane,
          speed: me.speed,
          hp: me.hp,
          kos: me.kos,
          weapon: me.weapon || null,
          stunUntil: me.stunUntil,
          attack: me.attack,
          color: me.color,
        });
        if (hitSomeone) this.broadcastState();
      } else if (msg.type === 'rash_crash') {
        me.hp = Math.max(0, me.hp - 28);
        me.speed = Math.max(0, me.speed * 0.35);
        me.stunUntil = Date.now() + 1350;
        if (me.hp <= 0) me.hp = 100;
        this.broadcast({
          type: 'rash_pos',
          id: pid, dist: me.dist, lane: me.lane, speed: me.speed,
          hp: me.hp, kos: me.kos, weapon: me.weapon || null, stunUntil: me.stunUntil, attack: null, color: me.color,
        });
      } else if (msg.type === 'rash_next') {
        this.startGame('rash');
      }
      return;
    }

    // --- WOULD YOU RATHER? (Couple & Friends Mode — Shuffled!) ---
    if (this.game === 'wyr') {
      const gs = this.gameState;
      if (msg.type === 'wyr_mode' && (msg.mode === 'couples' || msg.mode === 'friends')) {
        const deck = shuffle(WYR_DECKS[msg.mode]);
        this.gameState = { mode: msg.mode, idx: 0, phase: 'voting', votes: {}, matches: 0, played: 0, pair: deck[0], deck, total: deck.length };
        this.broadcastState();
      } else if (msg.type === 'wyr_vote' && gs.phase === 'voting' && (msg.choice === 0 || msg.choice === 1)) {
        gs.votes[pid] = msg.choice;
        const needed = Math.max(2, this.connectedPlayers().length);
        if (Object.keys(gs.votes).length >= needed) {
          gs.phase = 'reveal';
          gs.played += 1;
          const vals = Object.values(gs.votes);
          if (vals.every((v) => v === vals[0])) {
            gs.matches += 1;
            for (const id of Object.keys(gs.votes)) { const pl = this.players.get(id); if (pl) pl.score += 25; }
            this.addSystemMsg('💕 Exact Match! You think alike!');
          }
        }
        this.broadcastState();
      } else if (msg.type === 'wyr_reveal' && gs.phase === 'voting') {
        gs.phase = 'reveal';
        if (Object.keys(gs.votes).length > 0) gs.played += 1;
        const vals = Object.values(gs.votes);
        if (vals.length >= 2 && vals.every((v) => v === vals[0])) gs.matches += 1;
        this.broadcastState();
      } else if (msg.type === 'wyr_next') {
        const deck = gs.deck || shuffle(WYR_DECKS[gs.mode || 'couples']);
        const nextIdx = (gs.idx + 1) % deck.length;
        gs.idx = nextIdx; gs.pair = deck[nextIdx]; gs.votes = {}; gs.phase = 'voting';
        this.broadcastState();
      }
      return;
    }

    // --- KNOW ME BETTER (Couple & Bestie Quiz — Shuffled + Manual Switch!) ---
    if (this.game === 'knowme') {
      const gs = this.gameState;
      if (msg.type === 'knowme_swap') {
        const online = this.connectedPlayers();
        const curI = online.findIndex((x) => x.id === gs.subjectId);
        gs.subjectId = msg.targetId && this.players.has(msg.targetId)
          ? msg.targetId
          : online[(curI + 1) % Math.max(1, online.length)]?.id || this.hostId;
        gs.phase = 'answering'; gs.secretChoice = null; gs.guesses = {};
        this.broadcastState();
      } else if (msg.type === 'knowme_pick' && gs.phase === 'answering' && pid === gs.subjectId && msg.idx >= 0 && msg.idx < 4) {
        gs.secretChoice = Number(msg.idx);
        gs.phase = 'guessing';
        this.broadcastState();
      } else if (msg.type === 'knowme_guess' && gs.phase === 'guessing' && pid !== gs.subjectId && msg.idx >= 0 && msg.idx < 4) {
        gs.guesses[pid] = Number(msg.idx);
        const needed = Math.max(1, this.connectedPlayers().length - 1);
        if (Object.keys(gs.guesses).length >= needed) {
          gs.phase = 'reveal';
          gs.played += 1;
          let anyHit = false;
          for (const [gid, gval] of Object.entries(gs.guesses)) {
            if (gval === gs.secretChoice) {
              anyHit = true;
              const pl = this.players.get(gid); if (pl) pl.score += 35;
            }
          }
          if (anyHit) { gs.matches += 1; this.addSystemMsg('💘 Nailed it! Great connection!'); }
        }
        this.broadcastState();
      } else if (msg.type === 'knowme_next') {
        const online = this.connectedPlayers();
        const curI = online.findIndex((x) => x.id === gs.subjectId);
        const nextSubj = online[(curI + 1) % Math.max(1, online.length)]?.id || this.hostId;
        const deck = gs.deck || shuffle(KNOWME_PROMPTS);
        const nextIdx = (gs.idx + 1) % deck.length;
        const q = deck[nextIdx];
        this.gameState = { ...gs, deck, idx: nextIdx, phase: 'answering', subjectId: nextSubj, secretChoice: null, guesses: {}, q: q.q, opts: q.opts };
        this.broadcastState();
      }
      return;
    }

    // --- SYNC WAVELENGTH (Viral Couple & Bestie Spectrum Game) ---
    if (this.game === 'wavelength') {
      const gs = this.gameState;
      if (msg.type === 'wl_clue' && gs.phase === 'clue' && pid === gs.clueGiverId) {
        gs.clue = String(msg.clue || '').trim().slice(0, 40) || 'Somewhere there!';
        gs.phase = 'guessing';
        this.broadcastState();
      } else if (msg.type === 'wl_guess' && gs.phase === 'guessing' && pid !== gs.clueGiverId) {
        const val = Math.max(0, Math.min(100, Number(msg.val) || 50));
        gs.guess = val;
        const diff = Math.abs(val - gs.target);
        const pts = diff <= 6 ? 100 : diff <= 14 ? 65 : diff <= 24 ? 35 : 0;
        gs.lastScore = pts;
        gs.phase = 'reveal';
        if (pts > 0) {
          p.score += pts;
          const cg = this.players.get(gs.clueGiverId); if (cg) cg.score += Math.round(pts * 0.6);
          if (pts === 100) this.addSystemMsg(`🎯 BULLSEYE! ${p.name} matched ${diff} away (+100)!`);
        }
        this.broadcastState();
      } else if (msg.type === 'wl_skip' && gs.phase === 'clue') {
        const spec = randFrom(WAVELENGTH_SPECTRUM.filter((s) => s[0] !== gs.left));
        gs.left = spec[0]; gs.right = spec[1];
        gs.target = 10 + Math.floor(Math.random() * 81);
        this.broadcastState();
      } else if (msg.type === 'wl_next') {
        const online = this.connectedPlayers();
        const curI = online.findIndex((x) => x.id === gs.clueGiverId);
        const nextGiver = online[(curI + 1) % Math.max(1, online.length)]?.id || this.hostId;
        const spec = randFrom(WAVELENGTH_SPECTRUM);
        this.gameState = {
          phase: 'clue', clueGiverId: nextGiver, left: spec[0], right: spec[1],
          target: 10 + Math.floor(Math.random() * 81), clue: '', guess: 50,
          lastScore: 0, round: (gs.round || 1) + 1,
        };
        this.broadcastState();
      }
      return;
    }

    // --- AIR HOCKEY 1v1 (Live Touch Paddle & Puck Relay) ---
    if (this.game === 'hockey') {
      const gs = this.gameState;
      if (!gs.p2 && pid !== gs.p1) { gs.p2 = pid; this.broadcastState(); }
      if (msg.type === 'hk_paddle') {
        this.broadcast({ type: 'hk_paddle', id: pid, x: Number(msg.x) || 180, y: Number(msg.y) || 260 });
      } else if (msg.type === 'hk_puck' && pid === gs.p1) {
        this.broadcast({ type: 'hk_puck', x: msg.x, y: msg.y, vx: msg.vx, vy: msg.vy });
      } else if (msg.type === 'hk_goal' && pid === gs.p1 && !gs.winnerName) {
        if (msg.scorer === 1) gs.score1 += 1; else gs.score2 += 1;
        if (gs.score1 >= 5 || gs.score2 >= 5) {
          const wid = gs.score1 >= 5 ? gs.p1 : gs.p2;
          gs.winnerName = this.players.get(wid)?.name || 'Player';
          const wp = this.players.get(wid); if (wp) { wp.score += 75; wp.wins += 1; }
          this.addSystemMsg(`🏒 ${gs.winnerName} won Air Hockey (${gs.score1}-${gs.score2})!`);
        }
        this.broadcastState();
      } else if (msg.type === 'hk_next') {
        this.startGame('hockey');
      }
      return;
    }

    // --- TWO TRUTHS & A LIE ---
    if (this.game === 'ttal') {
      const gs = this.gameState;
      if (msg.type === 'ttal_submit' && gs.phase === 'writing' && pid === gs.authorId) {
        const list = (msg.statements || []).map((s) => String(s || '').trim().slice(0, 80));
        const lieIdx = Number(msg.lieIdx);
        if (list.length === 3 && list.every(Boolean) && lieIdx >= 0 && lieIdx < 3) {
          gs.statements = list; gs.lieIdx = lieIdx; gs.phase = 'voting'; gs.votes = {};
          this.broadcastState();
        }
      } else if (msg.type === 'ttal_vote' && gs.phase === 'voting' && pid !== gs.authorId && msg.idx >= 0 && msg.idx < 3) {
        gs.votes[pid] = Number(msg.idx);
        const needed = Math.max(1, this.connectedPlayers().length - 1);
        if (Object.keys(gs.votes).length >= needed) {
          gs.phase = 'reveal';
          for (const [vid, v] of Object.entries(gs.votes)) {
            if (v === gs.lieIdx) { const pl = this.players.get(vid); if (pl) pl.score += 40; }
          }
          this.addSystemMsg(`🤥 Lie revealed: #${gs.lieIdx + 1}!`);
        }
        this.broadcastState();
      } else if (msg.type === 'ttal_next') {
        const online = this.connectedPlayers();
        const curI = online.findIndex((x) => x.id === gs.authorId);
        const nextAuthor = online[(curI + 1) % Math.max(1, online.length)]?.id || this.hostId;
        this.gameState = { phase: 'writing', authorId: nextAuthor, statements: [], lieIdx: -1, votes: {}, round: (gs.round || 1) + 1 };
        this.broadcastState();
      } else if (msg.type === 'ttal_reveal' && gs.phase === 'voting') {
        gs.phase = 'reveal';
        for (const [vid, v] of Object.entries(gs.votes)) {
          if (v === gs.lieIdx) { const pl = this.players.get(vid); if (pl) pl.score += 40; }
        }
        this.broadcastState();
      }
      return;
    }

    // --- TRUTH OR DARE (Couples & Party!) ---
    if (this.game === 'truthdare') {
      const gs = this.gameState;
      const online = this.connectedPlayers();
      if (msg.type === 'td_mode' && (msg.mode === 'couples' || msg.mode === 'party')) {
        this.gameState = {
          ...gs, mode: msg.mode, phase: 'pick', choice: null, prompt: '',
          deckT: shuffle(TRUTH_DECK[msg.mode]), deckD: shuffle(DARE_DECK[msg.mode]),
          truthIdx: 0, dareIdx: 0,
        };
        this.broadcastState();
      } else if (msg.type === 'td_pick' && (msg.choice === 'truth' || msg.choice === 'dare')) {
        gs.choice = msg.choice;
        if (Array.isArray(gs.customQueue) && gs.customQueue.length > 0) {
          gs.prompt = gs.customQueue.shift();
        } else if (msg.choice === 'truth') {
          const deck = gs.deckT || shuffle(TRUTH_DECK[gs.mode || 'couples']);
          gs.prompt = deck[gs.truthIdx % deck.length];
          gs.truthIdx = (gs.truthIdx || 0) + 1;
        } else {
          const deck = gs.deckD || shuffle(DARE_DECK[gs.mode || 'couples']);
          gs.prompt = deck[gs.dareIdx % deck.length];
          gs.dareIdx = (gs.dareIdx || 0) + 1;
        }
        gs.phase = 'card';
        this.broadcastState();
      } else if (msg.type === 'td_spin') {
        const picked = online.length ? randFrom(online) : p;
        gs.turnId = picked.id;
        gs.phase = 'pick'; gs.choice = null; gs.prompt = '';
        gs.lastAction = `🍾 Bottle landed on ${picked.avatar} ${picked.name}!`;
        this.addSystemMsg(gs.lastAction);
        this.broadcastState();
      } else if (msg.type === 'td_complete') {
        const target = this.players.get(gs.turnId) || p;
        if (msg.done) {
          target.score += gs.choice === 'dare' ? 40 : 25;
          gs.doneCount = (gs.doneCount || 0) + 1;
          gs.lastAction = `✅ ${target.name} completed the ${gs.choice}!`;
        } else {
          gs.chickenCount = (gs.chickenCount || 0) + 1;
          gs.lastAction = `🐔 ${target.name} chickened out!`;
        }
        const curI = online.findIndex((x) => x.id === gs.turnId);
        gs.turnId = online[(curI + 1) % Math.max(1, online.length)]?.id || this.hostId;
        gs.phase = 'pick'; gs.choice = null; gs.prompt = '';
        this.broadcastState();
      }
      return;
    }

    // --- DEEP TALKS (Late-Night Conversation Deck!) ---
    if (this.game === 'deeptalk') {
      const gs = this.gameState;
      const online = this.connectedPlayers();
      if (msg.type === 'dt_cat' && DEEP_TALKS[msg.category]) {
        const deck = shuffle(DEEP_TALKS[msg.category]);
        this.gameState = {
          ...gs, category: msg.category, deck, idx: 0, prompt: deck[0], total: deck.length, flipped: false,
        };
        this.broadcastState();
      } else if (msg.type === 'dt_flip') {
        gs.flipped = !gs.flipped;
        this.broadcastState();
      } else if (msg.type === 'dt_next') {
        const deck = gs.deck || shuffle(DEEP_TALKS[gs.category || 'romantic']);
        const nextIdx = (gs.idx + 1) % deck.length;
        const curI = online.findIndex((x) => x.id === gs.turnId);
        gs.idx = nextIdx; gs.prompt = deck[nextIdx]; gs.flipped = false;
        gs.turnId = online[(curI + 1) % Math.max(1, online.length)]?.id || this.hostId;
        this.broadcastState();
      } else if (msg.type === 'dt_pin') {
        this.chat.push({
          id: `${Date.now()}-${Math.random()}`,
          playerId: pid,
          name: 'Deep Talk',
          avatar: '🌙',
          text: gs.prompt,
          icebreaker: true,
          at: Date.now(),
        });
        if (this.chat.length > 40) this.chat.shift();
        this.broadcastState();
      }
      return;
    }

    // --- NEVER HAVE I EVER (Party & Couples!) ---
    if (this.game === 'never') {
      const gs = this.gameState;
      const online = this.connectedPlayers();
      if (msg.type === 'never_mode' && NEVER_DECK[msg.mode]) {
        const deck = shuffle(NEVER_DECK[msg.mode]);
        const lives = {};
        online.forEach((pl) => { lives[pl.id] = 5; });
        this.gameState = { mode: msg.mode, idx: 0, deck, prompt: deck[0], total: deck.length, phase: 'voting', votes: {}, lives };
        this.broadcastState();
      } else if (msg.type === 'never_vote' && gs.phase === 'voting' && (msg.val === 'have' || msg.val === 'never')) {
        gs.votes[pid] = msg.val;
        if (Object.keys(gs.votes).length >= Math.max(2, online.length)) {
          gs.phase = 'reveal';
          for (const [vid, val] of Object.entries(gs.votes)) {
            if (val === 'have') {
              gs.lives[vid] = Math.max(0, (gs.lives[vid] ?? 5) - 1);
              const pl = this.players.get(vid); if (pl) pl.score += 10;
            }
          }
        }
        this.broadcastState();
      } else if (msg.type === 'never_reveal' && gs.phase === 'voting') {
        gs.phase = 'reveal';
        for (const [vid, val] of Object.entries(gs.votes)) {
          if (val === 'have') gs.lives[vid] = Math.max(0, (gs.lives[vid] ?? 5) - 1);
        }
        this.broadcastState();
      } else if (msg.type === 'never_next') {
        const deck = gs.deck || shuffle(NEVER_DECK[gs.mode || 'couples']);
        const nextIdx = (gs.idx + 1) % deck.length;
        gs.idx = nextIdx; gs.prompt = deck[nextIdx]; gs.votes = {}; gs.phase = 'voting';
        this.broadcastState();
      } else if (msg.type === 'never_reset_lives') {
        const lives = {};
        online.forEach((pl) => { lives[pl.id] = 5; });
        gs.lives = lives;
        this.broadcastState();
      }
      return;
    }

    // --- LOVE MATCH 3D (Rapid Compatibility Test!) ---
    if (this.game === 'lovematch') {
      const gs = this.gameState;
      const online = this.connectedPlayers();
      if (msg.type === 'lm_pick' && gs.phase === 'playing' && (msg.choice === 0 || msg.choice === 1)) {
        gs.answers[pid] = msg.choice;
        const needed = Math.max(2, online.length);
        if (Object.keys(gs.answers).length >= needed) {
          const curQ = gs.deck[gs.idx];
          const vals = Object.values(gs.answers);
          const matched = vals.length >= 2 && vals.every((v) => v === vals[0]);
          if (matched) {
            gs.matches += 1;
            for (const id of Object.keys(gs.answers)) { const pl = this.players.get(id); if (pl) pl.score += 25; }
          }
          gs.history.push({ q: curQ.q, a: curQ.a, b: curQ.b, answers: { ...gs.answers }, matched });
          gs.answers = {};
          if (gs.idx + 1 >= gs.deck.length) {
            gs.phase = 'done';
            const pct = Math.round((gs.matches / gs.deck.length) * 100);
            this.addSystemMsg(`💗 Love Match Complete: ${pct}% Compatible!`);
          } else {
            gs.idx += 1;
          }
        }
        this.broadcastState();
      } else if (msg.type === 'lm_skip' && gs.phase === 'playing') {
        if (gs.idx + 1 >= gs.deck.length) gs.phase = 'done';
        else { gs.idx += 1; gs.answers = {}; }
        this.broadcastState();
      } else if (msg.type === 'lm_restart') {
        this.startGame('lovematch');
      }
      return;
    }

    // --- 3D DICE & DATE NIGHT GENERATOR ---
    if (this.game === 'dice3d') {
      const gs = this.gameState;
      const themeKey = DATE_DICE_THEMES[gs.theme] ? gs.theme : 'classic';
      const theme = DATE_DICE_THEMES[themeKey];
      if (msg.type === 'dice_theme' && DATE_DICE_THEMES[msg.theme]) {
        gs.theme = msg.theme;
        gs.dateResult = null;
        this.broadcastState();
      } else if (msg.type === 'dice_mode' && (msg.mode === 'date' || msg.mode === 'duel')) {
        gs.mode = msg.mode;
        gs.duelRolls = {};
        gs.roundWinner = '';
        gs.dateResult = null;
        this.broadcastState();
      } else if (msg.type === 'dice_roll') {
        if (gs.mode === 'date') {
          const d = [
            1 + Math.floor(Math.random() * 6),
            1 + Math.floor(Math.random() * 6),
            1 + Math.floor(Math.random() * 6),
          ];
          gs.dice = d;
          gs.rollSeq = (gs.rollSeq || 0) + 1;
          gs.rollerName = p.name;
          gs.dateResult = {
            activity: theme.activity[d[0] - 1],
            food: theme.food[d[1] - 1],
            vibe: theme.vibe[d[2] - 1],
          };
          this.addSystemMsg(`🎲 ${p.name} rolled (${theme.label}): ${gs.dateResult.activity} + ${gs.dateResult.food}`);
          this.broadcastState();
        } else {
          const d1 = 1 + Math.floor(Math.random() * 6);
          const d2 = 1 + Math.floor(Math.random() * 6);
          gs.dice = [d1, d2];
          gs.rollSeq = (gs.rollSeq || 0) + 1;
          gs.rollerName = p.name;
          gs.duelRolls[pid] = { d1, d2, total: d1 + d2, name: p.name, avatar: p.avatar };
          const entries = Object.entries(gs.duelRolls);
          if (entries.length >= Math.max(2, this.connectedPlayers().length)) {
            const top = entries.sort((a, b) => b[1].total - a[1].total)[0];
            if (top) {
              const wp = this.players.get(top[0]);
              if (wp) { wp.score += 45; wp.wins += 1; }
              gs.roundWinner = `${top[1].avatar} ${top[1].name} (${top[1].total})`;
              this.addSystemMsg(`🎲 ${gs.roundWinner} won Dice Duel!`);
            }
          }
          this.broadcastState();
        }
      } else if (msg.type === 'dice_reset') {
        gs.duelRolls = {};
        gs.roundWinner = '';
        this.broadcastState();
      }
      return;
    }

    // --- 3D SPIN WHEEL ---
    if (this.game === 'wheel3d') {
      const gs = this.gameState;
      const online = this.connectedPlayers();
      if (msg.type === 'wheel_mode' && WHEEL_PRESETS[msg.mode]) {
        gs.mode = msg.mode;
        if (msg.mode === 'players') {
          gs.items = online.length >= 2
            ? online.map((pl) => `${pl.avatar} ${pl.name}`)
            : ['Partner 1', 'Partner 2', 'Truth', 'Dare', 'Hug', 'Chai'];
        } else {
          gs.items = [...WHEEL_PRESETS[msg.mode].items];
        }
        gs.winnerText = '';
        this.broadcastState();
      } else if (msg.type === 'wheel_spin') {
        if (gs.mode === 'players' && online.length >= 2) {
          gs.items = online.map((pl) => `${pl.avatar} ${pl.name}`);
        }
        const n = Math.max(2, (gs.items || []).length);
        const targetIdx = Math.floor(Math.random() * n);
        const extraTurns = (5 + Math.floor(Math.random() * 3)) * Math.PI * 2;
        const slice = (Math.PI * 2) / n;
        // Deterministic landing angle synchronized to every player in the room
        gs.angle = (gs.angle || 0) + extraTurns + (Math.PI * 2 - ((targetIdx + 0.5) * slice)) - ((gs.angle || 0) % (Math.PI * 2));
        gs.targetIdx = targetIdx;
        gs.spinSeq = (gs.spinSeq || 0) + 1;
        gs.winnerText = gs.items[targetIdx] || '';
        gs.spinnerName = p.name;
        this.addSystemMsg(`🎡 ${p.name} spun the wheel → ${gs.winnerText}`);
        this.broadcastState();
      }
      return;
    }

    // --- CHECKERS 1v1 (Classic 8x8 Tap Board Game) ---
    if (this.game === 'checkers') {
      const gs = this.gameState;
      if (msg.type === 'ck_move' && !gs.winnerName) {
        if (!gs.p2 && pid !== gs.p1) gs.p2 = pid;
        const myCol = pid === gs.p1 ? 'r' : pid === gs.p2 ? 'b' : null;
        if (!myCol || myCol !== gs.turn) return;
        const from = Number(msg.from), to = Number(msg.to);
        const piece = gs.board[from];
        if (!piece || piece.toLowerCase() !== myCol || gs.board[to]) return;
        const fr = Math.floor(from / 8), fc = from % 8, tr = Math.floor(to / 8), tc = to % 8;
        const dr = tr - fr, dc = tc - fc;
        const isKing = piece === 'R' || piece === 'B';
        const fwd = myCol === 'r' ? -1 : 1;

        let valid = false;
        let capturedIdx = -1;
        if (Math.abs(dc) === 1 && ((dr === fwd) || (isKing && Math.abs(dr) === 1))) {
          valid = true;
        } else if (Math.abs(dc) === 2 && ((dr === fwd * 2) || (isKing && Math.abs(dr) === 2))) {
          const mid = ((fr + tr) / 2) * 8 + (fc + tc) / 2;
          const mp = gs.board[mid];
          if (mp && mp.toLowerCase() !== myCol) { valid = true; capturedIdx = mid; }
        }
        if (!valid) return;

        gs.board[from] = null;
        if (capturedIdx >= 0) {
          gs.board[capturedIdx] = null;
          gs.captured[myCol] = (gs.captured[myCol] || 0) + 1;
        }
        // Promote to King!
        gs.board[to] = (myCol === 'r' && tr === 0) ? 'R' : (myCol === 'b' && tr === 7) ? 'B' : piece;
        gs.turn = myCol === 'r' ? 'b' : 'r';

        const rLeft = gs.board.filter((x) => x && x.toLowerCase() === 'r').length;
        const bLeft = gs.board.filter((x) => x && x.toLowerCase() === 'b').length;
        if (rLeft === 0 || bLeft === 0) {
          const wid = rLeft === 0 ? gs.p2 : gs.p1;
          gs.winnerName = this.players.get(wid)?.name || 'Winner';
          const wp = this.players.get(wid); if (wp) { wp.score += 80; wp.wins += 1; }
          this.addSystemMsg(`♟️ ${gs.winnerName} won Checkers!`);
        }
        this.broadcastState();
      } else if (msg.type === 'ck_next') {
        this.startGame('checkers');
      }
      return;
    }

    // --- WHO IS MORE? (Viral Couple Pointing Challenge!) ---
    if (this.game === 'whois') {
      const gs = this.gameState;
      if (msg.type === 'whois_vote' && gs.phase === 'voting' && this.players.has(msg.targetId)) {
        gs.votes[pid] = msg.targetId;
        const needed = Math.max(2, this.connectedPlayers().length);
        if (Object.keys(gs.votes).length >= needed) {
          gs.phase = 'reveal';
          gs.played += 1;
          const vals = Object.values(gs.votes);
          if (vals.every((v) => v === vals[0])) {
            gs.matches += 1;
            for (const id of Object.keys(gs.votes)) { const pl = this.players.get(id); if (pl) pl.score += 25; }
            this.addSystemMsg('🎯 Both agreed! Total sync!');
          }
        }
        this.broadcastState();
      } else if (msg.type === 'whois_reveal' && gs.phase === 'voting') {
        gs.phase = 'reveal';
        if (Object.keys(gs.votes).length > 0) gs.played += 1;
        const vals = Object.values(gs.votes);
        if (vals.length >= 2 && vals.every((v) => v === vals[0])) gs.matches += 1;
        this.broadcastState();
      } else if (msg.type === 'whois_next') {
        const deck = gs.deck || shuffle(WHOIS_PROMPTS);
        const nextIdx = (gs.idx + 1) % deck.length;
        gs.idx = nextIdx; gs.prompt = deck[nextIdx]; gs.votes = {}; gs.phase = 'voting';
        this.broadcastState();
      }
      return;
    }

    // --- FINISH MY SENTENCE (Viral Share-Card Couple Game!) ---
    if (this.game === 'finish') {
      const gs = this.gameState;
      if (msg.type === 'finish_submit' && gs.phase === 'writing') {
        const text = String(msg.text || '').trim().slice(0, 70);
        if (!text) return;
        gs.answers[pid] = text;
        const needed = Math.max(2, this.connectedPlayers().length);
        if (Object.keys(gs.answers).length >= needed) {
          gs.phase = 'reveal';
          for (const id of Object.keys(gs.answers)) { const pl = this.players.get(id); if (pl) pl.score += 20; }
        }
        this.broadcastState();
      } else if (msg.type === 'finish_reveal' && gs.phase === 'writing') {
        gs.phase = 'reveal';
        this.broadcastState();
      } else if (msg.type === 'finish_next') {
        const deck = gs.deck || shuffle(FINISH_PROMPTS);
        const nextIdx = (gs.idx + 1) % deck.length;
        gs.idx = nextIdx; gs.prompt = deck[nextIdx]; gs.answers = {}; gs.phase = 'writing';
        gs.round = (gs.round || 1) + 1;
        this.broadcastState();
      }
      return;
    }

    // --- DOTS & BOXES (2P Tap Strategy) ---
    if (this.game === 'dots') {
      const gs = this.gameState;
      if (msg.type === 'dots_edge' && !gs.winnerName) {
        if (!gs.p2 && pid !== gs.p1) gs.p2 = pid;
        if (pid !== gs.turn) return;
        const arr = msg.dir === 'h' ? gs.h : msg.dir === 'v' ? gs.v : null;
        const idx = Number(msg.idx);
        if (!arr || idx < 0 || idx >= 12 || arr[idx]) return;
        arr[idx] = pid;

        let claimed = 0;
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const bi = r * 3 + c;
            if (gs.boxes[bi]) continue;
            const top = gs.h[r * 3 + c];
            const bot = gs.h[(r + 1) * 3 + c];
            const lft = gs.v[r * 4 + c];
            const rgt = gs.v[r * 4 + c + 1];
            if (top && bot && lft && rgt) {
              gs.boxes[bi] = pid;
              claimed += 1;
            }
          }
        }
        if (claimed === 0) gs.turn = pid === gs.p1 ? (gs.p2 || gs.p1) : gs.p1;
        if (gs.boxes.every(Boolean)) {
          const counts = checkDotsWinner(gs.boxes);
          const s1 = counts[gs.p1] || 0;
          const s2 = counts[gs.p2] || 0;
          const winId = s1 >= s2 ? gs.p1 : gs.p2;
          gs.winnerName = this.players.get(winId)?.name || 'Winner';
          const wp = this.players.get(winId); if (wp) { wp.score += 60; wp.wins += 1; }
          this.addSystemMsg(`✏️ ${gs.winnerName} won Dots & Boxes (${s1}-${s2})!`);
        }
        this.broadcastState();
      } else if (msg.type === 'dots_next') {
        this.startGame('dots');
      }
      return;
    }

    // --- MOST LIKELY TO (Mobile Party Voting) ---
    if (this.game === 'likely') {
      const gs = this.gameState;
      if (msg.type === 'likely_vote' && gs.phase === 'voting' && this.players.has(msg.targetId)) {
        gs.votes[pid] = msg.targetId;
        if (Object.keys(gs.votes).length >= Math.max(2, this.connectedPlayers().length)) {
          gs.phase = 'reveal';
          const counts = {};
          for (const t of Object.values(gs.votes)) counts[t] = (counts[t] || 0) + 1;
          const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
          if (top) {
            const name = this.players.get(top[0])?.name || 'Player';
            this.addSystemMsg(`👀 ${name} won "${gs.prompt}"!`);
          }
        }
        this.broadcastState();
      } else if (msg.type === 'likely_reveal') {
        gs.phase = 'reveal';
        this.broadcastState();
      } else if (msg.type === 'likely_next') {
        const nextIdx = (gs.idx + 1) % gs.deck.length;
        gs.idx = nextIdx; gs.prompt = gs.deck[nextIdx]; gs.votes = {}; gs.phase = 'voting';
        this.broadcastState();
      }
      return;
    }

    // --- NUMBER BLITZ (1->16 Mobile Speed Race) ---
    if (this.game === 'nblitz') {
      const gs = this.gameState;
      if (msg.type === 'nblitz_tap') {
        const num = Number(msg.num);
        const cur = gs.progress[pid] || 0;
        if (num === cur + 1) {
          gs.progress[pid] = num;
          if (num === 16 && !gs.finishTimes[pid]) {
            const ms = Date.now() - gs.startedAt;
            gs.finishTimes[pid] = ms;
            const rank = Object.keys(gs.finishTimes).length;
            p.score += rank === 1 ? 100 : rank === 2 ? 65 : 35;
            if (rank === 1) p.wins += 1;
            this.addSystemMsg(`⚡ ${p.name} finished #${rank} in ${(ms / 1000).toFixed(2)}s!`);
          }
          this.broadcastState();
        }
      } else if (msg.type === 'nblitz_next') {
        this.startGame('nblitz');
      }
      return;
    }

    // --- MEMORY DUEL ---
    if (this.game === 'mduel') {
      const gs = this.gameState;
      if (msg.type === 'mduel_claim' && !gs.winnerName) {
        const i1 = Number(msg.a), i2 = Number(msg.b);
        const c1 = gs.cards[i1], c2 = gs.cards[i2];
        if (c1 && c2 && i1 !== i2 && !c1.matchedBy && !c2.matchedBy && c1.sym === c2.sym) {
          const col = ARENA_COLORS[[...this.players.keys()].indexOf(pid) % ARENA_COLORS.length];
          c1.matchedBy = p.name; c1.color = col;
          c2.matchedBy = p.name; c2.color = col;
          gs.scores[pid] = (gs.scores[pid] || 0) + 1;
          p.score += 25;
          if (gs.cards.every((c) => c.matchedBy)) {
            const top = Object.entries(gs.scores).sort((a, b) => b[1] - a[1])[0];
            gs.winnerName = top ? (this.players.get(top[0])?.name || 'Winner') : p.name;
            if (top && this.players.get(top[0])) this.players.get(top[0]).wins += 1;
            this.addSystemMsg(`🧩 ${gs.winnerName} won Memory Duel!`);
          }
          this.broadcastState();
        }
      } else if (msg.type === 'mduel_next') {
        this.startGame('mduel');
      }
      return;
    }

    // --- TYPING RACE ---
    if (this.game === 'typing') {
      if (msg.type === 'typing_progress') {
        const pct = Math.max(0, Math.min(100, Number(msg.pct) || 0));
        const wpm = Math.max(0, Math.min(260, Math.round(Number(msg.wpm) || 0)));
        const acc = Math.max(0, Math.min(100, Math.round(Number(msg.acc) || 100)));
        const done = pct >= 100;
        this.gameState.progress[pid] = { pct, wpm, acc, done };
        if (done && !this.gameState.finishOrder.includes(pid)) {
          this.gameState.finishOrder.push(pid);
          const rank = this.gameState.finishOrder.length;
          p.score += rank === 1 ? 120 : rank === 2 ? 80 : rank === 3 ? 55 : 30;
          if (rank === 1) p.wins += 1;
          this.addSystemMsg(`🏁 ${p.name} finished #${rank} (${wpm} WPM)!`);
        }
        this.broadcastState();
      }
      if (msg.type === 'typing_next') this.startGame('typing');
      return;
    }

    // --- ARENA BLASTER ---
    if (this.game === 'arena') {
      const gs = this.gameState;
      if (!gs.entities[pid]) {
        gs.entities[pid] = { x: 100 + Math.random() * 440, y: 80 + Math.random() * 220, color: randFrom(ARENA_COLORS), hp: 3, kills: 0, deadUntil: 0 };
      }
      const me = gs.entities[pid];
      if (msg.type === 'arena_move') {
        if (Date.now() < me.deadUntil) return;
        me.x = Math.max(20, Math.min(620, Number(msg.x) || me.x));
        me.y = Math.max(20, Math.min(360, Number(msg.y) || me.y));
        this.broadcast({ type: 'arena_sync', id: pid, x: me.x, y: me.y, hp: me.hp, kills: me.kills, deadUntil: me.deadUntil });
      }
      if (msg.type === 'arena_fire') {
        if (Date.now() < me.deadUntil) return;
        const shot = { id: `${Date.now()}-${Math.random()}`, owner: pid, x: me.x, y: me.y, vx: Number(msg.vx) || 0, vy: Number(msg.vy) || 0, color: me.color };
        this.broadcast({ type: 'arena_shot', shot });
        // Immediate authoritative ray check along shot vector
        const len = Math.hypot(shot.vx, shot.vy) || 1;
        const ux = shot.vx / len, uy = shot.vy / len;
        for (const [tid, target] of Object.entries(gs.entities)) {
          if (tid === pid || Date.now() < target.deadUntil) continue;
          const dx = target.x - me.x, dy = target.y - me.y;
          const proj = dx * ux + dy * uy;
          if (proj > 0 && proj < 260) {
            const perp = Math.abs(dx * -uy + dy * ux);
            if (perp < 22) {
              target.hp -= 1;
              if (target.hp <= 0) {
                target.hp = 3;
                target.deadUntil = Date.now() + 2200;
                target.x = 60 + Math.random() * 520;
                target.y = 60 + Math.random() * 260;
                me.kills += 1;
                p.score += 50;
                this.addSystemMsg(`💥 ${p.name} blasted ${this.players.get(tid)?.name || 'bot'}!`);
                this.broadcastState();
              } else {
                this.broadcast({ type: 'arena_sync', id: tid, x: target.x, y: target.y, hp: target.hp, kills: target.kills, deadUntil: target.deadUntil });
              }
              break;
            }
          }
        }
      }
      return;
    }

    // --- TUG OF WAR ---
    if (this.game === 'tug') {
      const gs = this.gameState;
      if (msg.type === 'tug_pull' && !gs.winner) {
        const team = gs.teams[pid] || (Math.random() < 0.5 ? 'red' : 'blue');
        gs.teams[pid] = team;
        gs.rope = Math.max(-100, Math.min(100, gs.rope + (team === 'red' ? -4 : 4)));
        gs.taps[pid] = (gs.taps[pid] || 0) + 1;
        if (gs.rope <= -100 || gs.rope >= 100) {
          gs.winner = gs.rope <= -100 ? 'red' : 'blue';
          for (const pl of this.connectedPlayers()) if (gs.teams[pl.id] === gs.winner) { pl.score += 60; pl.wins += 1; }
          this.addSystemMsg(`🎉 Team ${gs.winner.toUpperCase()} won Tug-of-War!`);
        }
        this.broadcastState();
      }
      if (msg.type === 'tug_next') this.startGame('tug');
      return;
    }

    // --- OFFICE IMPOSTOR (Hold-to-Peek, Turn-by-Turn -> Voting, Multi-Round Rules!) ---
    if (this.game === 'impostor') {
      const gs = this.gameState;
      const activeHost = this.ensureHost();
      if (msg.type === 'impostor_config' && pid === activeHost) {
        this.startImpostorMatch(msg.config || {});
      } else if (msg.type === 'impostor_turn_done' && gs.phase === 'answer' && (pid === gs.currentTurnId || pid === this.hostId)) {
        const cleanClue = String(msg.clue || '').trim().slice(0, 60);
        const turnPlayer = this.players.get(gs.currentTurnId);
        gs.clues = gs.clues || {};
        if (cleanClue) {
          gs.clues[gs.currentTurnId] = cleanClue;
          this.chat.push({
            id: `${Date.now()}-${Math.random()}`,
            playerId: gs.currentTurnId,
            name: turnPlayer?.name || p.name,
            avatar: turnPlayer?.avatar || p.avatar,
            text: cleanClue,
            at: Date.now(),
          });
          if (this.chat.length > 40) this.chat.shift();
        } else if (gs.currentTurnId && !gs.clues[gs.currentTurnId]) {
          gs.clues[gs.currentTurnId] = '🗣️ Spoken';
        }
        this.advanceImpostorTurn(false);
      } else if (msg.type === 'impostor_start_vote' && gs.phase === 'answer' && pid === this.hostId) {
        this.startImpostorVotingPhase();
      } else if (msg.type === 'impostor_vote' && gs.phase === 'voting') {
        const aliveOnline = (gs.aliveIds || []).filter((id) => this.players.get(id)?.connected);
        if (!aliveOnline.includes(pid)) return;
        const target = msg.targetId === 'skip' ? 'skip' : msg.targetId;
        if (target !== 'skip' && !aliveOnline.includes(target)) return;
        gs.votes[pid] = target;
        const votedAlive = Object.keys(gs.votes).filter((id) => aliveOnline.includes(id));
        if (votedAlive.length >= Math.max(1, aliveOnline.length)) {
          this.resolveImpostorRound(false);
        } else {
          this.broadcastState();
        }
      } else if (msg.type === 'impostor_guess' && gs.phase === 'impostor_guess' && (gs.impostorIds || []).includes(pid)) {
        this.finishImpostorGuess(msg.guess);
      } else if (msg.type === 'impostor_end_round' && (gs.phase === 'voting' || gs.phase === 'answer') && pid === this.hostId) {
        this.resolveImpostorRound(false);
      } else if (msg.type === 'impostor_continue' && gs.phase === 'round_result') {
        gs.round = (gs.round || 1) + 1;
        this.addSystemMsg(`Round ${gs.round}/${gs.config?.maxRounds || 3} — ${gs.config?.answerSec || 30}s to give clues!`);
        this.startImpostorAnswerPhase();
      } else if (msg.type === 'impostor_reveal') {
        this.clearTimers();
        gs.phase = 'reveal';
        gs.winner = gs.winner || 'impostor';
        this.broadcastState();
      } else if (msg.type === 'impostor_next') {
        this.startImpostorMatch(gs.config || {});
      }
      return;
    }

    // --- HOT POTATO BOMB ---
    if (this.game === 'bomb') {
      const gs = this.gameState;
      if (msg.type === 'bomb_answer' && gs.phase === 'ticking' && pid === gs.holderId) {
        if (String(msg.val) === String(gs.answer)) {
          const others = this.connectedPlayers().filter((x) => x.id !== pid);
          const next = others.length ? randFrom(others).id : pid;
          const left = Math.max(4500, gs.explodesAt - Date.now() + 900);
          p.score += 15;
          this.startBombRound(next, left);
        }
      }
      if (msg.type === 'bomb_next') this.startGame('bomb');
      return;
    }

    // --- BUZZER BLITZ ---
    if (this.game === 'buzzer') {
      const gs = this.gameState;
      if (msg.type === 'buzzer_hit' && gs.open) {
        if (!gs.buzzes.some((b) => b.id === pid)) {
          gs.buzzes.push({ id: pid, name: p.name, avatar: p.avatar, ms: Date.now() - gs.openedAt });
          if (gs.buzzes.length === 1) p.score += 15;
          this.broadcastState();
        }
      } else if (msg.type === 'buzzer_award' && pid === this.hostId) {
        const target = this.players.get(msg.targetId);
        if (target) {
          target.score += 50;
          this.addSystemMsg(`✅ Host awarded ${target.name} +50 pts!`);
          this.startGame('buzzer');
        }
      }
      if (msg.type === 'buzzer_reset') this.startGame('buzzer');
      return;
    }

    // --- DRAW & GUESS (Skribbl.io Style — 100% Client Canvas Work) ---
    if (this.game === 'draw') {
      if (msg.type === 'draw_choose' && pid === this.gameState.drawerId && this.gameState.phase === 'choosing') {
        const picked = (this.gameState.wordChoices || []).find((w) => w === msg.word);
        if (picked) this.lockDrawWord(picked);
      } else if (msg.type === 'draw_stroke' && pid === this.gameState.drawerId && this.gameState.phase === 'drawing') {
        const st = msg.stroke;
        if (st && (st.t === 'f' || (Array.isArray(st.pts) && st.pts.length <= 200))) {
          this.gameState.strokes.push(st);
          if (this.gameState.strokes.length > 260) this.gameState.strokes.shift();
          this.broadcast({ type: 'draw_stroke', stroke: st });
        }
      } else if (msg.type === 'draw_undo' && pid === this.gameState.drawerId && this.gameState.phase === 'drawing') {
        if (this.gameState.strokes.length) {
          this.gameState.strokes.pop();
          this.broadcastState();
        }
      } else if (msg.type === 'draw_clear' && pid === this.gameState.drawerId) {
        this.gameState.strokes = [];
        this.broadcast({ type: 'draw_clear' });
      } else if (msg.type === 'draw_skip' && (pid === this.gameState.drawerId || pid === this.hostId) && (this.gameState.phase === 'drawing' || this.gameState.phase === 'choosing')) {
        this.addSystemMsg(`${p.name} skipped to fresh choices!`);
        this.startDrawRound(this.gameState.drawerId);
      } else if (msg.type === 'draw_next') {
        const online = this.connectedPlayers();
        if (!online.length) return;
        const idx = online.findIndex((x) => x.id === this.gameState.drawerId);
        const nextDrawer = online[(idx + 1) % online.length];
        this.startDrawRound(nextDrawer.id);
      }
      return;
    }

    // --- TANK WAR 3D (Ultra-Light Relay: 100% Physics & 3D on Client!) ---
    if (this.game === 'tankwar') {
      const gs = this.gameState;
      if (msg.type === 'tank_pos') {
        this.broadcast({
          type: 'tank_pos', id: pid, name: p.name, avatar: p.avatar,
          x: Number(msg.x) || 0, z: Number(msg.z) || 0,
          rot: Number(msg.rot) || 0, turret: Number(msg.turret) || 0, hp: Number(msg.hp) || 100,
        });
      } else if (msg.type === 'tank_fire') {
        this.broadcast({
          type: 'tank_fire', id: pid,
          x: Number(msg.x) || 0, z: Number(msg.z) || 0,
          vx: Number(msg.vx) || 0, vz: Number(msg.vz) || 0, kind: String(msg.kind || 'std').slice(0, 8),
        });
      } else if (msg.type === 'tank_kill') {
        gs.kills[pid] = (gs.kills[pid] || 0) + 1;
        p.score += 50;
        const victimName = String(msg.victim || 'Enemy').slice(0, 20);
        gs.lastEvent = `💥 ${p.name} destroyed ${victimName}!`;
        this.broadcast({ type: 'tank_kill', id: pid, victim: victimName, lastEvent: gs.lastEvent });
        this.broadcastState();
      } else if (msg.type === 'tank_next') {
        this.startGame('tankwar');
      }
      return;
    }

    // --- TURBO DRIFT RACE (Ultra-Light Relay: 100% Physics & AI Karts on Client!) ---
    if (this.game === 'kartrace') {
      const gs = this.gameState;
      if (msg.type === 'kart_pos') {
        this.broadcast({
          type: 'kart_pos', id: pid, name: p.name, avatar: p.avatar,
          x: Number(msg.x) || 0, y: Number(msg.y) || 0, a: Number(msg.a) || 0,
          lap: Number(msg.lap) || 1, prog: Number(msg.prog) || 0,
        });
      } else if (msg.type === 'kart_hazard') {
        this.broadcast({ type: 'kart_hazard', id: pid, kind: msg.kind === 'zap' ? 'zap' : 'banana', x: Number(msg.x) || 0, y: Number(msg.y) || 0 });
      } else if (msg.type === 'kart_finish' && !gs.finishOrder.includes(pid)) {
        gs.finishOrder.push(pid);
        const rank = gs.finishOrder.length;
        const pts = rank === 1 ? 150 : rank === 2 ? 100 : rank === 3 ? 65 : 35;
        p.score += pts;
        if (rank === 1) p.wins += 1;
        gs.lastEvent = `🏁 ${p.name} finished #${rank}! (+${pts})`;
        this.addSystemMsg(gs.lastEvent);
        this.broadcastState();
      } else if (msg.type === 'kart_next') {
        this.startGame('kartrace');
      }
      return;
    }

    // --- TIC-TAC-TOE ---
    if (this.game === 'ttt') {
      if (msg.type === 'ttt_join') {
        if (!this.gameState.xId || this.gameState.xId === pid) this.gameState.xId = pid;
        else if (!this.gameState.oId && this.gameState.xId !== pid) this.gameState.oId = pid;
        this.broadcastState();
      } else if (msg.type === 'ttt_move') {
        const idx = Number(msg.idx), gs = this.gameState;
        if (gs.winner || idx < 0 || idx > 8 || gs.board[idx]) return;
        if (pid !== (gs.turn === 'X' ? gs.xId : gs.oId)) return;
        gs.board[idx] = gs.turn;
        const res = checkTttWinner(gs.board);
        if (res) {
          gs.winner = res.winner; gs.winLine = res.line;
          if (res.winner === 'X' || res.winner === 'O') {
            const wp = this.players.get(res.winner === 'X' ? gs.xId : gs.oId);
            if (wp) { wp.score += 100; wp.wins += 1; }
          }
        } else gs.turn = gs.turn === 'X' ? 'O' : 'X';
        this.broadcastState();
      } else if (msg.type === 'ttt_rematch') {
        const online = this.connectedPlayers();
        this.gameState = { board: Array(9).fill(null), xId: this.gameState.oId || online[0]?.id || null, oId: this.gameState.xId || online[1]?.id || null, turn: 'X', winner: null, winLine: [] };
        this.broadcastState();
      }
      return;
    }

    // --- BAGCHAL ONLINE 1v1 ---
    if (this.game === 'bagchal') {
      const gs = this.gameState;
      if (msg.type === 'bagchal_join') {
        if (!gs.gId || gs.gId === pid) gs.gId = pid;
        else if (!gs.tId && gs.gId !== pid) gs.tId = pid;
        this.broadcastState();
      } else if (msg.type === 'bagchal_move' && !gs.winner) {
        if (pid !== (gs.turn === 'G' ? gs.gId : gs.tId)) return;
        const m = msg.move;
        if (!m) return;
        if (gs.turn === 'G') {
          if (gs.goatsLeft > 0 && m.type === 'place' && m.to >= 0 && m.to < 25 && !gs.board[m.to]) {
            gs.board[m.to] = 'G'; gs.goatsLeft -= 1; gs.turn = 'T';
          } else if (gs.goatsLeft === 0 && m.type === 'move' && gs.board[m.from] === 'G' && !gs.board[m.to] && bagchalNeighbors(m.from).includes(m.to)) {
            gs.board[m.to] = 'G'; gs.board[m.from] = null; gs.turn = 'T';
          } else return;
        } else {
          if (m.type === 'capture' && gs.board[m.from] === 'T' && gs.board[m.mid] === 'G' && !gs.board[m.to] && bagchalJumps(m.from).some((j) => j.mid === m.mid && j.to === m.to)) {
            gs.board[m.to] = 'T'; gs.board[m.from] = null; gs.board[m.mid] = null; gs.captured += 1; gs.turn = 'G';
          } else if (m.type === 'move' && gs.board[m.from] === 'T' && !gs.board[m.to] && bagchalNeighbors(m.from).includes(m.to)) {
            gs.board[m.to] = 'T'; gs.board[m.from] = null; gs.turn = 'G';
          } else return;
        }
        if (gs.captured >= 5) { gs.winner = 'T'; const wp = this.players.get(gs.tId); if (wp) { wp.score += 120; wp.wins += 1; } }
        else if (!bagchalCanTigerMove(gs.board)) { gs.winner = 'G'; const wp = this.players.get(gs.gId); if (wp) { wp.score += 120; wp.wins += 1; } }
        this.broadcastState();
      } else if (msg.type === 'bagchal_rematch') {
        const online = this.connectedPlayers();
        this.gameState = initBagchal(gs.tId || online[0]?.id || null, gs.gId || online[1]?.id || null);
        this.broadcastState();
      }
      return;
    }

    // --- REACTION / TRIVIA / RPS ---
    if (this.game === 'reaction') {
      const gs = this.gameState;
      if (msg.type === 'reaction_tap') {
        if ((gs.phase === 'waiting' || gs.phase === 'fakeout') && !gs.falseStarts.includes(pid)) {
          gs.falseStarts.push(pid); p.score = Math.max(0, p.score - 20); this.broadcastState();
        } else if (gs.phase === 'go' && gs.times[pid] === undefined && !gs.falseStarts.includes(pid)) {
          gs.times[pid] = Math.max(1, Date.now() - gs.goAt);
          const rank = Object.keys(gs.times).length;
          p.score += rank === 1 ? 100 : rank === 2 ? 60 : 30;
          if (rank === 1) p.wins += 1;
          if (Object.keys(gs.times).length >= this.connectedPlayers().filter((x) => !gs.falseStarts.includes(x.id)).length) gs.phase = 'result';
          this.broadcastState();
        }
      } else if (msg.type === 'reaction_next') this.startReactionRound((gs.round || 1) + 1);
      return;
    }

    if (this.game === 'trivia') {
      const gs = this.gameState;
      if (msg.type === 'trivia_answer' && gs.phase === 'question' && gs.answers[pid] === undefined) {
        gs.answers[pid] = Number(msg.idx);
        const mult = gs.doublePts ? 2 : 1;
        if (Number(msg.idx) === gs.correctIndex) p.score += mult * Math.max(40, Math.round(120 - ((Date.now() - gs.askedAt) / 1000) * 5));
        if (Object.keys(gs.answers).length >= Math.max(1, this.connectedPlayers().length)) gs.phase = 'reveal';
        this.broadcastState();
      } else if (msg.type === 'trivia_reveal') { gs.phase = 'reveal'; this.broadcastState(); }
      else if (msg.type === 'trivia_next') {
        const nextIdx = gs.idx + 1;
        if (nextIdx >= gs.deck.length) this.startGame('trivia');
        else {
          const q = gs.deck[nextIdx];
          const doublePts = nextIdx > 0 && Math.random() < 0.28;
          this.gameState = { ...gs, idx: nextIdx, phase: 'question', answers: {}, q: q.q, opts: q.opts, correctIndex: q.a, qNum: nextIdx + 1, totalQ: gs.deck.length, askedAt: Date.now(), doublePts };
          this.broadcastState();
        }
      }
      return;
    }

    if (this.game === 'rps') {
      const gs = this.gameState;
      if (msg.type === 'rps_pick' && gs.phase === 'picking' && ['rock', 'paper', 'scissors'].includes(msg.choice)) {
        gs.picks[pid] = msg.choice;
        if (Object.keys(gs.picks).length >= Math.max(2, this.connectedPlayers().length)) {
          const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
          const entries = Object.entries(gs.picks);
          const unique = [...new Set(entries.map(([, c]) => c))];
          const mult = gs.doubleStakes ? 2 : 1;
          if (unique.length === 2) {
            const winChoice = beats[unique[0]] === unique[1] ? unique[0] : unique[1];
            const winners = entries.filter(([, c]) => c === winChoice).map(([id]) => {
              const wp = this.players.get(id); if (wp) { wp.score += 50 * mult; wp.wins += 1; }
              return wp?.name || 'Player';
            });
            gs.lastResult = `${winners.join(' & ')} won with ${winChoice}!${gs.doubleStakes ? ' (2× STAKES!)' : ''}`;
          } else gs.lastResult = 'Draw — everyone matched or split 3 ways!';
          gs.phase = 'reveal';
        }
        this.broadcastState();
      } else if (msg.type === 'rps_next') {
        this.gameState = { phase: 'picking', round: (gs.round || 1) + 1, picks: {}, lastResult: '', doubleStakes: Math.random() < 0.3 };
        this.broadcastState();
      }
    }
  }

  async fetch(request) {
    await this.ensureLoaded();
    const url = new URL(request.url);
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response(JSON.stringify({ ok: true, players: this.connectedPlayers().length, game: this.game, pendingGame: this.pendingGame || null }), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    // Cancel any pending idle cleanup alarm because a player is active.
    this.state.waitUntil?.(this.state.storage.deleteAlarm?.());

    this.pruneStalePlayers();
    const pid = String(url.searchParams.get('pid') || crypto.randomUUID()).slice(0, 36);
    const name = String(url.searchParams.get('name') || 'Guest').trim().slice(0, 20) || 'Guest';
    const avatar = String(url.searchParams.get('avatar') || '🎮').slice(0, 4);
    const wantedGameRaw = String(url.searchParams.get('game') || '').trim().toLowerCase();
    const wantedGame = wantedGameRaw && wantedGameRaw !== 'lobby' && VALID_GAMES.has(wantedGameRaw) ? wantedGameRaw : null;

    if (!this.players.has(pid)) {
      this.players.set(pid, { id: pid, name, avatar, score: 0, wins: 0, connected: true, lastSeen: Date.now(), disconnectedAt: null });
      this.addSystemMsg(`${avatar} ${name} joined the room.`);
      this.track('room_join');
    } else {
      const existing = this.players.get(pid);
      existing.name = name; existing.avatar = avatar; existing.connected = true; existing.lastSeen = Date.now(); existing.disconnectedAt = null;
    }
    if (!this.hostId || !this.players.get(this.hostId)?.connected) this.hostId = pid;

    this.sessions.set(server, pid);

    // Preserve the game the creator selected before creating the room!
    if (wantedGame && this.game === 'lobby' && pid === this.hostId && !this.pendingGame) {
      if (SOLO_LAUNCHABLE_GAMES.has(wantedGame)) {
        this.startGame(wantedGame);
      } else {
        this.pendingGame = wantedGame;
        this.broadcastState();
      }
    } else {
      this.broadcastState();
    }

    server.addEventListener('message', (ev) => {
      try { this.handleMessage(server, pid, JSON.parse(ev.data)); } catch { /* ignore */ }
    });
    const onLeave = () => {
      this.sessions.delete(server);
      if (![...this.sessions.values()].includes(pid) && this.players.has(pid)) {
        this.disconnectPlayer(pid, 'left');
      }
    };
    server.addEventListener('close', onLeave);
    server.addEventListener('error', onLeave);
    return new Response(null, { status: 101, webSocket: client });
  }
}

// Anonymous aggregate gameplay metrics store (ZERO PII, ZERO chat/voice content, ZERO cookies).
export class AnalyticsStore {
  constructor(state) {
    this.state = state;
    this.data = null;
  }

  async load() {
    if (this.data) return this.data;
    this.data = (await this.state.storage.get('metrics')) || {
      totals: {
        visits: 0,
        room_joins: 0,
        game_plays: 0,
        solo_plays: 0,
        voice_joins: 0,
        reactions: 0,
        icebreakers: 0,
        device_mobile: 0,
        device_desktop: 0,
      },
      games: {},
      daily: {},
    };
    return this.data;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const data = await this.load();
    if (request.method === 'POST' && url.pathname === '/inc') {
      try {
        const body = await request.json();
        const event = String(body.event || '').slice(0, 24);
        const game = String(body.game || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 24);
        const device = body.device === 'mobile' ? 'mobile' : body.device === 'desktop' ? 'desktop' : '';
        const day = new Date().toISOString().slice(0, 10);

        if (!data.daily[day]) data.daily[day] = { visits: 0, game_plays: 0, room_joins: 0 };
        // Keep last 45 days only
        const dayKeys = Object.keys(data.daily).sort();
        while (dayKeys.length > 45) delete data.daily[dayKeys.shift()];

        if (event === 'visit') {
          data.totals.visits += 1;
          data.daily[day].visits += 1;
          if (device === 'mobile') data.totals.device_mobile += 1;
          else if (device === 'desktop') data.totals.device_desktop += 1;
        } else if (event === 'room_join') {
          data.totals.room_joins += 1;
          data.daily[day].room_joins += 1;
        } else if (event === 'game_play') {
          data.totals.game_plays += 1;
          data.daily[day].game_plays += 1;
          if (game) data.games[game] = (data.games[game] || 0) + 1;
        } else if (event === 'solo_play') {
          data.totals.solo_plays += 1;
          data.daily[day].game_plays += 1;
          if (game) data.games[game] = (data.games[game] || 0) + 1;
        } else if (event === 'voice_join') data.totals.voice_joins += 1;
        else if (event === 'reaction') data.totals.reactions += 1;
        else if (event === 'icebreaker') data.totals.icebreakers += 1;

        await this.state.storage.put('metrics', data);
        return new Response(JSON.stringify({ ok: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
      } catch {
        return new Response(JSON.stringify({ ok: false }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
    }
    if (request.method === 'GET' && url.pathname === '/summary') {
      const topGames = Object.entries(data.games || {})
        .sort((a, b) => b[1] - a[1])
        .map(([game, plays]) => ({ game, plays }));
      return new Response(JSON.stringify({ ok: true, totals: data.totals, topGames, daily: data.daily }), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }
    return new Response('Not found', { status: 404, headers: CORS });
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(request.url);
    if (url.pathname === '/api/health') {
      return new Response(JSON.stringify({ ok: true, service: 'play-arcade-api', durableObjects: Boolean(env.ROOMS), metrics: Boolean(env.METRICS), games: VALID_GAMES.size - 1 }), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }
    if (url.pathname === '/api/event' && request.method === 'POST' && env.METRICS) {
      const stub = env.METRICS.get(env.METRICS.idFromName('global'));
      return stub.fetch('https://metrics/inc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: await request.text() });
    }
    if (url.pathname === '/api/metrics' && request.method === 'GET' && env.METRICS) {
      const provided = url.searchParams.get('key') || request.headers.get('X-Metrics-Key') || '';
      if (!env.METRICS_KEY || provided !== env.METRICS_KEY) {
        return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
      const stub = env.METRICS.get(env.METRICS.idFromName('global'));
      return stub.fetch('https://metrics/summary');
    }
    const m = url.pathname.match(/^\/api\/room\/([A-Za-z0-9]{3,8})(\/ws)?$/);
    if (m) return env.ROOMS.get(env.ROOMS.idFromName(m[1].toUpperCase())).fetch(request);
    return new Response(JSON.stringify({ ok: false, message: 'Not found' }), { status: 404, headers: { ...CORS, 'Content-Type': 'application/json' } });
  },
};
