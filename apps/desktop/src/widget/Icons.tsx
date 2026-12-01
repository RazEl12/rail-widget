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
export const IconSettings = ({ size = 14, title }: P) =>
  svg(size, title, <><circle cx="8" cy="8" r="2.2" /><path d="M8 1.5v1.8M8 12.7v1.8M3.4 3.4l1.3 1.3M11.3 11.3l1.3 1.3M1.5 8h1.8M12.7 8h1.8M3.4 12.6l1.3-1.3M11.3 4.7l1.3-1.3" /></>);
export const IconRoute = ({ size = 15, title }: P) => svg(size, title, <><circle cx="4" cy="4" r="1.8" /><circle cx="12" cy="12" r="1.8" /><path d="M5.8 4H10a2 2 0 010 4H6a2 2 0 000 4h4.2" /></>);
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
