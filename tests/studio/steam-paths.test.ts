import { describe, expect, it } from "vitest";
import {
  DEFAULT_INSTALL_DIR,
  appManifestPath,
  findLibraryWithApp,
  gameFolderFromLibrary,
  parseInstallDir,
  parseLibraryFolders,
  resolveOldenEraInstall,
  templatesDirFromGameFolder
} from "../../src/studio/steamPaths";

const libraryVdf = `
"libraryfolders"
{
	"0"
	{
		"path"		"C:\\\\Program Files (x86)\\\\Steam"
		"apps"
		{
			"228980"		"0"
		}
	}
	"1"
	{
		"path"		"D:\\\\SteamLibrary"
		"apps"
		{
			"3105440"		"412345678"
		}
	}
}
`;

const legacyVdf = `
"LibraryFolders"
{
	"TimeNextStatsReport"		"1"
	"1"		"E:\\\\Games\\\\Steam"
}
`;

const manifest = `
"AppState"
{
	"appid"		"3105440"
	"installdir"		"Heroes of Might and Magic Olden Era"
	"name"		"Heroes of Might and Magic: Olden Era"
}
`;

describe("Steam library parsing", () => {
  it("reads library folders and the Olden Era app id", () => {
    const libraries = parseLibraryFolders(libraryVdf);
    expect(libraries).toEqual([
      { path: "C:\\Program Files (x86)\\Steam", appIds: ["228980"] },
      { path: "D:\\SteamLibrary", appIds: ["3105440"] }
    ]);
    expect(findLibraryWithApp(libraries)?.path).toBe("D:\\SteamLibrary");
  });

  it("reads the legacy libraryfolders list", () => {
    const libraries = parseLibraryFolders(legacyVdf);
    expect(libraries.map((library) => library.path)).toContain("E:\\Games\\Steam");
  });

  it("reads installdir from an appmanifest", () => {
    expect(parseInstallDir(manifest)).toBe(DEFAULT_INSTALL_DIR);
    const library = "D:\\SteamLibrary";
    expect(gameFolderFromLibrary(library)).toBe("D:\\SteamLibrary\\steamapps\\common\\Heroes of Might and Magic Olden Era");
    expect(templatesDirFromGameFolder(gameFolderFromLibrary(library))).toBe(
      "D:\\SteamLibrary\\steamapps\\common\\Heroes of Might and Magic Olden Era\\HeroesOldenEra_Data\\StreamingAssets\\map_templates"
    );
    expect(appManifestPath(library)).toBe("D:\\SteamLibrary\\steamapps\\appmanifest_3105440.acf");
  });

  it("resolves the install from SteamPath plus the manifest", async () => {
    const files = new Map<string, string>([
      ["C:\\Program Files (x86)\\Steam\\steamapps\\libraryfolders.vdf", libraryVdf],
      ["D:\\SteamLibrary\\steamapps\\appmanifest_3105440.acf", manifest]
    ]);
    const install = await resolveOldenEraInstall("C:/Program Files (x86)/Steam", {
      async exists(path) {
        return files.has(path);
      },
      async readText(path) {
        const text = files.get(path);
        if (text === undefined) throw new Error(`missing ${path}`);
        return text;
      }
    });
    expect(install?.gameFolder).toBe("D:\\SteamLibrary\\steamapps\\common\\Heroes of Might and Magic Olden Era");
    expect(install?.templatesDir.endsWith("\\map_templates")).toBe(true);
  });
});
