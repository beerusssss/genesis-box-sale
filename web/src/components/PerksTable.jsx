import React from 'react';
import { useSale } from '../lib/SaleContext.jsx';

/** Perks table by rank: price, supply (left/total), early-access wave, marketplace fee discount… */
export default function PerksTable() {
  const { cfg, summary, priceInfo } = useSale();
  return (
    <div className="table-wrap">
      <table className="perks" data-testid="perks-table">
        <thead>
          <tr>
            <th>Rank</th><th>Price</th><th>Left / Total</th><th>Species</th><th>Early access</th><th>Fee discount</th><th>Extra build slots</th><th>Title</th><th>Skin</th>
          </tr>
        </thead>
        <tbody>
          {cfg.ranks.map((r) => {
            const s = summary?.ranks[r.id];
            return (
              <tr key={r.id} data-testid={`perks-row-${r.id}`}>
                <th scope="row"><span className="chip" style={{ background: r.color }}>{r.letter}</span></th>
                <td>{priceInfo(r).sol} SOL</td>
                <td data-testid={`perks-supply-${r.id}`}>{s ? `${s.remaining} / ${s.total}` : `– / ${r.supply}`}</td>
                <td>{r.species.map((x) => x.name).join(', ')}</td>
                <td>Wave {r.perks.earlyAccessWave}</td>
                <td>{r.perks.marketFeeDiscountPct}%</td>
                <td>{r.perks.extraBuildSlots > 0 ? `+${r.perks.extraBuildSlots}` : '—'}</td>
                <td>{r.perks.title ?? '—'}</td>
                <td>{r.perks.skin.replace(/^Skin /, '')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
