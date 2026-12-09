import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import cfg from './config.js';
import { summarize } from '../../../shared/chain.js';
import { cmKey, lamportsToSol, splitPrice } from '../../../shared/sale.js';

const Ctx = createContext(null);
export const useSale = () => useContext(Ctx);

/** Holds data read from the chain (boxes left, total raised, wallet balances) and refreshes periodically. */
export function SaleProvider({ client, children, pollMs = 15000 }) {
  const [state, setState] = useState({ loading: true, error: null, dep: null, machines: null, balances: null });

  const refresh = useCallback(async () => {
    try {
      const dep = state.dep ?? (await client.loadDeployment());
      const [machines, balances] = await Promise.all([client.readMachines(dep), client.readBalances(dep)]);
      setState({ loading: false, error: null, dep, machines, balances });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message || String(e) }));
    }
  }, [client, state.dep]);

  useEffect(() => {
    refresh();
    if (!pollMs) return undefined;
    const t = setInterval(refresh, pollMs);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client]);

  const summary = useMemo(() => (state.dep && state.machines ? summarize(cfg, state.dep, state.machines) : null), [state.dep, state.machines]);
  // Displayed price = price recorded on-chain (if deployed), otherwise from config.
  const priceInfo = useCallback((rank) => {
    const m = state.dep?.machines?.[cmKey(rank.id, rank.species[0].id)];
    if (m) return { price: BigInt(m.priceLamports), liquidity: BigInt(m.liquidityLamports), marketing: BigInt(m.marketingLamports), sol: lamportsToSol(m.priceLamports) };
    const s = splitPrice(cfg, rank);
    return { ...s, sol: String(rank.priceSol) };
  }, [state.dep]);
  const value = useMemo(() => ({ cfg, client, refresh, summary, priceInfo, ...state }), [client, refresh, summary, priceInfo, state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
