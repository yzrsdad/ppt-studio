import React, { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export function RibbonGroup({ label, children }) {
  return (
    <div className="ribbon-group" role="group" aria-label={label}>
      <div className="ribbon-group-content">{children}</div>
      <span className="ribbon-group-label" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}

export function RibbonButton({
  icon: Icon,
  label,
  caption = label,
  action,
  disabled,
  pressed,
  compact = false,
  accent = false,
}) {
  return (
    <button
      type="button"
      className={
        compact
          ? "ribbon-icon-button"
          : accent
            ? "ribbon-key-button"
            : "ribbon-command"
      }
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={action}
    >
      {Icon && <Icon size={16} aria-hidden="true" />}
      {!compact && <span>{caption}</span>}
    </button>
  );
}

export function RibbonMenu({ icon: Icon, label, children }) {
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (!menu.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key !== "Escape") return;
      setOpen(false);
      if (menu.current?.contains(document.activeElement))
        trigger.current?.focus();
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className="ribbon-menu" ref={menu}>
      <button
        type="button"
        className="ribbon-command"
        ref={trigger}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon size={16} aria-hidden="true" />
        {label}
        <ChevronDown size={12} aria-hidden="true" />
      </button>
      {open && (
        <div
          className="ribbon-popover consolidated-menu"
          onClick={(event) => {
            if (!event.target.closest("button")) return;
            if (event.detail === 0) trigger.current?.focus();
            setOpen(false);
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
