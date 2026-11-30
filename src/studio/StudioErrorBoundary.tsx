import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface StudioErrorBoundaryProps {
  children: ReactNode;
  onRestart(): void;
}

interface StudioErrorBoundaryState {
  error: Error | null;
}

/** Catches a render error so the window stays usable instead of going blank. */
export class StudioErrorBoundary extends Component<StudioErrorBoundaryProps, StudioErrorBoundaryState> {
  state: StudioErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): StudioErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div className="studio-crash" role="alert">
        <div className="studio-crash__card">
          <h1>Не удалось отобразить экран</h1>
          <p>Интерфейс остановился из-за ошибки. Начните заново: несохранённые правки этого сеанса сбросятся, приложение закрывать не нужно.</p>
          <Button type="button" variant="gold" onClick={this.props.onRestart}>Начать заново</Button>
        </div>
      </div>
    );
  }
}
