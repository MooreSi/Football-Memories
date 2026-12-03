import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { THEMES, syncThemeFromAccount, useTheme, type ThemeId } from "../../lib/theme";

/** Settings > Themes: pick the app's colours. Saved to the account, so every device follows. */
export function ThemeSettings() {
  const [theme, setTheme] = useTheme();
  const [saved, setSaved] = useState<"account" | "device" | null>(null);
  const latest = useRef(0);
  useEffect(() => { void syncThemeFromAccount(); }, []);
  const choose = (id: ThemeId) => {
    const mine = ++latest.current;
    setSaved(null);
    void setTheme(id).then((ok) => { if (mine === latest.current) setSaved(ok ? "account" : "device"); });
  };
  return (
    <section aria-label="Themes" className="panel max-w-4xl space-y-6 p-6">
      <div>
        <h2 className="text-lg font-semibold">Themes</h2>
        <p className="text-sm text-fg-muted">Choose how the app looks. Your choice is saved to your account and follows you to every device until you change it.</p>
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
              onClick={() => choose(id)}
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
      <div aria-live="polite" className="min-h-5 text-sm">
        {saved === "account" && <span className="inline-flex items-center gap-1 text-ok"><Check size={15} aria-hidden /> Saved to your account. Your other devices will use it too.</span>}
        {saved === "device" && <span role="alert" className="text-warn">Saved on this device only. Your account could not be reached; try again later.</span>}
      </div>
    </section>
  );
}
