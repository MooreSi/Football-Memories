import { Check } from "lucide-react";
import { THEMES, useTheme } from "../../lib/theme";

/** Settings > Themes: pick the app's colours. Remembered in this browser until changed. */
export function ThemeSettings() {
  const [theme, setTheme] = useTheme();
  return (
    <section aria-label="Themes" className="panel max-w-4xl space-y-6 p-6">
      <div>
        <h2 className="text-lg font-semibold">Themes</h2>
        <p className="text-sm text-fg-muted">Choose how the app looks. Your choice stays on this device until you change it.</p>
      </div>
      <div role="radiogroup" aria-label="Theme" className="theme-grid">
        {THEMES.map(({ id, label, description, swatch: [canvas, panel, accent] }) => {
          const selected = theme === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={label}
              aria-describedby={`theme-${id}-description`}
              onClick={() => setTheme(id)}
              className={`theme-option ${selected ? "is-selected" : ""}`}
            >
              <span aria-hidden className="theme-preview" style={{ background: canvas }} data-split={id === "system" ? "" : undefined}>
                <span className="theme-preview-panel" style={{ background: panel }}>
                  <span className="theme-preview-line" style={{ background: accent }} />
                  <span className="theme-preview-line is-short" style={{ background: id === "light" ? "#1b1f2a" : "#e6e8ee", opacity: 0.55 }} />
                </span>
              </span>
              <span className="theme-option-text">
                <span className="theme-option-label">
                  {label}
                  {selected && <Check size={15} aria-hidden className="text-accent" />}
                </span>
                <span id={`theme-${id}-description`} className="theme-option-description">{description}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
