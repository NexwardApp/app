import type { ReactNode } from "react";

/** A number plate in type: retroreflective sheeting, four bolts, and a pass of infrared light over it now and then. */
export function Plate({ head, side, main, foot, lit = true, className = "" }: { head: ReactNode; side?: ReactNode; main: ReactNode; foot: ReactNode; lit?: boolean; className?: string }) {
  return (
    <div
      className={`plate ${lit ? "plate-lit" : ""} ${className}`}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
        e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
      }}
    >
      <i className="bolt left-[3.2%] top-[6%]" />
      <i className="bolt right-[3.2%] top-[6%]" />
      <i className="bolt bottom-[6%] left-[3.2%]" />
      <i className="bolt bottom-[6%] right-[3.2%]" />
      <div className="mono flex justify-between gap-4 px-[7%] pt-[3.4%] text-[12px]">
        <span>{head}</span>
        <span>{side}</span>
      </div>
      <div className="plate-main">{main}</div>
      <div className="mono flex justify-between gap-4 px-[7%] pb-[3.6%] text-[12px]">{foot}</div>
    </div>
  );
}
