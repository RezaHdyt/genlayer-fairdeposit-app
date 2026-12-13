// FairDeposit fd-2 real-evidence demo on Studionet (existing contract).
// Landlord = agent wallet in ~/.genlayer/wallet.json (never printed).
// Tenant = fresh throwaway account funded with test GEN only.
// Evidence pages are labelled demo fixtures published on GitHub Pages.
// Writes carry estimated fees (Studionet is not gasless since Studio v0.123);
// receipt lifecycle state AND execution result are both checked/recorded.
import fs from "fs";
import { createClient, createAccount, generatePrivateKey } from "genlayer-js";
import { studionet } from "genlayer-js/chains";

const CONTRACT = "0xA5bb4F43D4b12f4555384f1ef2C602Db8794C5f3";
const CLAIM_URL = "https://rezahdyt.github.io/genlayer-fairdeposit-app/evidence/landlord-move-out.html";
const RESPONSE_URL = "https://rezahdyt.github.io/genlayer-fairdeposit-app/evidence/tenant-response.html";
const GEN = 10n ** 18n;
const TERMS =
  "12-month lease, Unit 4B (demo). Security deposit USD 1,000 represented on Studionet by 0.1 test GEN. " +
  "Deposit covers documented damage beyond fair wear and tear, unpaid rent, and cleaning if the unit is left unclean. " +
  "Move-in and move-out inspection reports are the evidence of record. Pre-existing damage documented at move-in is not chargeable. " +
  "Deductions are limited to documented, reasonable repair cost (like-for-like, depreciated where applicable; upgrades/betterment not chargeable).";

const wallet = JSON.parse(fs.readFileSync(process.env.HOME + "/.genlayer/wallet.json", "utf8"));
const landlord = createAccount(wallet.privateKey);
const tenant = createAccount(generatePrivateKey());
const clientFor = (account) => createClient({ chain: studionet, account });
const landlordClient = clientFor(landlord);
const tenantClient = clientFor(tenant);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const demo = {
  network: "studionet", chainId: 61999, contract: CONTRACT,
  explorerContract: `https://explorer-studio.genlayer.com/address/${CONTRACT}`,
  app: "https://rezahdyt.github.io/genlayer-fairdeposit-app/",
  evidence: { claim: CLAIM_URL, response: RESPONSE_URL },
  note: "Demo fixtures (fictional tenancy); 0.1 test GEN represents a USD 1,000 deposit. Landlord claimed 6500 bps ($650); tenant argued 2600 bps ($260) fair.",
  txs: {}, receiptStates: {}, executionResults: {},
};
const save = () => fs.writeFileSync(new URL("../demo.json", import.meta.url), JSON.stringify(demo, null, 2));

async function write(client, functionName, args, value, label) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      let fees;
      const est = await client.estimateTransactionFeesForWrite({ address: CONTRACT, functionName, args, value });
      fees = { distribution: est.distribution, feeValue: est.feeValue };
      console.log(label, "feeValue", String(est.feeValue));
      const hash = await client.writeContract({ address: CONTRACT, functionName, args, value, fees });
      console.log(label, "submitted", hash);
      demo.txs[label] = hash; demo.receiptStates[label] = "SUBMITTED"; save();
      const receipt = await client.waitForTransactionReceipt({ hash, waitUntil: "decided", interval: 5000, retries: 90 });
      const state = receipt.statusName || ({5:"ACCEPTED",7:"FINALIZED"}[receipt.status] || String(receipt.status));
      const exec = receipt.txExecutionResultName || receipt.executionResultName || receipt.txExecutionResult || "";
      console.log(label, "state", state, "execution", exec);
      demo.receiptStates[label] = state;
      demo.executionResults[label] = String(exec);
      save();
      if (/error|fail/i.test(String(exec))) throw new Error(`${label} execution failed: ${exec}`);
      return receipt;
    } catch (e) {
      console.log(label, "attempt", attempt, "error:", String(e.message || e).slice(0, 220));
      if (demo.txs[label] && /execution failed/.test(String(e.message))) throw e;
      if (attempt === 4) throw e;
      await sleep(15000 * attempt); // nonce/parallel-agent contention: back off and retry
    }
  }
}

console.log("landlord", landlord.address, "tenant", tenant.address);
console.log("count before", await landlordClient.readContract({ address: CONTRACT, functionName: "get_count", args: [] }));
console.log("landlord balance", (await landlordClient.getBalance({ address: landlord.address })).toString());
demo.landlord = landlord.address; demo.tenant = tenant.address; save();

// Fund tenant: 0.1 deposit + fee headroom.
const fundHash = await landlordClient.sendTransaction({ to: tenant.address, value: (14n * GEN) / 100n });
console.log("fund_tenant submitted", fundHash);
demo.txs.fund_tenant = fundHash; demo.receiptStates.fund_tenant = "SUBMITTED"; save();
await sleep(8000);
console.log("tenant balance", (await tenantClient.getBalance({ address: tenant.address })).toString());

await write(landlordClient, "create_agreement", [tenant.address, TERMS, GEN / 10n], GEN / 50n, "create_agreement"); // bond 0.02
const count = Number(await landlordClient.readContract({ address: CONTRACT, functionName: "get_count", args: [] }));
const id = "fd-" + count;
console.log("agreement id", id);
demo.agreementId = id; save();

await write(tenantClient, "fund_deposit", [id], GEN / 10n, "fund_deposit");
await write(landlordClient, "open_claim", [id, CLAIM_URL, 6500n], 0n, "open_claim");
await write(tenantClient, "respond_claim", [id, RESPONSE_URL], 0n, "respond_claim");
await write(landlordClient, "resolve_claim", [id], 0n, "resolve_claim");

const agreement = await landlordClient.readContract({ address: CONTRACT, functionName: "get_agreement", args: [id] });
demo.agreement = JSON.parse(JSON.stringify(agreement, (k, v) => (typeof v === "bigint" ? v.toString() : v)));
console.log("agreement", JSON.stringify(demo.agreement, null, 2));
save();
console.log("saved demo.json");
