import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSale } from '../lib/SaleContext.jsx';
import { useWalletState, ConnectButton } from '../lib/wallet.jsx';
import { boxContents, supplyPerSpecies, cmKey } from '../../../shared/sale.js';
import { nextSerial } from '../../../shared/chain.js';
import { serialText } from '../../../shared/variants.js';
import { fmtSol, clusterLabel } from '../lib/format.js';
import { BoxIcon, CreatureArt, CreatureImg, lookText } from '../components/Art.jsx';
import PerksTable from '../components/PerksTable.jsx';
import BoxOpen from '../components/BoxOpen.jsx';
import TiltCard from '../components/TiltCard.jsx';

function RankCard({ rank, selected, onSelect, stat, sol }) {
  const sold = stat ? stat.remaining === 0 : false;
  return (
    <TiltCard
      as="button"
      className={`rank-card rank-${rank.id} ${selected ? 'sel' : ''}`}
      style={{ '--rank': rank.color }}
      onClick={() => onSelect(rank.id)}
      aria-pressed={selected}
      data-testid={`rank-${rank.id}`}
      max={7}
    >
      <BoxIcon rank={rank} size={84} />
      <div className="rank-name">{rank.name}</div>
      <div className="rank-price">{sol} SOL</div>
      <div className="rank-left" data-testid={`rank-left-${rank.id}`}>
        {stat ? (sold ? 'Sold out' : `${stat.remaining} / ${stat.total} left`) : `${rank.supply} total`}
      </div>
    </TiltCard>
  );
}

const HERO = [['ss', 'qilin', 'l'], ['sss', 'golden-dragon', 'c'], ['s', 'baby-dragon', 'r']];

