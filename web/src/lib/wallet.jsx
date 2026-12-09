import React, { useMemo } from 'react';
import { ConnectionProvider, WalletProvider, useWallet } from '@solana/wallet-adapter-react';
import { WalletModalProvider, BaseWalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom';
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare';
import '@solana/wallet-adapter-react-ui/styles.css';

/** Phantom + Solflare qua Solana wallet adapter. */
export function WalletProviders({ endpoint, children }) {
  const wallets = useMemo(() => [new PhantomWalletAdapter(), new SolflareWalletAdapter()], []);
  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

export const useWalletState = () => {
  const w = useWallet();
  return { connected: !!w.connected, publicKey: w.publicKey ? w.publicKey.toBase58() : null, adapter: w };
};
export const ConnectButton = () => <BaseWalletMultiButton labels={{ "has-wallet": "Connect wallet", "no-wallet": "Select wallet", connecting: "Connecting…", "copy-address": "Copy address", copied: "Copied", "change-wallet": "Change wallet", disconnect: "Disconnect", "in-use": "in use" }} />;
