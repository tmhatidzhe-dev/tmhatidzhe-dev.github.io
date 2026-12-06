// All site content lives here. Everything in [brackets] is a placeholder to replace.
// Writing rule: every label should make sense to someone outside tech
// ("would it fit in the update notes on a phone?").

export const me = {
  name: 'Your Name',
  role: '[What you do, in plain words]',
  // The one thread that connects all your interests. This is the headline.
  thread: '[The thread that connects everything I do.]',
  lookingFor: '[The kind of clients & collaborators you want next]',
  location: '[City]',
  email: 'hello@example.com',
  updated: 'Dec 2026',
  links: [
    { label: 'LinkedIn', href: '#' },
    { label: 'GitHub', href: '#' },
  ],
};

// Topics describe the subject, not the tools, so anyone can find their area.
export const topics = ['money', 'tools', 'learning', 'community'];

// Plain-language names for the release-note labels.
export const kindLabel: Record<string, string> = {
  added: 'New',
  changed: 'Changed',
  fixed: 'Fixed',
  breaking: 'Big change',
  deprecated: 'Let go of',
  planned: 'Coming up',
};

// About page: release notes of you, with the annual-report pieces built in.
export const about = {
  version: 'v3.2',
  stats: [
    { n: '[12]', l: 'clients served', d: '[+4 this year]' },
    { n: '[38]', l: 'projects finished', d: '[since v2.0]' },
    { n: '[6]', l: 'years of experience', d: '[since 2020]' },
    { n: '[3]', l: 'languages spoken', d: '[name them]' },
  ],
  note: [
    "[Open with this year's story in your own voice. What did you set out to do, and what actually happened?]",
    "[The project you're proudest of, and why it mattered to the people you did it for.]",
    '[Where you are headed next, and who you want to do it with.]',
  ],
  releases: [
    {
      v: 'v4.0', date: '2027', label: 'coming next', tag: 'next',
      items: [
        ['planned', '[What you want to build or learn next]'],
        ['planned', '[The kind of client or collaborator you are looking for]'],
      ],
    },
    {
      v: 'v3.2', date: '2026', label: 'current version', tag: 'latest',
      items: [
        ['added', '[A new skill or role, e.g. "Running projects end to end"]'],
        ['changed', '[A shift in how you work, e.g. "Now start with the problem, not the solution"]'],
        ['fixed', '[A habit you fixed, e.g. "No longer polishes before testing the idea"]'],
      ],
    },
    {
      v: 'v3.0', date: '2024', label: 'new chapter', tag: '',
      items: [
        ['breaking', '[A big move, e.g. "Left X to work on Y"]'],
        ['added', '[What that move opened up]'],
      ],
    },
    {
      v: 'v2.0', date: '2020', label: '', tag: '',
      items: [
        ['added', '[First real job / first client / first big project]'],
        ['deprecated', '[Something you used to believe]'],
      ],
    },
    {
      v: 'v1.0', date: '[year]', label: 'where it started', tag: '',
      items: [['added', '[Born in City. Early obsession with ...]']],
    },
  ],
  time: [
    { name: '[e.g. Strategy & planning]', share: 45 },
    { name: '[e.g. Building things]', share: 35 },
    { name: '[e.g. Teaching & writing]', share: 20 },
  ],
  issues: [
    { text: '[An honest flaw, e.g. "Will over-plan a spreadsheet if left unsupervised"]', handle: '[How you handle it]', state: 'part of the charm' },
    { text: '[Another, e.g. "Asks “why?” more than is socially comfortable"]', handle: '[How you handle it]', state: 'a feature, not a bug' },
    { text: '[e.g. "Allergic to vague briefs"]', handle: '[e.g. "Always starts with a 30-minute scoping call"]', state: 'handled' },
  ],
};

// Sector pages: unlisted, at /for/<slug>. Send the matching link to each person.
export const sectors = [
  {
    slug: 'fintech',
    name: 'Fintech',
    intro: '[Why this sector matters to you, in 2–3 sentences. Written for a client in this space, in their language.]',
    featured: ['project-one', 'project-two'],
  },
  {
    slug: 'startups',
    name: 'Startups',
    intro: '[Why you love building early-stage things with small teams.]',
    featured: ['project-two', 'project-three'],
  },
];

