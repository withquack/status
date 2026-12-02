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
  location: "Helsinki, Finland",
  foundedYear: 2023,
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
  "AMD Ryzen 9000-series processors, DDR5 ECC memory and NVMe storage";

export const links = {
  /** Billing, orders and account settings. */
  clientPortal: "https://client.quack.host",
  /** QuackPlane, the server control plane. */
  quackPlane: "https://plane.quack.host",
  /** QuackVault, the guides and tutorials site. */
  guides: "https://vault.quack.host",
  discord: "https://discord.gg/asMbYVQkWA",
  /** Where the code of these sites is kept, in the open. */
  github: "https://github.com/withquack",
  /**
   * The figures on /service-status, from the api repository. It answers
   * only to pages on quack.host and status.quack.host, which shows the same
   * page; the dev server passes it through as /api/service-status/ (see
   * astro.config.mjs).
   */
  statusApi: "https://api.quack.host/service-status",
  /**
   * HetrixTools' own status page: the way in when the figures do not
   * arrive. To move to uptime.quack.host (design's plan for Service
   * Status, step 8).
   */
  statusPage: "https://wl.hetrixtools.com/r/e8b1f3172d6e054d8bf49a3e03ed5358/",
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
    ],
  },
  {
    title: "Resources",
    items: [
      { label: "Guides & Tutorials", href: links.guides },
      { label: "Service Status", href: "/" },
      { label: "Discord flock", href: links.discord },
      { label: "GitHub", href: links.github },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Client Portal", href: links.clientPortal },
      { label: "QuackPlane", href: links.quackPlane },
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
 * Colour tones for boxes, from the Carbon palette. Each gives a filled
 * background, the same fill for when a neutral box is pointed at, the
 * colour of the rule under a title, and a lighter tint for ticks and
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
