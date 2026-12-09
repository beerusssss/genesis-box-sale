// Tạo bộ sưu tập + mọi máy bán (Core Candy Machine) + guard, theo config. Chạy được trên localnet/devnet/mainnet.
import { generateSigner, publicKey, some, none, lamports, sol, transactionBuilder, createSignerFromKeypair, signerIdentity, dateTime } from '@metaplex-foundation/umi';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { createCollection } from '@metaplex-foundation/mpl-core';
import { create, addConfigLines, fetchCandyMachine, fetchCandyGuard } from '@metaplex-foundation/mpl-core-candy-machine';
import { setComputeUnitLimit } from '@metaplex-foundation/mpl-toolbox';
import { usePlugins } from '../../shared/chain.js';
import { assertValidConfig, cmKey, namePrefix, itemNumberLength, supplyPerSpecies, splitPrice } from '../../shared/sale.js';

export function makeUmi(rpcUrl, secretKey) {
  const umi = usePlugins(createUmi(rpcUrl, { commitment: 'confirmed' }));
  if (secretKey) {
    const kp = umi.eddsa.createKeypairFromSecretKey(secretKey);
    umi.use(signerIdentity(createSignerFromKeypair(umi, kp)));
  }
  return umi;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function send(builder, umi, label, log) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await builder.sendAndConfirm(umi, { confirm: { commitment: 'confirmed' } });
      return r;
    } catch (e) {
      if (attempt === 3) throw new Error(`${label}: ${e.message}`);
      log?.(`  retrying ${label} (${attempt}) …`);
      await sleep(1500 * attempt);
    }
  }
}

/**
 * @param {object} o
 * @param {object} o.umi  umi đã gắn người ký (authority) có đủ SOL
 * @param {object} o.cfg  config bán hàng
 * @param {string} o.liquidityWallet, o.marketingWallet  ví công khai nhận tiền
 * @param {string} o.baseUrl  URL gốc của metadata (prefix /metadata/…)
 * @param {number} [o.itemsPerSpecies]  ghi đè số box mỗi loài (chỉ để thử nghiệm)
 * @param {string[]} [o.onlyRanks] chỉ triển khai các hạng này
 * @param {object} [o.existing] deployment.json cũ để chạy tiếp
 */
