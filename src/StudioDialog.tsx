import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

export default function StudioDialog({ request, answer }) {
  const [value, setValue] = useState(request.initial ?? "");
  const action = useRef(null);
  useEffect(() => {
    action.current?.focus();
  }, []);
  return (
    <div
      className="studio-dialog-overlay"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          answer(null);
        }
      }}
    >
      <form
        className="studio-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-dialog-title"
        onSubmit={(e) => {
          e.preventDefault();
          answer(request.confirm ? true : value);
        }}
      >
        <div className="dialog-header">
          <h2 id="studio-dialog-title">{request.title}</h2>
          <button
            type="button"
            aria-label="关闭对话框"
            onClick={() => answer(null)}
          >
            <X size={18} />
          </button>
        </div>
        {request.message && <p>{request.message}</p>}
        {!request.confirm && (
          <textarea
            ref={action}
            rows={2}
            aria-label="输入内容"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        )}
        <div className="dialog-actions">
          <button type="button" onClick={() => answer(null)}>
            {request.cancelLabel || "取消"}
          </button>
          <button
            className="primary"
            type="submit"
            ref={request.confirm ? action : undefined}
          >
            {request.acceptLabel || "确定"}
          </button>
        </div>
      </form>
    </div>
  );
}
