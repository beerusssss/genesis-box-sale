// On-chain reads/writes for the sale site (works in the browser and in Node).
import { generateSigner, publicKey, some, none, sol, lamports, transactionBuilder } from '@metaplex-foundation/umi';
import { setComputeUnitLimit } from '@metaplex-foundation/mpl-toolbox';
import { mplCandyMachine, mintV1, safeFetchAllCandyMachine, safeFetchMintCounterFromSeeds } from '@metaplex-foundation/mpl-core-candy-machine';
import { mplCore, fetchAsset } from '@metaplex-foundation/mpl-core';
import { cmKey, getRank, getSpecies, rankPriceLamports } from './sale.js';

export const usePlugins = (umi) => umi.use(mplCore()).use(mplCandyMachine());

export function lamportsOf(v) {
  return BigInt(v.basisPoints);
}

/** Builds the transaction to buy 1 box (rank + species). A single transaction: payment (split into 2 wallets) + NFT mint. */
export function buildMintTx(umi, dep, rankId, speciesId, asset = generateSigner(umi)) {
  const m = dep.machines[cmKey(rankId, speciesId)];
  if (!m) throw new Error(`No sale machine for ${rankId}/${speciesId}`);
  const mintArgs = {
    solPayment: some({ destination: publicKey(dep.liquidityWallet) }),
    mintLimit: some({ id: m.mintLimitId }),
  };
  if (BigInt(m.marketingLamports) > 0n) mintArgs.solFixedFee = some({ destination: publicKey(dep.marketingWallet) });
  const tx = transactionBuilder()
    .add(setComputeUnitLimit(umi, { units: 800_000 }))
    .add(
      mintV1(umi, {
        candyMachine: publicKey(m.candyMachine),
        candyGuard: publicKey(m.candyGuard),
        asset,
        collection: publicKey(dep.collection),
        mintArgs,
      }),
    );
  return { tx, asset };
}

/** Box number of an NFT, read from its on-chain name ("GBox E Stone Mouse #17" → 17). null if unreadable. */
export async function readAssetSerial(umi, assetAddress) {
  try {
    const a = await fetchAsset(umi, publicKey(assetAddress));
    const m = /#(\d+)\s*$/.exec(a.name);
    return m ? Number(m[1]) : null;
  } catch {
    return null;
  }
}

/** The box number the NEXT buyer of a machine receives (boxes are minted in order 1, 2, 3 …). */
export const nextSerial = (machineState) => (machineState ? Math.min(machineState.redeemed + 1, machineState.total) : 1);

export async function mintBox(umi, dep, rankId, speciesId) {
  const { tx, asset } = buildMintTx(umi, dep, rankId, speciesId);
  const res = await tx.sendAndConfirm(umi, { confirm: { commitment: 'confirmed' } });
  const assetAddress = asset.publicKey.toString();
  return { signature: res.signature, asset: assetAddress, serial: await readAssetSerial(umi, assetAddress) };
}

/** Reads the state of all sale machines in one RPC call. */
export async function readMachines(umi, dep) {
  const keys = Object.keys(dep.machines);
  const accts = await safeFetchAllCandyMachine(umi, keys.map((k) => publicKey(dep.machines[k].candyMachine)));
  const out = {};
  keys.forEach((k, i) => {
    const a = accts[i];
    const total = a ? Number(a.data.itemsAvailable) : dep.machines[k].itemsAvailable;
    const redeemed = a ? Number(a.itemsRedeemed) : 0;
    out[k] = { total, redeemed, remaining: total - redeemed, found: !!a };
  });
  return out;
}

/** Per-rank totals: sold / left / total, and total SOL raised (boxes sold × price). */
export function summarize(cfg, dep, machines) {
  const ranks = {};
  let raised = 0n;
  let marketingRaised = 0n;
  let liquidityRaised = 0n;
  for (const r of cfg.ranks) {
    let total = 0, redeemed = 0;
    for (const sp of r.species) {
      const k = cmKey(r.id, sp.id);
      const m = machines[k];
      if (!m) continue;
      total += m.total;
      redeemed += m.redeemed;
      const d = dep.machines[k];
      raised += BigInt(m.redeemed) * BigInt(d.priceLamports);
      marketingRaised += BigInt(m.redeemed) * BigInt(d.marketingLamports);
      liquidityRaised += BigInt(m.redeemed) * BigInt(d.liquidityLamports);
    }
    ranks[r.id] = { total, redeemed, remaining: total - redeemed };
  }
  return { ranks, raised, marketingRaised, liquidityRaised };
}

export async function readBalances(umi, dep) {
  const [l, m] = await Promise.all([umi.rpc.getBalance(publicKey(dep.liquidityWallet)), umi.rpc.getBalance(publicKey(dep.marketingWallet))]);
  return { liquidity: lamportsOf(l), marketing: lamportsOf(m) };
}

/** Number of boxes (from this machine) a wallet has bought, from the on-chain mintLimit counter. */
export async function readWalletMinted(umi, dep, rankId, speciesId, wallet) {
  const m = dep.machines[cmKey(rankId, speciesId)];
  const acc = await safeFetchMintCounterFromSeeds(umi, {
    id: m.mintLimitId,
    user: publicKey(wallet),
    candyMachine: publicKey(m.candyMachine),
    candyGuard: publicKey(m.candyGuard),
  });
  return acc ? acc.count : 0;
}

export { none, some, sol, lamports };
