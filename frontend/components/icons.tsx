/* =========================
   Icons
   ========================= */

// One set with one look: outline icons drawn with a 1.5px line that stays 1.5px at every size, with round
// ends, in the colour of the text around them. There are two sizes: 12 inside diagram nodes and 16
// everywhere else.

type Size = 12 | 16

const Icon = ({ size = 16, viewBox = '0 0 24 24', children }: { size?: Size; viewBox?: string; children: React.ReactNode }) => (
  <svg className="icon" width={size} height={size} viewBox={viewBox} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

type Props = { size?: Size }

export const MarkIcon = ({ size }: Props) => (
  <Icon size={size} viewBox="0 0 32 32">
    <rect x="3" y="3" width="10" height="8" rx="2" />
    <rect x="19" y="3" width="10" height="8" rx="2" />
    <rect x="19" y="21" width="10" height="8" rx="2" />
    <path d="M13 7h6M8 11v6a4 4 0 0 0 4 4h7" />
  </Icon>
)

export const UndoIcon = ({ size }: Props) => (
  <Icon size={size}>
    <path d="M3 7v6h6" />
    <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
  </Icon>
)

export const RedoIcon = ({ size }: Props) => (
  <Icon size={size}>
    <path d="M21 7v6h-6" />
    <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" />
  </Icon>
)

export const PlusIcon = ({ size }: Props) => (
  <Icon size={size}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
)

export const ChevronRightIcon = ({ size }: Props) => (
  <Icon size={size}>
    <path d="M9 6l6 6-6 6" />
  </Icon>
)

export const SearchIcon = ({ size }: Props) => (
  <Icon size={size}>
    <circle cx="11" cy="11" r="6" />
    <path d="M20 20l-4.5-4.5" />
  </Icon>
)

export const ChevronDownIcon = ({ size }: Props) => (
  <Icon size={size}>
    <path d="M6 9l6 6 6-6" />
  </Icon>
)

export const DashedLineIcon = ({ size }: Props) => (
  <Icon size={size}>
    <path d="M3 12h4M10 12h4M17 12h4" />
  </Icon>
)

export const StraightLineIcon = ({ size }: Props) => (
  <Icon size={size}>
    <path d="M4 18L20 6" />
  </Icon>
)

export const ElbowLineIcon = ({ size }: Props) => (
  <Icon size={size}>
    <path d="M4 18h8V6h8" />
  </Icon>
)

export const CloseIcon = ({ size }: Props) => (
  <Icon size={size}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
)

export const CheckIcon = ({ size }: Props) => (
  <Icon size={size}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
)
