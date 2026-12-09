// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import cfg from '../config/sale.config.json';
import { cmKey, boxContents, formatDateEn } from '../shared/sale.js';
import { variantFor, variantLabel } from '../shared/variants.js';
import { makeClient, LIQ, MKT } from './fixtures.js';

let walletState = { connected: false, publicKey: null };
vi.mock('../web/src/lib/wallet.jsx', () => ({
  useWalletState: () => walletState,
  ConnectButton: () => <button>Connect wallet</button>,
  WalletProviders: ({ children }) => children,
}));

const { SaleProvider } = await import('../web/src/lib/SaleContext.jsx');
const { default: App } = await import('../web/src/App.jsx');

async function renderApp(path = '/', clientOpts = {}) {
  const client = clientOpts.client ?? makeClient(clientOpts);
  const utils = render(
    <MemoryRouter initialEntries={[path]}>
      <SaleProvider client={client} pollMs={0}><App /></SaleProvider>
    </MemoryRouter>,
  );
  if (path === '/' || path === '/transparency') await waitFor(() => expect(client.dep).toBeTruthy()); // noop, dữ liệu nạp async
  return { client, ...utils };
}

beforeEach(() => { walletState = { connected: false, publicKey: null }; });

describe('Home page', () => {
  it('shows all 8 ranks with the right SOL price', async () => {
    await renderApp();
    const prices = { e: '0.1', d: '0.2', c: '0.5', b: '1', a: '2', s: '5', ss: '10', sss: '20' };
    for (const r of cfg.ranks) {
      const card = screen.getByTestId(`rank-${r.id}`);
      expect(within(card).getByText(`${prices[r.id]} SOL`)).toBeInTheDocument();
      expect(within(card).getByText(r.name)).toBeInTheDocument();
    }
  });

  it('shows left / total per rank, read from on-chain data', async () => {
    await renderApp('/', { redeemed: { [cmKey('e', 'stone-mouse')]: 100, [cmKey('e', 'leaf-rabbit')]: 23, [cmKey('sss', 'golden-dragon')]: 25, [cmKey('sss', 'phoenix')]: 25 } });
    await waitFor(() => expect(screen.getByTestId('rank-left-e')).toHaveTextContent('377 / 500 left'));
    expect(screen.getByTestId('rank-left-sss')).toHaveTextContent('Sold out');
    expect(screen.getByTestId('rank-left-ss')).toHaveTextContent('100 / 100 left');
    expect(screen.getByTestId('rank-left-s')).toHaveTextContent('200 / 200 left');
    expect(screen.getByTestId('perks-supply-e')).toHaveTextContent('377 / 500');
    expect(screen.getByTestId('perks-supply-sss')).toHaveTextContent('0 / 50');
  });

  it('perks table has 8 rows with the right values', async () => {
    await renderApp();
    const table = screen.getByTestId('perks-table');
    expect(within(table).getAllByRole('row')).toHaveLength(9);
    for (const r of cfg.ranks) {
      const row = screen.getByTestId(`perks-row-${r.id}`);
      expect(row).toHaveTextContent(`${r.priceSol} SOL`);
      expect(row).toHaveTextContent(`Wave ${r.perks.earlyAccessWave}`);
      expect(row).toHaveTextContent(`${r.perks.marketFeeDiscountPct}%`);
    }
    expect(screen.getByTestId('perks-row-sss')).toHaveTextContent('Founder Divine Beast');
  });

  it('selecting each rank changes price and fixed contents, shown BEFORE purchase', async () => {
    const user = userEvent.setup();
    await renderApp();
    for (const r of cfg.ranks) {
      await user.click(screen.getByTestId(`rank-${r.id}`));
      expect(screen.getByTestId('price')).toHaveTextContent(`${r.priceSol} SOL`);
      const list = screen.getByTestId('contents-list');
      const sp = r.species[0];
      for (const c of boxContents(r, sp)) expect(list).toHaveTextContent(c.value);
      expect(list).toHaveTextContent(`HP ${sp.stats.hp}`);
      expect(screen.getByTestId('buy-btn')).toHaveTextContent(`${r.priceSol} SOL`);
    }
  });

  it('buyer picks a species; buy button calls mint with the chosen rank + species', async () => {
    const user = userEvent.setup();
    walletState = { connected: true, publicKey: 'BuyerPubkey1111111111111111111111111111111' };
    const mint = vi.fn(async () => ({ signature: 'SIGX', asset: 'ASSETX' }));
    const { client } = await renderApp('/', { mint });
    await user.click(screen.getByTestId('rank-sss'));
    await user.click(screen.getByTestId('species-phoenix'));
    expect(screen.getByTestId('contents-list')).toHaveTextContent('Phoenix');
    await waitFor(() => expect(screen.getByTestId('buy-btn')).toBeEnabled());
    await user.click(screen.getByTestId('buy-btn'));
    await waitFor(() => expect(mint).toHaveBeenCalledTimes(1));
    expect(mint.mock.calls[0].slice(1)).toEqual(['sss', 'phoenix']);
    // after purchase: shows exactly the chosen contents
    const dialog = await screen.findByTestId('box-open');
    expect(dialog).toHaveTextContent('Box SSS · Phoenix');
    expect(dialog).toHaveTextContent('SIGX');
    expect(client.dep.cluster).toBe('devnet');
  });

  it('cannot buy without a connected wallet', async () => {
    await renderApp();
    expect(screen.getByTestId('buy-btn')).toBeDisabled();
  });

  it('sold out or wallet limit reached disables the buy button', async () => {
    walletState = { connected: true, publicKey: 'BuyerPubkey1111111111111111111111111111111' };
    const user = userEvent.setup();
    const { unmount } = await renderApp('/', { redeemed: { [cmKey('sss', 'golden-dragon')]: 25 } });
    await user.click(screen.getByTestId('rank-sss'));
    await waitFor(() => expect(screen.getByTestId('buy-btn')).toHaveTextContent('Sold out'));
    expect(screen.getByTestId('buy-btn')).toBeDisabled();
    unmount();
    await renderApp('/', { mine: 1 });
    await user.click(screen.getByTestId('rank-b'));
    await waitFor(() => expect(screen.getByTestId('buy-btn')).toHaveTextContent('Per-wallet limit reached'));
    expect(screen.getByTestId('buy-btn')).toBeDisabled();
  });

  it('open-box preview shows EXACTLY the listed contents (no randomness)', async () => {
    const user = userEvent.setup();
    await renderApp();
    await user.click(screen.getByTestId('rank-s'));
    await user.click(screen.getByTestId('species-fire-bird'));
    const listed = within(screen.getByTestId('contents-list')).getAllByRole('listitem').map((li) => li.textContent);
    await user.click(screen.getByTestId('preview-btn'));
    const dialog = screen.getByTestId('box-open');
    const opened = within(within(dialog).getByTestId('open-contents')).getAllByRole('listitem').map((li) => li.textContent);
    expect(opened).toEqual(listed);
    expect(dialog).toHaveTextContent('there are no random outcomes');
    expect(await within(dialog).findByRole('img', { name: /Fire Bird/ }, { timeout: 4000 })).toBeInTheDocument();
  });

  it('shows a test-network warning on devnet', async () => {
    await renderApp();
    expect(await screen.findByTestId('cluster-banner')).toHaveTextContent('Devnet');
  });
});

