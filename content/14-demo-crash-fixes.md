---
title: "Sword and Banner Demo Crash Fixes and Log Locations"
slug: "/guides/demo-crash-fixes/"
category: "Reference"
tags: ["demo crash", "freeze", "tutorial", "main menu", "bridge stuck", "food jobs", "godot.log", "troubleshooting"]
target_keyword: "Sword and Banner demo crash fixes"
seo_title: "Sword and Banner Demo Crash Guide: Fixes and Logs"
meta_description: "Diagnose Sword and Banner demo crashes at the main menu or after the tutorial. Check bridge and food job problems, verify Steam files and find the game log."
game_version: "Steam Demo 0.4.11"
verifiedVersion: "Steam Demo 0.4.11"
updated_at: "2026-12-22"
featured_image: "/images/guides/steam-settlements.webp"
sources:
  - label: "Demo 0.4.9 · menu, tutorial and Linux fixes"
    url: "https://steamcommunity.com/games/4574370/announcements/detail/685272339021039162"
  - label: "Demo 0.4.10 · bridge fix"
    url: "https://steamcommunity.com/games/4574370/announcements/detail/685272339021040990"
  - label: "Demo 0.4.11 · workers, growth and deployment presets"
    url: "https://steamcommunity.com/games/4574370/announcements/detail/678517573151623247"
  - label: "Steam Support · verify game files"
    url: "https://help.steampowered.com/en/faqs/view/0C48-FCBD-DA71-93EB"
  - label: "Steam discussion · temporary road route workaround"
    url: "https://steamcommunity.com/app/4574370/discussions/0/568179071588040093/#c568179071588186496"
  - label: "Steam discussion · empty food jobs in conquered towns"
    url: "https://steamcommunity.com/app/4574370/discussions/0/568178748713893597/"
  - label: "Steam discussion · food export limits"
    url: "https://steamcommunity.com/app/4574370/discussions/0/568179071588129323/#c568179071588223802"
  - label: "Steam report · native Linux crash log and developer reply"
    url: "https://steamcommunity.com/app/4574370/discussions/0/568178748713770751/"
  - label: "Steam report · Windows game data folder"
    url: "https://steamcommunity.com/app/4574370/discussions/0/568179071588139466/"
  - label: "Godot documentation · default user data paths"
    url: "https://docs.godotengine.org/en/stable/tutorials/io/data_paths.html"
  - label: "Godot documentation · log files and rotation"
    url: "https://docs.godotengine.org/en/stable/tutorials/scripting/logging.html"
---
> **Quick Answer:** Copy the latest game log before relaunching. Update Sword and Banner Demo in Steam and verify its files. Patch 0.4.9 fixed specific menu and tutorial crashes, 0.4.10 fixed armies stuck by bridges and 0.4.11 fixed a crash when renaming deployment presets.

## Getting Started

| Symptom | First check | Patch status |
| --- | --- | --- |
| Main menu freezes or closes | Note whether the window stays open. Copy the log and verify files. | 0.4.9 fixed a crash on some laptops. A persistent freeze needs separate diagnosis. |
| Tutorial crashes at launch or on exit | Note whether it fails at the start under Proton or as the campaign map opens. | 0.4.9 fixed these two crashes. |
| Linux exits after compiling shaders | Save the native Linux log and check your demo build. | 0.4.9 addressed a Linux startup failure. |
| Army stuck beside a river bridge | Shift-click a road on the same bank. Try a separate earlier save if necessary. | 0.4.10 fixed a bridge issue. Rerouting is a player workaround. |
| Captured town has empty food jobs | Inspect the building’s staffing message and the town’s food trend. | 0.4.11 changed worker rules and explains vacancies. Some cases still need investigation. |
| Renaming a deployment preset crashes | Update before editing. Leave the existing name in place if it still happens. | 0.4.11 fixed a rename crash. |

Patch status follows the developer’s notes. The temporary workarounds below come from player reports and still need a live retest on 0.4.11.

## Step-by-Step Guide

### Step 1: Preserve the crash details

Copy the latest [game log](#log-file-paths) to a separate folder before reopening the demo. Record the time, operating system, game version and last successful action. If you can reach the saves, make a backup before testing another route or loading an older save.

### Step 2: Check the Steam installation

Close the game, let Steam finish pending updates and restart Steam. In your Library, right-click **Sword and Banner Demo**, open **Properties → Installed Files** and choose **Verify integrity of game files**. Wait for Steam to finish before launching the demo again.

### Step 3: Repeat only the failing action

Try the same action once and record where it stops. A crash when the tutorial begins under Proton and one when the campaign map opens after the tutorial have separate entries in the 0.4.9 notes. If the problem returns, compare the new log with your saved copy and report the exact transition.

## Tips & Common Mistakes

### Free an army stuck at a bridge

Pause the campaign and choose a point on a nearby road on the same bank. Hold Shift while clicking it to ask for a road route. Once the army moves clear, try another crossing. If the party never moves, preserve the affected save and load a separate one from before the crossing.

![Sword and Banner campaign map showing roads and a Shift prompt for the fastest route](/images/guides/steam-settlements.webp)

*Look for the route hint in the lower corner of the campaign map. This image illustrates the route control.*

### Inspect food jobs after capturing a town

Open the building with empty jobs, such as the mill or bakery. Read the staffing explanation and check the town’s growth indicator. In 0.4.11 recruiting no longer removes workers. If stores are falling while the town ships food away, try reducing food exports in Economy and compare the next stock reading. That can conserve supplies while you investigate a vacancy. The patch notes give no universal fix for every captured town.

### Log file paths

Open the folder for your operating system and look for the file with the timestamp of the crash. Godot can rotate logs on launch.

- **Linux, native build.** A [Steam player supplied a log](https://steamcommunity.com/app/4574370/discussions/0/568178748713770751/) from `~/.local/share/godot/app_userdata/Sword & Banner/logs/godot.log`.
- **Windows.** Try `%APPDATA%\Godot\app_userdata\Sword & Banner\logs\godot.log`. A player confirmed the game data folder. The final log path follows Godot’s default and remains unverified on 0.4.11.
- **macOS.** The expected default is `~/Library/Application Support/Godot/app_userdata/Sword & Banner/logs/godot.log`. This game-specific location still needs confirmation.
- **Proton.** The native Linux path may differ. The exact Proton path for this demo remains unconfirmed.

If the file is missing, search the game’s user data folder for `godot.log` and sort by modification time. Before posting an excerpt, remove personal folder names, account details and any other private information.

## Frequently Asked Questions

### Where is the game log?

Look in the logs subfolder of the Sword & Banner user data folder for godot.log. A native Linux player confirmed the location. The Windows and macOS suggestions follow Godot defaults.

### Did Demo 0.4.11 fix every food job problem?

Demo 0.4.11 standardized worker rules and added an explanation for understaffed buildings. Inspect that message and the food trend before treating a vacancy as a bug.

### What should I include in a crash report?

Include the demo version, operating system, graphics hardware, last action and a short, redacted log excerpt. Mention whether you used Proton and whether the problem repeats after verifying the game files.

## Related Guides

- [Check the demo version and release status](/guides/demo-vs-full-game/)
- [Check campaign shortcuts and battle presets](/guides/controls-hotkeys/#getting-started)
- [Maintain a new settlement’s food and garrison](/guides/found-a-settlement/)
