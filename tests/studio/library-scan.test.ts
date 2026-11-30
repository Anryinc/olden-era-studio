import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { normalizeStudioIndex } from "../../src/studio/libraryIndex";
import {
  classifyLibraryFile,
  heroesUserDataDir,
  planLibraryRoots,
  selectRecursiveRmg
} from "../../src/studio/libraryScan";
import { OFFICIAL_TEMPLATE_DIGESTS } from "../../src/studio/officialDigests";
import { templateDigest } from "../../src/studio/templateCanonical";

const USER_ROOT = "C:\\Users\\Owner\\AppData\\LocalLow\\Unfrozen\\HeroesOldenEra";

describe("recursive template listing", () => {
  it("includes nested templates and skips saves and other heavy directories", () => {
    const files = [
      `${USER_ROOT}\\users\\Steam_99\\downloads\\map_templates\\Nest.rmg.json`,
      `${USER_ROOT}\\user\\Steam_99\\my_map_templates\\pack\\Mine.rmg.json`,
      `${USER_ROOT}\\user\\Steam_99\\saves\\Skip.rmg.json`,
      `${USER_ROOT}\\user\\Steam_99\\campaign\\SkipToo.rmg.json`,
      `${USER_ROOT}\\node_modules\\Nope.rmg.json`,
      "C:\\Games\\Other\\Outside.rmg.json",
      `${USER_ROOT}\\notes.txt`
    ];
    const found = selectRecursiveRmg(USER_ROOT, files).map((file) => file.name);
    expect(found).toEqual(["Mine.rmg.json", "Nest.rmg.json"]);
  });

  it("scans a fake LocalLow tree through both reported player-folder layouts", () => {
    const home = heroesUserDataDir("C:\\Users\\Owner");
    expect(home.replace(/\\/g, "/")).toBe("C:/Users/Owner/AppData/LocalLow/Unfrozen/HeroesOldenEra");
    const roots = planLibraryRoots({
      savedGameFolder: null,
      detectedGameFolder: "D:\\Steam\\steamapps\\common\\Heroes of Might and Magic Olden Era",
      userDataDir: home,
      extraFolders: ["E:\\More", "E:\\More"],
      browserFallback: null
    });
    expect(roots.map((root) => root.role)).toEqual(["game", "user", "extra"]);
    expect(roots[0]?.path.replace(/\\/g, "/")).toContain("HeroesOldenEra_Data/StreamingAssets/map_templates");
    expect(roots[1]?.path).toBe(home);
    const nested = selectRecursiveRmg(home, [
      `${home}\\users\\Steam_1\\downloads\\map_templates\\Down.rmg.json`,
      `${home}\\user\\Steam_1\\my_map_templates\\Own.rmg.json`
    ]);
    expect(nested).toHaveLength(2);
  });

  it("uses the detected game folder when settings were never saved", () => {
    const detected = planLibraryRoots({
      savedGameFolder: null,
      detectedGameFolder: "D:\\Games\\Olden Era",
      userDataDir: null,
      extraFolders: [],
      browserFallback: "browser://templates"
    });
    expect(detected[0]?.path.replace(/\\/g, "/")).toBe("D:/Games/Olden Era/HeroesOldenEra_Data/StreamingAssets/map_templates");
    const saved = planLibraryRoots({
      savedGameFolder: "E:\\Custom",
      detectedGameFolder: "D:\\Games\\Olden Era",
      userDataDir: null,
      extraFolders: [],
      browserFallback: null
    });
    expect(saved).toHaveLength(1);
    expect(saved[0]?.path.replace(/\\/g, "/")).toContain("E:/Custom/HeroesOldenEra_Data/StreamingAssets/map_templates");
  });
});

describe("library categories", () => {
  it("marks saved files as mine, game-folder official names and identical reference files as official, and the rest as third-party", async () => {
    const blitz = readFileSync("docs/reference/olden-era-rmg-templates/Blitz.rmg.json", "utf8");
    const digest = await templateDigest(blitz);
    expect(digest).toBeTruthy();
    expect(OFFICIAL_TEMPLATE_DIGESTS).toContain(digest);
    expect(classifyLibraryFile({ savedByApp: true, fileName: "Blitz.rmg.json", inGameTemplates: true, digest })).toBe("mine");
    expect(classifyLibraryFile({ savedByApp: false, fileName: "Blitz.rmg.json", inGameTemplates: true, digest: null })).toBe("official");
    expect(classifyLibraryFile({ savedByApp: false, fileName: "Blitz.rmg.json", inGameTemplates: false, digest: null })).toBe("third");
    expect(classifyLibraryFile({ savedByApp: false, fileName: "Renamed.rmg.json", inGameTemplates: true, digest })).toBe("official");
    expect(classifyLibraryFile({ savedByApp: false, fileName: "Renamed.rmg.json", inGameTemplates: false, digest })).toBe("third");
    expect(classifyLibraryFile({ savedByApp: false, fileName: "Custom.rmg.json", inGameTemplates: true, digest: "nope" })).toBe("third");
  });

  it("keeps extra folders when an older index has none", () => {
    expect(normalizeStudioIndex({ version: 1, entries: [] }).extraFolders).toEqual([]);
    expect(normalizeStudioIndex({ extraFolders: [" D:\\A ", "D:\\A", ""] }).extraFolders).toEqual(["D:\\A"]);
  });
});
