# Project Guidance

## User Preferences

- Internet Identity passkey login
- Motoko mo:core backend, React + TypeScript + Tailwind frontend
- Raw files stay in the browser; only hashes, CIDs, tag names and timing metadata are committed
- Dark forensic-console look
- Client-side scrubbing only

## Accepted Requirements

- Client-side metadata inspector and scrubber with hashing and CIDv1
- OSDP anti-batching release scheduler
- On-chain provenance ledger, public verification and Filecoin PDP verify
- Roles Anonymous, StandardUser, EnterprisePro, Admin
- Listed Candid methods and security limits

## Verified Commands

- **typecheck**: `pnpm typecheck`
- **fix**: `pnpm fix`
- **build**: `pnpm bindgen && mops build`

## Learnings

- Frontend InternetIdentityProvider in main.tsx uses the standard template form with no createOptions override.
- registry.mo reads state.userRoles directly for admin checks, so unregistered principals get Unauthorized and never trap.
- Local test could not complete Internet Identity sign-in for signed-in flows; those flows were left unconfirmed.
