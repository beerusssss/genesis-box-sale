import cfg from '../config/sale.config.json';
import { cmKey, splitPrice, supplyPerSpecies } from '../shared/sale.js';

export const LIQ = 'LiQuiD1tyWa11etAddr3ssForTestsOnly1111111111111';
export const MKT = 'MarKetingWa11etAddr3ssForTestsOnly111111111111';

export function makeDep() {
  const machines = {};
  let id = 0;
  for (const r of cfg.ranks) for (const sp of r.species) {
    const s = splitPrice(cfg, r);
    machines[cmKey(r.id, sp.id)] = {
      rank: r.id, species: sp.id, candyMachine: `CM${r.id}${sp.id}`.padEnd(32, '1'), candyGuard: `CG${r.id}${sp.id}`.padEnd(32, '1'),
      itemsAvailable: supplyPerSpecies(r), priceLamports: s.price.toString(), liquidityLamports: s.liquidity.toString(), marketingLamports: s.marketing.toString(),
      limit: r.perWalletLimit, mintLimitId: id++, done: true,
    };
  }
  return { cluster: 'devnet', authority: 'AuthorityAddr'.padEnd(32, '1'), collection: 'CollectionAddr'.padEnd(32, '1'), liquidityWallet: LIQ, marketingWallet: MKT, machines };
}

/** redeemedByKey: {key: số đã bán}. Mặc định chưa bán gì. */
export function makeClient({ redeemed = {}, balances = { liquidity: 0n, marketing: 0n }, mine = 0, mint } = {}) {
  const dep = makeDep();
  return {
    dep,
    loadDeployment: async () => dep,
    readMachines: async () => Object.fromEntries(Object.entries(dep.machines).map(([k, m]) => {
      const red = redeemed[k] ?? 0;
      return [k, { total: m.itemsAvailable, redeemed: red, remaining: m.itemsAvailable - red, found: true }];
    })),
    readBalances: async () => balances,
    readWalletMinted: async () => mine,
    mint: mint ?? (async () => ({ signature: 'SIG123', asset: 'ASSET456' })),
  };
}