describe('Every creature looks unique (cosmetic only, no chance)', () => {
  it('shows the exact look of the NEXT box before paying, taken from the on-chain sold count', async () => {
    const user = userEvent.setup();
    await renderApp('/', { redeemed: { [cmKey('sss', 'phoenix')]: 3 } });
    await user.click(screen.getByTestId('rank-sss'));
    await user.click(screen.getByTestId('species-phoenix'));
    const v = variantFor('sss-phoenix', 4);
    await waitFor(() => expect(screen.getByTestId('next-look')).toHaveTextContent('#04'));
    expect(screen.getByTestId('next-look')).toHaveTextContent(variantLabel(v));
    const big = document.querySelector('.panel .big-art');
    expect(big.getAttribute('data-look')).toBe(v.code);
    expect(big.innerHTML).toContain(v.aura.color);
    expect(big).toHaveAccessibleName(/Phoenix.*#04/);
  });
  it('the two species of a rank, and consecutive boxes, never show the same look', async () => {
    const user = userEvent.setup();
    const { unmount } = await renderApp('/');
    const looks = () => [...document.querySelectorAll('.species-card .cart')].map((n) => n.getAttribute('data-look') + n.getAttribute('aria-label'));
    const a = looks();
    expect(new Set(a).size).toBe(2);
    unmount();
    await renderApp('/', { redeemed: { [cmKey('e', 'stone-mouse')]: 1 } });
    await waitFor(() => expect(looks()).not.toEqual(a));
    const b = looks();
    expect(b[0]).not.toBe(a[0]);
    expect(b[1]).toBe(a[1]);
    void user;
  });
  it('if someone buys first, the page shows the new next look and asks for a second click (no surprise charge)', async () => {
    walletState = { connected: true, publicKey: 'BuyerPubkey1111111111111111111111111111111' };
    const user = userEvent.setup();
    const base = makeClient({});
    let calls = 0;
    const client = {
      ...base,
      readMachines: async (...a) => {
        const ms = await base.readMachines(...a);
        calls++;
        if (calls >= 2) ms['e-stone-mouse'] = { ...ms['e-stone-mouse'], redeemed: 1, remaining: ms['e-stone-mouse'].remaining - 1 };
        return ms;
      },
      mint: vi.fn(async () => ({ signature: 'SIGR', asset: 'ASSETR', serial: 2 })),
    };
    await renderApp('/', { client });
    await waitFor(() => expect(screen.getByTestId('buy-btn')).toBeEnabled());
    expect(screen.getByTestId('next-look')).toHaveTextContent('#001');
    await user.click(screen.getByTestId('buy-btn'));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent(/Another buyer just bought #001/));
    expect(client.mint).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId('next-look')).toHaveTextContent('#002'));
    await user.click(screen.getByTestId('buy-btn'));
    await waitFor(() => expect(client.mint).toHaveBeenCalledTimes(1));
    const dialog = await screen.findByTestId('box-open');
    expect(dialog).toHaveTextContent('#002');
    expect(within(dialog).getByTestId('open-look')).toHaveTextContent(variantLabel(variantFor('e-stone-mouse', 2)));
  });
  it('after purchase, the look shown is that of the box number the chain actually minted', async () => {
    walletState = { connected: true, publicKey: 'BuyerPubkey1111111111111111111111111111111' };
    const user = userEvent.setup();
    const mint = vi.fn(async () => ({ signature: 'SIGQ', asset: 'ASSETQ', serial: 5 })); // someone else bought in between
    await renderApp('/', { mint });
    await waitFor(() => expect(screen.getByTestId('buy-btn')).toBeEnabled());
    await user.click(screen.getByTestId('buy-btn'));
    const dialog = await screen.findByTestId('box-open');
    expect(within(dialog).getByTestId('open-look')).toHaveTextContent(variantLabel(variantFor('e-stone-mouse', 5)));
  });
  it('Terms “not gambling” section and FAQ explain the looks: fixed formula, shown before paying, no rarity', async () => {
    await renderApp('/terms');
    const sec = screen.getByTestId('terms-khong-co-bac');
    expect(sec).toHaveTextContent(/own cosmetic look/);
    expect(sec).toHaveTextContent(/fixed formula from the box number/);
    expect(sec).toHaveTextContent(/shown on this page before you pay/);
    expect(sec).toHaveTextContent(/changes no stats, perks or value/);
    expect(sec).toHaveTextContent(/never label looks by rarity/);
  });
  it('FAQ has the “Does every creature look different?” answer', async () => {
    await renderApp('/faq');
    expect(screen.getByText('Does every creature look different?')).toBeInTheDocument();
    expect(screen.getByTestId('faq-moi-con-khac-nhau')).toHaveTextContent(/not a draw/);
  });
});

