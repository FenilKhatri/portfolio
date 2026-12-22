import { headings } from "@/content/site";
import type { SectionId } from "@/content/site";
import { wide } from "@/content/wide";

/** The name of a section, and a second line that says something about it. */
export default function Title({ of, children }: { of: SectionId; children?: React.ReactNode }) {
  const [name, more] = headings[of];
  return (
    <div className="title">
      <h2 id={`${of}-title`} className="display">
        {name} <span style={{ "--wide": wide(more).toFixed(2) } as React.CSSProperties}>{more}</span>
      </h2>
      {children && <p className="lead">{children}</p>}
    </div>
  );
}
