# 📦 Genesis Box — pet box sale site (Solana)

Website that sells **Genesis Box** for the Telegram game *Hero Arena* (see `../hero-arena-game`). Each box is a **Metaplex Core** NFT containing **one pet with fixed contents**. You pick the rank and the species, pay in SOL, and the NFT goes straight to your wallet. Runs on **devnet first**. The whole site is in English.

> **There is no promise of profit or price increase anywhere.**

## What a box contains (`config/sale.config.json`)

8 ranks. **Prices, supply, perks, species and stats all live in the config file**; edit it there, no code changes needed.

| Rank | Price | Supply | Early access | Marketplace fee discount | Extra build slots | Title |
|---|---|---|---|---|---|---|
| E | 0.1 SOL | 500 | Wave 4 | 5% | — | — |
| D | 0.2 SOL | 500 | Wave 4 | 8% | — | — |
| C | 0.5 SOL | 500 | Wave 3 | 10% | +1 | — |
| B | 1 SOL | 500 | Wave 3 | 15% | +1 | — |
| A | 2 SOL | 500 | Wave 2 | 20% | +2 | — |
| S | 5 SOL | 200 | Wave 2 | 25% | +2 | Founder Rare Beast |
| SS | 10 SOL | 100 | Wave 1 | 30% | +3 | Founder Legendary Beast |
| SSS | 20 SOL | 50 | Wave 1 | 40% | +3 | Founder Divine Beast |

2,850 boxes in total, 4,900 SOL maximum raise. Each rank has 2 species (the supply is split evenly between them); each species has **fixed base stats** (HP/ATK/DEF/SPD), one signature skill and a class (Swordsman/Mage/Archer/Defender). Placeholder art per species gets fancier with rank (frame, glow, crown, rainbow border on SSS). Generated with `npm run art`.

Species: E Stone Mouse, Leaf Rabbit · D Blue Fox, Bronze Turtle · C Grey Wolf, Night Owl · B Striped Tiger, Armored Bear · A Fire Lion, Moon Deer · S Baby Dragon, Fire Bird · SS Nine-Tailed Fox, Qilin · SSS Golden Dragon, Phoenix.

## Where the money goes (split on-chain at purchase)

Every purchase is **one single transaction** that sends **90% to the liquidity wallet** and **10% to the marketing wallet** (the `solPayment` + `solFixedFee` guards of Core Candy Guard). No intermediary holds the money. The **Transparency** page shows both wallet addresses, their **live balances**, the total raised (read from the number of boxes sold on-chain) and the **4-phase liquidity schedule** (from config):

| Phase | When | Share of the 90% | If sold out (4,410 SOL) |
|---|---|---|---|
| 1 | Game launch day | 40% | 1,764 SOL |
| 2 | Launch + 30 days | 25% | 1,102.5 SOL |
| 3 | Launch + 90 days | 20% | 882 SOL |
| 4 | Launch + 180 days | 15% | 661.5 SOL |

Each phase locks its LP for 12 months, with a placeholder for the LP lock link (`liquidity.phases[].lockLink`).

## Refund if the game does not launch

Project decision: **both the marketing (10%) and liquidity (90%) money stay untouched in the two public wallets until the game launches; refund 100% if the game has not launched by `refund.launchDeadline`.**

- Config: `refund.refundPct = 100`, `refund.marketingHeldUntilLaunch = true`, `refund.liquidityHeldUntilLaunch = true`.
- `validateConfig` rejects a 100% refund configuration if either flag is off, so config, Terms, Transparency and FAQ stay consistent.
- The Transparency page labels both wallets “🔒 Held untouched until launch”. Terms and FAQ say marketing money is only spent **after** the game launches.
- Note: “held untouched” is a project commitment, not enforced by a contract. Buyers can check by comparing the two wallet balances with the total raised on the Explorer. A multisig for both wallets would make it more credible.

## Why this box is not gambling

In Australia, gambling needs three elements: **a stake + chance + a prize of value**. This box removes the chance element:

- **Fixed contents, shown before purchase**: species, stats, skill and perks of each rank.
- **You choose the rank and species yourself**; no mystery box, no drop rate, no rarity roll, and **stats are fixed too** (two boxes of the same rank and species have identical contents, stats and perks).
- **Every creature gets its own cosmetic look, with no chance involved**: colour shift, pattern, aura and a box-number badge are a fixed formula of *species + box number* (`shared/variants.js`; a bijection over 576 looks per species, more than the largest supply of 250, so no two boxes of a species are alike). The next look is shown on the page before you pay. It changes no stats, perks or value, and looks are never labelled by rarity.
- **No lottery, prize draw or money prize** that depends on chance.
- **Supply is hard-capped on-chain**; anyone can verify it.
- **The “open box” effect only shows exactly the chosen contents** (before and after purchase the same list is shown). `validateConfig` also rejects keys such as `rarity`, `random`, `weights`, `statRange`… and stats that are not a fixed integer.

This is a design description, not legal advice. The same section is on the **Terms** page of the site.

## Architecture (no backend needed)

- **Web**: Vite + React, Phantom/Solflare wallets via *Solana wallet adapter*. Pages: Buy a box · Transparency · FAQ · Terms. Remaining boxes / wallet balances are read from RPC every 15 seconds.
- **On-chain**: 1 **Metaplex Core** collection + **16 Core Candy Machines** (one per rank × species, sequential, not shuffled). Each machine has guards: `solPayment` (90% → liquidity wallet) + `solFixedFee` (10% → marketing wallet) + `mintLimit` (per-wallet limit). Choosing a species = choosing a sale machine, so **rank and species are written into the NFT name and metadata**.
- **Metadata**: `web/public/metadata/<rank>-<species>.json` + PNG/SVG images in `web/public/art/`. Each group shares one metadata file (the on-chain NFT name carries a serial, e.g. `GBox SSS Golden Dragon #17`).
- The price shown on the web is read from the **price recorded on-chain**.

## Run locally

Needs Node ≥ 20 and `solana-test-validator` (Agave). It is already downloaded into `.tools/` on this machine; on another machine:

```bash
mkdir -p .tools && cd .tools
curl -L -o sol.tar.bz2 https://github.com/anza-xyz/agave/releases/download/v4.4.2/solana-release-x86_64-unknown-linux-gnu.tar.bz2
tar xjf sol.tar.bz2    # or: python3 -c "import tarfile;tarfile.open('sol.tar.bz2').extractall()"
# or: export SOLANA_TEST_VALIDATOR=/path/to/solana-test-validator
```

```bash
npm install
npm run validator            # terminal 1: local chain (3 Metaplex programs loaded from programs/*.so)
npm run setup:local          # terminal 2: creates collection + 16 sale machines with the REAL supply from config, airdrops local SOL
CLUSTER=localnet npm run dev # web at http://localhost:5173 (reads deployments/<cluster>.json according to config.cluster)
```

Test wallet: Phantom/Solflare, switch the network to *Localnet* (RPC `http://127.0.0.1:8899`) and airdrop SOL to the wallet (`solana airdrop 50 <address> -u localhost`).

## Tests

```bash
npm test                      # everything (57 tests)
npm run test:unit             # config + UI (no validator needed)
npm run test:chain            # on-chain on the local validator (port 18899, starts/stops itself)
```

| File | Tests | Checks |
|---|---|---|
| `tests/config.test.js` | 14 | valid config, **8 prices**, supply 50/100/200/500 (2,850 total, max 4,900 SOL), exact 90/10 split in lamports, 4-phase schedule, fixed stats, NFT name ≤ 32 bytes, metadata, deterministic art that gets fancier with rank, 100% refund requires both wallets held |
| `tests/chain.test.js` | 21 | On a real validator with real Metaplex programs: **each rank charges the exact price**, liquidity wallet gets exactly 90% and marketing wallet 10%, total = price; **chosen species recorded in NFT name + metadata**; **per-wallet limit**; **sold out is rejected** and no money taken; redirected payment wallet → rejected; insufficient SOL → rejected; both wallet balances match the amount sold |
| `tests/ui.test.jsx` | 22 | 8 ranks + prices, left/total, perks table, contents shown before purchase, species choice → mint with the right rank+species, buy button disabled when sold out/limit reached, open-box animation = exactly the listed contents, Terms (refund date, “not gambling” section, no 18+), Transparency (wallets, balances, total raised, 4 phases, 4,410 SOL example, LP lock placeholder), FAQ, **wording scan**: no un-negated promise of profit/price/randomness, 100% refund / held wallets wording |

## Deploy devnet / mainnet