describe('Terms', () => {
  it('has refund by configured date, the “not gambling” section, and no 18+ notice', async () => {
    await renderApp('/terms');
    const text = document.body.textContent;
    expect(text).toContain(formatDateEn(cfg.refund.launchDeadline));
    expect(text).toContain('not an investment');
    expect(screen.getByTestId('terms-khong-co-bac')).toHaveTextContent('Why this box is not gambling');
    expect(screen.getByTestId('terms-hoan-tien')).toHaveTextContent(`${cfg.refund.windowDays} days`);
    expect(screen.getByTestId('terms-hoan-tien')).toHaveTextContent('nothing is spent, moved or added to liquidity');
    expect(text).not.toMatch(/18\s*\+|must be 18|18 years old/);
  });
});

describe('Transparency', () => {
  it('shows receiving wallets, live balances, total raised from chain and 90/10 allocation', async () => {
    const sold = { [cmKey('e', 'stone-mouse')]: 10, [cmKey('sss', 'golden-dragon')]: 2 }; // 10×0.1 + 2×20 = 41 SOL
    await renderApp('/transparency', { redeemed: sold, balances: { liquidity: 36_900_000_000n, marketing: 4_100_000_000n } });
    await waitFor(() => expect(screen.getByTestId('total-raised')).toHaveTextContent('41 SOL'));
    expect(screen.getByTestId('w-liquidity-addr')).toHaveTextContent(LIQ);
    expect(screen.getByTestId('w-marketing-addr')).toHaveTextContent(MKT);
    expect(screen.getByTestId('w-liquidity-balance')).toHaveTextContent('36.9 SOL');
    expect(screen.getByTestId('w-marketing-balance')).toHaveTextContent('4.1 SOL');
    expect(screen.getByTestId('liq-raised')).toHaveTextContent('36.9 SOL');
    expect(screen.getByTestId('mkt-raised')).toHaveTextContent('4.1 SOL');
    const alloc = screen.getByTestId('allocation');
    expect(alloc).toHaveTextContent('90%');
    expect(alloc).toHaveTextContent('10%');
  });

  it('4-phase liquidity schedule: %, SOL from live raised, sold-out example, LP lock link placeholder', async () => {
    await renderApp('/transparency', { redeemed: { [cmKey('sss', 'golden-dragon')]: 25, [cmKey('sss', 'phoenix')]: 25 } }); // 1000 SOL → thanh khoản 900
    await waitFor(() => expect(screen.getByTestId('total-raised')).toHaveTextContent('1,000 SOL'));
    const expectNow = { p1: '360', p2: '225', p3: '180', p4: '135' };
    const expectMax = { p1: '1,764', p2: '1,102.5', p3: '882', p4: '661.5' };
    for (const p of cfg.liquidity.phases) {
      const row = screen.getByTestId(`phase-${p.id}`);
      expect(row).toHaveTextContent(`${p.pct}%`);
      expect(screen.getByTestId(`phase-now-${p.id}`)).toHaveTextContent(`${expectNow[p.id]} SOL`);
      expect(screen.getByTestId(`phase-max-${p.id}`)).toHaveTextContent(`${expectMax[p.id]} SOL`);
      expect(screen.getByTestId(`phase-lock-${p.id}`)).toHaveTextContent('12 months');
      expect(screen.getByTestId(`phase-lock-${p.id}`)).toHaveTextContent('to be published');
    }
    expect(screen.getByTestId('phase-p1')).toHaveTextContent('Game launch day');
    expect(screen.getByTestId('phase-p4')).toHaveTextContent('Launch + 180 days');
    expect(screen.getByTestId('max-example')).toHaveTextContent('2,850 boxes');
    expect(screen.getByTestId('max-example')).toHaveTextContent('4,900 SOL');
    expect(screen.getByTestId('max-example')).toHaveTextContent('4,410 SOL');
    expect(document.body.textContent).toContain('both the liquidity and marketing wallets are held untouched in the public wallets');
    expect(document.body.textContent).toContain('the funds in both wallets are used to refund 100% to buyers');
  });
});

