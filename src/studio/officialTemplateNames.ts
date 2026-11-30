/**
 * File stems of the official templates shipped with the reference snapshot in
 * docs/reference/olden-era-rmg-templates. A file in the game's map_templates
 * folder is official when its stem is here, or when its content matches one
 * of those reference files. The library shows them; it does not hide them.
 */
export const OFFICIAL_TEMPLATE_NAMES: readonly string[] = [
  "All Around",
  "Anarchy",
  "Arcade",
  "Blitz",
  "Chosen One",
  "Christmas Tree",
  "Crossroads",
  "Diamond",
  "Exodus",
  "Exodus Classic",
  "Expanse",
  "Eye of the Storm",
  "Fair'n Square",
  "Flashback",
  "Full Hire",
  "Hallway",
  "Hard Place",
  "Harmony",
  "Helltide",
  "Highway",
  "Ikarus",
  "Infinity",
  "Jebus Cross",
  "Jebus Cross Classic",
  "Jebus Outcast",
  "Junction",
  "Kerberos",
  "King of the Hill",
  "Last Fortress",
  "Last Stand",
  "Madness",
  "Maneuvers",
  "Massacre",
  "Maze",
  "Mini-Nostalgia",
  "Miracle",
  "Nuclear",
  "OctoJebus",
  "One for All",
  "Overthrow",
  "Pyramid",
  "Sand Clover",
  "Shamrock",
  "Showdown",
  "Spider",
  "Sprint",
  "Staircase",
  "Sworn",
  "Symmetry",
  "Symphony",
  "Trinity",
  "Universe",
  "Vendetta",
  "Wastelands",
  "Yin Yang",
  "Zookeeper"
];

const OFFICIAL_NAME_SET = new Set(OFFICIAL_TEMPLATE_NAMES.map((name) => name.toLowerCase()));

export function isOfficialTemplateFileName(fileName: string): boolean {
  const stem = fileName.replace(/\.rmg\.json$/i, "");
  return OFFICIAL_NAME_SET.has(stem.toLowerCase());
}
