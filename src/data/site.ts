// All site content lives here.
// Anything left empty shows as "coming soon" on the site (or is hidden), so it's always safe to share.
// Writing rule: every label should make sense to someone outside tech.

export const me = {
  name: 'Hati',
  role: 'Creative technologist', // what you do, in plain words
  thread: 'Running 2027 as an MVP year: small experiments, shipped fast, learned in public.', // the headline idea
  lookingFor: '', // the kind of clients & collaborators you want next
  location: '',
  email: '', // leave empty to show "contact details coming soon"
  links: [] as { label: string; href: string }[], // e.g. { label: 'LinkedIn', href: 'https://...' }
  calendly: 'https://calendly.com/tmhatidzhe/30min', // your Calendly link for coffee chats, e.g. 'https://calendly.com/you/coffee'
  chess: '', // your chess.com username, e.g. 'hati_panda'
};

// ---------- Desk homepage + record-crate About ----------
export const profile = {
  // What you think and talk about (professional).
  thinking: ['AI & AI safety', 'the future of work', 'soft skills & critical thinking', 'design, UX & education', 'European startups'],
  talks: ['AI', 'AI safety', 'future of work', 'soft skills', 'critical thinking', 'innovation', 'design', 'UX', 'education', 'startups', 'European startup scene'],
  // Honest quirks, shown as "known bugs".
  knownBugs: ['thinks at 100 mph', 'does a hundred things at once', 'possibly a doxastic voluntarist (unconfirmed)'],
  // About me, as record sleeves in a crate. hand: handwritten title.
  crate: [
    { t: 'creative technologist', bg: '#f5ef4a', c: '#111', hand: true },
    { t: 'MVP year', bg: '#111', c: '#fff' },
    { t: 'language geek', bg: '#ffffff', c: '#111', hand: true },
    { t: 'film photographer', bg: '#c2411e', c: '#fff' },
    { t: 'coffee lover', bg: '#e9d8bf', c: '#111', hand: true },
    { t: 'piano', bg: '#2a4fb5', c: '#fff' },
    { t: 'sudoku, candles, vinyl', bg: '#c8b6f0', c: '#111', hand: true },
    { t: 'books', bg: '#ffffff', c: '#111' },
  ],
};

// ---------- Recent favourite coffee places (the receipt next to the cup) ----------
// e.g. { name: 'Café name', city: 'Sofia', note: 'flat white' }
export const coffeeSpots: { name: string; city?: string; note?: string; link?: string }[] = [
  { name: 'Downstairs at Dillons' },
  { name: 'Chief Coffee' },
];

// ---------- Pay it forward (caffè sospeso) ----------
// link: the page where people chip in for a coffee and leave a message (e.g. a Ko-fi or Buy Me a Coffee page).
// proof: photos of the coffees you paid forward. Put the images in public/pay-it-forward/ and list them here, e.g.
//   { src: '/pay-it-forward/01.jpg', date: 'Jan 2027', caption: 'Flat white for whoever came in next', from: 'Sam' }
// Tip: post proof a few days later and leave out where it was, so nobody can work out where you'll be.
export const payItForward = {
  link: '',
  proof: [] as { src: string; date?: string; caption?: string; from?: string }[],
};

// ---------- Collections shown in the 3D room ----------
// Cameras sit on the top shelf of the bookshelf. e.g. { name: 'Pentax K1000', year: '1976' }
export const cameras: { name: string; year?: string; note?: string }[] = [];
// Records in the vinyl crate on the desk. e.g. { title: 'Kind of Blue', artist: 'Miles Davis' }
export const vinyl: { title: string; artist: string }[] = [];

// ---------- The record on the turntable ----------
// Change this whenever you like. Use ONE source:
//   spotify: an album, playlist or track link from Spotify (Share → Copy link)
//   audio:   your own recording, put the file in public/music/ and write '/music/name.mp3'
// Never upload commercial music files: that's copyright infringement on a public site.
export const record: { title: string; artist: string; spotify?: string; audio?: string; note?: string } = {
  title: 'Pain (Remastered)',
  artist: 'Blackfield',
  spotify: 'https://open.spotify.com/track/3MXYltiR2do7QZm5vIpIxH',
};
// The text shown for the record, or '' when the turntable is empty.
export const nowPlaying = record.title ? `${record.title}${record.artist ? ' · ' + record.artist : ''}` : '';

// ---------- The 2027 experiment board: one piece per month ----------
// status: 'planned' | 'running' | 'shipped'. Months without an entry show "coming soon".
// e.g. { month: 'Jan', title: 'A newsletter about AI & education', status: 'running', link: '...' }
export const experiments: { month: string; title: string; status: 'planned' | 'running' | 'shipped'; link?: string }[] = [];

