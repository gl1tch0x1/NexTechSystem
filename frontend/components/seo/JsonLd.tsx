/**
 * Renders one or more Schema.org JSON-LD blocks as native <script>
 * tags (the Next.js-recommended approach for structured data — the
 * payload is data, not executable code, so next/script is inappropriate).
 * `<` is escaped to its unicode equivalent to prevent markup breakout
 * from stored values such as product names and descriptions.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Array<Record<string, unknown>> }) {
  const blocks = Array.isArray(data) ? data : [data];
  return (
    <>
      {blocks.map((block, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(block).replace(/</g, '\\u003c'),
          }}
        />
      ))}
    </>
  );
}
