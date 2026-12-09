// All legal / FAQ content (English), generated from config so the numbers always match.
import { formatDateEn, totalSupply } from '../../shared/sale.js';

export const notGamblingPoints = (cfg) => [
  'You know exactly what you get before you buy: the creature species, base stats, skill and perks of each rank are all shown publicly on the home page.',
  'You choose the rank and the species yourself. There is no mystery box, no drop rate, no randomly rolled rarity, and the stats are fixed too: two boxes of the same rank and species have identical contents, stats and perks.',
  'Every box also has its own cosmetic look (colour shift, background pattern, aura and box number) so that no two creatures are alike. The look is not drawn by luck: it follows a fixed formula from the box number, the next one is shown on this page before you pay, and it changes no stats, perks or value. No look is “rarer” or worth more than another, and we never label looks by rarity.',
  'There is no lottery, prize draw or money prize that depends on chance. There is no element of chance in what you receive.',
  `The supply of each rank is published and hard-capped on-chain (${totalSupply(cfg).toLocaleString('en-US')} boxes in total). Anyone can check how many have been sold and how many are left.`,
  'The “open box” effect is only an animation that shows exactly the contents you chose and saw before buying. It decides nothing.',
];

export const NOT_GAMBLING_NOTE = 'This describes how the product is designed; it is not legal advice.';

export function termsSections(cfg) {
  const d = formatDateEn(cfg.refund.launchDeadline);
  const w = cfg.refund.windowDays;
  const al = cfg.allocation;
  return [
    {
      id: 'ban-chat',
      title: '1. A box is an in-game item, not an investment',
      body: [
        `${cfg.project.product} is a digital item (NFT) used in the game ${cfg.project.name}: a pet together with a skin and in-game perks. It is not a share, security, token or investment product.`,
        'We do not promise, imply or guarantee any profit, income or change in value of the box or of any other asset. Only buy if you want to use the item in the game.',
      ],
    },
    {
      id: 'noi-dung',
      title: '2. Fixed contents, shown before purchase',
      body: [
        'Each rank lists its creature species, base stats, skill and perks. You choose the rank and species at the purchase step. The contents do not change after the sale and are exactly as displayed.',
        'There is no mystery box and no random rarity or stats. The box metadata records the rank, species, stats and cosmetic look of your box.',
        'For game balance, combat numbers may be adjusted between seasons like in any other game. The rank, species, skin, early-access wave, marketplace fee discount and the perks listed on the home page will not be reduced.',
      ],
    },
    {
      id: 'khong-co-bac',
      title: '3. Why this box is not gambling',
      points: notGamblingPoints(cfg),
      note: NOT_GAMBLING_NOTE,
    },
    {
      id: 'thanh-toan',
      title: '4. Price, payment and where the money goes',
      body: [
        'Prices are in SOL and shown for each rank. The price you see is the price you pay, excluding the Solana network fee and a very small NFT storage (rent) cost.',
        `On every purchase, the sale contract splits the payment within the same transaction: ${al.liquidityPct}% to the public liquidity wallet and ${al.marketingPct}% to the public marketing wallet. Both wallet addresses and their current balances are shown on the Transparency page.`,
        'Blockchain transactions cannot be reversed. Check the rank, species and price before confirming in your wallet.',
      ],
    },
    {
      id: 'hoan-tien',
      title: '5. Refund if the game does not launch',
      body: [
        `If the game has not officially launched by the end of ${d} (Sydney time), you can request a refund within the following ${w} days.`,
        `Refund amount: ${cfg.refund.refundPct}% of the SOL you paid for that box, sent back to the wallet that bought it. Network fees you paid when buying are not refunded. Return the box (NFT) or prove ownership, then contact ${cfg.project.contactTelegram} or ${cfg.project.contactEmail}.`,
        'Before launch, both public wallets — the liquidity wallet and the marketing wallet — are held untouched: nothing is spent, moved or added to liquidity. This means that if refunds are due, there is enough to refund everyone in full.',
        'This refund right is in addition to, and does not replace, the rights Australian consumer law gives you.',
      ],
    },
    {
      id: 'thanh-khoan',
      title: '6. Liquidity and LP tokens',
      body: [
        `After the game launches, ${al.liquidityPct}% of box sale proceeds is used to add liquidity in ${cfg.liquidity.phases.length} phases, on the schedule published on the Transparency page. The LP tokens of each phase are locked for ${cfg.liquidity.lockMonths} months; a lock verification link will be posted when available.`,
        'Adding liquidity is a project activity, not a commitment about price or about the ability to trade any asset at any price.',
      ],
    },
    {
      id: 'khac',
      title: '7. Other terms',
      body: [
        'You need a Solana wallet (Phantom or Solflare) and are responsible for keeping your secret key safe. We will never ask for your recovery phrase.',
        'While the site is configured for devnet it runs on the test network: test SOL has no value and test boxes will not exist in the game.',
        'This text is a draft that needs review by an Australian lawyer before any real sale.',
      ],
    },
  ];
}

