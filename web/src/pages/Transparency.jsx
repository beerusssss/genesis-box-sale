import React from 'react';
import { Link } from 'react-router-dom';
import { useSale } from '../lib/SaleContext.jsx';
import { fmtSol, explorerUrl, clusterLabel } from '../lib/format.js';
import { formatDateEn, phaseAmounts } from '../../../shared/sale.js';

function WalletRow({ label, share, held, addr, balance, cluster, testid }) {
  return (
    <tr data-testid={testid}>
      <th scope="row">{label}<div className="small muted">{share}</div>{held && <div className="held" data-testid={`${testid}-held`}>🔒 {held}</div>}</th>
      <td><code className="addr" data-testid={`${testid}-addr`}>{addr}</code>{' '}<a href={explorerUrl('address', addr, cluster)} target="_blank" rel="noreferrer">view on Explorer</a></td>
      <td data-testid={`${testid}-balance`}>{balance == null ? '…' : `${fmtSol(balance, 4)} SOL`}</td>
    </tr>
  );
}

export default function Transparency() {
  const { cfg, dep, summary, balances, error, priceInfo } = useSale();
  const al = cfg.allocation;
  const liqRaised = summary?.liquidityRaised ?? 0n;
  const maxRaised = cfg.ranks.reduce((s, r) => s + priceInfo(r).price * BigInt(r.supply), 0n);
  const maxLiq = cfg.ranks.reduce((s, r) => s + priceInfo(r).liquidity * BigInt(r.supply), 0n);
  const maxMkt = maxRaised - maxLiq;
  const nowPhases = phaseAmounts(cfg, liqRaised);
  const maxPhases = phaseAmounts(cfg, maxLiq);
  const cluster = dep?.cluster ?? cfg.cluster;

  return (
    <div className="doc">
      <h1>Transparency</h1>
      <p className="lead">Every figure below is read directly from the blockchain ({clusterLabel(cluster)}). Box sale payments are split within the purchase transaction into two public wallets.</p>
      {error && <p className="banner err">Could not read on-chain data: {error}</p>}

      <h2>Public wallets receiving funds</h2>
      {dep ? (
        <div className="table-wrap">
          <table data-testid="wallets-table">
            <thead><tr><th>Wallet</th><th>Address</th><th>Current balance</th></tr></thead>
            <tbody>
              <WalletRow testid="w-liquidity" label={al.liquidityLabel} share={`${al.liquidityPct}% of every sale`} held={cfg.refund.liquidityHeldUntilLaunch ? 'Held untouched until launch' : null} addr={dep.liquidityWallet} balance={balances?.liquidity} cluster={cluster} />
              <WalletRow testid="w-marketing" label={al.marketingLabel} share={`${al.marketingPct}% of every sale`} held={cfg.refund.marketingHeldUntilLaunch ? 'Held untouched until launch' : null} addr={dep.marketingWallet} balance={balances?.marketing} cluster={cluster} />
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">Reading wallet addresses…</p>
      )}
      <p className="small muted">The balance is the SOL currently in the wallet. Before launch both wallets are held untouched, so the balances should equal the total raised; if they differ, anyone can see it on the Explorer, because every transaction is public.</p>

      <h2>Total raised (read from the chain)</h2>
      <div className="stat-grid">
        <div className="stat"><div className="small muted">Total raised</div><div className="big" data-testid="total-raised">{summary ? `${fmtSol(summary.raised, 4)} SOL` : '…'}</div></div>
        <div className="stat"><div className="small muted">Liquidity share ({al.liquidityPct}%)</div><div className="big" data-testid="liq-raised">{summary ? `${fmtSol(summary.liquidityRaised, 4)} SOL` : '…'}</div></div>
        <div className="stat"><div className="small muted">Marketing share ({al.marketingPct}%)</div><div className="big" data-testid="mkt-raised">{summary ? `${fmtSol(summary.marketingRaised, 4)} SOL` : '…'}</div></div>
      </div>
      <p className="small muted">Calculated as boxes sold (read from the sale contract) × price of each rank.</p>
      <div className="table-wrap">
        <table data-testid="raised-table">
          <thead><tr><th>Rank</th><th>Price</th><th>Sold</th><th>Total</th><th>Raised</th></tr></thead>
          <tbody>
            {cfg.ranks.map((r) => {
              const s = summary?.ranks[r.id];
              return (
                <tr key={r.id}>
                  <th scope="row">{r.name}</th><td>{priceInfo(r).sol} SOL</td>
                  <td>{s ? s.redeemed : '…'}</td><td>{r.supply}</td>
                  <td>{s ? `${fmtSol(BigInt(s.redeemed) * priceInfo(r).price, 4)} SOL` : '…'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2>Fund allocation</h2>
      <div className="alloc" data-testid="allocation">
        <div className="alloc-bar"><span style={{ width: `${al.liquidityPct}%` }} className="a1">{al.liquidityPct}%</span><span style={{ width: `${al.marketingPct}%` }} className="a2">{al.marketingPct}%</span></div>
        <ul>
          <li><b>{al.liquidityPct}%</b> — {al.liquidityLabel}.</li>
          <li><b>{al.marketingPct}%</b> — {al.marketingLabel} (KOLs, ads, tournaments; monthly spending report).</li>
        </ul>
      </div>

      <h2>Liquidity schedule (in phases)</h2>
      <p>
        <b>Before launch (before Phase 1), both the liquidity and marketing wallets are held untouched in the public wallets above.</b> After the game launches, funds are added to liquidity in the phases below, and the LP tokens of each phase are locked for {cfg.liquidity.lockMonths} months.
        If the game has not launched by the end of {formatDateEn(cfg.refund.launchDeadline)}, the funds in both wallets are used to refund {cfg.refund.refundPct}% to buyers (see <Link to="/terms#hoan-tien">Terms</Link>).
      </p>
      <div className="table-wrap">
        <table data-testid="phases-table">
          <thead>
            <tr><th>Phase</th><th>When</th><th>Share (of the {al.liquidityPct}%)</th><th>SOL based on current amount raised</th><th>Example if sold out (total {fmtSol(maxRaised, 0)} SOL)</th><th>LP lock</th></tr>
          </thead>
          <tbody>
            {cfg.liquidity.phases.map((p, i) => (
              <tr key={p.id} data-testid={`phase-${p.id}`}>
                <th scope="row">{p.label}</th>
                <td>{p.when}</td>
                <td>{p.pct}%</td>
                <td data-testid={`phase-now-${p.id}`}>{summary ? `${fmtSol(nowPhases[i].lamports, 4)} SOL` : '…'}</td>
                <td data-testid={`phase-max-${p.id}`}>{fmtSol(maxPhases[i].lamports, 2)} SOL</td>
                <td data-testid={`phase-lock-${p.id}`}>
                  {cfg.liquidity.lockMonths} months ·{' '}
                  {p.lockLink ? <a href={p.lockLink} target="_blank" rel="noreferrer">verify lock</a> : <span className="muted">LP lock link: to be published when liquidity is added</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted" data-testid="max-example">
        Example if all {cfg.ranks.reduce((s, r) => s + r.supply, 0).toLocaleString('en-US')} boxes sell: total raised {fmtSol(maxRaised, 0)} SOL, of which {fmtSol(maxLiq, 0)} SOL for liquidity ({al.liquidityPct}%) and {fmtSol(maxMkt, 0)} SOL for marketing ({al.marketingPct}%). This is only a maximum calculation based on the published supply and prices, not a sales forecast.
      </p>
      <p className="small">{cfg.liquidity.lockDurationNote}</p>

      <h2>Contract addresses (for self-verification)</h2>
      {dep && (
        <ul className="small" data-testid="contracts">
          <li>Collection (Metaplex Core): <code>{dep.collection}</code></li>
          <li>Admin wallet (authority): <code>{dep.authority}</code></li>
          {Object.entries(dep.machines).map(([k, m]) => (
            <li key={k}>Sale machine {k}: <code>{m.candyMachine}</code> — {m.itemsAvailable} boxes, price {fmtSol(m.priceLamports, 4)} SOL</li>
          ))}
        </ul>
      )}
      <p className="small muted">There is no promise of profit or price. A box is an in-game item, not an investment product.</p>
    </div>
  );
}
