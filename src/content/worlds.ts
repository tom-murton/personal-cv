/*
 * The site's own record of each project row: order, links, the App Store listing that decides its status,
 * the plain one-line description home uses, and the real images each page may show. Names, kinds, years and
 * lines come from Sanity for the projects already published there; the rows that are not Sanity records
 * (TachoClear, CutRoof, PAT Logbook, Come Bye, WeEvolve) carry their copy here until Tom publishes Sanity
 * records for them. Each such line is that product's own published copy.
 *
 * (The file keeps its old name from the November 2026 stage, when each row was a "world".)
 */

export interface WorldRecord {
  slug: string;
  no: string;
  /** App Store id: when the lookup returns it, the row is Live with that version and date. */
  appStoreId?: string;
  /** Words before the version in the fact line, when the fact comes from the App Store. */
  factPrefix?: string;
  /** A fixed fact line, for rows with no listing of their own. */
  fact?: string;
  note?: string;
  site?: { href: string; label: string };
  guide?: { href: string; label: string };
  /** Copy for rows that are not yet in Sanity. Sanity wins when a record with this slug appears. */
  fallback?: { name: string; kind: string; year: string; line: string; status: string };
  /** Copy owned by this repository: it wins over Sanity, whatever record exists at the slug or an alias. */
  fixed?: { name: string; kind: string; year: string; line: string; status: string };
  /** Older slugs for this row. Sanity projects and stories that still carry one belong to this row. */
  aliases?: string[];
  /** The app icon (144 px). */
  still?: { src: string; alt: string };
  /**
   * Home's one plain line for the app, in Tom's voice (docs/site-refresh-2026-12 COPY.md): what it does, in
   * ordinary words. Not the App Store tagline. Project pages keep the row's own line.
   */
  plain?: string;
}

export const worlds: WorldRecord[] = [
  {
    slug: "lightscout", no: "01", appStoreId: "6748341779", factPrefix: "Live on the App Store",
    site: { href: "https://www.lightscout.app", label: "Visit LightScout" },
    still: { src: "/stage/img/icons/lightscout.png", alt: "LightScout app icon" },
    plain: "Helps photographers find good spots and good light before a shoot. The first app I built.",
  },
  {
    slug: "level-best", no: "02", appStoreId: "6793469335", factPrefix: "Live on the App Store",
    site: { href: "https://levelbest.weevolve.app/", label: "Visit Level Best" },
    guide: { href: "https://levelbest.weevolve.app/reference/bleep-test-levels/", label: "20 m bleep test levels chart" },
    still: { src: "/stage/img/icons/level-best.png", alt: "Level Best app icon" },
    plain: "A bleep test trainer for police, fire and forces fitness tests. Works offline.",
  },
  {
    slug: "warden", no: "03", appStoreId: "6789813322", factPrefix: "Live on the App Store",
    site: { href: "https://tom-murton.github.io/warden/", label: "Visit Warden" },
    still: { src: "/stage/img/icons/warden.png", alt: "Warden app icon" },
    plain: "A tactics game where you can see every enemy move before it happens.",
  },
  {
    slug: "rest-rise", no: "04", appStoreId: "6757304704", factPrefix: "Live on the App Store",
    site: { href: "https://restrise.health/", label: "Visit Rest + Rise" },
    still: { src: "/stage/img/icons/rest-rise.png", alt: "Rest + Rise app icon" },
    plain: "Short morning and evening routines.",
  },
  {
    slug: "gaming-benchmark", no: "05",
    site: { href: "https://shipagame.weevolve.app/", label: "See the benchmark" },
    still: { src: "/stage/img/icons/ringbloom.png", alt: "Ringbloom, one of the two benchmark games" },
    plain: "A side project testing whether AI models can build and ship a real iPhone game.",
  },
  {
    // Row 06 was "Marketing Engine" until December 2026, then "The agents". Since the December 2026 redesign
    // its content is home's "How I build them" section, and /projects/the-agents is a small page carrying the
    // same section. Sanity still holds a project and a story under the old slug, so the alias keeps the story
    // attached, and `fixed` copy wins over any Sanity record at either slug. /projects/marketing-engine is a
    // static pointer to /projects/the-agents (scripts/site/build.ts).
    slug: "the-agents", no: "06", aliases: ["marketing-engine"],
    fact: "Reviewed by a model from another company · I decide",
    note: "The marketing engine, review-led production and scheduling of campaigns, is one part of what they do.",
    fixed: {
      name: "The agents", kind: "AI agents", year: "Daily", status: "Running",
      line: "My apps, sites and the Agent log are built and run with AI agents.",
    },
  },
  {
    slug: "tachoclear", no: "07", appStoreId: "6794922343", factPrefix: "Live on the App Store",
    note: "TachoClear is a planning aid, not the legal record: your tachograph is. Not legal advice.",
    site: { href: "https://tachoclear.weevolve.app/", label: "Visit TachoClear" },
    fallback: { name: "TachoClear", kind: "iOS app", year: "2026", status: "Live", line: "A clearer view of your working day." },
    still: { src: "/stage/img/icons/tachoclear.png", alt: "TachoClear app icon" },
    // From its App Store description: it works out drivers' hours from the shifts you record.
    plain: "Works out UK drivers' hours from the shifts you record: when you can start and how much driving is left.",
  },
  {
    slug: "cutroof", no: "08", appStoreId: "6809116588", factPrefix: "Live on the App Store",
    site: { href: "https://cutroof.weevolve.app/", label: "Visit CutRoof" },
    fallback: { name: "CutRoof", kind: "iOS app", year: "2026", status: "Live", line: "Every rafter on the roof, with the sum that produced it." },
    still: { src: "/stage/img/icons/cutroof.png", alt: "CutRoof app icon" },
    plain: "Works out the rafter cuts for a roof and shows the sums.",
  },
  {
    slug: "pat-logbook", no: "09", appStoreId: "6807410738", factPrefix: "Live on the App Store",
    site: { href: "https://patbook.weevolve.app/", label: "Visit PAT Logbook" },
    guide: { href: "https://patbook.weevolve.app/guides/pat-certificate-records", label: "PAT certificate template" },
    fallback: { name: "PAT Logbook", kind: "iOS app", year: "2026", status: "Live", line: "The test is done. The paperwork can be too." },
    still: { src: "/stage/img/icons/patbook.png", alt: "PAT Logbook app icon" },
    plain: "A logbook for PAT testing results.",
  },
  {
    // Line: the first sentence of the game's own press-kit lede (public/apps/come-bye/press/index.html,
    // "A one-finger sheepdog game about a year on a Lakeland hill farm. Out now on iPhone."), verbatim.
    // The kit names no site for the game, so the link is its App Store page.
    slug: "come-bye", no: "10", appStoreId: "6811601275", factPrefix: "Live on the App Store",
    site: { href: "https://apps.apple.com/gb/app/come-bye-sheepdog-herding/id6811601275", label: "Come Bye on the App Store" },
    fallback: { name: "Come Bye", kind: "iOS game", year: "2026", status: "Live", line: "A one-finger sheepdog game about a year on a Lakeland hill farm." },
    still: { src: "/stage/img/icons/come-bye.png", alt: "Come Bye app icon: a border collie" },
    plain: "A sheepdog herding game set on a Lakeland hill farm.",
  },
  {
    slug: "weevolve", no: "11", fact: "The home for the apps · weevolve.app",
    site: { href: "https://weevolve.app/", label: "Visit WeEvolve" },
    fallback: { name: "WeEvolve", kind: "Publisher", year: "2026", status: "Live", line: "Apps for work, life and a little play." },
    plain: "Where the apps live.",
  },
];

