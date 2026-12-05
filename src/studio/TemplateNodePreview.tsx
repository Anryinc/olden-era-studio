import type { JSX } from "react";
import type { TemplateDesign } from "@/design";

function zoneColor(zone: { role: string; name: string }): string {
  if (zone.name === "RichCenter") return "#d4764e";
  if (zone.role === "Spawn") return "#e7c27a";
  if (zone.role === "Hub") return "#c46b5a";
  return "#8ea4bc";
}

export function TemplateNodePreview({
  design,
  selectedId = null,
  onSelect,
  onClear
}: {
  design: TemplateDesign;
  selectedId?: string | null;
  onSelect?(zoneId: string): void;
  onClear?(): void;
}): JSX.Element {
  const zones = design.zones;
  const byKey = new Map<string, (typeof zones)[number]>();
  for (const zone of zones) {
    byKey.set(zone.id, zone);
    byKey.set(zone.name, zone);
  }
  return (
    <figure className="node-preview" aria-label={`Схема шаблона, узлов: ${zones.length}`}>
      <svg viewBox="0 0 100 100" role="img" onClick={() => onClear?.()}>
        <rect width="100" height="100" fill="#101820" />
        {design.connections.map((connection) => {
          const from = byKey.get(connection.from);
          const to = byKey.get(connection.to);
          if (!from || !to) return null;
          return (
            <line
              key={connection.id}
              x1={point(from.position.x)}
              y1={point(from.position.y)}
              x2={point(to.position.x)}
              y2={point(to.position.y)}
              stroke="#6e6248"
              strokeWidth="0.8"
            />
          );
        })}
        {zones.map((zone) => (
          <g
            key={zone.id}
            role={onSelect ? "button" : undefined}
            tabIndex={onSelect ? 0 : undefined}
            aria-label={onSelect ? `Зона ${zone.name}` : undefined}
            aria-pressed={onSelect ? selectedId === zone.id : undefined}
            onClick={onSelect ? (event) => { event.stopPropagation(); onSelect(zone.id); } : undefined}
            onKeyDown={onSelect ? (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(zone.id); } } : undefined}
            style={onSelect ? { cursor: "pointer" } : undefined}
          >
            <circle cx={point(zone.position.x)} cy={point(zone.position.y)} r={6} fill="transparent" />
            <circle cx={point(zone.position.x)} cy={point(zone.position.y)} r={zone.role === "Spawn" || zone.name === "RichCenter" ? 3.2 : 2.4} fill={zoneColor(zone)} stroke={selectedId === zone.id ? "#f3e2b3" : "none"} strokeWidth={1.1} />
          </g>
        ))}
        {zones.filter((zone) => zone.name === "RichCenter").map((zone) => (
          <text key={`${zone.id}-label`} x={point(zone.position.x)} y={point(zone.position.y) + 6.2} textAnchor="middle" fill="#d4764e" fontSize="3.4">Центр</text>
        ))}
      </svg>
      <figcaption>Узлов: {zones.length}{zones.some((zone) => zone.name === "RichCenter") ? " · богатый центр" : ""}</figcaption>
    </figure>
  );
}

function point(value: number): number {
  return 8 + Math.min(1, Math.max(0, value)) * 84;
}