export default function Home() {
  const { cfg, dep, summary, machines, client, refresh, error, loading, priceInfo } = useSale();
  const wallet = useWalletState();
  const [rankId, setRankId] = useState(cfg.ranks[0].id);
  const rank = cfg.ranks.find((r) => r.id === rankId);
  const [spId, setSpId] = useState(rank.species[0].id);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // {kind:'ok'|'err'|'info', text}
  const [result, setResult] = useState(null);
  const [mine, setMine] = useState(null);

  useEffect(() => { setSpId(rank.species[0].id); }, [rankId]); // eslint-disable-line
  const sp = rank.species.find((s) => s.id === spId) ?? rank.species[0];
  const split = priceInfo(rank);
  const priceSol = split.sol;
  const key = cmKey(rank.id, sp.id);
  const m = machines?.[key];
  const soldOut = m ? m.remaining <= 0 : false;
  const serial = nextSerial(m); // box number the next buyer receives; its look is fixed by this number

  useEffect(() => {
    let alive = true;
    setMine(null);
    if (dep && wallet.publicKey && client.readWalletMinted) {
      client.readWalletMinted(dep, rank.id, sp.id, wallet.publicKey).then((n) => alive && setMine(n)).catch(() => {});
    }
    return () => { alive = false; };
  }, [dep, wallet.publicKey, rank.id, sp.id, result]); // eslint-disable-line

  const limitReached = mine != null && mine >= rank.perWalletLimit;
  const canBuy = !!dep && wallet.connected && !busy && !soldOut && !limitReached;

  async function buy() {
    setBusy(true);
    setStatus(null);
    try {
      // Re-read the machine right before paying. If someone bought first, the next box number (and so its look)
      // changed: show it and ask for a second click instead of charging for a look the buyer has not seen.
      if (client.readMachines) {
        const fresh = (await client.readMachines(dep))?.[key];
        if (fresh && nextSerial(fresh) !== serial) {
          await refresh();
          setStatus({ kind: 'info', text: `Another buyer just bought ${serialText(serial, supplyPerSpecies(rank))}. The next ${sp.name} is now ${serialText(nextSerial(fresh), supplyPerSpecies(rank))} and its look is shown above. Click Buy again to confirm.` });
          return;
        }
      }
      const res = await client.mint(dep, rank.id, sp.id);
      setResult({ ...res, serial: res.serial ?? serial, rankId: rank.id, spId: sp.id });
      setStatus({ kind: 'ok', text: 'Purchase successful! The box is now in your wallet.' });
      refresh();
    } catch (e) {
      setStatus({ kind: 'err', text: `Purchase failed: ${e.message || e}` });
    } finally {
      setBusy(false);
    }
  }

  const heroRanks = HERO.map(([r, s, pos]) => { const rr = cfg.ranks.find((x) => x.id === r); return { rr, ss: rr.species.find((x) => x.id === s), pos }; });

  return (
    <div>
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">Founder pet box · {cfg.project.name}</p>
          <h1>{cfg.project.product}</h1>
          <p className="lead">Founder pet box of <b>{cfg.project.name}</b>. You pick the rank and the creature species; the contents are fixed and shown in full before purchase. Every creature has its own look, so no two are alike.</p>
          <ul className="badges">
            <li>Fixed contents</li>
            <li>You choose the rank and species</li>
            <li>No random outcomes</li>
            <li>Every creature looks unique</li>
            <li>Refund if the game does not launch — <Link to="/terms#hoan-tien">see Terms</Link></li>
          </ul>
          <a className="btn primary cta" href="#choose">Choose your box</a>
          {dep && dep.cluster !== 'mainnet-beta' && (
            <p className="banner warn" data-testid="cluster-banner">Running on a test network: <b>{clusterLabel(dep.cluster)}</b>. Test SOL has no value.</p>
          )}
          {error && <p className="banner err" data-testid="load-error">Could not read on-chain data: {error}</p>}
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-glow" />
          {heroRanks.map(({ rr, ss, pos }, i) => (
            <div key={rr.id} className={`hero-creature pos-${pos}`} style={{ '--rank': rr.color, animationDelay: `${i * -1.4}s` }}>
              <CreatureImg rank={rr} sp={ss} size={pos === 'c' ? 460 : 300} eager />
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="h-rank" id="choose">
        <h2 id="h-rank"><span className="step">1</span>Choose a box rank</h2>
        <div className="rank-grid">
          {cfg.ranks.map((r) => (
            <RankCard key={r.id} rank={r} selected={r.id === rankId} onSelect={setRankId} stat={summary?.ranks[r.id]} sol={priceInfo(r).sol} />
          ))}
        </div>
      </section>

      <section aria-labelledby="h-species">
        <h2 id="h-species"><span className="step">2</span>Choose a creature ({rank.name})</h2>
        <div className="species-grid">
          {rank.species.map((s) => {
            const k = cmKey(rank.id, s.id);
            const sm = machines?.[k];
            const sn = nextSerial(sm);
            return (
              <TiltCard key={s.id} as="button" className={`species-card rank-${rank.id} ${s.id === sp.id ? 'sel' : ''}`} style={{ '--rank': rank.color }} onClick={() => setSpId(s.id)} aria-pressed={s.id === sp.id} data-testid={`species-${s.id}`}>
                <CreatureArt rank={rank} sp={s} serial={sn} />
                <div className="sp-name">{s.name} <span className="muted">· {s.element} class {s.elementIcon}</span></div>
                <div className="stats small">HP {s.stats.hp} · ATK {s.stats.atk} · DEF {s.stats.def} · SPD {s.stats.spd}</div>
                <div className="small muted">{s.skill}</div>
                <div className="small left" data-testid={`species-left-${s.id}`}>{sm ? (sm.remaining > 0 ? `${sm.remaining} / ${sm.total} left` : 'Sold out') : `${supplyPerSpecies(rank)} total`}</div>
              </TiltCard>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="h-contents" className={`panel rank-${rank.id}`} style={{ '--rank': rank.color }}>
        <h2 id="h-contents"><span className="step">3</span>What your box contains (fixed)</h2>
        <div className="panel-grid">
          <div className="panel-art">
            <CreatureArt rank={rank} sp={sp} serial={serial} className="big-art" />
            <p className="look-line" data-testid="next-look"><b>Your creature: {serialText(serial, supplyPerSpecies(rank))}</b><br />{lookText(key, serial)}</p>
            <p className="small muted">This is the exact look of the next {sp.name} you will receive. Its look is fixed by the box number, not by luck, and changes no stats or perks.</p>
          </div>
          <div className="panel-info">
            <p className="muted small">Rank {rank.letter} · {sp.name}. Two boxes of the same rank and species have identical contents, stats and perks; only the cosmetic look differs. No part of the contents is random.</p>
            <ul className="contents" data-testid="contents-list">
              {boxContents(rank, sp).map((c) => (
                <li key={c.key}><b>{c.label}:</b> {c.value}</li>
              ))}
            </ul>
            <div className="pricebox" data-testid="price-box">
              <div className="price-main"><span data-testid="price">{priceSol} SOL</span></div>
              <div className="small muted">
                Split automatically on-chain at purchase: {fmtSol(split.liquidity, 6)} SOL ({cfg.allocation.liquidityPct}%) to the liquidity wallet, {fmtSol(split.marketing, 6)} SOL ({cfg.allocation.marketingPct}%) to the marketing wallet. Excludes the network fee and a very small NFT rent.
              </div>
              <div className="small muted">Per-wallet limit: {rank.perWalletLimit} box(es) per species{mine != null ? ` · you have bought ${mine}` : ''}.</div>
            </div>
            <div className="actions">
              {!wallet.connected && <ConnectButton />}
              <button className="btn primary" disabled={!canBuy} onClick={buy} data-testid="buy-btn">
                {busy ? 'Processing…' : soldOut ? 'Sold out' : limitReached ? 'Per-wallet limit reached' : `Buy ${rank.name} · ${sp.name} — ${priceSol} SOL`}
              </button>
              <button className="btn ghost" onClick={() => setPreview(true)} data-testid="preview-btn">Preview opening the box</button>
            </div>
            {!wallet.connected && <p className="small muted">Connect a Phantom or Solflare wallet to buy.</p>}
            {loading && !dep && <p className="small muted">Reading data from the blockchain…</p>}
            {status && <p className={`banner ${status.kind === 'ok' ? 'ok' : status.kind === 'info' ? 'warn' : 'err'}`} role="status" data-testid="status">{status.text}</p>}
          </div>
        </div>
      </section>

      <section aria-labelledby="h-perks">
        <h2 id="h-perks">Perks by rank</h2>
        <PerksTable />
        <p className="small muted">“Left / total” is read directly from the blockchain. Prices exclude network fees. A box is an in-game item, not an investment product — see the <Link to="/terms">Terms</Link> and the <Link to="/transparency">Transparency page</Link>.</p>
      </section>

      {preview && <BoxOpen rank={rank} sp={sp} serial={serial} onClose={() => setPreview(false)} />}
      {result && (() => {
        const rr = cfg.ranks.find((x) => x.id === result.rankId);
        return <BoxOpen rank={rr} sp={rr.species.find((x) => x.id === result.spId)} serial={result.serial} result={result} onClose={() => setResult(null)} />;
      })()}
    </div>
  );
}