export async function deploySale({ umi, cfg, liquidityWallet, marketingWallet, baseUrl, itemsPerSpecies, onlyRanks, existing, log = console.log, onProgress }) {
  assertValidConfig(cfg);
  const base = baseUrl.replace(/\/$/, '');
  const dep = existing ?? {
    cluster: cfg.cluster,
    authority: umi.identity.publicKey.toString(),
    collection: null,
    liquidityWallet,
    marketingWallet,
    publicBaseUrl: base,
    createdAt: new Date().toISOString(),
    machines: {},
  };
  dep.liquidityWallet = liquidityWallet;
  dep.marketingWallet = marketingWallet;

  if (!dep.collection) {
    const collection = generateSigner(umi);
    await send(
      createCollection(umi, { collection, name: cfg.project.product, uri: `${base}/metadata/collection.json` }),
      umi,
      'create collection',
      log,
    );
    dep.collection = collection.publicKey.toString();
    log(`Collection: ${dep.collection}`);
    onProgress?.(dep);
  }

  let mintLimitId = Object.keys(dep.machines).length;
  for (const rank of cfg.ranks) {
    if (onlyRanks && !onlyRanks.includes(rank.id)) continue;
    for (const sp of rank.species) {
      const key = cmKey(rank.id, sp.id);
      if (dep.machines[key]?.done) continue;
      const ov = typeof itemsPerSpecies === 'object' && itemsPerSpecies ? itemsPerSpecies[rank.id] : itemsPerSpecies;
      const items = ov ?? supplyPerSpecies(rank);
      const { price, marketing, liquidity } = splitPrice(cfg, rank);
      let m = dep.machines[key];
      if (!m) {
        const candyMachine = generateSigner(umi);
        const guards = {
          solPayment: some({ lamports: lamports(liquidity), destination: publicKey(liquidityWallet) }),
          mintLimit: some({ id: mintLimitId, limit: rank.perWalletLimit }),
        };
        if (marketing > 0n) guards.solFixedFee = some({ lamports: lamports(marketing), destination: publicKey(marketingWallet) });
        if (cfg.sale?.startDate) guards.startDate = some({ date: dateTime(cfg.sale.startDate) });
        if (cfg.sale?.endDate) guards.endDate = some({ date: dateTime(cfg.sale.endDate) });
        const builder = await create(umi, {
          candyMachine,
          collection: publicKey(dep.collection),
          collectionUpdateAuthority: umi.identity,
          itemsAvailable: items,
          authority: umi.identity.publicKey,
          isMutable: false,
          configLineSettings: some({
            prefixName: namePrefix(rank, sp),
            nameLength: itemNumberLength(items),
            prefixUri: `${base}/metadata/${rank.id}-${sp.id}.json`,
            uriLength: 0,
            isSequential: true,
          }),
          guards,
        });
        await send(builder, umi, `create machine ${key}`, log);
        m = {
          rank: rank.id,
          species: sp.id,
          candyMachine: candyMachine.publicKey.toString(),
          itemsAvailable: items,
          priceLamports: price.toString(),
          liquidityLamports: liquidity.toString(),
          marketingLamports: marketing.toString(),
          limit: rank.perWalletLimit,
          mintLimitId,
          done: false,
        };
        mintLimitId++;
        dep.machines[key] = m;
        onProgress?.(dep);
      }
      // candyGuard PDA
      if (!m.candyGuard) {
        const { findCandyGuardPda } = await import('@metaplex-foundation/mpl-core-candy-machine');
        m.candyGuard = findCandyGuardPda(umi, { base: publicKey(m.candyMachine) })[0].toString();
      }
      // nạp config line (chia nhóm)
      const cm = await fetchCandyMachine(umi, publicKey(m.candyMachine));
      let loaded = Number(cm.itemsLoaded);
      const pad = itemNumberLength(items);
      const CHUNK = 40;
      while (loaded < items) {
        const lines = [];
        for (let i = loaded; i < Math.min(items, loaded + CHUNK); i++) lines.push({ name: String(i + 1).padStart(pad, '0'), uri: '' });
        await send(
          transactionBuilder().add(setComputeUnitLimit(umi, { units: 400_000 })).add(addConfigLines(umi, { candyMachine: publicKey(m.candyMachine), index: loaded, configLines: lines })),
          umi,
          `load ${key} from ${loaded}`,
          log,
        );
        loaded += lines.length;
      }
      m.done = true;
      log(`✔ ${key}: ${items} box · ${m.candyMachine}`);
      onProgress?.(dep);
    }
  }
  dep.completedAt = new Date().toISOString();
  return dep;
}

/** An empty system wallet needs ≥ ~0.00089 SOL (minimum rent) before it can receive a smaller transfer. */
export const MIN_WALLET_LAMPORTS = 900_000n;
export async function ensureWalletFunded(umi, address, log = console.log) {
  const bal = BigInt((await umi.rpc.getBalance(publicKey(address))).basisPoints);
  if (bal >= MIN_WALLET_LAMPORTS) return false;
  const { transferSol } = await import('@metaplex-foundation/mpl-toolbox');
  await transactionBuilder()
    .add(transferSol(umi, { source: umi.identity, destination: publicKey(address), amount: { basisPoints: MIN_WALLET_LAMPORTS - bal, identifier: 'SOL', decimals: 9 } }))
    .sendAndConfirm(umi, { confirm: { commitment: 'confirmed' } });
  log(`Funded ${Number(MIN_WALLET_LAMPORTS - bal) / 1e9} SOL minimum rent to wallet ${address}`);
  return true;
}