// Plain-language names for the release-note labels.
export const kindLabel: Record<string, string> = {
  added: 'New',
  changed: 'Changed',
  fixed: 'Fixed',
  breaking: 'Big change',
  deprecated: 'Let go of',
  planned: 'Coming up',
};

// ---------- About: the update notes of you ----------
type Kind = 'added' | 'changed' | 'fixed' | 'breaking' | 'deprecated' | 'planned';
export const about = {
  version: '', // e.g. 'v3.2' once you add releases
  updated: '', // e.g. 'Dec 2026'
  // e.g. { n: '12', l: 'clients served', d: '+4 this year' }
  stats: [] as { n: string; l: string; d?: string }[],
  // A short note from you, one string per paragraph.
  note: [] as string[],
  // Newest first. tag: 'next' for the roadmap, 'latest' for the current version.
  // e.g. { v: 'v3.2', date: '2026', label: 'current version', tag: 'latest', items: [['added', 'Started running projects end to end']] }
  releases: [] as { v: string; date: string; label?: string; tag?: 'next' | 'latest' | ''; items: [Kind, string][] }[],
  // e.g. { name: 'Building things', share: 40 }
  time: [] as { name: string; share: number }[],
  // e.g. { text: 'Over-plans spreadsheets', handle: 'Timeboxes planning', state: 'handled' }
  issues: [] as { text: string; handle: string; state: string }[],
};

// ---------- Projects ----------
export type Project = {
  slug: string;
  title: string;
  year: string;
  summary: string; // the problem and what you did about it
  outcome?: string; // a result: a number, a quote, or what changed
  topics: string[]; // subjects, not tools: e.g. 'money', 'education', 'hardware'
  role?: string;
};
export const projects: Project[] = [];
// Topic filters are built from the topics your projects use.
export const topics = [...new Set(projects.flatMap((p) => p.topics))];

// ---------- Sector pages: unlisted pages at /for/<slug> ----------
// e.g. { slug: 'fintech', name: 'Fintech', intro: 'Why this matters to me...', featured: ['project-slug'] }
export const sectors: { slug: string; name: string; intro: string; featured: string[] }[] = [];

// ---------- Learning journal ----------
// status: 'learning now' | 'surprised me' | 'got it wrong'
export const notes: { date: string; topic: string; status: string; text: string }[] = [];

// ---------- Bookshelf ----------
// status: 'reading' (on my desk), 'tbr' (to be read), 'read'. favourite: true adds a bookmark ribbon.
// e.g. { type: 'book', title: 'Thinking, Fast and Slow', author: 'Daniel Kahneman', year: '2011', topics: ['learning'], status: 'read', note: 'Why it stuck with me' }
export type ShelfItem = {
  type: 'book' | 'article' | 'paper';
  title: string;
  author: string;
  year: string;
  topics: string[];
  status: 'reading' | 'tbr' | 'read';
  favourite?: boolean;
  note?: string; // why you picked it up / why it stuck
  notes?: string[]; // your scribbles: one short thought per line, shown handwritten in the pop-up
  readNext?: { title: string; author?: string; link?: string }[]; // reading list it led you to
  research?: string[]; // topics you want to dig into because of it
  // Longer write-up (made for research papers, works for books too): a Markdown file in
  // src/writing/ named after the title, e.g. 'attention-is-all-you-need.md'. See src/writing/README.txt.
  rating?: number; // 1 to 5 stars. Only rate once you've finished it.
  cover?: string; // cover image, e.g. olCover(<Open Library cover ID>)
  link?: string;
};

// Real book covers from Open Library (openlibrary.org). Find a book there and use its cover ID.
// The build downloads each cover into public/covers/ so the site serves it itself.
export const olCover = (id: number) => `/covers/${id}.jpg`;
// Or by ISBN (find it on the back of the book): olCoverIsbn('9781982172008')
export const olCoverIsbn = (isbn: string) => `/covers/isbn-${isbn}.jpg`;
export const olWork = (key: string) => `https://openlibrary.org/works/${key}`;

