# Design direction: coopquorum-web

## Subject

A co-operative's shared purse: the money a farmer or worker co-op has pooled for seeds, tools and transport, and the votes that decide how it is spent. The feeling to aim for is a well-kept ledger book on the co-op office table: plain, solid, nothing hidden. It should not look like a trading app.

## Audience

- Members on low-end Android phones, often on slow mobile data, some reading English as a second language. They want to see the balance, see what is proposed, and vote.
- Treasurers and committee members who must show everyone where the money went. They want records clear enough to end arguments.

## The one job of the main screen

Show how much the co-op has, and where the last payments went, in under three seconds on a slow phone.

## Palette

The colours are named for the co-op's world. Every colour comes from a CSS variable in `app/globals.css`; components never use literal colours.

| Token | Role | Light | Dark |
| --- | --- | --- | --- |
| `soil` | Text, the darkest ink | `#2B2118` | `#F3EDE2` |
| `millet` | Page background | `#FAF6EE` | `#1A1611` |
| `husk` | Raised surfaces, table rows | `#F1EADC` | `#25201A` |
| `furrow` | Borders, dividers, secondary text | `#6B5E4E` | `#A99C89` |
| `field` | Primary action, "yes", passed | `#2F6B3B` | `#6DBA7A` |
| `clay` | "No", errors, rejected | `#A8471F` | `#E58A63` |
| `harvest` | Attention: voting open, deadlines | `#8A6100` | `#E0A526` |

Text pairs checked for WCAG 2.2 AA (4.5:1 for body text). Each ratio below is computed from the hex values with the WCAG relative-luminance formula, as "on millet / on husk":

| Pair | Light | Dark |
| --- | --- | --- |
| `soil` text | 14.6 / 13.2 | 15.4 / 13.9 |
| `furrow` text | 5.8 / 5.3 | 6.7 / 6.0 |
| `field` text | 5.9 / 5.3 | 7.7 / 6.9 |
| `clay` text | 5.4 / 4.9 | 7.0 / 6.3 |
| `harvest` text | 5.1 / 4.6 | 8.2 / 7.4 |
| Button label on `field` (white light, `millet` dark) | 6.4 | 7.7 |

## Typefaces

At most two families, both self-hosted through `next/font`:

- **Atkinson Hyperlegible** for body text, labels and buttons. It was designed so that letters stay distinct at small sizes and for low-vision readers, which suits small screens and second-language reading.
- **Fraunces** for headings and money figures, with tabular numerals. Its old-style serif gives the "ledger book" feel.

## Type scale

| Token | Size / line height | Use |
| --- | --- | --- |
| `text-figure` | 2.5rem / 1.1 | The treasury balance |
| `text-purse` | 3 to 6rem / 1 | The balance on `/try` only, where it is the thing being guarded |
| `text-h1` | 1.75rem / 1.2 | Page titles |
| `text-h2` | 1.25rem / 1.3 | Section titles |
| `text-body` | 1rem / 1.5 | Body (16 px minimum on phones) |
| `text-small` | 0.875rem / 1.4 | Meta lines: dates, addresses |

## Spacing and shape

- The spacing scale is in 4 px steps (Tailwind's default). The page gutter is 16 px on phones and 24 px from 768 px up.
- Radius: `--radius-sm` 4 px (inputs, tags), `--radius` 8 px (cards, buttons). Nothing is fully rounded except status dots.
- Touch targets are at least 44 × 44 px.
- Surfaces are separated by a 1 px `furrow` border or a `husk` fill, never by both, and are never nested.

## Patterns

- **Money** always uses Fraunces tabular figures, and the asset code always follows the amount: `1,240.5 XLM`.
- **Status** combines a word and a colour, never colour alone: "Voting" (`harvest`), "Passed" (`field`), "Rejected" (`clay`), "Executed", "Expired", "Cancelled" (`furrow`).
- **The turnout bar** is a plain horizontal bar with a tick at the quorum, and the numbers are also written out as text.
- **Buttons** say what happens: "Vote yes", "Pay 120 XLM to Kano Seeds", "Carry out this payment".

- **The stamp** (`.stamp`) marks a refusal on `/try`: the word "Refused" in `clay`, tilted like a rubber stamp in a ledger. Nothing else in the app is tilted.

## References

1. The co-op's own paper cash book: ruled columns, a running balance and signatures. This is where the ledger feel comes from.
2. [GOV.UK Design System](https://design-system.service.gov.uk/): plain words, one thing per page, accessible forms.
3. [M-Pesa app](https://www.safaricom.co.ke/personal/m-pesa) transaction screens: the amount first and the recipient second, built for low-end phones.