export function faqItems(cfg) {
  const al = cfg.allocation;
  const ph = cfg.liquidity.phases;
  const d = formatDateEn(cfg.refund.launchDeadline);
  return [
    {
      id: 'vi-sao-chia-dot',
      q: 'Why is liquidity added in several phases?',
      a: [
        `So that liquidity grows together with the game’s real player base, and so that a reserve is kept for later phases to reduce the risk of early selling right after launch. Current schedule: ${ph.map((p) => `${p.label} (${p.when}) ${p.pct}%`).join(', ')}.`,
        'This is a plan published in advance, not a commitment about price.',
      ],
    },
    {
      id: 'khong-om-tien',
      q: 'How do I know you won’t run off with the money?',
      a: [
        `Three things you can verify yourself: (1) at purchase, the payment is split on-chain into two public wallets (${al.liquidityPct}% liquidity, ${al.marketingPct}% marketing), and their balances are shown live on the Transparency page; (2) the liquidity phase schedule is published in advance; (3) the LP tokens of each phase are locked for ${cfg.liquidity.lockMonths} months with a public verification link.`,
        'Before Phase 1, both wallets (liquidity and marketing) stay untouched in their public wallets.',
      ],
    },
    {
      id: 'marketing',
      q: 'What is the marketing money used for?',
      a: [
        `${al.marketingPct}% is used for KOLs, ads and game tournaments. Marketing money is only spent after the game launches; before that it is held untouched in the public marketing wallet together with the liquidity share, so that a ${cfg.refund.refundPct}% refund is possible if the game does not launch.`,
        'Once spending starts, we will publish a monthly spending report.',
      ],
    },
    {
      id: 'co-phai-co-bac',
      q: 'Is the box gambling?',
      a: [
        'There is no element of chance: the contents are fixed and shown before purchase, you choose the rank and species yourself, and there is no random outcome. See “Why this box is not gambling” on the Terms page.',
      ],
    },
    {
      id: 'hoan-tien',
      q: 'Can I get a refund?',
      a: [
        `Yes, a ${cfg.refund.refundPct}% refund. If the game has not launched by the end of ${d}, you can request a refund within the following ${cfg.refund.windowDays} days. Before launch, both the liquidity and marketing wallets are held untouched, so there is always enough to refund.`,
        'Details are on the Terms page.',
      ],
    },
    {
      id: 'moi-con-khac-nhau',
      q: 'Does every creature look different?',
      a: [
        'Yes. Every box gets its own cosmetic look: a colour shift, a background pattern, an aura colour and its box number. No two boxes of the same species ever look alike.',
        'The look is not a draw. It follows a fixed formula from the species and the box number, so the site can show you the exact look of the next box before you pay. If someone else buys first, you receive the next number instead, and the page shows that look. Looks are purely visual: they change no stats or perks, and none is rarer or worth more than another.',
      ],
    },
    {
      id: 'doi-loai',
      q: 'Can I change the creature species after buying?',
      a: ['No. The species you choose at purchase is recorded in the box and cannot be changed. Check the stats and skill of each species carefully before you buy.'],
    },
    {
      id: 'kiem-tra',
      q: 'How can I check how many boxes are left and how much has been raised?',
      a: ['The home page shows “left / total” for each rank, and the Transparency page shows the total raised; both are read directly from the blockchain, not numbers we type in ourselves.'],
    },
  ];
}
