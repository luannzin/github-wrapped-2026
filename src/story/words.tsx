import type { CSSProperties } from "react";

/**
 * A scene's words: the big line, then the one that explains it. Big lines are
 * broken by hand, with \n, and land one after the other. globals.css sizes them
 * so the longest always fits.
 */
export function Words({
  title,
  text,
  small,
}: {
  title: string;
  text?: string;
  small?: boolean;
}) {
  const lines = title.split("\n");
  const longest = Math.max(...lines.map((line) => line.length));
  return (
    <div className="@container w-full">
      <h1
        key={title}
        className={small ? "loud loud-small" : "loud"}
        style={{ "--longest": longest } as CSSProperties}
      >
        {lines.map((line, i) => (
          <span
            key={line}
            className="land block"
            style={{ "--late": `${i * 70}ms` } as CSSProperties}
          >
            {line}{" "}
          </span>
        ))}
      </h1>
      {text && (
        <p
          key={text}
          className="land mx-auto mt-3 max-w-md short:max-w-none text-balance font-medium text-xl leading-snug"
          style={{ "--late": "140ms" } as CSSProperties}
        >
          {text}
        </p>
      )}
    </div>
  );
}
