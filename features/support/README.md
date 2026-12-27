# `@frostbite/feature-support`

The donation page (`/support`) and the link to it beside the builder's credit in the footer (navigation area `credit`): an "insert
coin" screen, a Bitcoin mainnet address shown whole with a button that copies it, and what a donation keeps going. The platform holds no money and watches no payment; a donor sends it from their own wallet.

## Public API

`createSupportFeature(address)`, registered in `configs/features.ts`. Removing that entry removes the page and the link.

## Configuration

`SUPPORT_BITCOIN_ADDRESS`, read by `configs/support.ts`. Blank registers nothing. Anything that is not a Bitcoin mainnet address stops
the platform at start. It is mainnet whatever network the deployment's beta runs on, and the page says so.

## Invariants

- The address shown and the address copied are the one configured.
- The coin turns and the snow falls only while the platform's animations play.
- "Copied" is said only after the browser accepted the copy.

## Dependencies

`@frostbite/chain` (address check), `@frostbite/plugin-kit`, `@frostbite/scenes` (falling snow, motion setting), `@repo/ui`.

## Verification

`pnpm --filter @frostbite/feature-support typecheck`, `test:unit`, `test:coverage`.

## Ownership

Platform front end.