describe('FAQ', () => {
  it('has all the main questions', async () => {
    await renderApp('/faq');
    for (const id of ['vi-sao-chia-dot', 'khong-om-tien', 'marketing', 'co-phai-co-bac', 'hoan-tien']) expect(screen.getByTestId(`faq-${id}`)).toBeInTheDocument();
    expect(screen.getByText('Why is liquidity added in several phases?')).toBeInTheDocument();
    expect(screen.getByText('How do I know you won’t run off with the money?')).toBeInTheDocument();
    expect(screen.getByText('What is the marketing money used for?')).toBeInTheDocument();
    expect(screen.getByText('Is the box gambling?')).toBeInTheDocument();
    expect(screen.getByText('Can I get a refund?')).toBeInTheDocument();
  });
});

describe('No promise of profit / price / randomness on any page', () => {
  // A risky phrase may only appear if a negation appears shortly before it (within the same sentence).
  const RISKY = ['profit', 'profits', 'profitab', 'return on investment', 'investment', 'invest', 'roi', 'moonshot', 'x10', 'x100', '10x', '100x', 'double your', 'doubled', 'get rich', 'rich', 'earn money', 'make money', 'passive income', 'price increase', 'price will rise', 'appreciate', 'gains', 'random', 'chance', 'mystery', 'odds', 'drop rate', 'lottery', 'jackpot'];
  const NEG = /\b(no|not|never|without|nothing|cannot|can’t|nor|none)\b[^.!?—]*$/i;
  for (const path of ['/', '/terms', '/transparency', '/faq']) {
    it(`page ${path}`, async () => {
      const user = userEvent.setup();
      await renderApp(path);
      if (path === '/') await user.click(screen.getByTestId('preview-btn'));
      if (path === '/faq') document.querySelectorAll('details').forEach((d) => d.setAttribute('open', ''));
      const spaced = (node) => [...node.childNodes].map((n) => (n.nodeType === 3 ? n.textContent : ` ${spaced(n)} `)).join('');
      const text = spaced(document.body).replace(/\s+/g, ' ').toLowerCase();
      for (const w of RISKY) {
        const re = new RegExp(`\\b${w.replace(/ /g, '\\s')}`, 'g');
        let m;
        while ((m = re.exec(text))) {
          const before = text.slice(Math.max(0, m.index - 90), m.index);
          expect(NEG.test(before), `“${w}” appears without a negation on ${path}: …${text.slice(Math.max(0, m.index - 60), m.index + 40)}…`).toBe(true);
        }
      }
    });
  }
});

