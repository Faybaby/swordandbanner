---
title: "Sword and Banner Controls and Hotkeys"
slug: "/guides/controls-hotkeys/"
category: "Reference"
tags: ["controls", "hotkeys", "formations", "keyboard shortcuts", "attack move", "shield wall", "charge", "deployment presets"]
target_keyword: "Sword and Banner controls and hotkeys"
seo_title: "Sword and Banner Controls and Hotkeys Guide"
meta_description: "Find battle and campaign hotkeys in Sword and Banner. Select infantry, form a shield wall, attack-move, charge, reuse a preset and follow the fastest road."
game_version: "Steam Demo 0.4.11"
verifiedVersion: "Steam Demo 0.4.11"
updated_at: "2026-12-22"
featured_image: "/images/guides/steam-formations.webp"
sources:
  - label: "Steam Demo gallery · selection keys and campaign speed controls"
    url: "https://store.steampowered.com/app/5533850/Sword_Banner_Demo/"
  - label: "Developer on Steam · X and left-click for attack-move"
    url: "https://steamcommunity.com/app/4574370/discussions/0/571557082000847363/#c571557410806726794"
  - label: "Playtest 0.2.0 · market trade modifiers"
    url: "https://steamdb.info/patchnotes/24480761/"
  - label: "Playtest 0.2.4 · numbered control groups"
    url: "https://steamdb.info/patchnotes/24581557/"
  - label: "Playtest 0.3.2 · move and rotate a formation"
    url: "https://steamdb.info/patchnotes/24737325/"
  - label: "Playtest 0.3.8 · optional tactical pause"
    url: "https://steamdb.info/patchnotes/25304672/"
  - label: "Playtest 0.4.0 · queued orders, curved charges and presets"
    url: "https://steamdb.info/patchnotes/26442483/"
  - label: "Playtest 0.4.2 · shield walls, road routes and map modes"
    url: "https://steamdb.info/patchnotes/26959852/"
  - label: "Community reference · formation and charge keys in Demo 0.4.9"
    url: "https://swordandbanner.wiki/controls-hotkeys-reference/"
  - label: "Demo 0.4.10 · siege deployment and preset management"
    url: "https://steamcommunity.com/games/4574370/announcements/detail/685272339021040990"
  - label: "Demo 0.4.11 · shared bindings and preset rename fix"
    url: "https://steamcommunity.com/games/4574370/announcements/detail/678517573151623247"
---
> **Quick Answer:** In battle, F2 selects all, F3 infantry, F4 ranged troops and F5 cavalry. Press X and left-click a destination to attack-move. On the campaign map, Shift-click requests the fastest road route.

## Getting Started

These defaults come from the Steam screenshots, developer notes and a 0.4.9 player reference. Check **Settings → Controls** for your own bindings. A live retest of the full list on 0.4.11 is pending.

| Context | Action | Input | Check |
| --- | --- | --- | --- |
| Battle | Select all troops | F2 | Battle bar |
| Battle | Select infantry | F3 | Battle bar |
| Battle | Select ranged troops | F4 | Battle bar |
| Battle | Select cavalry | F5 | Battle bar |
| Battle | Draw a line | Right-click and drag | 0.4.9 player guide |
| Battle | Cycle formation shape | R while dragging | 0.4.9 player guide |
| Battle | Attack-move | X, then left-click the destination | Developer reply |
| Battle | Form a shield wall in place | Tap F | 0.4.2 notes |
| Battle | Place a shield wall | Hold F and drag | 0.4.2 notes |
| Battle | Charge | C with eligible troops | 0.4.9 player guide |
| Battle | Assign a custom group | Ctrl + number | 0.2.4 notes |
| Battle | Recall a saved group | Number alone | 0.2.4 notes |
| Battle | Queue another order | Hold Shift while issuing it | 0.4.0 notes |
| Battle | Move without changing spacing | Alt + drag a selected soldier | 0.3.2 notes |
| Battle | Rotate in place | Z + drag left or right | 0.3.2 notes |
| Battle | Pause and give orders | Space with Tactical Pause enabled | 0.3.8 notes |
| Campaign | Request the fastest road route | Shift + click destination | Map tooltip |
| Campaign | Change the clock speed | Click x1, x2 or x3 | Top bar |
| Campaign | Switch map overlays | F1 through F8 | 0.4.2 notes |
| Menus | Trade five items | Shift + click the trade button | 0.2.0 notes |
| Menus | Trade up to the available limit | Ctrl + click the trade button | 0.2.0 notes |

## Step-by-Step Guide

### Step 1: Select your front line

Try a custom battle with infantry and archers. Press **F3** and check the highlighted troops before issuing an order. To split off a smaller group, drag a selection box over the soldiers you want, press **Ctrl + 1** and then press **1** to recall them.

![Sword and Banner battle bar with F2 Select All, F3 Infantry, F4 Ranged, F5 Cavalry and the numbered control groups](/images/guides/steam-formations.webp)

*The four buttons on the left select whole classes. The numbered slots beside them are for your own groups.*

### Step 2: Place the formation

Right-drag to set the width of your line. Try **R** before releasing the mouse to preview another shape. With shield troops selected, tap **F** to form up where they stand or hold **F** and drag to place the wall across an approach.

### Step 3: Bring archers into range and charge from the side

Press **F4**, then **X** and left-click a point behind your infantry to advance while engaging enemies along the way. Use **F5** to pick your cavalry and move them to a clear flank. Look for the charge control before pressing **C**. A deep line of braced spears can stop a frontal charge.

## Tips & Common Mistakes

1. **Turn a line without rebuilding it.** Hold Alt and drag a selected soldier to move the whole formation. Add Z and drag sideways to adjust its facing.
2. **Plan the second move.** Give cavalry a waypoint clear of the infantry, then hold Shift while ordering the next move. The riders can follow the flank instead of cutting through your line.
3. **Give orders while paused.** Enable Tactical Pause in Settings first. Press Space, inspect the order markers and unpause to execute the orders.

## Frequently Asked Questions

### How do I reuse a deployment preset?

Arrange your troops before battle and use Save Preset during deployment. Select the saved layout at the next deployment and check the positions against the terrain. Demo 0.4.10 added siege assault support and rename and delete buttons. Demo 0.4.11 fixed a crash when renaming a preset.

### Does Shift speed up the campaign clock?

Shift-click asks for the fastest road route to a destination. Use the x1, x2 or x3 controls on the top bar to change how quickly campaign time passes.

### Why did my battle hotkeys change?

Check the selected unit and the current screen. Function keys also select campaign map overlays. Demo 0.4.11 fixed a problem where saving the Controls screen could clear shared bindings. Recheck any keys you changed on an earlier build.

## Related Guides

- [Prepare a siege assault](/guides/siege-prep-engines-costs/)
- [Choose a Lieutenant for a formation](/guides/lieutenants-promotion/)
- [Check a deployment preset crash](/guides/demo-crash-fixes/#getting-started)
