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

export function generateDemoEvents(_now: Date = new Date()): DemoEventInput[] {
  return []
}
