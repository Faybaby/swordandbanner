// Editorial entry points. Mechanics and numeric values stay in the articles and planner.
export const topics: Record<string, { group: string; question: string; need: string; aliases: string[] }> = {
  "recruitment-settlement-specialty": {
    group: "Recruitment", question: "Where can I recruit troops?",
    need: "Visit a settlement with room in your warband and enough Silver to pay the new recruits.",
    aliases: ["hire troops", "recruitment", "settlement recruits"]
  },
  "human-troop-upgrade-routes": {
    group: "Recruitment", question: "Which upgrade leads to a Knight?",
    need: "Select an experienced Human soldier in Army → Units. Check the equipment shown on the upgrade button.",
    aliases: ["peasant upgrade tree", "unit tree", "troop upgrade", "promote soldiers"]
  },
  "garrison-limits": {
    group: "Garrisons", question: "How many troops fit in a garrison?",
    need: "Check the settlement size and whether a Barracks is present.",
    aliases: ["garrison limit", "garrison capacity", "how many troops in a garrison"]
  },
  "troop-pay-payroll-reserve": {
    group: "Economy", question: "How much Silver should I keep for wages?",
    need: "Read the daily Pay on your HUD and choose how many days to cover.",
    aliases: ["payroll reserve", "daily pay", "wage buffer"]
  },
  "cohesion-food-desertion": {
    group: "Supplies", question: "How can I stop desertions?",
    need: "Open the Cohesion tab and check supplies and unpaid wages.",
    aliases: ["morale", "food rations", "prevent desertion"]
  },
  "early-silver-jobs-ransoms": {
    group: "Economy", question: "Where can I earn Silver early?",
    need: "Start in a town with a Jobs board. Check the route before accepting a bounty.",
    aliases: ["make money", "early silver", "jobs", "ransom"]
  },
  "mercenary-contracts": {
    group: "Economy", question: "Will a mercenary contract cover my wages?",
    need: "Compare the offered retainer with your current daily pay and food costs.",
    aliases: ["contract pay", "mercenary work"]
  },
  "siege-prep-engines-costs": {
    group: "Siege", question: "How much do siege engines cost?",
    need: "Check your available Silver after setting aside food and wages.",
    aliases: ["siege workshop", "attack walls", "engine prices"]
  },
  "demo-vs-full-game": {
    group: "Release", question: "When is the full game due on Steam?",
    need: "Check the app name in your Steam library. The demo and full game have separate listings.",
    aliases: ["demo 0.4.11 vs full game", "release window", "full game release date", "demo vs full game"]
  },
  "wound-healing-field-surgeon": {
    group: "Recovery", question: "How do I heal wounded troops faster?",
    need: "Check who is wounded and whether you can rest in a town.",
    aliases: ["healing", "rest", "injuries"]
  },
  "found-a-settlement": {
    group: "Garrisons", question: "How do I found a settlement?",
    need: "Check your available soldiers, supplies and the destination shown on the map.",
    aliases: ["how to found a settlement","build a town","founding a village"]
  },
  "lieutenants-promotion": {
    group: "Recruitment", question: "How do I promote a lieutenant?",
    need: "Check Skills and find the candidate in your warband.",
    aliases: ["promote veteran", "officers", "promotion star"]
  },
  "controls-hotkeys": {
    group: "Siege", question: "Which hotkeys control my army?",
    need: "Check your current bindings and whether you are in battle or on the campaign map.",
    aliases: ["controls", "keyboard shortcuts","keybinds","formation"]
  },
  "demo-crash-fixes": {
    group: "Release", question: "How can I troubleshoot a demo crash?",
    need: "Note your build and the last action before the crash. Back up saves first.",
    aliases: ["crash", "freeze", "stuck","bugs","log file"]
  },
};
// The fourth value is the optional part of a label on narrow screens.
export const popular = [
  ["Where to recruit knights", "recruit knight", "/guides/recruitment-settlement-specialty/#how-to-recruit-knights", "Where to "],
  ["Garrison limit by town size", "garrison limit", "/guides/garrison-limits/#quick-answer", " by town size"],
  ["Human troop daily wages", "troop wages", "/#wage-planner", "daily "],
  ["Peasant upgrade tree", "peasant upgrade tree", "/guides/human-troop-upgrade-routes/#quick-answer", " tree"],
  ["How to found a settlement", "how to found a settlement", "/guides/found-a-settlement/#quick-answer", "How to "],
  ["Demo 0.4.11 vs Full Game", "demo 0.4.11 vs full game", "/guides/demo-vs-full-game/#quick-answer", "0.4.11 "],
];
export const categories = [
  ["troops-upgrades","Troops & Upgrades","Follow the Human upgrade tree.", "upgrades"],
  ["settlements-garrisons","Settlements & Garrisons","Check capacity and the Barracks bonus.", "garrison"],
  ["economy-wages","Economy & Wages","Plan pay, food and Silver reserves.", "silver"],
  ["siege-battles","Siege & Battles","Budget engines and heal soldiers.", "siege"],
  ["demo-controls","Demo & Controls","Find hotkeys and patch changes.", "demo"],
];
