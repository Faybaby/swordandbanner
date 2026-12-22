---
title: "Sword and Banner Garrison Limits by Settlement Size"
slug: "/guides/garrison-limits/"
category: "Warband"
tags: ["garrison", "garrison limit", "capacity", "settlements", "barracks", "reinforcements"]
target_keyword: "Sword and Banner garrison limits"
seo_title: "Sword and Banner Garrison Limits Guide by Settlement"
meta_description: "Sword and Banner garrison limits are 25, 75, 150 or 300 troops by settlement size. A Barracks adds 40. Check open slots, overflow and daily reinforcements."
game_version: "Steam Demo 0.4.11"
verifiedVersion: "Steam Demo 0.4.11"
updated_at: "2026-12-22"
featured_image: "/images/guides/steam-settlements.webp"
sources:
  - label: "Playtest 0.2.5 · garrison after conquest"
    url: "https://steamdb.info/patchnotes/24600977/"
  - label: "Playtest 0.4.0 · limits, overflow and sieges"
    url: "https://steamdb.info/patchnotes/26442483/"
  - label: "Playtest 0.4.2 · barracks cost and daily refill"
    url: "https://steamdb.info/patchnotes/26959852/"
  - label: "Playtest 0.4.7 · equipment shortages"
    url: "https://steamdb.info/patchnotes/27095867/"
  - label: "Demo 0.4.10 · retaining the stationed troops"
    url: "https://steamcommunity.com/games/4574370/announcements/detail/685272339021040990"
  - label: "Demo 0.4.11 · city shrinkage fix"
    url: "https://steamcommunity.com/games/4574370/announcements/detail/678517573151623247"
---
> **Quick Answer:** In Sword and Banner, a Hamlet holds 25 troops, a Village 75, a Town 150 and a City 300, plus 40 for a completed Barracks. An overfilled garrison loses its lowest-tier troops first. Subtract the current defenders from the limit to find open slots.

## Getting Started

The [Sword and Banner 0.4.0 notes](https://steamdb.info/patchnotes/26442483/) give the base limits and overflow rule. The 0.4.10 and 0.4.11 fixes address lost soldiers without listing new limits. Check your settlement size and completed buildings before transferring troops.

| Settlement size or building | Garrison limit (troops) |
| --- | --- |
| **hamlet** | **25** |
| **village** | **75** |
| **town** | **150** |
| **city** | **300** |
| **barracks** | **+40** |

**Town example.** A Town with a Barracks holds 150 + 40 = **190** troops. If 165 are stationed there, you have 190 − 165 = **25** open slots.

**Village example.** A Village with a Barracks holds 75 + 40 = **115** defenders. If 92 are already stationed there, you can leave **23** more. At or above capacity, you have no open slots.

## Step-by-Step Guide

### Step 1: Read the settlement size

Open the settlement overview and check its size and garrison headcount. Hover over the count to see who is stationed there. Use the current size when a settlement has grown or shrunk. Your traveling army has a separate cap.

![Sword and Banner campaign map showing the party near Caelith and Salton](/images/guides/steam-settlements.webp)

*Sword and Banner campaign map near Caelith. Open the settlement to check its garrison. The troop count at the top of this map belongs to the traveling party.*

### Step 2: Add the barracks bonus

Count the bonus once when the Barracks is complete. A City with one holds 300 + 40 = **340** troops. Before starting construction, check the [materials and build time](/guides/garrison-limits/#what-do-i-need-to-build-a-barracks).

### Step 3: Leave troops only up to that number

Open **Garrison** in your settlement. Transfer up to the number of open slots, then check the new headcount and troop mix. If you're at the limit, decide which soldiers to take back into your warband before sending replacements.

### Step 4: Recheck daily Wages after you split the Warband

Read **Pay: X/d** again after moving soldiers. Use that number in the [payroll calculator](/#tool) before you hire replacements.

## Defending a newly captured settlement

The [0.2.5 conquest notes](https://steamdb.info/patchnotes/24600977/) describe a captured settlement starting undefended, with militia arriving over the following days. Check **Garrison** as soon as you take control. If the count is zero and another army is nearby, leave defenders before marching away.

Check the settlement's food supply as well. A Town normally gains six defenders per day under the [0.4.2 refill rule](https://steamdb.info/patchnotes/26959852/). A food shortage cuts that to three. During a siege, refills stop entirely. These rates affect how quickly empty places fill. The cap stays the same.

## Tips & Common Mistakes

- **Check the town card.** In 0.4.11 it shows whether the settlement is growing or shrinking and why. A change in settlement size can change the base limit.
- **Equipment matters.** The 0.4.7 notes say towns with little equipment field weaker garrisons. A full headcount alone tells you little about troop quality.
- **Check your build if soldiers disappear.** Demo 0.4.10 fixed garrisons failing to keep the exact troops left behind. Demo 0.4.11 separately fixed losses when a City shrank to a Town. The developer did not specify a new overflow rule for that transition.

## Frequently Asked Questions

### What is the garrison limit for each settlement size?

The 0.4.0 base limits are 25 troops for a Hamlet, 75 for a Village, 150 for a Town and 300 for a City. A Barracks adds 40.

### What happens if a garrison goes over the limit?

The lowest-tier troops go first under the published overflow rule. Check the settlement's open slots before transferring more soldiers.

### Does a barracks change the garrison limit?

A Barracks adds 40 places to the base capacity. For example, a Village goes from 75 to 115 defenders.

### What do I need to build a Barracks?

Demo 0.4.2 lists 1,000 Silver, 80 timber and 15 days for a Barracks. Check for a free building cell in a settlement you own. Confirm the costs in the building panel before you commit.

### How fast do garrisons refill?

Demo 0.4.2 lists 2 troops per day for a Hamlet, 4 for a Village, 6 for a Town and 10 for a City. A food shortage halves the rate. Refill stops during a siege under the 0.4.0 rule.

## Related Guides

- [Check local recruits before hiring](/guides/recruitment-settlement-specialty/)
- [Compare Human troop upgrades](/guides/human-troop-upgrade-routes/)
- [Reserve wages for your traveling troops](/guides/troop-pay-payroll-reserve/)
- [Prepare for a siege](/guides/siege-prep-engines-costs/)
