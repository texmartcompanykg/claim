const s = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export const Plus = () => <svg width="22" height="22" viewBox="0 0 24 24" {...s} strokeWidth={2.5}><path d="M12 5v14M5 12h14" /></svg>;
export const Search = () => <svg width="20" height="20" viewBox="0 0 24 24" {...s} strokeWidth={2} stroke="#5b6470"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>;
export const Copy = () => <svg width="20" height="20" viewBox="0 0 24 24" {...s} strokeWidth={2}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>;
export const Trash = () => <svg width="20" height="20" viewBox="0 0 24 24" {...s} strokeWidth={2}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>;
export const Radio = () => <svg width="16" height="16" viewBox="0 0 24 24" {...s} strokeWidth={2.5}><path d="M5 12a7 7 0 0 1 14 0M8.5 12a3.5 3.5 0 0 1 7 0" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></svg>;
export const Bars = () => <svg width="16" height="16" viewBox="0 0 24 24" {...s} strokeWidth={2}><path d="M4 5v14M8 5v14M11 5v14M15 5v14M18 5v14M20 5v14" /></svg>;
export const Check = ({ size = 18 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" {...s} strokeWidth={3}><path d="M5 13l4 4L19 7" /></svg>;
export const Camera = () => <svg width="28" height="28" viewBox="0 0 24 24" {...s} strokeWidth={2}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
export const Next = () => <svg width="20" height="20" viewBox="0 0 24 24" {...s} strokeWidth={2.5}><path d="M9 5l7 7-7 7" /></svg>;
export const Back = () => <svg width="20" height="20" viewBox="0 0 24 24" {...s} strokeWidth={2.5}><path d="M15 5l-7 7 7 7" /></svg>;