export const projects = [
  {
    slug: 'project-one',
    title: '[Project One]',
    year: '2026',
    summary: '[One sentence: the problem and what you did about it.]',
    outcome: '[A result: a number, a quote, or what changed.]',
    topics: ['money', 'tools'],
    role: '[Your role]',
  },
  {
    slug: 'project-two',
    title: '[Project Two]',
    year: '2026',
    summary: '[One sentence: the problem and what you did about it.]',
    outcome: '[A result: a number, a quote, or what changed.]',
    topics: ['tools', 'learning'],
    role: '[Your role]',
  },
  {
    slug: 'project-three',
    title: '[Project Three]',
    year: '2025',
    summary: '[One sentence: the problem and what you did about it.]',
    outcome: '[A result: a number, a quote, or what changed.]',
    topics: ['community'],
    role: '[Your role]',
  },
  {
    slug: 'project-four',
    title: '[Project Four]',
    year: '2024',
    summary: '[One sentence: the problem and what you did about it.]',
    outcome: '[A result: a number, a quote, or what changed.]',
    topics: ['money', 'learning'],
    role: '[Your role]',
  },
];

// Learning journal: dated notes. Placeholder until you decide on the format.
export const notes = [
  { date: 'Dec 2026', topic: '[Topic]', status: 'learning now', text: '[What you are learning and why.]' },
  { date: 'Nov 2026', topic: '[Topic]', status: 'surprised me', text: '[Something that changed your mind.]' },
  { date: 'Oct 2026', topic: '[Topic]', status: 'got it wrong', text: '[A mistake and what you took from it.]' },
];

// Bookshelf: books, articles and research papers, on three shelves.
// status: 'reading' (on my desk), 'tbr' (to be read), 'read'.
// favourite: true adds a bookmark ribbon. note = why you picked it up / why it stuck.
export type ShelfItem = {
  type: 'book' | 'article' | 'paper';
  title: string;
  author: string;
  year: string;
  topics: string[];
  status: 'reading' | 'tbr' | 'read';
  favourite?: boolean;
  note: string;
  link?: string;
};
export const shelf: ShelfItem[] = [
  // Currently reading
  { type: 'book', title: '[Book I am reading]', author: '[Author]', year: '[2019]', topics: ['money'], status: 'reading', note: '[Why you picked it up.]' },
  { type: 'book', title: '[Another one on the go]', author: '[Author]', year: '[2022]', topics: ['learning'], status: 'reading', note: '[Why you picked it up.]' },
  { type: 'paper', title: '[Paper I am reading]', author: '[Authors]', year: '[2024]', topics: ['tools'], status: 'reading', note: '[What you hope to learn from it.]', link: '#' },
  { type: 'paper', title: '[Second paper on the desk]', author: '[Authors]', year: '[2023]', topics: ['money'], status: 'reading', note: '[What you hope to learn from it.]', link: '#' },

  // To be read
  { type: 'book', title: '[Book on my list]', author: '[Author]', year: '[2018]', topics: ['community'], status: 'tbr', note: '[Who recommended it, or why it is next.]' },
  { type: 'book', title: '[Book on my list]', author: '[Author]', year: '[2015]', topics: ['tools'], status: 'tbr', note: '[Why it is on the list.]' },
  { type: 'book', title: '[A big one I keep putting off]', author: '[Author]', year: '[2009]', topics: ['learning'], status: 'tbr', note: '[Why it is on the list.]' },
  { type: 'article', title: '[Article saved for later]', author: '[Publication]', year: '[2026]', topics: ['tools'], status: 'tbr', note: '[Why you saved it.]', link: '#' },
  { type: 'paper', title: '[Paper to read]', author: '[Authors]', year: '[2025]', topics: ['learning'], status: 'tbr', note: '[Why it is on the list.]', link: '#' },
  { type: 'paper', title: '[Paper to read]', author: '[Authors]', year: '[2021]', topics: ['community'], status: 'tbr', note: '[Why it is on the list.]', link: '#' },
  { type: 'paper', title: '[Paper to read]', author: '[Authors]', year: '[2020]', topics: ['money'], status: 'tbr', note: '[Why it is on the list.]', link: '#' },

  // Read
  { type: 'book', title: '[A book that changed your mind]', author: '[Author]', year: '[2011]', topics: ['learning'], status: 'read', favourite: true, note: '[The one idea that stuck.]' },
  { type: 'book', title: '[Book title]', author: '[Author]', year: '[2004]', topics: ['tools'], status: 'read', favourite: true, note: '[Why it stuck with you.]' },
  { type: 'book', title: '[Book title]', author: '[Author]', year: '[2016]', topics: ['community'], status: 'read', note: '[Why it stuck with you.]' },
  { type: 'book', title: '[Book title]', author: '[Author]', year: '[2021]', topics: ['money', 'learning'], status: 'read', note: '[Why it stuck with you.]' },
  { type: 'book', title: '[Book title]', author: '[Author]', year: '[1999]', topics: ['tools'], status: 'read', note: '[Why it stuck with you.]' },
  { type: 'book', title: '[Book title]', author: '[Author]', year: '[2013]', topics: ['money'], status: 'read', note: '[Why it stuck with you.]' },
  { type: 'article', title: '[Article title]', author: '[Author / publication]', year: '[2025]', topics: ['tools'], status: 'read', favourite: true, note: '[Why it stuck with you.]', link: '#' },
  { type: 'article', title: '[Article title]', author: '[Author / publication]', year: '[2024]', topics: ['community'], status: 'read', note: '[Why it stuck with you.]', link: '#' },
  { type: 'paper', title: '[Research paper title]', author: '[Authors]', year: '[2023]', topics: ['learning'], status: 'read', favourite: true, note: '[What it showed, in one plain sentence.]', link: '#' },
  { type: 'paper', title: '[Research paper title]', author: '[Authors]', year: '[2022]', topics: ['money'], status: 'read', note: '[What it showed, in one plain sentence.]', link: '#' },
  { type: 'paper', title: '[Research paper title]', author: '[Authors]', year: '[2019]', topics: ['tools'], status: 'read', note: '[What it showed, in one plain sentence.]', link: '#' },
  { type: 'paper', title: '[Research paper title]', author: '[Authors]', year: '[2017]', topics: ['community'], status: 'read', note: '[What it showed, in one plain sentence.]', link: '#' },
];

