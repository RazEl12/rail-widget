/** Small line icons (16px grid, stroke = currentColor), instead of emoji or unicode symbols. */
type P = { size?: number; title?: string };
const svg = (size: number, title: string | undefined, d: React.ReactNode) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
    {title && <title>{title}</title>}
    {d}
  </svg>
);

export const IconClose = ({ size = 14, title }: P) => svg(size, title, <path d="M4 4l8 8M12 4l-8 8" />);
export const IconSwap = ({ size = 16, title }: P) => svg(size, title, <path d="M5 2.5v11M2.5 5L5 2.5 7.5 5M11 13.5v-11M8.5 11l2.5 2.5 2.5-2.5" />);
export const IconStar = ({ size = 15, title, filled }: P & { filled?: boolean }) =>
  svg(size, title, <path d="M8 2l1.8 3.8 4.1.5-3 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1-3-2.9 4.1-.5z" fill={filled ? 'currentColor' : 'none'} />);
export const IconSearch = ({ size = 15, title }: P) => svg(size, title, <><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></>);
export const IconList = ({ size = 15, title }: P) => svg(size, title, <path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" />);
/** A cog/gear (own viewBox, so the teeth have room). Stroke matches the other line icons. */
export const IconSettings = ({ size = 14, title }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
    {title && <title>{title}</title>}
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);
export const IconRoute = ({ size = 15, title }: P) => svg(size, title, <><circle cx="4" cy="4" r="1.8" /><circle cx="12" cy="12" r="1.8" /><path d="M5.8 4H10a2 2 0 010 4H6a2 2 0 000 4h4.2" /></>);
export const IconBell = ({ size = 12, title }: P) =>
  svg(size, title, <><path d="M8 2.2c-2 0-3.3 1.5-3.3 3.6 0 2.6-.9 3.6-1.5 4.3-.2.3 0 .7.4.7h8.8c.4 0 .6-.4.4-.7-.6-.7-1.5-1.7-1.5-4.3C11.3 3.7 10 2.2 8 2.2z" /><path d="M6.6 12.9a1.5 1.5 0 0 0 2.8 0" /></>);
export const IconPower = ({ size = 15, title }: P) => svg(size, title, <path d="M8 2v6M4.6 4.2a5 5 0 106.8 0" />);
export const IconMinimize = ({ size = 14, title }: P) => svg(size, title, <path d="M9.5 2.5v4h4M6.5 13.5v-4h-4M9.5 6.5L14 2M6.5 9.5L2 14" />);
/** Front view of a train (same drawing as the menu bar icon). */
export const IconTrain = ({ size = 22, title }: P) =>
  svg(
    size,
    title,
    <>
      <rect x="3.5" y="1.5" width="9" height="10" rx="2.5" />
      <rect x="5" y="3.5" width="6" height="3" rx="0.8" fill="currentColor" stroke="none" />
      <circle cx="5.8" cy="9" r="0.95" fill="currentColor" stroke="none" />
      <circle cx="10.2" cy="9" r="0.95" fill="currentColor" stroke="none" />
      <path d="M5.5 11.5L4 14.5M10.5 11.5L12 14.5" />
    </>,
  );
