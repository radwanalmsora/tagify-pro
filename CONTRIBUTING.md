# Contributing to Tagify Pro

Thanks for helping make Tagify Pro better!

## Setup
```bash
git clone https://github.com/radwanalmsora/tagify-pro.git
cd tagify-pro
npm install
npm test          # compiles and runs the unit tests
```
Press **F5** in VS Code to launch an Extension Development Host.

## Project layout
| Path | Purpose |
| --- | --- |
| `src/tagParser.ts` | Pure tag scanner and pairing logic (no VS Code dependency) |
| `src/syncEdits.ts` | Pure logic that decides which partner edits are needed |
| `src/renamer.ts` | Wires the sync logic to VS Code document events |
| `src/highlighter.ts` | Matching-tag decorations |
| `src/commands.ts` | Rename, wrap, unwrap, jump and select commands |
| `docs/make_assets.py` | Regenerates the icon, banner and demo GIFs |

## Guidelines
- Add or update unit tests in `src/test` for every parser or sync change.
- Keep the scanner free of VS Code imports so it stays testable.
- Open an issue before starting large features.