describe('the wording filter really catches problems', () => {
  const NEG = /\b(no|not|never|without|nothing|cannot|can’t|nor|none)\b[^.!?—]*$/i;
  it('risky phrases without a negation count as violations', () => {
    expect(NEG.test('this box will ')).toBe(false);
    expect(NEG.test('guaranteed ')).toBe(false);
    expect(NEG.test('we do not promise any ')).toBe(true);
    expect(NEG.test('there is no element of ')).toBe(true);
  });
});

describe('100% refund: both wallets held until launch', () => {
  it('config: 100% refund and both held flags on', () => {
    expect(cfg.refund.refundPct).toBe(100);
    expect(cfg.refund.marketingHeldUntilLaunch).toBe(true);
    expect(cfg.refund.liquidityHeldUntilLaunch).toBe(true);
  });
  it('Terms: 100% refund, both wallets held, no “project tops up” wording', async () => {
    await renderApp('/terms');
    const sec = screen.getByTestId('terms-hoan-tien');
    expect(sec).toHaveTextContent('Refund amount: 100%');
    expect(sec).toHaveTextContent(/both public wallets/);
    expect(sec).toHaveTextContent(/liquidity wallet and the marketing wallet/);
    expect(document.body.textContent).not.toMatch(/tops up|top up|make up the difference/);
  });
  it('Transparency: both wallets labelled “Held untouched until launch”', async () => {
    await renderApp('/transparency');
    await waitFor(() => expect(screen.getByTestId('w-liquidity-held')).toHaveTextContent('Held untouched until launch'));
    expect(screen.getByTestId('w-marketing-held')).toHaveTextContent('Held untouched until launch');
    expect(document.body.textContent).toContain('both the liquidity and marketing wallets are held untouched');
  });
  it('FAQ: 100% refund, marketing money only spent after launch', async () => {
    await renderApp('/faq');
    expect(screen.getByTestId('faq-hoan-tien')).toHaveTextContent('100% refund');
    expect(screen.getByTestId('faq-hoan-tien')).toHaveTextContent(/both the liquidity and marketing wallets are held untouched/);
    expect(screen.getByTestId('faq-marketing')).toHaveTextContent(/only spent after the game launches/);
  });
});
