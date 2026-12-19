// Copied from land (src/components/plane/sample.ts) by land.mjs. Change it there, then run `node land.mjs`.
/**
 * The made-up server that every picture of QuackPlane shows. Keeping it
 * in one place means the pictures agree with each other: the plugin the
 * log enables is the one in the files, the backup named "Before the
 * update" is older than the update, and so on.
 *
 * It is a moment from QuackPlane's drawing in design
 * (drawings/plane/src/data/world.ts), which carries the story on: change
 * it there first, then here to match. It is Monday, December 7, 2026,
 * 01:28:20, and the reader is Gus. He set up Geese'mazing Server, a 4 GiB
 * Minecraft server, on Thursday, November 12, and it has been backed up
 * every night at 04:00 since. On Saturday at 18:12 he took a backup by
 * hand, "Before the update", and updated the plugins at 18:20. Tonight he
 * changed the message of the day at 01:19 and restarted the server at
 * 01:23:31; it was up again from 01:23:35, and three players have joined.
 */
import { links } from "../../data/site";

/** The address QuackPlane lives at, as a browser shows it. */
export const planeHost = new URL(links.quackPlane).host;

export const server = {
  name: "Geese'mazing Server",
  /** As players type it: the port is Minecraft's usual one, so it is left off. */
  address: "203.0.113.42",
  since: "Up since 01:23",
};

/**
 * The menu, as the drawing names its screens and in its order. The
 * picture draws one of the four `shown`; where it has little room, the
 * menu keeps those four alone.
 */
export const menu = [
  { name: "Console", shown: "console" },
  { name: "Files", shown: "files" },
  { name: "Plugins" },
  { name: "Worlds" },
  { name: "Backups", shown: "backups" },
  { name: "Schedules" },
  { name: "Players" },
  { name: "Staff", shown: "staff" },
  { name: "Settings" },
] as const;

/** The end of the log at 01:28:20: the plugins loading, the start, and who has joined since. */
export const log = [
  "[01:24:02 INFO]: [LuckPerms] Loading server plugin LuckPerms v5.4.141",
  "[01:24:02 INFO]: [GeeseHomes] Loading server plugin GeeseHomes v2.3.1",
  "[01:24:02 INFO]: [TabTPS] Loading server plugin TabTPS v1.3.25",
  "[01:24:03 INFO]: [LuckPerms] Enabling LuckPerms v5.4.141",
  '[01:24:04 INFO]: Preparing level "world"',
  "[01:24:10 INFO]: Preparing start region for dimension minecraft:overworld",
  "[01:24:11 INFO]: [GeeseHomes] Enabling GeeseHomes v2.3.1",
  "[01:24:11 INFO]: [TabTPS] Enabling TabTPS v1.3.25",
  '[01:24:22 INFO]: Done (47.809s)! For help, type "help"',
  "[01:24:40 INFO]: GusGoose joined the game",
  "[01:25:02 INFO]: MalloryQuacks joined the game",
  "[01:26:51 INFO]: Honkington joined the game",
  "[01:27:12 INFO]: <Honkington> is the nether portal fixed?",
  "[01:27:30 INFO]: <MalloryQuacks> yep, rebuilt it before the restart",
];

/**
 * The log of a server that did not come up: GeeseHomes updated by hand to
 * a version that needs a newer Java than the server runs, so it stopped.
 * For a page where the reader's own server is down and this is what they
 * are about to look for.
 */
export const crash = [
  "[02:07:41 INFO]: [bootstrap] Loading Paper 1.21.1 for Minecraft 1.21.1",
  "[02:08:00 INFO]: Loaded 1290 recipes",
  "[02:08:01 INFO]: Starting minecraft server version 1.21.1",
  "[02:08:08 INFO]: [GeeseHomes] Loading server plugin GeeseHomes v2.4.0",
  "[02:08:08 ERROR]: Could not load 'plugins/GeeseHomes-2.4.0.jar' in folder 'plugins'",
  "[02:08:08 ERROR]: GeeseHomes needs Java 25; this server runs Java 21 (UnsupportedClassVersionError)",
  "[02:08:09 ERROR]: Encountered an unexpected exception",
  "[02:08:09 INFO]: Stopping server",
];

