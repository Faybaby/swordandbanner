import { sitePath } from "./config";
export const wikiDescription = "Look up troop upgrades, settlement garrisons, buildings, resources and game systems. Follow each rule to the guide and its sources.";
export const wikiUrl = (id: string) => sitePath("/wiki/#" + id);

export type EntryKind = "troop" | "building" | "resource" | "settlement" | "system";
export const entryLabels = {troop: "Troops", settlement: "Settlements", building: "Buildings", resource: "Resources", system: "Systems"};
