import {
  Activity,
  ArrowLeft,
  ChartLine,
  Check,
  ChevronRight,
  Database,
  Dumbbell,
  Droplet,
  Home,
  Info,
  Monitor,
  Moon,
  Palette,
  Plus,
  PlusCircle,
  Settings,
  SlidersHorizontal,
  Sun,
  Syringe,
  Utensils,
  UserRound,
  type LucideIcon,
} from 'lucide-react'

const iconMap: Record<string, LucideIcon> = {
  home: Home,
  'plus-circle': PlusCircle,
  utensils: Utensils,
  chart: ChartLine,
  user: UserRound,
  droplet: Droplet,
  syringe: Syringe,
  activity: Activity,
  plus: Plus,
  chevron: ChevronRight,
  settings: Settings,
  palette: Palette,
  sliders: SlidersHorizontal,
  database: Database,
  info: Info,
  moon: Moon,
  sun: Sun,
  monitor: Monitor,
  check: Check,
  dumbbell: Dumbbell,
  back: ArrowLeft,
}

export function Icon({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const LucideIconComponent = iconMap[String(children)] || Info
  return (
    <span className={`icon ${className}`} aria-hidden="true">
      <LucideIconComponent size={20} strokeWidth={1.7} />
    </span>
  )
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  )
}
