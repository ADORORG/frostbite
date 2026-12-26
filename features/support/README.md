# `@frostbite/feature-support`

The donation page (`/support`) and the footer link to it: what a donation is for, a Bitcoin mainnet address shown whole, and a button
that copies it. The platform holds no money and watches no payment; a donor sends it from their own wallet.

## Public API

`createSupportFeature(address)`, registered in `configs/features.ts`. Removing that entry removes the page and the link.

## Configuration

`SUPPORT_BITCOIN_ADDRESS`, read by `configs/support.ts`. Blank registers nothing. Anything that is not a Bitcoin mainnet address stops
the platform at start. It is mainnet whatever network the deployment's beta runs on, and the page says so.

## Invariants

- The address shown and the address copied are the one configured.
- "Copied" is said only after the browser accepted the copy.

## Dependencies

`@frostbite/chain` (address check), `@frostbite/plugin-kit`, `@repo/ui`.

## Verification

`pnpm --filter @frostbite/feature-support typecheck`, `test:unit`, `test:coverage`.

## Ownership

Platform front end.
