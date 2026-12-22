// Copied from land (src/data/site.ts) by land.mjs. Change it there, then run `node land.mjs`.
/**
 * Site-wide facts and links. Pages and components read from here, so a
 * change made in this file shows up everywhere.
 */

export const site = {
  name: "QuackHost",
  url: "https://quack.host",
  /** From the QuackHost GitHub profile. */
  signature: "Brought to you by ducks and geese from low and high places.",
  /** Where the servers are. */
  location: "Amsterdam, Netherlands",
  /**
   * The first year in the footer's copyright line. Not a founding date:
   * QuackHost is not founded yet, so nothing may call it one.
   */
  foundedYear: 2023,
  /** The address people write to. The legal pages and the FAQ spell it out too. */
  email: "legal@quack.host",
} as const;

/**
 * How many processor threads a server can use at once, the smallest size
 * included: the owner's figure. They are not set aside for one server, so the site
 * says a server "can use" them, never that they are its own; the owner
 * does not want the sharing spelled out. Memory is the only thing a size changes.
 * The rest of the specification is in hardware.ts.
 */
export const threads = 4;

/** The same figure in words. Change the two together. */
export const threadsLine = "four processor threads";

/** The specification in one line, for the home page. */
export const hardwareLine =
  "AMD Ryzen 9000 and EPYC 4005 processors, DDR5 ECC memory and NVMe storage";

/**
 * The Client Portal (client.quack.host) and QuackPlane (plane.quack.host)
 * have no address yet, so no page links to them: the order buttons lead to
 * the waitlist (/waitlist/), and the header has no Log in. Link to them
 * again once they answer.
 */
export const links = {
  /** QuackPlane, the server control plane: only the address its picture shows, until it answers. */
  quackPlane: "https://plane.quack.host",
  /** QuackVault, the guides and tutorials site. */
  guides: "https://vault.quack.host",
  discord: "https://discord.gg/asMbYVQkWA",
  /** Where the code of these sites is kept, in the open. */
  github: "https://github.com/withquack",
  /** Service Status: whether each machine is up, a site of its own (the status repository). */
  status: "https://status.quack.host/",
} as const;

/**
 * GooseQuack, the goose in our logo, is drawn by janky. The artist lets it
 * fly here as long as the site says clearly that it is from
 * janky.tumblr.com, so the footer names janky on every page and links to
 * /credits/, which says where the goose is from.
 */
export const goose = {
  artist: "janky",
  /** The artist's blog, named as the artist asked. */
  home: "janky.tumblr.com",
  href: "https://janky.tumblr.com",
  /** The emoji it was, and the pack it is from. */
  emoji: ":janky-goose:",
  pack: "janky emojis: at the bakery",
  /** The blog's own description of itself, word for word. */
  tagline: "terrible emojis by @superchlorine",
} as const;

/**
 * The link cards quack.host's pages name in their head (og:image), drawn
 * from src/art/cards.ts when the site is built, at /cards/<name>.png. The
 * hardware page has its own picture, and so its own card, and /island/ the
 * example it shows; every other page takes the site's, the island.
 */
export const linkCards = ["quack-host", "hardware", "island"] as const;

export type LinkCard = (typeof linkCards)[number];

export interface NavItem {
  label: string;
  href: string;
}

/**
 * Header navigation. The number keys 1 to 9 jump to these in order, so
 * add new items at the end to keep existing shortcuts stable.
 */
export const nav: NavItem[] = [
  { label: "Pricing", href: "https://quack.host/pricing/" },
  { label: "Guides & Tutorials", href: links.guides },
  { label: "Games", href: "https://quack.host/games/" },
];

export const footerNav: { title: string; items: NavItem[] }[] = [
  {
    title: "Product",
    items: [
      { label: "Pricing", href: "https://quack.host/pricing/" },
      { label: "Games", href: "https://quack.host/games/" },
      { label: "Hardware", href: "https://quack.host/hardware/" },
      { label: "Ping", href: "https://quack.host/ping/" },
    ],
  },
  {
    title: "Resources",
    items: [
      { label: "Guides & Tutorials", href: links.guides },
      { label: "Your World as an Island", href: "https://quack.host/island/" },
      { label: "Service Status", href: links.status },
      { label: "Discord flock", href: links.discord },
      { label: "GitHub", href: links.github },
    ],
  },
  {
    title: "Legal",
    items: [
      { label: "Terms of Service", href: "https://quack.host/terms-of-service/" },
      { label: "Privacy Policy", href: "https://quack.host/privacy-policy/" },
    ],
  },
];

/**
 * Color tones for boxes, from the Carbon palette. Each gives a filled
 * background, the same fill for when a neutral box is pointed at, the
 * color of the rule under a title, and a lighter tint for ticks and
 * other small marks on that background. Class names are written out in
 * full so Tailwind can find them.
 */
export const tones = {
  purple: {
    box: "bg-purple-80",
    hover: "hover:bg-purple-80",
    rule: "decoration-purple-40",
    mark: "text-purple-30",
  },
  blue: {
    box: "bg-blue-80",
    hover: "hover:bg-blue-80",
    rule: "decoration-blue-40",
    mark: "text-blue-30",
  },
  cyan: {
    box: "bg-cyan-80",
    hover: "hover:bg-cyan-80",
    rule: "decoration-cyan-40",
    mark: "text-cyan-30",
  },
  teal: {
    box: "bg-teal-80",
    hover: "hover:bg-teal-80",
    rule: "decoration-teal-30",
    mark: "text-teal-30",
  },
  green: {
    box: "bg-green-80",
    hover: "hover:bg-green-80",
    rule: "decoration-green-40",
    mark: "text-green-30",
  },
  magenta: {
    box: "bg-magenta-80",
    hover: "hover:bg-magenta-80",
    rule: "decoration-magenta-40",
    mark: "text-magenta-30",
  },
} as const;

export type Tone = keyof typeof tones;
