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
    const error = this.state.error;
    if (!error) return this.props.children;
    const details = error.stack ?? `${error.name}: ${error.message}`;
    return (
      <div className="studio-crash" role="alert">
        <div className="studio-crash__card">
          <h1>Не удалось отобразить экран</h1>
          <p>Интерфейс остановился из-за ошибки. Начните заново: несохранённые правки этого сеанса сбросятся, приложение закрывать не нужно.</p>
          <label className="studio-crash__details-label">
            Текст ошибки
            <textarea className="studio-crash__details" readOnly rows={4} aria-label="Текст ошибки" value={details} />
          </label>
          <Button type="button" variant="gold" onClick={this.props.onRestart}>Начать заново</Button>
        </div>
      </div>
    );
  }
}
