# QA Contract — AURA V01 Mobile Full-Screen Cinematic Experience
Status: ACTIVE / NOT SELF-CERTIFIED
Profile: W1 WEBSITE / CONTENT + visual/perceptual + WebGL/mobile motion overlay
Canonical governance: ForgeWorks-Governance/governance/ADAPTIVE_QA_ERROR_CONTROL_STANDARD.md
Source: ForgeWorks-Foundry issue #57
Human acceptance: Cristian

## Expected outcome
Mobile experience uses full usable viewport as a stable WebGL product stage; the original detailed 3D lock is instantly visible and prominent on the first fold. The content remains legible; the full product stays within the viewport through every scroll position and transition. No previous mockup, hidden 3D, flicker or clipped product.

## Gates (P0)
- M01: the first viewport contains legible title, product fully rendered >=30% screen height, and a functional CTA; text must not physically overlap projected product.
- M02: product stage width/height equals approximately entire viewport (>=98%) with no dynamic scroll resize.
- M03: camera motion across 4 chapters is deterministic and reversible; product 2D projection stays in [2%,98%] for all sampled intermediate scroll positions.
- M04: no old placeholder, blank stage or false-ready claim; WebGL readiness and loading state are distinct.
- M05: 360x800, 390x844, 412x915 and 768x1024 first folds tested. Additional chapter boundary samples and mobile screenshot review.
- M06: touch/menu, reduced-motion, keyboard and no-WebGL fallback retained.
- M07: published GitHub Pages serves exactly the tested HTML and JS files, and public browser behavior is verified, not inferred from local CI.
- M08: device-level Android test REQUIRED for final mobile acceptance (not substituted by Playwright desktop emulation).
- M09: negative-control test proves clipping and tiny-product gates fail as expected.

## Visual direction / discipline
Technical hardware product study; original geometry, dark graphite/metal surfaces, one restrained editorial voice, coherent spacing and hierarchy. Each chapter uses its own copy but one persistent 3D scene. In mobile the title is on the upper editorial zone and the product is framed in the lower 2/3; scene itself is full-screen and moving throughout scroll. Less ornamentation, more product focus.

## Evidence
- tests/smoke.spec.mjs / workflow: .github/workflows/qa.yml
- github-pages release proof: .github/workflows/pages.yml
- Playwright screenshots/artifacts from Actions
- visual inspection of actual firstfold screenshots
- issue #57 checkpoints including failures, corrective commit and readback

## Prior incident
Desktop-only and viewport-only PASS reports were incorrectly interpreted as mobile premium approval. User physical Android screenshots contradicted that conclusion. Never claim 10/10 or full mobile PASS without human device gate.
