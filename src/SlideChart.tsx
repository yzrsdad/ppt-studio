import React, { useEffect, useRef } from "react";

export function SlideChart({ chart, palette, style, thumbnail = false }) {
  const canvas = useRef(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      const { width, height } = element.getBoundingClientRect();
      if (width < 24 || height < 24) return;
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      const ctx = element.getContext("2d");
      ctx.scale(ratio, ratio);
      const values = chart.points.map((p) => p.value);
      const lo = Math.min(0, ...values),
        hi = Math.max(1, ...values);
      const marginX = Math.max(31, width * 0.09),
        marginTop = 24,
        marginBottom = 28;
      const plotW = width - marginX - 18,
        plotH = height - marginTop - marginBottom;
      const y = (value) => marginTop + ((hi - value) / (hi - lo)) * plotH;
      const zero = y(0),
        step = plotW / values.length;
      const x = (i) => marginX + step * (i + 0.5);
      const text = Math.max(10, Math.min(17, width * 0.022));
      ctx.font = text + "px 'Microsoft YaHei', sans-serif";
      ctx.strokeStyle = palette.ink;
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.moveTo(marginX, zero);
      ctx.lineTo(marginX + plotW, zero);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (chart.kind === "line") {
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        values.forEach((v, i) =>
          i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v)),
        );
        ctx.stroke();
      }
      chart.points.forEach((p, i) => {
        ctx.fillStyle = palette.accent;
        if (chart.kind === "bar") {
          const w = step * 0.5;
          ctx.fillRect(
            x(i) - w / 2,
            Math.min(y(p.value), zero),
            w,
            Math.max(1, Math.abs(y(p.value) - zero)),
          );
        } else {
          ctx.beginPath();
          ctx.arc(x(i), y(p.value), 4, 0, 2 * Math.PI);
          ctx.fill();
        }
        ctx.fillStyle = palette.ink;
        ctx.textAlign = "center";
        ctx.fillText(String(p.value), x(i), Math.max(text, y(p.value) - 6));
        ctx.fillText(
          p.label.length > 12 ? p.label.slice(0, 11) + "…" : p.label,
          x(i),
          height - 7,
          step - 4,
        );
      });
      if (chart.unit) {
        ctx.textAlign = "left";
        ctx.fillText(chart.unit, 3, text + 2, width * 0.45);
      }
    };
    const resize = new ResizeObserver(draw);
    resize.observe(element);
    draw();
    return () => resize.disconnect();
  }, [chart, palette.bg, palette.ink, palette.accent]);
  return (
    <canvas
      ref={canvas}
      data-design-target="chart"
      className={thumbnail ? "thumb-chart" : "slide-chart"}
      style={style}
      role="img"
      aria-label={chart.points
        .map((p) => p.label + " " + p.value + " " + chart.unit)
        .join("，")}
    />
  );
}

export function ChartData({ chart, update, disabled }) {
  return (
    <details className="chart-data">
      <summary>编辑图表数据</summary>
      <div className="actions">
        <label>
          图表类型
          <select
            disabled={disabled}
            value={chart.kind}
            onChange={(e) => update({ ...chart, kind: e.target.value })}
          >
            <option value="bar">柱状图</option>
            <option value="line">折线图</option>
          </select>
        </label>
        <label>
          单位
          <input
            disabled={disabled}
            maxLength={24}
            value={chart.unit}
            onChange={(e) => update({ ...chart, unit: e.target.value })}
          />
        </label>
      </div>
      {chart.points.map((p, i) => (
        <div className="actions" key={i}>
          <label>
            类别 {i + 1}
            <input
              disabled={disabled}
              maxLength={32}
              value={p.label}
              onChange={(e) =>
                update({
                  ...chart,
                  points: chart.points.map((point, j) =>
                    i === j ? { ...point, label: e.target.value } : point,
                  ),
                })
              }
            />
          </label>
          <label>
            数值 {i + 1}
            <input
              type="number"
              disabled={disabled}
              value={p.value}
              onChange={(e) => {
                if (Number.isFinite(e.target.valueAsNumber))
                  update({
                    ...chart,
                    points: chart.points.map((point, j) =>
                      i === j
                        ? { ...point, value: e.target.valueAsNumber }
                        : point,
                    ),
                  });
              }}
            />
          </label>
        </div>
      ))}
    </details>
  );
}
