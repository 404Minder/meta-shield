# Contributing to META-SHIELD

Thanks for considering a contribution — this project is intentionally small
and dependency-light, and it should stay that way.

## Ground rules

1. **No file may ever leave the browser.** Any PR that introduces a network
   call touching the user's file (uploads, telemetry, analytics beacons,
   etc.) will not be merged. This is the entire point of the project.
2. **No build step.** Keep it plain HTML/CSS/JS + CDN libraries. If a
   library genuinely earns its place, add it as a CDN `<script>` tag with a
   comment explaining what it's for.
3. **Be honest in the UI.** If a feature is partial (see the limitations
   table in `README.md`), say so in the interface rather than implying full
   coverage.

## Local setup

No install required — see "Running it locally" in `README.md`.

## Reporting a bug

Open an issue with:
- Browser + OS
- File type you tested with (don't attach a real personal file — a
  sample/test file is fine)
- What the Metadata Inspector showed vs. what you expected

## Suggesting a feature

Check the Roadmap section in `README.md` first — if it's already listed,
comment on interest there or open a PR directly.

## Pull requests

- Keep PRs focused on one change.
- Match the existing code style (no semicolons-optional inconsistency,
  2-space indentation, hardcoded hex colors in CSS rather than new custom
  properties — see the comment at the top of `css/style.css` for why).
- Update `README.md`'s limitations table if your change affects it.
