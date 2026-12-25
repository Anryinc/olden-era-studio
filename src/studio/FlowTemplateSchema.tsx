import { Link2, Plus, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type JSX } from "react";
import { DesignBoardCanvas } from "@/components/DesignBoardCanvas";
import { ConnectionsDialog } from "@/components/builder/ConnectionsDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  addConnection,
  addConnectionFromDraft,
  addZone,
  moveZone,
  type DesignConnection,
  type DesignZoneRole,
  type TemplateDesign
} from "@/design";
import { zoneSuffixes } from "@/generator/math";
import type { Point } from "@/types";

interface SchemaSnapshot {
  zones: TemplateDesign["zones"];
  connections: TemplateDesign["connections"];
  playerCount: number;
  nodeCountMode: TemplateDesign["nodeCountMode"];
  manualNodeCount: TemplateDesign["manualNodeCount"];
  selectedZoneId: string | null;
}

/**
 * The one place in the map flow where a zone is clicked.
 * This is the full editor's parchment board and its toolbar, not a second diagram.
 */
export function FlowTemplateSchema({
  design,
  selectedZoneId,
  onSelectZone,
  onUpdateDesign,
  onAutoLayout,
  onMirror,
  hideHoverCard = false,
  onHoverZone
}: {
  design: TemplateDesign;
  selectedZoneId: string | null;
  onSelectZone(zoneId: string | null): void;
  onUpdateDesign(recipe: (design: TemplateDesign) => TemplateDesign): void;
  onAutoLayout?(): void;
  onMirror?(): void;
  hideHoverCard?: boolean;
  onHoverZone?(zoneId: string | null): void;
}): JSX.Element {
  const history = useRef<SchemaSnapshot[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [roadMode, setRoadMode] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [selectedConnectionId, setSelectedConnectionId] = useState("");
  const zoneLimitReached = design.zones.length >= zoneSuffixes.length;
  const zoneLimitMessage = zoneLimitReached
    ? `Достигнут предел зон: в шаблоне не больше ${zoneSuffixes.length}, поэтому добавление отключено.`
    : undefined;

  function remember(): void {
    history.current = [...history.current.slice(-49), {
      zones: structuredClone(design.zones),
      connections: structuredClone(design.connections),
      playerCount: design.playerCount,
      nodeCountMode: design.nodeCountMode,
      manualNodeCount: design.manualNodeCount,
      selectedZoneId
    }];
    setCanUndo(true);
  }

  function replace(next: TemplateDesign): void {
    onUpdateDesign(() => next);
  }

  function undo(): void {
    const previous = history.current.pop();
    setCanUndo(history.current.length > 0);
    if (!previous) return;
    onUpdateDesign((current) => ({
      ...current,
      zones: previous.zones,
      connections: previous.connections,
      playerCount: previous.playerCount,
      nodeCountMode: previous.nodeCountMode,
      manualNodeCount: previous.manualNodeCount
    }));
    onSelectZone(previous.selectedZoneId);
    setSelectedConnectionId("");
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z" || event.shiftKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
      if (history.current.length === 0) return;
      event.preventDefault();
      undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function add(role: DesignZoneRole): void {
    const next = addZone(design, role);
    if (next === design) return;
    remember();
    const previousIds = new Set(design.zones.map((zone) => zone.id));
    const added = next.zones.find((zone) => !previousIds.has(zone.id));
    next.nodeCountMode = "manual";
    next.manualNodeCount = next.zones.length;
    replace(next);
    if (added) onSelectZone(added.id);
    setSelectedConnectionId("");
  }

  function updateConnection(connectionId: string, mutator: (connection: DesignConnection) => void): void {
    const next = structuredClone(design);
    const connection = next.connections.find((candidate) => candidate.id === connectionId);
    if (!connection) return;
    remember();
    mutator(connection);
    replace(next);
  }

  return (
    <Card className="design-board-shell flow-schema">
      <CardHeader className="design-board-shell__header">
        <CardTitle><Sparkles size={17} />Схема шаблона</CardTitle>
        <div className="board-widget-actions" aria-label="Действия схемы шаблона">
          <Button
            size="icon"
            variant="blue"
            disabled={!canUndo}
            aria-label="Отменить последнее изменение схемы"
            title="Отменить последнее изменение схемы"
            onClick={undo}
          >
            <RotateCcw size={16} />
          </Button>
          <Button variant="gold" disabled={zoneLimitReached} title={zoneLimitMessage ?? "Добавить нейтральную зону"} onClick={() => add("Neutral")}><Plus size={16} />Зона</Button>
          <Button variant="blue" disabled={zoneLimitReached} title={zoneLimitMessage ?? "Добавить стартовую зону"} onClick={() => add("Spawn")}><Plus size={16} />Старт</Button>
          <Button variant="green" disabled={zoneLimitReached} title={zoneLimitMessage ?? "Добавить центр"} onClick={() => add("Hub")}><Plus size={16} />Хаб</Button>
          <Button
            variant="gold"
            aria-pressed={roadMode}
            title="Показать ручки связей на схеме и соединить зоны"
            onClick={() => setRoadMode((enabled) => !enabled)}
          >
            <Link2 size={16} />Связь
          </Button>
          <Button variant="violet" title="Список связей между зонами" onClick={() => { setSelectedConnectionId(""); setConnectionsOpen(true); }}><Link2 size={16} />Связи</Button>
          {onAutoLayout ? <Button variant="ghost" title="Пересобрать простую схему по текущему размеру и числу игроков" onClick={onAutoLayout}>Авто-схема</Button> : null}
          {onMirror ? <Button variant="ghost" title="Отразить старты: симметричная или свободная расстановка" onClick={onMirror}>Зеркалить</Button> : null}
          <span className="flow-schema__count">Зон: {design.zones.length}</span>
        </div>
        {zoneLimitMessage ? <div className="builder-inline-notice">{zoneLimitMessage}</div> : null}
      </CardHeader>
      <CardContent>
        <DesignBoardCanvas
          design={design}
          selectedZoneId={selectedZoneId ?? ""}
          selectedConnectionId={selectedConnectionId}
          roadMode={roadMode}
          onSelectZone={(zoneId) => {
            setSelectedConnectionId("");
            onSelectZone(zoneId || null);
          }}
          onSelectConnection={(connectionId) => {
            setSelectedConnectionId(connectionId);
            if (connectionId) onSelectZone(null);
          }}
          onMoveZone={(zoneId, position: Point) => {
            const next = moveZone(design, zoneId, position);
            if (next === design) return;
            remember();
            replace(next);
            onSelectZone(zoneId);
          }}
          onConnectZones={(next, zoneId) => {
            if (next === design) {
              onSelectZone(zoneId || null);
              return;
            }
            remember();
            replace(next);
            onSelectZone(zoneId || null);
          }}
          onEditConnection={(connectionId) => {
            setSelectedConnectionId(connectionId);
            setConnectionsOpen(true);
          }}
          onDeleteConnection={(connectionId) => {
            remember();
            replace({ ...structuredClone(design), connections: design.connections.filter((connection) => connection.id !== connectionId) });
            setSelectedConnectionId("");
          }}
          hoverCard={!hideHoverCard}
          onHoverZone={onHoverZone}
        />
      </CardContent>
      <ConnectionsDialog
        open={connectionsOpen}
        onOpenChange={(open) => {
          setConnectionsOpen(open);
          if (!open) setSelectedConnectionId("");
        }}
        design={design}
        selectedConnectionId={selectedConnectionId}
        onAdd={() => {
          const next = addConnection(design);
          if (next === design) return;
          remember();
          replace(next);
        }}
        onAddReversePortal={(connectionId) => {
          const connection = design.connections.find((candidate) => candidate.id === connectionId);
          const fromZone = design.zones.find((zone) => zone.id === connection?.from);
          const toZone = design.zones.find((zone) => zone.id === connection?.to);
          if (!connection || !fromZone || !toZone) return;
          remember();
          replace(addConnectionFromDraft(design, {
            name: `Portal-${toZone.name}-${fromZone.name}`,
            from: connection.to,
            to: connection.from,
            type: "Portal",
            guardStrength: connection.guardStrength,
            road: connection.road,
            guardRandomization: connection.guardRandomization,
            guardWeeklyIncrement: connection.guardWeeklyIncrement,
            guardEscape: connection.guardEscape,
            simTurnSquad: connection.simTurnSquad,
            guardZone: connection.guardZone,
            guardMatchGroup: connection.guardMatchGroup,
            portalPlacementRulesFrom: connection.portalPlacementRulesTo ? structuredClone(connection.portalPlacementRulesTo) : undefined,
            portalPlacementRulesTo: connection.portalPlacementRulesFrom ? structuredClone(connection.portalPlacementRulesFrom) : undefined
          }));
        }}
        onUpdate={updateConnection}
        onDelete={(connectionId) => {
          remember();
          replace({ ...structuredClone(design), connections: design.connections.filter((connection) => connection.id !== connectionId) });
          setSelectedConnectionId("");
        }}
      />
    </Card>
  );
}