/** When the crashed server stopped, as the line under its name says it. */
export const crashedSince = "Crashed at 02:08";

/** What Gus is typing into the console, answering Honkington. */
export const command = "say The nether portal is fixed, thanks Mallory";

/*
 * What the server is using. Each figure is shown once: processor, memory
 * and network as a line over the last five minutes with the present
 * value under its name, and disk, which hardly moves, as a bar.
 *
 * The server took 47 seconds to start, which is the busy stretch at the
 * left of each line. Lines are points in a box 100 wide and 40 high,
 * with the top of the scale at 0. `fill` is how full a bar is, as a
 * percentage; a phone, which has no room for lines, draws bars. Traffic
 * is a speed, so it is counted in bits a second.
 *
 * Colors, as the drawing's: a figure's line is cyan, and network's two
 * are cyan for in and magenta for out. Orange is left out: it means
 * "press this".
 */
const cyan = "#1192e8";
const magenta = "#ee5396";

export interface Gauge {
  label: string;
  /** The present value. */
  value?: string;
  /** Or, for a figure in two parts, each part with the color of its line. */
  flows?: { name: string; value: string; color: string }[];
  fill?: number;
  series?: { color: string; filled: boolean; points: string }[];
}

export const gauges: Gauge[] = [
  {
    label: "Processor",
    value: "9%",
    fill: 9,
    series: [
      {
        color: cyan,
        filled: true,
        points:
          "0,40 4.6,40 6,9 8,4 11,12 14,6 17,18 20,30 23,34 26,36 30,35.5 34,36.5 38,36 42,35 46,36.5 50,36 54,34 58,36.5 62,36 66,36.3 70,35.2 74,36.4 78,36 82,33.5 86,36.2 90,36.5 94,35.8 100,36.3",
      },
    ],
  },
  {
    label: "Memory",
    value: "2.5 GiB of 4 GiB",
    fill: 62,
    series: [
      {
        color: cyan,
        filled: true,
        points:
          "0,40 4.6,40 6,34 9,28 12,24 15,21 18,19 21,17.5 24,16.6 28,16 34,15.7 42,15.5 55,15.4 70,15.3 85,15.2 100,15.2",
      },
    ],
  },
  /*
   * Out is what the server sends its players, far more than they send it:
   * a burst of the world's chunks as each joins (01:24:40, 01:25:02,
   * 01:26:51), then a steady stream for each one on. Each line ends on its
   * value now, on a scale of 2 Mbps.
   */
  {
    label: "Network",
    flows: [
      { name: "In", value: "57 kbps", color: cyan },
      { name: "Out", value: "1.5 Mbps", color: magenta },
    ],
    series: [
      {
        color: cyan,
        filled: false,
        points:
          "0,40 4.6,40 20,39.9 26.7,39.9 27.5,38.8 29,39.6 34,39.6 34.8,38.5 36.5,39.2 50,39.25 60,39.15 70.3,39.2 71,38.2 73,38.85 85,38.9 92,38.8 100,38.86",
      },
      {
        color: magenta,
        filled: false,
        points:
          "0,40 4.6,40 8,39.6 20,39.5 26.7,39.4 27.5,6 29.5,22 31,30 34,30.5 35,3 37,14 39,20 46,19 54,21.5 62,19.5 70.3,20.5 71.5,1.5 73.5,6 76,10.5 82,9 88,11.5 94,9.5 100,10",
      },
    ],
  },
  { label: "Disk", value: "386 MiB of 36 GiB", fill: 1 },
];

/** The same figures for a server that is not running: flat, with only the disk in use. */
const flat = "0,40 100,40";

