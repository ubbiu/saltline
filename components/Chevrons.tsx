/** Three arrows that light up in turn, pointing the way. */
export function Chevrons({ down = false }: { down?: boolean }) {
  return (
    <svg className="chevrons" data-down={down} viewBox="0 0 44 24" aria-hidden="true">
      {[2, 16, 30].map((x) => (
        <path key={x} d={`M${x} 3l10 9-10 9`} />
      ))}
    </svg>
  );
}
