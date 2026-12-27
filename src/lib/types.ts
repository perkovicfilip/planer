// Svi podaci se čuvaju kao "items" u jednoj tabeli: { id, kind, data, updated_at, deleted }.
// Novi tip podataka = novi `kind`, bez menjanja baze.

export type Kind =
  | 'mealtemplate'
  | 'session'
  | 'saving'
  | 'floating'
  | 'category'
  | 'event'
  | 'subject'
  | 'habit'
  | 'food'
  | 'mealday'
  | 'exercise'
  | 'workout'
  | 'workoutlog'
  | 'weekplan'
  | 'weight'
  | 'goal'
  | 'note'
  | 'settings'
  | 'meta'
  | 'fincat'
  | 'activity'
  | 'actday'
  | 'transaction'
  | 'media'
  | 'project'

export interface Item<T = unknown> {
  id: string
  kind: Kind
  data: T
  updated_at: string
  deleted: boolean
}

export type CategoryGroup = 'fakultet' | 'posao' | 'sport' | 'licno' | 'ostalo'

export interface Category {
  name: string
  color: string
  group: CategoryGroup
  order: number
}

export type Repeat = 'none' | 'daily' | 'weekly' | 'yearly'

export interface EventData {
  title: string
  categoryId?: string
  date: string // YYYY-MM-DD
  endDate?: string // za višednevne (npr. Na putu)
  start?: string // HH:MM
  end?: string
  place?: string
  notes?: string
  repeat: Repeat
  repeatUntil?: string
  doneDates?: string[] // za ponavljajuće: datumi kad je urađeno
  deadline?: boolean // rok: treba uraditi do datuma, stoji u Danas dok se ne štiklira
  remindBefore?: number[] // minuta pre početka
}

export type SubjectStatus = 'nepolozen' | 'polozen'

export interface SubjectData {
  code: string
  name: string
  espb: number
  year: number
  mode: string // Polaže preko kolokvijuma / Ponovo sluša / Prvi put
  professor?: string
  status: SubjectStatus
  grade?: number
  passedOn?: string
  categoryId?: string
  rasporedKey?: string // veza sa rasporedom časova
  group?: string // grupa za vežbe (npr. "1")
  attendLectures?: boolean
  attendExercises?: boolean
  notes?: string
}

export interface HabitData {
  name: string
  alias?: string // diskretan naziv koji se prikazuje
  color: string
  days: number[] // 0 = ponedeljak ... 6 = nedelja
  hidden?: boolean // ne prikazuj na početnoj
  order: number
  doneDates: string[]
  time?: string // opcionalno vreme za notifikaciju
  startDate?: string // od kada se računa procenat (podrazumevano 1.1.2027)
  perWeek?: number // navika sa nedeljnom kvotom (bez fiksnih dana)
  archived?: boolean // izbačena navika (čuva se istorija, nigde se ne prikazuje)
}

export interface FoodData {
  name: string
  kcal: number
  protein: number
  favorite?: boolean
}

export type MealSlot = 'pre' | 'post' | null

export interface Meal {
  id: string
  foodId?: string
  name: string
  kcal: number
  protein: number
  slot: MealSlot
  time?: string // planirano vreme HH:MM (opciono)
  remindAfter?: number // minuta kašnjenja pre podsetnika
  eatenAt?: string // ISO
}

export interface MealDayData {
  date: string
  meals: Meal[]
}

export interface ExerciseData {
  name: string
  muscle?: string
  notes?: string
}

export interface WorkoutExercise {
  exerciseId: string
  sets: number
  reps: string // "8-12"
}

export interface WorkoutData {
  name: string
  exercises: WorkoutExercise[]
  order: number
}

export interface LoggedSet {
  exerciseId: string
  kg: number | null
  reps: number | null
}

export interface WorkoutLogData {
  date: string
  type: 'teretana' | 'plivanje' | 'drugo'
  workoutId?: string
  title: string
  sets: LoggedSet[]
  done: boolean
  note?: string
}

export type DayActivity = 'teretana' | 'plivanje' | 'odmor'

export interface WeekPlanDay {
  activity: DayActivity
  workoutId?: string
  time: string // početak
  duration: number // minuta
}

export interface WeekPlanData {
  days: WeekPlanDay[] // 7 dana, 0 = ponedeljak
  rotation?: string[] // ako se treninzi rotiraju
}

export interface WeightData {
  date: string
  kg: number
}

export type GoalType = 'kg' | 'espb' | 'predmeti' | 'novac' | 'custom'

