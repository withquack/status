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
 *
 * Players is The Pond's, a Bedrock server of Pip's that Gus helps look
 * after: its allowlist is on, and at 01:28 Honkington asked to join it from
 * its join page.
 */

export const server = {
  name: "Geese'mazing Server",
  /** As players type it: the port is Minecraft's usual one, so it is left off. */
  address: "203.0.113.42",
  since: "Up since 01:23",
};

/** The end of the log at 01:28:20: the plugins loading, the start, and who has joined since. */
export const log = [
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
  "[02:07:59 INFO]: [PluginInitializerManager] Initialized 3 plugins",
  "[02:08:00 INFO]: Loaded 1290 recipes",
  "[02:08:00 INFO]: Loaded 1399 advancements",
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

/** The plugins on the server, as Plugins lists them. `news` is a newer version that fits it. */
export const plugins = [
  { name: "LuckPerms", version: "5.4.141", note: "Up to date", news: false },
  { name: "GeeseHomes", version: "2.3.1", note: "2.4.0 needs Java 25", news: false },
  { name: "TabTPS", version: "1.3.25", note: "1.3.26 is out", news: true },
];

/** What Gus looks for under "Add a plugin", and what there is. */
export const wanted = "protect";
export const found = {
  name: "CoreProtect",
  by: "by Intelli",
  does: "Logs every block placed and broken, and rolls back griefing",
};

/** The folder open on Files, how much is in it, and some of that, in its order. */
export const folder = "/";
export const itemsInFolder = 21;
export const files = ["logs/", "plugins/", "world/", "world_nether/", "server.properties"];

/** The file open in the editor. */
export const openFile = "server.properties";

/** Its first lines: real Minecraft settings, matching the log and the address. */
export const properties = [
  "motd=Geese'mazing Server",
  "max-players=20",
  "difficulty=normal",
  "view-distance=10",
  "pvp=true",
  "gamemode=survival",
  "white-list=false",
];

/** The backups taken by hand, newest first, and how long they are kept. */
export const byHand = [
  { name: "Before the update", taken: "Saturday, December 5, 18:12", size: "212 MiB", kept: "Until you delete it" },
  { name: "First world", taken: "Thursday, November 12, 21:58", size: "41 MiB", kept: "Until you delete it" },
];
export const byHandKept = "Up to 5, kept until you delete them";

/** The backup that is selected, about to be restored. */
export const chosenBackup = byHand[0];

/** When the newest of the nightly ones were taken: one every night since the server was set up. Tonight's has not been yet. */
export const nightly = ["Yesterday, December 6, 04:00", "Saturday, December 5, 04:00"];

/** What the owner can let a member of staff do, in the drawing's words and order. */
export const permissions = [
  "Send commands",
  "Start, restart and stop",
  "Manage files",
  "Take and restore backups",
  "Manage players",
];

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

/** The member of staff whose permissions a small picture lists. */
export const openPerson = staff[1];

/** The Pond's join page, who is on its allowlist, and who asks to be. */
export const joinPage = "join.quack.host/p4nd8rwt";
export const allowed = ["GusGoose", "PipSqueak", "WrenWaddles"];
export const ask = {
  name: "Honkington",
  said: "Asked at 01:28: “Wren's friend from Geese'mazing, I build the bridges”",
};
