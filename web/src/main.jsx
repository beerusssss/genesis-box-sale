import React, { useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import cfg from './lib/config.js';
import { WalletProviders, useWalletState } from './lib/wallet.jsx';
import { SaleProvider } from './lib/SaleContext.jsx';
import { createChainClient } from './lib/chainClient.js';
import './styles.css';

const FALLBACK = { devnet: 'https://api.devnet.solana.com', localnet: 'http://127.0.0.1:8899', 'mainnet-beta': 'https://api.mainnet-beta.solana.com' };

function Inner() {
  const w = useWalletState();
  const ref = useRef(w);
  ref.current = w;
  const client = useMemo(() => createChainClient(() => ref.current.adapter), []);
  return (
    <SaleProvider client={client}>
      <App />
    </SaleProvider>
  );
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <WalletProviders endpoint={import.meta.env.VITE_RPC_URL || FALLBACK[cfg.cluster]}>
      <Inner />
    </WalletProviders>
  </BrowserRouter>,
);
