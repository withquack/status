/**
 * Every page goes through here as it is built: a number is kept on the line
 * of what it counts, and a month on its day's (src/keep.ts, design's).
 */
import { defineMiddleware } from "astro:middleware";
import { keep } from "./keep";

export const onRequest = defineMiddleware(async (_, next) => keep(await next()));