// Workbench: hardware learning and small electronics builds.
// Build status: 'idea' | 'on the bench' | 'working' | 'shelved'.
// Learning path state: 'done' | 'learning' | 'next'.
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
  path: [
    { name: '[e.g. Voltage, current & resistance]', state: 'done' },
    { name: '[e.g. Reading circuit diagrams]', state: 'done' },
    { name: '[e.g. Soldering]', state: 'done' },
    { name: '[e.g. Microcontrollers]', state: 'learning' },
    { name: '[e.g. Sensors & motors]', state: 'next' },
    { name: '[e.g. Designing my own circuit board]', state: 'next' },
  ] as { name: string; state: 'done' | 'learning' | 'next' }[],
  builds: [
    {
      slug: 'build-one', title: '[Current build]', what: '[One line: what it does, in plain words]',
      status: 'on the bench', stepsDone: 3, steps: 5, next: '[The next step, e.g. "Add a screen to show the reading"]',
      parts: ['[e.g. Arduino Nano]', '[e.g. temperature sensor]', '[e.g. small screen]'], started: 'Nov 2026',
    },
    {
      slug: 'build-two', title: '[Next build]', what: '[One line: what it will do]',
      status: 'idea', stepsDone: 0, steps: 4, next: '[First step, e.g. "Order the parts"]',
      parts: ['[e.g. motor]', '[e.g. battery pack]'], started: 'Dec 2026',
    },
    {
      slug: 'build-three', title: '[Finished build]', what: '[What it does, and where it lives now]',
      status: 'working', stepsDone: 4, steps: 4, parts: ['[e.g. LEDs]', '[e.g. button]'], started: 'Sep 2026',
    },
    {
      slug: 'build-four', title: '[Build I paused]', what: '[What it was meant to do, and why you paused it]',
      status: 'shelved', stepsDone: 2, steps: 5, parts: ['[e.g. speaker]'], started: 'Jul 2026',
    },
  ] as Build[],
  log: [
    { date: 'Dec 2026', build: '[Current build]', kind: 'it worked', text: '[A small win, e.g. "The sensor reads the right temperature"]' },
    { date: 'Nov 2026', build: '[Current build]', kind: 'it broke', text: '[A failure, e.g. "Burned out an LED: forgot the resistor"]' },
    { date: 'Oct 2026', build: '[Finished build]', kind: 'learned', text: '[Something you understood for the first time]' },
  ] as { date: string; build: string; kind: 'it worked' | 'it broke' | 'learned'; text: string }[],
};
