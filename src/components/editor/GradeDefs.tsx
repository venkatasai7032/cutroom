"use client";

import { useEditorStore } from "../../store/editorStore";
import { gradeId, gradeParams, hasGrade } from "../../lib/grade";
import { resolveFxAt } from "../../lib/fxkeys";
import { segStartOf } from "../../lib/xform";

export default function GradeDefs() {
  const timeline = useEditorStore((s) => s.timeline);
  const playhead = useEditorStore((s) => s.playhead);
  const graded = timeline
    .map((seg) => {
      const start = segStartOf(timeline, seg.id);
      const dur = (seg.end - seg.start) / (seg.speed ?? 1);
      const local = Math.min(Math.max(0, playhead - start), dur);
      return { seg, fx: resolveFxAt(seg.fx, seg.fxKeys, local) };
    })
    .filter(({ fx }) => hasGrade(fx));

  return (
    <svg
      width="0"
      height="0"
      style={{ position: "absolute" }}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {graded.map(({ seg, fx }) => {
          const p = gradeParams(fx!);
          const a = p.sharp;
          const tableValues = p.table.join(" ");
          return (
            <filter
              key={seg.id}
              id={gradeId(seg.id)}
              colorInterpolationFilters="sRGB"
              x="0"
              y="0"
              width="100%"
              height="100%"
            >
              <feColorMatrix
                type="matrix"
                values={`${p.rMul} 0 0 0 0  0 ${p.gMul} 0 0 0  0 0 ${p.bMul} 0 0  0 0 0 1 0`}
              />
              <feComponentTransfer>
                <feFuncR type="table" tableValues={tableValues} />
                <feFuncG type="table" tableValues={tableValues} />
                <feFuncB type="table" tableValues={tableValues} />
              </feComponentTransfer>
              {a > 0.001 && (
                <feConvolveMatrix
                  order="3"
                  kernelMatrix={`0 ${-a} 0  ${-a} ${1 + 4 * a} ${-a}  0 ${-a} 0`}
                  divisor="1"
                  bias="0"
                  edgeMode="duplicate"
                  preserveAlpha="true"
                />
              )}
            </filter>
          );
        })}
      </defs>
    </svg>
  );
}