/** The two benchmark games: their store versions make the benchmark's fact line. Home lists them as apps. */
export const benchmarkGames = [
  { name: "Ringbloom", appStoreId: "6789952808", icon: "/stage/img/icons/ringbloom.png", plain: "A puzzle game about turning rings to match colours." },
  { name: "Brinkball", appStoreId: "6791686352", icon: "/stage/img/icons/brinkball.png", plain: "A one-thumb arcade game." },
];

/** Every App Store id the build looks up. */
export const appStoreIds = [
  ...worlds.flatMap((world) => (world.appStoreId ? [world.appStoreId] : [])),
  ...benchmarkGames.map((game) => game.appStoreId),
];

/**
 * Home's three groups of apps, in Tom's words (Marketing-tool docs/site-refresh-2026-12 COPY-2.md, 5 Dec 2026).
 * Keys are project slugs, or a benchmark game's name in lower case. The order inside a group is not a ranking.
 * The main apps get the large scenes on home; the other two groups are quieter. Rest + Rise was not in Tom's
 * lists and sits in "Also going" until he says otherwise.
 */
export const appGroups: { key: "main" | "also" | "experiments"; label: string; line: string; apps: string[] }[] = [
  { key: "main", label: "Main apps", line: "", apps: ["lightscout", "tachoclear", "come-bye", "level-best"] },
  { key: "also", label: "Also going", line: "These do OK. They aren't usually my main focus, but who knows.", apps: ["pat-logbook", "cutroof", "ringbloom", "rest-rise"] },
  { key: "experiments", label: "Experiments", line: "These worked, just not as well as I'd have liked. Gaming Benchmark was a test of whether AI models could build and ship real games. It produced some fun ones.", apps: ["brinkball", "warden", "gaming-benchmark"] },
];

export const xLink = { label: "Build notes on X", href: "https://x.com/TomMurtonTweets" };
