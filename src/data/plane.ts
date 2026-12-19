// Copied from land (src/data/plane.ts) by land.mjs. Change it there, then run `node land.mjs`.
/**
 * What QuackPlane does, one entry per feature. Each feature is a screen
 * of QuackPlane's, pictured by src/components/plane/plane-app.astro.
 */
import type { Tone } from "./site";

export interface PlaneFeature {
  id: "console" | "files" | "backups" | "staff";
  title: string;
  /** The feature in two sentences, for the home page. */
  text: string;
  tone: Tone;
}

export const planeFeatures: PlaneFeature[] = [
  {
    id: "console",
    title: "Live console",
    text: "Watch your server's log as it happens and send commands from the same screen. Start, restart and stop are one click away.",
    tone: "purple",
  },
  {
    id: "files",
    title: "File manager",
    text: "Upload mods, plugins and resource packs with drag and drop, and edit configs in the browser.",
    tone: "teal",
  },
  {
    id: "backups",
    title: "Restore any backup",
    text: "Someone griefed your server. Choose a backup from before it happened, press Restore, and the server is as it was.",
    // The same tone as the backups box on the home page.
    tone: "magenta",
  },
  {
    id: "staff",
    title: "Create your own staff team",
    text: "Give your friends and moderators access to restart the server, manage files, or look after players, all without sharing your login.",
    tone: "blue",
  },
];
