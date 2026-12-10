import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Info } from "lucide-react";

/**
 * A page's set-up kept behind an (i) beside its title, so the page's own content starts higher.
 * The note shows while the pointer rests on the (i) or the keyboard focuses it; a click (or a tap) holds it open
 * until a second click, Escape or a click elsewhere. The text stays in the page for screen readers and search.
 */
export function PageInfo({ label, children }: { label: string; children: ReactNode }) {
  /** open: held open by a click; focused: the keyboard is on the (i); dismissed: closed while the pointer still rests on it. */
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const id = useId();
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const close = () => {
    setOpen(false);
    setFocused(false);
    setDismissed(true);
  };
  const state = [open && "is-open", focused && "is-focused", dismissed && "is-dismissed"].filter(Boolean).join(" ");
  return (
    <span
      ref={box}
      className={`desk-page-info${state ? ` ${state}` : ""}`}
      onKeyDown={(event) => { if (event.key === "Escape") close(); }}
      onMouseLeave={() => setDismissed(false)}
    >
      <button
        type="button"
        className="desk-page-info-button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={id}
        onClick={() => { if (open) close(); else { setOpen(true); setDismissed(false); } }}
        onFocus={(event) => setFocused(keyboardFocus(event.currentTarget))}
        onBlur={() => { setFocused(false); setDismissed(false); }}
      >
        <Info size={17} aria-hidden="true" />
      </button>
      <span role="tooltip" id={id} className="desk-page-info-note">{children}</span>
    </span>
  );
}

/** Whether the browser marks the focus as the keyboard's (a mouse click on a button does not). */
function keyboardFocus(element: HTMLElement): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    return false;
  }
}

/** A page's title with its set-up behind an (i): the eyebrow line first, then the lede. */
export function PageTitle({ title, eyebrow, children }: { title: string; eyebrow?: ReactNode; children: ReactNode }) {
  return (
    <div className="desk-title-row">
      <h1>{title}</h1>
      <PageInfo label={`About the ${title} page`}>
        {eyebrow && <span className="desk-page-info-eyebrow">{eyebrow}</span>}
        {children}
      </PageInfo>
    </div>
  );
}
