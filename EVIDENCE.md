# FreelanceGuard Evidence

Revision 1.2.0 changed the stored `Deal` schema and was redeployed to a new
address. Replace the remaining placeholders after completing the live demo.

- **Live application:** https://freelanceguard-frontend.vercel.app *(must return 200 while logged out — see docs/DEPLOYMENT.md §5)*
- **GitHub repository:** https://github.com/MeowStlanik/freelanceguard
- **Bradbury deployment transaction:** https://explorer-bradbury.genlayer.com/tx/0xc99da2f918555c1cca3d067adfc3b8bd5bddf983c68e1a554e3ff129af11ffef
- **Bradbury contract page:** https://explorer-bradbury.genlayer.com/address/0x3874d0008684918a425920E89A040C8571f01eEC
- **Successful resolve transaction:** https://explorer-bradbury.genlayer.com/tx/0x7b6f5b4009f6eef850de3ab2a2590cbe4ea921be9295734f7419e5406c57ff83
- **Demo video:** PENDING_DEMO_VIDEO

## Deployment identifiers (1.2.0)

- Contract: 0x3874d0008684918a425920E89A040C8571f01eEC
- Deployment transaction: 0xc99da2f918555c1cca3d067adfc3b8bd5bddf983c68e1a554e3ff129af11ffef
- Network: Testnet Bradbury (chain ID 4221)
- Consensus key reported by `get_consensus_key()`:
  `fgc-v2|sources:eq|content-fingerprint:eq|authorship-tag:eq|evidence-truncation:eq|criterion-vector:exact|score:+-8|payout-bucket:eq|reasoning:cites-endorsed-vector`

## First live adjudication (deal #1)

`resolve` transaction `0x7b6f5b40…c57ff83` — `ACCEPTED`, `FINISHED_WITH_RETURN`.

```text
status:              RESOLVED
verdict / payout:    FULL_PAYMENT / 100%
score:               100
criterion_vector:    C1:PASS|C2:PASS|C3:PASS
authorship_bound:    true
evidence_truncated:  false
evidence_chars:      209
evidence_fingerprint b0a12b2ba605638e9524ca4066b1dd26   (consensus)
evidence_digest      6dd7354155c03b536991b3860795a5ef   (LEADER_OBSERVED)
reasoning:           "[Failed: none; Unknown: none] C1 PASS: Page title matches.
                      C2 PASS: Three tiers Starter, Team, Enterprise are listed.
                      C3 PASS: Public email support@example.com is published."
```

This run confirms end to end on real validators: the authorship token bound the
artifact, the full criterion vector reached consensus, the contract-derived
citation prefix was written, and the consensus key was persisted with the review.

## Superseded 1.1.0 deployment

Kept for history only. It runs the old bucket-plus-FAIL-count consensus key and
the single-URL evidence model, and must not be used as submission evidence for
this revision.

- Contract: 0x699c8e86C85B75F5e635B8a55d3f3f9f5D11b921
- Deployment transaction: 0x4cc72a83db1d7d26c59b8b847f77611b685589150e1dda6e8c84befad0e1717b
- Network: Testnet Bradbury (chain ID 4221)
- Deployer: 0xE0743df3aAC45Cc748adB6c5497bB522995dBb9e
