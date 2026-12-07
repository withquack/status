/**
 * Serves Service Status's link card as a PNG, at /cards/quack-host.png:
 * the picture a link to the page shows where it is pasted. It is
 * quack.host's card, the island, since a card is drawn once, when the
 * site is built, and so never shows a machine up or down. Drawn from
 * src/art/cards.ts, as quack.host draws it.
 */
import type { APIRoute } from "astro";
import { cards, draw, png } from "../../art/cards";
import mascot from "../../../public/mascot.svg?raw";

export const prerender = true;

export const GET: APIRoute = async () => {
  const image = await png(draw(cards["quack-host"], mascot));
  // Copied into an array of its own, which a Response takes as its body.
  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/png" },
  });
};
