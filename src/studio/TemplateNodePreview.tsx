import type { JSX } from "react";
import type { TemplateDesign } from "@/design";

function zoneColor(role: string): string {
  if (role === "Spawn") return "#e7c27a";
  if (role === "Hub") return "#c46b5a";
  return "#8ea4bc";
}

export function TemplateNodePreview({ design }: { design: TemplateDesign }): JSX.Element {
  const zones = design.zones;
  const byName = new Map(zones.map((zone) => [zone.name, zone]));
  return (
    <figure className="node-preview" aria-label={`Схема шаблона, узлов: ${zones.length}`}>
      <svg viewBox="0 0 100 100" role="img">
        <rect width="100" height="100" fill="#101820" />
        {design.connections.map((connection) => {
          const from = byName.get(connection.from);
          const to = byName.get(connection.to);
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
          <circle key={zone.id} cx={point(zone.position.x)} cy={point(zone.position.y)} r={zone.role === "Spawn" ? 3.2 : 2.4} fill={zoneColor(zone.role)} />
        ))}
      </svg>
      <figcaption>Узлов: {zones.length}</figcaption>
    </figure>
  );
}

function point(value: number): number {
  return 8 + Math.min(1, Math.max(0, value)) * 84;
}
