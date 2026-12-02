// Copied from land (src/components/plane/sample.ts) by land.mjs. Change it there, then run `node land.mjs`.
/**
 * The made-up server that every picture of QuackPlane shows. Keeping it
 * in one place means the pictures agree with each other: the plugin the
 * log enables is the one in the files, the backup named "Before the
 * update" is older than the update, and so on.
 *
 * The story, for anyone changing it: it is a Monday. The owner, Gus,
 * took a backup on Saturday at 18:12 and updated the plugins a few
 * minutes later. Tonight he changed the message of the day at 01:19 and
 * restarted the server at 01:23:35. It is now 01:28:20.
 */
import { links } from "../../data/site";

/** The address QuackPlane lives at, as a browser shows it. */
export const planeHost = new URL(links.quackPlane).host;

export const server = {
  name: "Geese'mazing Server",
  address: "203.0.113.42:25565",
  uptime: "0h 4m 46s",
};

/** The log from the moment the server was started. */
export const startup = [
  "[01:23:35 INFO]: Loading Paper 1.21.1 for Minecraft 1.21.1",
  "[01:23:54 INFO]: Loaded 1290 recipes",
  "[01:23:54 INFO]: Loaded 1399 advancements",
  "[01:23:55 INFO]: Starting minecraft server version 1.21.1",
  "[01:24:01 INFO]: Starting Minecraft server on 0.0.0.0:25565",
  '[01:24:04 INFO]: Preparing level "world"',
  "[01:24:10 INFO]: Preparing start region for dimension minecraft:overworld",
  "[01:24:11 INFO]: [TabTPS] Enabling TabTPS v1.3.25",
  '[01:24:21 INFO]: Done (47.809s)! For help, type "help"',
];

/**
 * The log of a server that did not come up: a plugin failed to load and
 * the server stopped. For the status page, where the reader's own server
 * is down and this is what they are about to look for.
 */
export const crash = [
  "[02:07:41 INFO]: Loading Paper 1.21.1 for Minecraft 1.21.1",
  "[02:07:58 INFO]: Loaded 1290 recipes",
  "[02:07:58 INFO]: Loaded 1399 advancements",
  "[02:07:59 INFO]: Starting minecraft server version 1.21.1",
  "[02:08:03 INFO]: [GeeseHomes] Loading GeeseHomes v2.4.0",
  "[02:08:03 ERROR]: Could not load 'plugins/GeeseHomes-2.4.0.jar'",
  "[02:08:03 ERROR]: UnsupportedClassVersionError: needs Java 25",
  "[02:08:04 ERROR]: Encountered an unexpected exception",
  "[02:08:04 INFO]: Stopping server",
];

/** What the owner is typing into the console. */
export const command = "say Backup in five minutes";

/*
 * What the server is using. Each figure is shown once: processor, memory
 * and network as a line over the last five minutes with the present
 * value beside its name, and disk, which hardly moves, as a bar.
 *
 * The server took 47 seconds to start, which is the busy stretch at the
 * left of each line. Lines are points in a box 100 wide and 40 high,
 * with the top of the scale at 0. `fill` is how full a bar is, as a
 * percentage; a phone, which has no room for lines, draws bars.
 */
export interface Gauge {
  label: string;
  /** The present value. */
  value?: string;
  /** Or, for a figure in two parts, each part with the colour of its line. */
  flows?: { name: string; value: string; color: string }[];
  fill?: number;
  scale?: string[];
  series?: { color: string; filled: boolean; points: string }[];
}

