import { lamportsToSol } from '../../../shared/sale.js';

export const fmtSol = (lamports, maxDecimals = 4) => {
  const s = lamportsToSol(lamports);
  const [i, f = ''] = s.split('.');
  const frac = f.slice(0, maxDecimals).replace(/0+$/, '');
  const int = Number(i).toLocaleString('en-US');
  return frac ? `${int}.${frac}` : int;
};
export const shortAddr = (a) => (a && a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a || '');
export function explorerUrl(kind, id, cluster) {
  const q = cluster === 'mainnet-beta' ? '' : cluster === 'localnet' ? '?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899' : `?cluster=${cluster}`;
  return `https://explorer.solana.com/${kind}/${id}${q}`;
}
export const clusterLabel = (c) => ({ devnet: 'Devnet (test network)', localnet: 'Local (test network)', 'mainnet-beta': 'Mainnet' }[c] || c);
