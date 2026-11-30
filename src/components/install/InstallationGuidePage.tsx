import { BookOpenText, Compass, Download, ExternalLink, FileJson, Gamepad2, HardDrive, Images, Monitor, PackageCheck, ShieldAlert } from "lucide-react";
import type { JSX } from "react";

import { t } from "@/i18n";
const guideSections = [
  ["quick-start", "Quick Start"],
  ["where-to-buy", "Where to Buy"],
  ["windows", "Windows"],
  ["linux", "Linux"],
  ["steam-deck", "Steam Deck"],
  ["macos", "macOS"],
  ["preview-images", "Preview Images"],
  ["verify", "Verify"]
] as const;

const storeLinks = [
  {
    title: t("Steam"),
    href: "https://store.steampowered.com/app/3105440/Heroes_of_Might_and_Magic_Olden_Era/",
    detail: t("Best fit for Steam libraries, Steam Deck, Proton, Remote Play, Steam Cloud, and workshop-like Steam features when available.")
  },
  {
    title: t("Ubisoft Store"),
    href: "https://store.ubisoft.com/us/heroes-of-might-and-magic--olden-era/6890dc81b38ea140dbdb7159.html",
    detail: t("Best fit if you keep Ubisoft-published games in Ubisoft Connect or want to buy directly from Ubisoft.")
  }
] as const;

const windowsLocations = [
  String.raw`C:\Program Files (x86)\Steam\steamapps\common\Heroes of Might and Magic Olden Era\HeroesOldenEra_Data\StreamingAssets\map_templates`,
  String.raw`D:\SteamLibrary\steamapps\common\Heroes of Might and Magic Olden Era\HeroesOldenEra_Data\StreamingAssets\map_templates`,
  String.raw`[Ubisoft Connect install folder]\Heroes of Might and Magic Olden Era\HeroesOldenEra_Data\StreamingAssets\map_templates`
] as const;

const linuxLocations = [
  "~/.local/share/Steam/steamapps/common/Heroes of Might and Magic Olden Era/HeroesOldenEra_Data/StreamingAssets/map_templates",
  "~/.steam/steam/steamapps/common/Heroes of Might and Magic Olden Era/HeroesOldenEra_Data/StreamingAssets/map_templates",
  "~/.var/app/com.valvesoftware.Steam/.local/share/Steam/steamapps/common/Heroes of Might and Magic Olden Era/HeroesOldenEra_Data/StreamingAssets/map_templates"
] as const;

const macosLocations = [
  "~/Library/Application Support/CrossOver/Bottles/Steam/drive_c/Program Files (x86)/Steam/steamapps/common/Heroes of Might and Magic Olden Era/HeroesOldenEra_Data/StreamingAssets/map_templates"
] as const;

function PathList({ paths }: { paths: readonly string[] }): JSX.Element {
  return (
    <ul className="install-path-list">
      {paths.map((path) => (
        <li key={path}><code>{path}</code></li>
      ))}
    </ul>
  );
}

