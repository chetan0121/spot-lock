export type DemoEventInput = {
  eventCode: string
  name: string
  venue: string
  category: string
  dateTime: Date
  endsAt: Date
  ticketPrice: number
  totalSeats: number
  availableSeats: number
}

type StatusTarget = 'Available' | 'Full' | 'Started' | 'Ended'

type DemoEventTemplate = {
  eventCode: string
  name: string
  venues: readonly string[]
  category: 'Concert' | 'Conference' | 'Sports' | 'Theatre' | 'Music' | 'Workshop' | 'Other'
  status: StatusTarget
  dayOffset: number
  istHour: number
  istMinute: number
  durationMinutes: number
  ticketPrice: number
  totalSeats: number
  availableSeats: number
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
const MINUTE_MS = 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

const AHMEDABAD_VENUES = [
  'Sabarmati Riverfront Event Centre, Ahmedabad',
  'Narendra Modi Stadium, Motera, Ahmedabad',
  'Tagore Memorial Hall, Paldi, Ahmedabad',
] as const

const VADODARA_VENUES = [
  'Laxmi Vilas Palace Grounds, Vadodara',
  'Sayaji Baug Amphitheatre, Vadodara',
  'Sir Sayajirao Nagargruh, Akota, Vadodara',
] as const

const DEMO_TEMPLATES: readonly DemoEventTemplate[] = [
  {
    eventCode: 'DEMO-AHM-CON-01',
    name: 'Midnight Sufi & Indie Live',
    venues: AHMEDABAD_VENUES,
    category: 'Concert',
    status: 'Available',
    dayOffset: 3,
    istHour: 0,
    istMinute: 30,
    durationMinutes: 180,
    ticketPrice: 149_900,
    totalSeats: 300,
    availableSeats: 142,
  },
  {
    eventCode: 'DEMO-VAD-MUS-02',
    name: 'Navratri Folk & Fusion Night',
    venues: VADODARA_VENUES,
    category: 'Music',
    status: 'Available',
    dayOffset: 5,
    istHour: 21,
    istMinute: 30,
    durationMinutes: 210,
    ticketPrice: 79_900,
    totalSeats: 500,
    availableSeats: 280,
  },
  {
    eventCode: 'DEMO-BLR-CNF-03',
    name: 'India Cloud & Systems Summit',
    venues: [
      'KTPO Convention Centre, Whitefield, Bengaluru',
      'NIMHANS Convention Centre, Bengaluru',
    ],
    category: 'Conference',
    status: 'Available',
    dayOffset: 7,
    istHour: 9,
    istMinute: 30,
    durationMinutes: 450,
    ticketPrice: 299_900,
    totalSeats: 250,
    availableSeats: 64,
  },
  {
    eventCode: 'DEMO-PUN-WRK-04',
    name: 'Zero-to-One Pottery & Design Studio',
    venues: ['Koregaon Park Studio, Pune', 'Bhandarkar Road Art Hub, Pune'],
    category: 'Workshop',
    status: 'Available',
    dayOffset: 4,
    istHour: 11,
    istMinute: 0,
    durationMinutes: 180,
    ticketPrice: 0,
    totalSeats: 40,
    availableSeats: 12,
  },
  {
    eventCode: 'DEMO-MUM-SPT-05',
    name: 'Mumbai Floodlight T20 Invitational',
    venues: ['Wankhede Stadium, Marine Drive, Mumbai', 'Brabourne Stadium, Churchgate, Mumbai'],
    category: 'Sports',
    status: 'Full',
    dayOffset: 6,
    istHour: 19,
    istMinute: 30,
    durationMinutes: 210,
    ticketPrice: 249_900,
    totalSeats: 400,
    availableSeats: 0,
  },
  {
    eventCode: 'DEMO-DEL-THT-06',
    name: 'Dastangoi & Classic Stage Evening',
    venues: [
      'Kamani Auditorium, Mandi House, New Delhi',
      'Sri Ram Centre, Connaught Place, New Delhi',
    ],
    category: 'Theatre',
    status: 'Full',
    dayOffset: 9,
    istHour: 18,
    istMinute: 30,
    durationMinutes: 150,
    ticketPrice: 99_900,
    totalSeats: 120,
    availableSeats: 0,
  },
  {
    eventCode: 'DEMO-JAI-OTH-07',
    name: 'Jaipur Heritage Night Walk & Bazaar',
    venues: ['Albert Hall Courtyard, Jaipur', 'Jawahar Kala Kendra, Jaipur'],
    category: 'Other',
    status: 'Started',
    dayOffset: 0,
    istHour: 18,
    istMinute: 0,
    durationMinutes: 180,
    ticketPrice: 49_900,
    totalSeats: 80,
    availableSeats: 19,
  },
  {
    eventCode: 'DEMO-AHM-SPT-08',
    name: 'Sabarmati Dawn Half Marathon',
    venues: ['Sabarmati Riverfront Promenade, Ahmedabad'],
    category: 'Sports',
    status: 'Ended',
    dayOffset: -2,
    istHour: 6,
    istMinute: 0,
    durationMinutes: 180,
    ticketPrice: 59_900,
    totalSeats: 600,
    availableSeats: 45,
  },
  {
    eventCode: 'DEMO-HYD-CON-09',
    name: 'Deccan Electronic Afterhours',
    venues: ['Hitex Exhibition Centre, Hyderabad', 'Shilpakala Vedika, Madhapur, Hyderabad'],
    category: 'Concert',
    status: 'Ended',
    dayOffset: -4,
    istHour: 22,
    istMinute: 30,
    durationMinutes: 210,
    ticketPrice: 179_900,
    totalSeats: 350,
    availableSeats: 0,
  },
  {
    eventCode: 'DEMO-VAD-WRK-10',
    name: 'Baroda Street Photography Walk',
    venues: ['Sayaji Baug Gate 1, Vadodara', 'Mandvi Heritage Square, Vadodara'],
    category: 'Workshop',
    status: 'Available',
    dayOffset: 10,
    istHour: 7,
    istMinute: 0,
    durationMinutes: 150,
    ticketPrice: 29_900,
    totalSeats: 30,
    availableSeats: 18,
  },
]

function pickRandom<T>(items: readonly T[]): T {
  const index = Math.floor(Math.random() * items.length)
  return items[index] ?? items[0]!
}

function buildIstDate(now: Date, dayOffset: number, istHour: number, istMinute: number): Date {
  const istNow = new Date(now.getTime() + IST_OFFSET_MS)
  const istMidnightUtc = Date.UTC(
    istNow.getUTCFullYear(),
    istNow.getUTCMonth(),
    istNow.getUTCDate()
  )
  const targetIstMs =
    istMidnightUtc + dayOffset * DAY_MS + (istHour * 60 + istMinute) * MINUTE_MS
  return new Date(targetIstMs - IST_OFFSET_MS)
}

function resolveEventTimes(
  now: Date,
  template: DemoEventTemplate
): { dateTime: Date; endsAt: Date } {
  if (template.status === 'Started') {
    const dateTime = new Date(now.getTime() - 45 * MINUTE_MS)
    const endsAt = new Date(now.getTime() + (template.durationMinutes - 45) * MINUTE_MS)
    return { dateTime, endsAt }
  }

  const dateTime = buildIstDate(now, template.dayOffset, template.istHour, template.istMinute)
  const endsAt = new Date(dateTime.getTime() + template.durationMinutes * MINUTE_MS)
  return { dateTime, endsAt }
}

export function generateDemoEvents(now: Date = new Date()): DemoEventInput[] {
  return DEMO_TEMPLATES.map(template => {
    const { dateTime, endsAt } = resolveEventTimes(now, template)
    return {
      eventCode: template.eventCode,
      name: template.name,
      venue: pickRandom(template.venues),
      category: template.category,
      dateTime,
      endsAt,
      ticketPrice: template.ticketPrice,
      totalSeats: template.totalSeats,
      availableSeats: template.availableSeats,
    }
  })
}