export interface GoalData {
  title: string
  type: GoalType
  target: number
  start?: number
  current?: number // za ručne ciljeve
  unit?: string
  avgTarget?: number // staro
  counter?: { label: string; start: string; best: number } // brojač dana uz cilj
  milestones?: { date: string; value: number }[] // međuciljevi (npr. kilaža po kvartalima)
  manual?: boolean // novac: stanje se vodi ručno (uplate), ne iz Finansija
  deadline?: string
  order: number
  color?: string
}

export interface NoteData {
  text: string
  done: boolean
  important?: boolean
  urgent?: boolean
  priority?: 1 | 2 | 3 | 4 // staro, zamenjeno sa important/urgent
}

export interface SettingsData {
  name: string
  kcalGoal: number
  proteinGoal: number
  mealGapDefault: number // minuta
  remindDelay: number // minuta
  preMealBefore: number // koliko pre treninga obrok 1
  baseEspb: number // ESPB položeni pre aplikacije
  basePassed: number // broj položenih predmeta pre aplikacije
  baseAverage: number | null
  totalEspb: number
  balanceStart: number // stanje novca pre početka vođenja finansija
  uiSize: number // veličina slova u px (14–20)
  bulkStart: string // datum početka praćenja kilaže (bulk)
  bedtime?: string // podsetnik za spavanje
  wakeTime?: string
  notifyObligations: boolean
  weeklyReview: boolean
}

export const DEFAULT_SETTINGS: SettingsData = {
  name: '',
  kcalGoal: 2500,
  proteinGoal: 120,
  mealGapDefault: 180,
  remindDelay: 60,
  preMealBefore: 45,
  baseEspb: 0,
  basePassed: 0,
  baseAverage: null,
  totalEspb: 240,
  balanceStart: 0,
  uiSize: 17,
  bulkStart: '2026-11-01',
  bedtime: '21:30',
  wakeTime: '05:50',
  notifyObligations: true,
  weeklyReview: true,
}

// ---------------- Finansije ----------------

export type TxType = 'prihod' | 'trosak'

export interface FinCategory {
  name: string
  type: TxType
  color: string
  keywords: string[] // reči po kojima se prepoznaje (npr. "nis", "gorivo")
  order: number
}

export interface TransactionData {
  type: TxType
  amount: number
  categoryId?: string
  text: string // šta je upisano, npr. "Maxi" ili "gorivo"
  date: string
}

// ---------------- Filmovi i knjige ----------------

export type MediaType = 'film' | 'serija' | 'knjiga'

export interface MediaData {
  title: string
  type: MediaType
  done: boolean
  doneOn?: string
  rating?: number
  recommendedBy?: string
  note?: string
}

// ---------------- Projekti ----------------

export interface ProjectTask {
  id: string
  text: string
  done: boolean
}

export interface ProjectData {
  name: string
  color: string
  status: 'aktivan' | 'pauza' | 'zavrsen'
  tasks: ProjectTask[]
  notes?: string
  order: number
}

// ---------------- Fizičke aktivnosti ----------------

export interface ActivityData {
  name: string
  color: string
  days: number[] // podrazumevani dani u nedelji (0 = ponedeljak)
  dayWorkouts?: Record<string, string> // dan -> id treninga (npr. sreda: Push)
  usesWorkouts?: boolean // da li se za ovu aktivnost biraju treninzi sa vežbama
  order: number
}

export interface ActDayData {
  date: string
  activities?: string[] // ako postoji: izmenjen raspored za taj dan
  done: string[] // id-jevi urađenih aktivnosti
  workouts?: Record<string, string> // aktivnost -> trening samo za taj dan
  sets?: Record<string, LoggedSet[]> // aktivnost -> upisane serije
}

/** Događaj bez tačnog datuma (npr. „popravni Z1 — kraj semestra“). */
export interface FloatingData {
  title: string
  categoryId?: string
  when?: string // otprilike kada, slobodan tekst
  order?: number
}

/** Uplata u ušteđevinu za cilj (npr. +200 € tog dana). */
export interface SavingData {
  goalId: string
  date: string
  amount: number
}

/** Jedan urađen trening. */
export interface SessionData {
  date: string
  workoutId?: string
  mode: 'quick' | 'logged'
  sets?: LoggedSet[]
}

/** Šablon dana ishrane (npr. „Standardni dan“). */
export interface MealTemplateData {
  name: string
  meals: { foodId?: string; name: string; kcal: number; protein: number; time?: string }[]
}
