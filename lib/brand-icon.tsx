import { ImageResponse } from 'next/og';

// The cut E of the ENN wordmark, sized to read in a square search result.
export function brandIcon(size: { width: number; height: number }) {
  return new ImageResponse(
    <svg viewBox="0 0 256 256" width={size.width} height={size.height}>
      <rect width="256" height="256" fill="black" />
      <path transform="translate(54 28)" fill="#eaf0f6"
        d="M0 0H148V38H0V0ZM0 81H126L88 119H0V81ZM0 162H148V200H0V162Z" />
    </svg>,
    size,
  );
}
