import type { JSX } from "react";
import { zoneHoverSections } from "@/components/zoneHoverContent";
import type { DesignZone } from "@/design";

export function ZoneInfoPanel({
  zone,
  hovered
}: {
  zone: DesignZone | null;
  hovered: boolean;
}): JSX.Element {
  if (!zone) {
    return (
      <aside className="forge__zone-info" aria-label="Сведения о зоне">
        <p className="forge__zone-info-hint">Наведите курсор на зону схемы, чтобы увидеть её параметры.</p>
      </aside>
    );
  }
  const sections = zoneHoverSections(zone);
  return (
    <aside className="forge__zone-info" aria-label="Сведения о зоне">
      <header>
        <strong>{zone.name}</strong>
        <span>{hovered ? "Наведение" : "Выбрана"} · {zone.role} · {zone.quality}</span>
      </header>
      <div className="forge__zone-info-grid">
        {sections.map((section) => (
          <section key={section.title}>
            <h3>{section.title}</h3>
            <p>{section.items.map((item) => item.value).join(" · ")}</p>
          </section>
        ))}
      </div>
    </aside>
  );
}
