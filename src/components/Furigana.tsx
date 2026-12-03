import { toRubySegments } from '../logic/furigana';

/** Renders a word with furigana over its kanji only (or plain text if `show` is false). */
export function Furigana({ surface, reading, show }: { surface: string; reading: string; show: boolean }) {
  if (!show) return <>{surface}</>;
  return (
    <>
      {toRubySegments(surface, reading).map((seg, i) =>
        seg.ruby ? (
          <ruby key={i}>
            {seg.text}
            <rt>{seg.ruby}</rt>
          </ruby>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}
