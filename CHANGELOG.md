# Changelog

All notable changes to **Tagify Pro** are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/) and the project uses [Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-04

### Added
- Instant paired-tag sync: rename an opening or closing tag and its partner follows in the same undo step.
- Matching-tag highlight with three styles (`underline`, `box`, `background`) and a custom color option.
- Commands: Rename Tag Pair, Wrap Selection With Tag (with `tag.class#id` shortcuts), Unwrap Tag, Jump To Matching Tag, Select Element Content (expand), Toggle Auto Sync.
- Multi-cursor support.
- Fragment support (`<>` / `</>`) for JSX, TSX and Vue.
- Status bar toggle.
- Heuristic scanner that understands comments, CDATA, PHP/ERB blocks, `<script>`/`<style>` content, JSX expressions and TypeScript generics.
- Zero runtime dependencies, unit-tested core, GitHub Actions pipeline producing a ready `.vsix`.
