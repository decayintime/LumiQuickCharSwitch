# Quick Char Switch for Lumiverse

A small button sits above your chat box. Tap it, search or scroll your characters, tap one, and you jump to their latest chat (or a new one if they have none). No tabs.

- Searchable 3-column grid with avatars, grouped by folder when Lumiverse reports folders
- Star your favorites (★ button filters to starred only)
- Recently used characters float to the top
- Frontend only, needs **no permissions**, nothing leaves your browser

## Install (works on a phone)
1. Lumiverse > Extensions (Spindle) > install from URL
2. Paste `https://github.com/decayintime/LumiverseQuickChar.git`
3. Enable **Quick Char Switch**

## If switching doesn't work
Lumiverse's frontend extension API for opening a chat is not documented, so `showChat()` in `dist/frontend.js` tries a few likely calls. If none exist you'll see a "Copy diagnostics" button. Paste its output in an issue and the exact call can be wired in.
Avatar URLs and the chat lookup endpoints are also guesses; they're all at the top of `dist/frontend.js`.

## License
GPL-3.0
