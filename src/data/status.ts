/**
 * What status.quack.host/api/service-status answers with: every check on HetrixTools' status page, grouped by the
 * machine it is on, each machine with its load from New Relic. The tally, beside the site in this repository, fetches
 * them every minute (tally/round.ts), and its types are the page's.
 */
import type { ServiceStatus } from "../../tally/status.ts";

export type { ServiceStatus };
export type Machine = ServiceStatus["machines"][number];
export type Check = Machine["checks"][number];
export type Load = NonNullable<Machine["load"]>;
export type State = Machine["state"];

/** The figures, from the function beside the page (functions/api/service-status.ts), on the same site. */
export const statusApi = "/api/service-status";

/**
 * HetrixTools' own status page: the way in when the figures do not arrive.
 * To move to uptime.quack.host (design's plan for Service Status, step 8).
 */
export const statusPage = "https://wl.hetrixtools.com/r/e8b1f3172d6e054d8bf49a3e03ed5358/";

/** The id a machine's row has on the page, so status.quack.host/#teal opens teal. */
export const rowId = (name: string) => name.toLowerCase().replace(/[^a-z0-9.-]+/g, "-");
