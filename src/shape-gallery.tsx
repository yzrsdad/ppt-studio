import React, { useState } from "react";
import { Shapes, ChevronDown } from "lucide-react";

const groups = [
  [
    "基本形状",
    [
      ["rect", "矩形"],
      ["roundRect", "圆角矩形"],
      ["ellipse", "椭圆"],
      ["triangle", "三角形"],
      ["diamond", "菱形"],
      ["pentagon", "五边形"],
      ["hexagon", "六边形"],
      ["parallelogram", "平行四边形"],
      ["trapezoid", "梯形"],
    ],
  ],
  [
    "块箭头",
    [
      ["rightArrow", "右箭头"],
      ["leftArrow", "左箭头"],
      ["upArrow", "上箭头"],
      ["downArrow", "下箭头"],
      ["leftRightArrow", "双向箭头"],
      ["chevron", "燕尾箭头"],
    ],
  ],
  [
    "流程图",
    [
      ["flowChartProcess", "流程步骤"],
      ["flowChartDecision", "判断"],
      ["flowChartTerminator", "开始或结束"],
      ["flowChartDocument", "文档"],
    ],
  ],
  [
    "星形与标注",
    [
      ["star5", "五角星"],
      ["heart", "心形"],
      ["wedgeRoundRectCallout", "对话框"],
      ["cloudCallout", "云形标注"],
    ],
  ],
];
const polygon = (p) => "polygon(" + p + ")";
const outline = {
  triangle: polygon("50% 0,100% 100%,0 100%"),
  diamond: polygon("50% 0,100% 50%,50% 100%,0 50%"),
  pentagon: polygon("50% 0,100% 37%,81% 100%,19% 100%,0 37%"),
  hexagon: polygon("25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%"),
  parallelogram: polygon("24% 0,100% 0,76% 100%,0 100%"),
  trapezoid: polygon("25% 0,75% 0,100% 100%,0 100%"),
  rightArrow: polygon("0 26%,58% 26%,58% 0,100% 50%,58% 100%,58% 74%,0 74%"),
  leftArrow: polygon("100% 26%,42% 26%,42% 0,0 50%,42% 100%,42% 74%,100% 74%"),
  upArrow: polygon("25% 100%,25% 42%,0 42%,50% 0,100% 42%,75% 42%,75% 100%"),
  downArrow: polygon("25% 0,25% 58%,0 58%,50% 100%,100% 58%,75% 58%,75% 0"),
  leftRightArrow: polygon(
    "0 50%,24% 0,24% 27%,76% 27%,76% 0,100% 50%,76% 100%,76% 73%,24% 73%,24% 100%",
  ),
  chevron: polygon("0 0,65% 0,100% 50%,65% 100%,0 100%,35% 50%"),
  flowChartDocument: polygon(
    "0 0,100% 0,100% 82%,73% 78%,43% 93%,18% 100%,0 92%",
  ),
  star5: polygon(
    "50% 0,61% 35%,98% 35%,68% 57%,79% 94%,50% 71%,21% 94%,32% 57%,2% 35%,39% 35%",
  ),
  heart: polygon(
    "0 30%,9% 10%,27% 8%,50% 28%,73% 8%,92% 10%,100% 30%,87% 61%,50% 98%,13% 61%",
  ),
  wedgeRoundRectCallout: polygon(
    "2% 3%,98% 3%,98% 79%,44% 79%,24% 100%,26% 79%,2% 79%",
  ),
  cloudCallout: polygon(
    "0 42%,11% 25%,25% 25%,35% 8%,50% 15%,65% 4%,80% 18%,95% 25%,100% 47%,89% 70%,74% 69%,64% 85%,50% 78%,39% 99%,34% 80%,15% 78%,3% 65%",
  ),
};
outline.flowChartDecision = outline.diamond;

export function shapeAppearance(type) {
  return {
    clipPath: outline[type],
    borderRadius: {
      ellipse: "50%",
      roundRect: "12%",
      flowChartTerminator: "999px",
    }[type],
  };
}
export default function ShapeGallery({ insert, disabled }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="ribbon-popup shape-picker"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary aria-label="形状">
        <Shapes size={16} /> 形状 <ChevronDown size={12} />
      </summary>
      <div className="ribbon-popover shape-grid">
        {groups.map(([name, shapes]) => (
          <section key={name} aria-label={name}>
            <h3>{name}</h3>
            <div>
              {shapes.map(([type, label]) => (
                <button
                  key={type}
                  title={label}
                  aria-label={"插入" + label}
                  disabled={disabled}
                  onClick={() => {
                    insert(type);
                    setOpen(false);
                  }}
                >
                  <span style={shapeAppearance(type)} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </details>
  );
}
