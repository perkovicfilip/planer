import type { ReactNode } from 'react'
import {
  Trophy,
  CalendarDays,
  Home,
  UtensilsCrossed,
  Dumbbell,
  Flame,
  GraduationCap,
  Table2,
  Target,
  StickyNote,
  Settings,
  Wallet,
  Clapperboard,
  FolderKanban,
} from 'lucide-react'
import type { Route } from './lib/router'

export const NAV: { route: Route; label: string; icon: ReactNode; mobile?: boolean }[] = [
  { route: 'danas', label: 'Danas', icon: <Home size={20} />, mobile: true },
  { route: 'pregled', label: 'Ciljevi i navike', icon: <Trophy size={20} /> },
  { route: 'kalendar', label: 'Kalendar', icon: <CalendarDays size={20} />, mobile: true },
  { route: 'ishrana', label: 'Ishrana', icon: <UtensilsCrossed size={20} />, mobile: true },
  { route: 'trening', label: 'Trening', icon: <Dumbbell size={20} />, mobile: true },
  { route: 'lista', label: 'Filmovi i knjige', icon: <Clapperboard size={20} /> },
  { route: 'beleske', label: 'Beleške', icon: <StickyNote size={20} /> },
  { route: 'podesavanja', label: 'Podešavanja', icon: <Settings size={20} /> },
]
