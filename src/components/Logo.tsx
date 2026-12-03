import { LOGO_PATH, LOGO_RATIO, LOGO_VIEWBOX } from "./logoPath";
export default function Logo({ height = 46 }: { height?: number }) {
  return (
    <svg width={Math.round(height * LOGO_RATIO)} height={height} viewBox={LOGO_VIEWBOX} role="img" aria-label="EASY EXPRESS" style={{ display: "block" }}>
      <path fill="#075B43" fillRule="evenodd" d={LOGO_PATH} />
    </svg>
  );
}
