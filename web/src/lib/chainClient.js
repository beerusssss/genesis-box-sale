import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { walletAdapterIdentity } from '@metaplex-foundation/umi-signer-wallet-adapters';
import { usePlugins, mintBox, readMachines, readBalances, readWalletMinted } from '../../../shared/chain.js';

const DEFAULT_RPC = { devnet: 'https://api.devnet.solana.com', localnet: 'http://127.0.0.1:8899', 'mainnet-beta': 'https://api.mainnet-beta.solana.com' };

export async function loadDeployment() {
  const r = await fetch('/deployment.json', { cache: 'no-store' });
  if (!r.ok) throw new Error('No deployment.json yet – run the setup script first.');
  return r.json();
}

export const rpcFor = (dep) => import.meta.env?.VITE_RPC_URL || dep.rpc || DEFAULT_RPC[dep.cluster];

/** Default chain client. `getWallet()` returns the connected wallet-adapter. */
export function createChainClient(getWallet) {
  const readUmi = (dep) => usePlugins(createUmi(rpcFor(dep), { commitment: 'confirmed' }));
  return {
    loadDeployment,
    readMachines: (dep) => readMachines(readUmi(dep), dep),
    readBalances: (dep) => readBalances(readUmi(dep), dep),
    readWalletMinted: (dep, rankId, speciesId, wallet) => readWalletMinted(readUmi(dep), dep, rankId, speciesId, wallet),
    mint: (dep, rankId, speciesId) => {
      const w = getWallet();
      if (!w?.publicKey) throw new Error('Please connect your wallet first.');
      const umi = readUmi(dep).use(walletAdapterIdentity(w));
      return mintBox(umi, dep, rankId, speciesId);
    },
  };
}