export function InstallationGuidePage(): JSX.Element {
  return (
    <section className="reference-layout installation-layout" aria-label={t("Olden Era installation guide page")}>
      <aside className="reference-nav" aria-label={t("Installation guide sections")}>
        <strong><Compass size={16} />{t("Guide")}</strong>
        {guideSections.map(([id, label]) => <a key={id} href={`#${id}`}>{t(label)}</a>)}
      </aside>

      <div className="reference-main installation-main">
        <section id="quick-start" className="reference-section reference-section--hero installation-hero">
          <div className="reference-section__heading">
            <span className="reference-section__icon"><Download size={20} /></span>
            <div>
              <h1>{t("Installation Guide")}</h1>
              <p>{t("Install Olden Era, find the game's map template folder, then copy exported ")}<code>.rmg.json</code>{t(" files into")}<code> map_templates</code>{t(". The exact library root changes by launcher and operating system; the folder inside the game install stays the same.")}</p>
            </div>
          </div>
          <div className="installation-step-strip" aria-label={t("Installation steps")}>
            <div><strong>1</strong><span>{t("Buy and install the game from an official store.")}</span></div>
            <div><strong>2</strong><span>{t("Open the install location from Steam or Ubisoft Connect.")}</span></div>
            <div><strong>3</strong><span>{t("Copy exported templates and matching preview images into the map template folder.")}</span></div>
            <div><strong>4</strong><span>{t("Restart the game and select the template in Random Map setup.")}</span></div>
          </div>
        </section>

        <section id="where-to-buy" className="reference-section">
          <div className="reference-section__heading">
            <span className="reference-section__icon"><Gamepad2 size={20} /></span>
            <div>
              <h2>{t("Where to Buy and Install")}</h2>
              <p>{t("Official store listings can change. Check the store page before buying, especially for supported operating systems, launcher requirements, regional availability, and Early Access notes.")}</p>
            </div>
          </div>
          <div className="installation-card-grid">
            {storeLinks.map((store) => (
              <a key={store.title} className="installation-store-card" href={store.href} rel="noreferrer">
                <strong>{store.title}<ExternalLink size={15} /></strong>
                <span>{store.detail}</span>
              </a>
            ))}
          </div>
          <div className="reference-callout">
            <strong>{t("Current platform stance")}</strong>
            <span>{t("The official listed requirement is Windows 10 64-bit or newer. Linux and Steam Deck players should treat the Steam version as a Proton compatibility setup. macOS does not have a native release listed, but players have reported good results with the Steam version through CrossOver Games.")}</span>
          </div>
        </section>

        <section id="windows" className="reference-section">
          <div className="reference-section__heading">
            <span className="reference-section__icon"><Monitor size={20} /></span>
            <div>
              <h2>{t("Windows: Steam and Ubisoft Connect")}</h2>
              <p>{t("On Windows, use the launcher to open the game's install folder instead of guessing the drive. Steam users can right-click the game, then choose Manage and Browse local files. Ubisoft Connect users can use the game properties or installation details to open the local folder.")}</p>
            </div>
          </div>
          <PathList paths={windowsLocations} />
          <div className="installation-command-grid">
            <div className="reference-callout">
              <strong>{t("PowerShell check")}</strong>
              <code>{'Test-Path "${env:ProgramFiles(x86)}\\Steam\\steamapps\\common\\Heroes of Might and Magic Olden Era\\HeroesOldenEra_Data\\StreamingAssets\\map_templates"'}</code>
            </div>
            <div className="reference-callout">
              <strong>{t("Custom Steam libraries")}</strong>
              <span>{t("In Steam, open Settings, Storage, select the library drive, then browse the game files. Custom drives often use ")}<code>SteamLibrary\steamapps\common</code>.
              </span>
            </div>
          </div>
        </section>

        <section id="linux" className="reference-section">
          <div className="reference-section__heading">
            <span className="reference-section__icon"><HardDrive size={20} /></span>
            <div>
              <h2>{t("Linux: Steam with Proton")}</h2>
              <p>{t("Install through Steam, enable Steam Play or a Proton version if Steam asks for it, then locate the same")}<code> HeroesOldenEra_Data/StreamingAssets/map_templates</code>{t(" folder inside your Steam library. The most common library roots are below.")}</p>
            </div>
          </div>
          <PathList paths={linuxLocations} />
          <div className="reference-callout">
            <strong>{t("Terminal search inside known Steam roots")}</strong>
            <code>{String.raw`find ~/.local/share/Steam ~/.steam/steam ~/.var/app/com.valvesoftware.Steam/.local/share/Steam -path '*HeroesOldenEra_Data/StreamingAssets/map_templates' -type d 2>/dev/null`}</code>
          </div>
        </section>

        <section id="steam-deck" className="reference-section">
          <div className="reference-section__heading">
            <span className="reference-section__icon"><PackageCheck size={20} /></span>
            <div>
              <h2>{t("Steam Deck")}</h2>
              <p>{t("Use Desktop Mode for template files. Install the game from Steam, open Dolphin, then browse to the internal Steam library or your microSD library. The final folder is still")}<code> HeroesOldenEra_Data/StreamingAssets/map_templates</code>.
              </p>
            </div>
          </div>
          <dl className="reference-key-grid">
            <div className="reference-key-grid__row">
              <dt>{t("Internal storage")}</dt>
              <dd><code>/home/deck/.local/share/Steam/steamapps/common/Heroes of Might and Magic Olden Era/</code></dd>
            </div>
            <div className="reference-key-grid__row">
              <dt>{t("microSD storage")}</dt>
              <dd><code>/run/media/mmcblk0p1/steamapps/common/Heroes of Might and Magic Olden Era/</code></dd>
            </div>
            <div className="reference-key-grid__row">
              <dt>{t("File transfer")}</dt>
              <dd>{t("Download the exported template in Desktop Mode, then move it into ")}<code>map_templates</code>.</dd>
            </div>
          </dl>
        </section>

        <section id="macos" className="reference-section">
          <div className="reference-section__heading">
            <span className="reference-section__icon"><ShieldAlert size={20} /></span>
            <div>
              <h2>{t("macOS")}</h2>
              <p>{t("Olden Era does not list a native macOS version, but Mac players can run the Windows Steam version through CrossOver Games. Install Steam inside the CrossOver bottle, install Olden Era there, then copy templates into the game folder inside that bottle's virtual Windows drive.")}</p>
            </div>
          </div>
          <PathList paths={macosLocations} />
          <div className="reference-callout">
            <strong>{t("CrossOver Games notes")}</strong>
            <span>{t("If your bottle is named something other than ")}<code>Steam</code>{t(", replace that folder name in the path above. You can also use CrossOver's bottle tools to open the C: drive, then browse to")}<code> Program Files (x86)/Steam/steamapps/common</code>.
            </span>
          </div>
        </section>

        <section id="preview-images" className="reference-section">
          <div className="reference-section__heading">
            <span className="reference-section__icon"><Images size={20} /></span>
            <div>
              <h2>{t("Map Preview Images")}</h2>
              <p>{t("Olden Era stores template preview images in the same ")}<code>map_templates</code>{t(" folder as the template JSON. To install a preview, copy the downloaded ")}<code>.png</code>{t(" next to the matching ")}<code>.rmg.json</code>{t(" file and keep both files named with the same template title.")}</p>
            </div>
          </div>
          <ul className="reference-explainer-list">
            <li><strong>{t("Template file:")}</strong> <code>My Template.rmg.json</code></li>
            <li><strong>{t("Preview image:")}</strong> <code>My Template.png</code></li>
            <li><strong>{t("Install folder:")}</strong> <code>HeroesOldenEra_Data/StreamingAssets/map_templates</code></li>
            <li><strong>{t("After copying:")}</strong>{t(" restart the game so the template list reloads the image.")}</li>
          </ul>
          <div className="reference-callout">
            <strong>{t("Community map downloads")}</strong>
            <span>{t("When downloading from Browse, use the template download for the ")}<code>.rmg.json</code>{t(" and the image download for the matching ")}<code>.png</code>{t(". Put both files directly in ")}<code>map_templates</code>{t(", not in a subfolder.")}</span>
          </div>
        </section>

        <section id="verify" className="reference-section">
          <div className="reference-section__heading">
            <span className="reference-section__icon"><FileJson size={20} /></span>
            <div>
              <h2>{t("Verify the Template")}</h2>
              <p>{t("A copied file should end in ")}<code>.rmg.json</code>{t(" and sit directly inside ")}<code>map_templates</code>{t(", not inside a zip file or extra folder. Restart Olden Era after copying. If it does not appear, check the file extension, JSON validity, and whether you copied it into the active Steam or Ubisoft library.")}</p>
            </div>
          </div>
          <ul className="reference-explainer-list">
            <li><strong>{t("Correct file:")}</strong> <code>My Template.rmg.json</code></li>
            <li><strong>{t("Wrong file:")}</strong> <code>My Template.rmg.json.txt</code></li>
            <li><strong>{t("Correct folder:")}</strong> <code>HeroesOldenEra_Data/StreamingAssets/map_templates</code></li>
            <li><strong>{t("After copying:")}</strong>{t(" restart the game before checking the Random Map template list.")}</li>
          </ul>
          <div className="reference-callout">
            <strong>{t("Restart required")}</strong>
            <span>{t("Olden Era reads map templates when the game starts. If you copy, replace, or rename a ")}<code>.rmg.json</code>{t(" file while the game is open, fully close and restart the game before checking the Random Map template list.")}</span>
          </div>
          <div className="reference-callout">
            <strong><BookOpenText size={15} />{t(" Template compatibility")}</strong>
            <span>{t("OldenEraMaps validates exported JSON shape, but final playability still needs in-game validation because the game's random map generator is the authority.")}</span>
          </div>
        </section>
      </div>
    </section>
  );
}