export const idleGauges: Gauge[] = [
  { label: "Processor", value: "0%", fill: 0, series: [{ color: cyan, filled: true, points: flat }] },
  { label: "Memory", value: "0 of 4 GiB", fill: 0, series: [{ color: cyan, filled: true, points: flat }] },
  {
    label: "Network",
    flows: [
      { name: "In", value: "0 bps", color: cyan },
      { name: "Out", value: "0 bps", color: magenta },
    ],
    series: [
      { color: cyan, filled: false, points: flat },
      { color: magenta, filled: false, points: flat },
    ],
  },
  { label: "Disk", value: "386 MiB of 36 GiB", fill: 1 },
];

/** The color of a figure's bar. */
export const barColor = cyan;

/** Some of the top folder of the server. Folders have no size of their own. */
export const files = [
  { name: "plugins/", size: "", modified: "Saturday, 18:20" },
  { name: "world/", size: "", modified: "Today, 01:28" },
  { name: "world_nether/", size: "", modified: "Today, 01:28" },
  { name: "logs/", size: "", modified: "Today, 01:23" },
  { name: "server.properties", size: "1.2 KiB", modified: "Today, 01:19" },
  { name: "bukkit.yml", size: "2.4 KiB", modified: "November 12" },
  { name: "eula.txt", size: "158 B", modified: "November 12" },
];

export const folder = "/home/container";

/** The file open in the editor. */
export const openFile = "server.properties";

/**
 * Its contents: real Minecraft settings, matching the log and the
 * address. Smaller pictures show as many from the top as they have room for.
 */
export const properties = [
  "motd=Geese'mazing Server",
  "max-players=20",
  "difficulty=normal",
  "view-distance=10",
  "pvp=true",
  "gamemode=survival",
  "white-list=false",
  "online-mode=true",
  "level-name=world",
  "server-port=25565",
  "simulation-distance=10",
  "spawn-protection=16",
  "allow-flight=false",
  "enable-command-block=false",
];

/**
 * Newest first. The schedule has run every night at 04:00 since the
 * server was set up; tonight's has not yet. One backup was taken by hand.
 */
const nightly = (when: string, size: string) => ({
  name: "Nightly",
  when,
  size,
  manual: false,
});

export const backups = [
  nightly("Yesterday, 04:00", "214 MiB"),
  {
    name: "Before the update",
    when: "Saturday, 18:12",
    size: "212 MiB",
    manual: true,
  },
  nightly("Saturday, 04:00", "212 MiB"),
  nightly("Friday, 04:00", "211 MiB"),
  nightly("Thursday, 04:00", "209 MiB"),
  nightly("Wednesday, 04:00", "208 MiB"),
  nightly("Tuesday, 04:00", "206 MiB"),
  nightly("November 30, 04:00", "205 MiB"),
  nightly("November 29, 04:00", "203 MiB"),
  nightly("November 28, 04:00", "201 MiB"),
];

export const schedule = "Every night at 04:00";
export const nextBackup = "Today, 04:00";

/** The backup that is selected, about to be restored. */
export const chosenBackup = backups[1];

/** What the owner can let a member of staff do, in the drawing's words and order. */
export const permissions = [
  "Send commands",
  "Start, restart and stop",
  "Manage files",
  "Take and restore backups",
  "Manage players",
];

/** What an invite allows unless the owner changes it: starting and stopping, and players. */
export const inviteCan = [false, true, false, false, true];

/**
 * `can` answers the permissions above, one for one. A person's tile is a
 * color of their own from the palette's 40 step; orange is left out, as
 * it means "press this".
 */
export const staff = [
  { name: "Gus", tint: "#33b1ff", owner: true, can: [true, true, true, true, true] },
  { name: "Mallory", tint: "#ff7eb6", owner: false, can: [true, true, true, false, true] },
  { name: "Drake", tint: "#42be65", owner: false, can: [false, true, false, false, true] },
  { name: "Pip", tint: "#be95ff", owner: false, can: [false, false, false, false, true] },
];

/** The member of staff whose permissions are open. */
export const chosenPerson = staff[1];