export const gauges: Gauge[] = [
  {
    label: "CPU load",
    value: "9.35%",
    fill: 12,
    scale: ["100%", "50%", "0%"],
    series: [
      {
        color: "#33b1ff",
        filled: true,
        points:
          "0,40 4.6,40 6,9 8,4 11,12 14,6 17,18 20,30 23,34 26,36 30,35.5 34,36.5 38,36 42,35 46,36.5 50,36 54,34 58,36.5 62,36 66,36.3 70,35.2 74,36.4 78,36 82,33.5 86,36.2 90,36.5 94,35.8 100,36.3",
      },
    ],
  },
  {
    label: "Memory",
    value: "951 MiB / 1.5 GiB",
    fill: 62,
    scale: ["1.5 GiB", "768 MiB", "0"],
    series: [
      {
        color: "#33b1ff",
        filled: true,
        points:
          "0,40 4.6,40 6,34 9,28 12,24 15,21 18,19 21,17.5 24,16.6 28,16 34,15.7 42,15.5 55,15.4 70,15.3 85,15.2 100,15.2",
      },
    ],
  },
  {
    label: "Network",
    flows: [
      { name: "In", value: "179 KiB", color: "#33b1ff" },
      { name: "Out", value: "7 KiB", color: "#ff9c20" },
    ],
    scale: ["200 KiB", "100 KiB", "0"],
    series: [
      {
        color: "#33b1ff",
        filled: false,
        points:
          "0,40 4.6,40 6,38 9,30 12,36 16,39 22,39.4 30,39.5 38,39.3 44,39.4 48,22 50,8 52,24 55,38.6 62,39.4 72,39.5 80,39.2 84,35 86,39 100,39.4",
      },
      {
        color: "#ff9c20",
        filled: false,
        points:
          "0,40 4.6,40 8,39.2 14,39.6 30,39.7 46,39.6 49,36 51,31 53,37 56,39.6 70,39.7 84,38.8 86,39.6 100,39.7",
      },
    ],
  },
  { label: "Disk", value: "231 MiB / 2 GiB", fill: 11 },
];

/** The top folder of the server. Folders have no size of their own. */
export const files = [
  { name: "plugins/", size: "", modified: "Saturday, 18:20" },
  { name: "world/", size: "", modified: "Today, 01:28" },
  { name: "world_nether/", size: "", modified: "Today, 01:28" },
  { name: "logs/", size: "", modified: "Today, 01:23" },
  { name: "server.properties", size: "1.2 KiB", modified: "Today, 01:19" },
  { name: "bukkit.yml", size: "2.4 KiB", modified: "12 November" },
  { name: "eula.txt", size: "158 B", modified: "12 November" },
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
 * Newest first. The schedule has run every night since the server was
 * set up on the 12th; one backup was taken by hand.
 */
const nightly = (when: string, size: string) => ({
  name: "Nightly",
  when,
  size,
  manual: false,
});

export const backups = [
  nightly("Today, 04:00", "214 MiB"),
  nightly("Yesterday, 04:00", "213 MiB"),
  {
    name: "Before the update",
    when: "Saturday, 18:12",
    size: "212 MiB",
    manual: true,
  },
  nightly("Saturday, 04:00", "212 MiB"),
  nightly("Friday, 04:00", "209 MiB"),
  nightly("Thursday, 04:00", "207 MiB"),
  nightly("Wednesday, 04:00", "204 MiB"),
  nightly("Tuesday, 04:00", "203 MiB"),
  nightly("16 November, 04:00", "201 MiB"),
  nightly("15 November, 04:00", "198 MiB"),
];

export const schedule = "Every day at 04:00";
export const nextBackup = "Tomorrow, 04:00";

/** The backup that is selected, about to be restored. */
export const chosenBackup = backups[2];

/** What each member of staff may be allowed to do, in this order. */
export const permissions = [
  "Restart the server",
  "Manage files",
  "Monitor players",
];

/** `can` answers the permissions above, one for one. */
export const staff = [
  { name: "Gus", tint: "#33b1ff", owner: true, can: [true, true, true] },
  { name: "Mallory", tint: "#ff9c20", owner: false, can: [true, true, false] },
  { name: "Drake", tint: "#42be65", owner: false, can: [true, false, true] },
  { name: "Pip", tint: "#be95ff", owner: false, can: [false, false, true] },
];

/** The member of staff whose permissions are open. */
export const chosenPerson = staff[1];
