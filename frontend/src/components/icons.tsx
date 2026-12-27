import type { ReactNode } from 'react';

const icon = (children: ReactNode) =>
  function Icon({ className = 'h-4 w-4' }: { className?: string }) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    );
  };

export const SelectIcon = icon(<path d="M5 3l14 8-6 1.5L10 19z" />);
export const WireIcon = icon(<path d="M4 18h6V6h10M4 18h0M20 6h0" />);
export const BusIcon = icon(<path d="M4 19h8V5h8" strokeWidth={4} />);
export const JunctionIcon = icon(
  <>
    <path d="M3 12h18M12 3v18" />
    <circle cx="12" cy="12" r="3.5" fill="currentColor" />
  </>,
);
export const LabelIcon = icon(<path d="M3 19h18M7 15l4-10h2l4 10M8.5 11.5h7" />);
export const PortIcon = icon(<path d="M3 12h4M7 12l4-5h10v10H11z" />);
export const VccIcon = icon(<path d="M12 21V9M6 9h12M9 5h6" />);
export const GndIcon = icon(<path d="M12 3v10M5 13h14M8 17h8M11 21h2" />);
export const NoConnectIcon = icon(<path d="M6 6l12 12M18 6L6 18" />);
export const BusEntryIcon = icon(
  <>
    <path d="M5 3v18" strokeWidth={4} />
    <path d="M7 16l8-8h6" />
  </>,
);
export const TextIcon = icon(<path d="M5 6h14M12 6v13" />);
export const RotateIcon = icon(<path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6" />);
export const TrashIcon = icon(<path d="M4 7h16M10 3h4M6 7l1 13h10l1-13M10 11v5M14 11v5" />);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const MinusIcon = icon(<path d="M5 12h14" />);
export const FitIcon = icon(<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />);
export const GridIcon = icon(<path d="M4 4h16v16H4zM4 12h16M12 4v16" />);
export const SearchIcon = icon(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </>,
);
export const CartIcon = icon(
  <>
    <path d="M3 4h2l2.5 11h10l2-8H6" />
    <circle cx="9" cy="19.5" r="1.3" />
    <circle cx="17" cy="19.5" r="1.3" />
  </>,
);
export const ToolIcon = icon(<path d="M14.5 6.5a4 4 0 0 0-5 5L3.5 17.5l3 3 6-6a4 4 0 0 0 5-5l-2.5 2.5-3-3z" />);
export const UploadIcon = icon(<path d="M12 16V4M7 9l5-5 5 5M4 17v3h16v-3" />);
export const ChevronIcon = icon(<path d="M9 6l6 6-6 6" />);
export const ChipIcon = icon(
  <path d="M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />,
);
