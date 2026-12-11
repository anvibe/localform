# Chrome Web Store listing

Copy these into the Chrome Web Store developer dashboard.

## Name
Localform: visual editor for localhost

## Summary (max 132 characters)
Edit your localhost site visually (text, spacing, colours, layout), then let your AI agent apply them to your code.

## Category
Developer Tools

## Description

Localform turns the website you are building into a canvas. Click any element on your localhost page and change it directly: text, font size, colours, spacing, layout, images. When you like the result, Localform hands the changes to your AI coding tool as clear instructions, or syncs them to Claude Code automatically.

WHAT YOU CAN DO
• Click any element to see a small popover adapted to it: text, button, image or container
• Double-click text to rewrite it in place
• Drag handles to change size, padding, margin and gap
• Change fonts, colours, borders, shadows, radius, opacity, alignment and order
• Undo and redo everything; reset one element or all changes
• Review every change in a list with original → new values

HAND IT TO YOUR AI
• Copy changes for AI: a precise prompt with selectors and original → new values, for Claude Code, Gemini, Antigravity, Cursor or Codex
• Or install the free local helper (npx localform-mcp) and your changes sync automatically to Claude Code, Gemini CLI or Antigravity. Just ask it to "apply my Localform changes".
• Copy CSS or JSON if you prefer to apply them yourself

PRIVATE BY DESIGN
• Works only on local addresses (localhost, 127.0.0.1, *.localhost)
• Runs only when you click the icon
• No analytics, no accounts, nothing sent to the internet
• Password fields are never read
• Open source (MIT)

Shortcut: Alt+Shift+L to start or stop editing.

## Single purpose (dashboard field)
Visually edit websites running on the user's own computer (localhost) and export the changes as instructions for the user's code.

## Permission justifications
- Host permissions (localhost, 127.0.0.1, 0.0.0.0, *.localhost): the extension edits pages the user is developing locally, and talks to the optional local helper on 127.0.0.1. It never runs on other sites.
- scripting: starts the editor on the current tab when the user clicks the extension icon or presses the shortcut.
- storage: keeps the user's edits and toolbar position on their computer so they survive a page reload.

## Remote code
No, the extension does not use remote code.

## Data usage
Collects none of the listed data types. Certify: no selling, no use unrelated to the single purpose, no creditworthiness use.

## Privacy policy URL
https://github.com/anvibe/localform/blob/main/PRIVACY.md (the repo must be public, or host the page elsewhere).

## Assets to prepare
- Icon 128×128: public/icons/128.png (done)
- At least 1 screenshot, 1280×800 (up to 5): popover on a text element, spacing handles, changes panel, "Synced to your AI agent", the agent applying the changes
- Small promo tile 440×280 (optional but recommended)
- Short YouTube demo, 30–60 s (optional)
