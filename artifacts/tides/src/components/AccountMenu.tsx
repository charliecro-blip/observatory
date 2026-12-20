import { useEffect, useRef, type ReactNode } from "react";

/** Keep the native disclosure, including the platform's keyboard support.
 * A menu should never remain over the destination it just opened. */
export default function AccountMenu({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const outside = (e: Event) => {
      const menu = ref.current;
      if (menu?.open && e.target instanceof Node && !menu.contains(e.target)) menu.open = false;
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
    };
  }, []);
  function dismiss(menu: HTMLDetailsElement) {
    menu.open = false;
    menu.querySelector("summary")?.focus({ preventScroll: true });
  }
  return (
    <details ref={ref} className={className}
      onKeyDown={e => {
        if (e.key !== "Escape" || !e.currentTarget.open) return;
        e.preventDefault();
        e.stopPropagation();
        dismiss(e.currentTarget);
      }}
      onClick={e => {
        if (e.target instanceof Element && e.target.closest("button, a")) dismiss(e.currentTarget);
      }}>
      {children}
    </details>
  );
}
