import { useState, type JSX } from "react";
import { TooltipProvider } from "@/components/ui/radix";
import { StudioApp } from "@/studio/StudioApp";
import { StudioErrorBoundary } from "@/studio/StudioErrorBoundary";

/** App root: tooltips work on every screen, and a render error stays on screen. */
export function StudioRoot(): JSX.Element {
  const [session, setSession] = useState(0);
  return (
    <TooltipProvider delayDuration={200}>
      <StudioErrorBoundary key={session} onRestart={() => setSession((value) => value + 1)}>
        <StudioApp />
      </StudioErrorBoundary>
    </TooltipProvider>
  );
}