```bash
cp .env.example .env     # (scripts read environment variables; never commit .env)
npm run setup:devnet     # creates .secrets/devnet/{authority,liquidity-treasury,marketing-treasury}.json (gitignored), generates art+metadata,
                         # creates collection + 16 machines, writes deployments/devnet.json (public addresses only)
npm run verify           # compares on-chain state with config (price, 2 wallets, limits, all boxes loaded)
node scripts/devnet-smoke.mjs --boxes e:stone-mouse,b:striped-tiger   # test purchase with a test wallet
```

The authority needs devnet SOL. The 16 machines use **hidden settings** (name `GBox E Stone Mouse #$ID+1$`, URI `<base>/metadata/<species>/$ID+1$.json`), so each machine is one small account whatever its supply and the full 2,850-box set costs only about **0.05 SOL** in fees/rent. Free devnet SOL: `scripts/devnet-topup.mjs` (0tx faucet, 0.1 SOL per fresh address). The per-box images and metadata (2,850 each, ~120 MB) are not committed: they are generated at build time by `scripts/use-deployment.mjs` from the same deterministic rule. `--ranks`, `--items-per-species` and `--price-scale 0.01` (devnet testing only; blocked on mainnet) exist for partial/test deployments.

**Mainnet** (`npm run setup:mainnet`) requires: a dedicated `RPC_URL`, `LIQUIDITY_WALLET`, `MARKETING_WALLET` (your wallet addresses; the script does not create keys for these two), `PUBLIC_BASE_URL` (real domain, because the metadata URL is **fixed on-chain**), and an authority with SOL. Set `"cluster": "mainnet-beta"` in config.

### Hosting

`render.yaml` is a static site (no backend). Run setup, commit `deployments/<cluster>.json`, then deploy; the build copies the deployment and regenerates metadata/art for the right `publicBaseUrl`. Set `CLUSTER=devnet` and `VITE_RPC_URL` in Render. Other hosts: `npm run build`, then serve `dist/` with a rewrite of all paths to `index.html`.

## Current devnet addresses (public)

See `deployments/devnet.json` (all 16 sale machines). This is the **full configuration**: original supply (SSS 50, SS 100, S 200, A–E 500 each = 2,850 boxes) and the real prices (E 0.1 … SSS 20 SOL), with English on-chain names and `publicBaseUrl` = https://genesis-box-sale.onrender.com.

- Collection: `2uKqSqiP6c3AL362mZyvALbgugsHo9wEuwMLKLjrZpS1`
- Authority: `GftBoeEjmUR79SckEib8Zh8p7mQ6zWefR9NEDGqx6VtF`
- Liquidity wallet (devnet): `G4ZqkQk8EcX2opmWM8ineqb1PhRMC44Y2XJG6qsD4ejF`
- Marketing wallet (devnet): `DdtfHmRbULUP559NTiEoHv8ecqtnjWTsKPme2ncQQc9o`
- One real-price test purchase was made on devnet (Box E · Stone Mouse #1, 0.1 SOL, split 0.09 / 0.01 verified), so that machine shows 249 left. All devnet SOL has no value.

## Still missing before a real sale

- Real liquidity and marketing wallets (hardware/multisig recommended). **An empty wallet cannot receive a transfer below the minimum rent (~0.00089 SOL)**; fund each wallet with ≥ 0.001 SOL first.
- The authority can change guards (price, receiving wallets). After checking, move it to a multisig or revoke it.
- Dedicated mainnet RPC, domain + HTTPS, permanent image/metadata storage (Arweave/Irys) instead of static hosting if immutability is wanted.
- LP lock link for each phase, official refund date (`refund.launchDeadline`), support email/Telegram in config.
- An Australian lawyer to review the Terms and the marketing.
- The per-wallet limit is **per species** (one machine per species), so the maximum per wallet = limit × number of species in the rank. New wallets are free to create, so this is light anti-hoarding, not KYC.

## Folder structure

```
config/sale.config.json   all parameters (prices, supply, species, perks, allocation, liquidity schedule, refund)
shared/                   sale.js (logic), art.js (SVG art), chain.js (mint/read chain, used by web and node)
scripts/                  setup-sale, verify-deployment, devnet-smoke, start-validator, generate-art, use-deployment
programs/*.so             Metaplex Core / Core Candy Machine / Core Candy Guard (dumped from devnet, for local tests)
web/                      Vite + React (src/pages, src/components, src/content.js: terms + FAQ)
tests/                    vitest
deployments/<cluster>.json  deployed public addresses
.secrets/                 secret keys (gitignored, never printed)
```