export const shelf: ShelfItem[] = [
  { type: 'book', title: 'Chip War', author: 'Chris Miller', year: '2022', topics: ['technology'], status: 'read', favourite: true, rating: 5, cover: olCoverIsbn('9781982172008'), link: 'https://openlibrary.org/isbn/9781982172008' },
  { type: 'book', title: 'Supremacy', author: 'Parmy Olson', year: '2024', topics: ['ai'], status: 'read', cover: olCoverIsbn('9781250337740'), link: 'https://openlibrary.org/isbn/9781250337740' },
  { type: 'book', title: 'The Age of AI', author: 'Henry Kissinger, Eric Schmidt, Daniel Huttenlocher', year: '2021', topics: ['ai'], status: 'read', cover: olCoverIsbn('9780316273800'), link: 'https://openlibrary.org/isbn/9780316273800' },
  { type: 'book', title: 'If Anyone Builds It, Everyone Dies', author: 'Eliezer Yudkowsky, Nate Soares', year: '2025', topics: ['ai safety'], status: 'read', cover: olCoverIsbn('9780316595643'), link: 'https://openlibrary.org/isbn/9780316595643' },
  { type: 'book', title: 'Human Rights, Robot Wrongs', author: 'Susie Alegre', year: '2024', topics: ['ai', 'society'], status: 'read', cover: olCoverIsbn('9781805461296'), link: olWork('OL37833854W') },
  { type: 'book', title: 'Femonomics', author: 'Corinne Low', year: '2025', topics: ['economics'], status: 'read', cover: olCoverIsbn('9781399737609'), link: olWork('OL42415307W') },
  { type: 'book', title: 'Empire of AI', author: 'Karen Hao', year: '2025', topics: ['ai'], status: 'reading', cover: olCover(15092439), link: olWork('OL42453624W') },
  { type: 'paper', title: 'On the Dangers of Stochastic Parrots: Can Language Models Be Too Big?', author: 'Emily M. Bender, Timnit Gebru, Angelina McMillan-Major, Margaret Mitchell', year: '2021', topics: ['ai'], status: 'reading', link: 'https://dl.acm.org/doi/10.1145/3442188.3445922' },
  { type: 'paper', title: 'Preparing for the Intelligence Explosion', author: 'William MacAskill, Fin Moorhouse', year: '2025', topics: ['ai safety'], status: 'reading', link: 'https://www.forethought.org/research/preparing-for-the-intelligence-explosion' },
  { type: 'paper', title: 'Attention Is All You Need', author: 'Ashish Vaswani et al.', year: '2017', topics: ['ai'], status: 'reading', link: 'https://arxiv.org/abs/1706.03762' },
];
export const shelfTopics = [...new Set(shelf.flatMap((s) => s.topics))];

// ---------- Workbench: hardware learning and small builds ----------
// Photos: put image files in public/workbench/ and set photo: '/workbench/name.jpg'.
export type Build = {
  slug: string;
  title: string;
  what: string;
  status: 'idea' | 'on the bench' | 'working' | 'shelved';
  stepsDone: number;
  steps: number;
  next?: string;
  parts: string[];
  photo?: string;
  started: string;
};
export const workbench = {
  // e.g. { name: 'Soldering', state: 'done' }
  path: [] as { name: string; state: 'done' | 'learning' | 'next' }[],
  builds: [] as Build[],
  // e.g. { date: 'Dec 2026', build: 'Weather station', kind: 'it broke', text: 'Burned out an LED: forgot the resistor' }
  log: [] as { date: string; build: string; kind: 'it worked' | 'it broke' | 'learned'; text: string }[],
};

// ---------- Odds & ends: the extra things about me ----------
// Photos: drop image files into public/odds/film/
// and list them below, e.g. { src: '/odds/film/roll1-03.jpg', caption: 'Sofia, spring', film: 'Kodak Portra 400' }
export const odds = {
  // Non-technical reading. status: 'reading' | 'read' | 'tbr'. Same extras as the bookshelf: notes, rating (1-5), cover, link.
  books: [
    { title: 'Letters to Milena', author: 'Franz Kafka', status: 'reading', cover: olCover(15271406), link: olWork('OL26751518W') },
    { title: 'On the Shortness of Life', author: 'Seneca', status: 'reading', cover: olCover(9199824), link: olWork('OL20557860W') },
    { title: 'Girls That Invest', author: 'Simran Kaur', status: 'read', cover: olCoverIsbn('9781119893783'), link: 'https://openlibrary.org/isbn/9781119893783' },
  ] as { title: string; author: string; status: 'reading' | 'read' | 'tbr'; note?: string; notes?: string[]; readNext?: { title: string; author?: string; link?: string }[]; research?: string[]; rating?: number; cover?: string; link?: string }[],
  film: {
    intro: 'I shoot on film.',
    photos: [] as { src: string; caption?: string; film?: string; camera?: string }[],
  },
  // e.g. { name: 'Turkish', level: 'native' }. level: 'native' | 'fluent' | 'conversational' | 'learning'
  languages: [] as { name: string; level: string }[],
  // Favourite words, especially untranslatable ones.
  // e.g. { word: 'Yakamoz', lang: 'Turkish', meaning: 'the reflection of the moon on water' }
  words: [] as { word: string; lang: string; meaning: string }[],
};

// File-name / link-friendly version of a title: 'Attention Is All You Need' -> 'attention-is-all-you-need'
export const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');
