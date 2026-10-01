/**
 * Lab vendor farm: the repo's real MailPost/SheetLite/ChatBox fakes on :4400, with chaos from LAB_CHAOS.
 *   LAB_CHAOS='{"mailpost":{"latencyMs":4000}}'  tsx training/lab/farm.mts
 *   LAB_CHAOS='{"mailpost":{"rate429":1,"retryAfterSec":20}}' ...
 * State (tokens, emails, rows, messages) is in memory: restarting the farm means re-running seed.mts.
 */
import "./_env.mts";
import { buildVendorFarm } from "../../packages/vendor-farm/src/index.ts";

const failure = process.env.LAB_CHAOS ? JSON.parse(process.env.LAB_CHAOS) : {};
const port = Number(process.env.VENDOR_FARM_PORT);
const app = buildVendorFarm({ failure, seed: 7 });
app.listen({ port, host: "127.0.0.1" }).then(() => {
  console.log(`lab farm on :${port} chaos=${JSON.stringify(failure)}`);
});
