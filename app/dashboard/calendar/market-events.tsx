import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ExternalLink } from 'lucide-react'

const calendar = 'https://app.volrix.ai/calendar'
// shortcut: NSE's published 2026 schedule, refresh from new exchange circulars for later years.
const holidays: Record<string, string> = {
  '01-15': 'Maharashtra municipal election', '01-26': 'Republic Day',
  '03-03': 'Holi', '03-26': 'Ram Navami', '03-31': 'Mahavir Jayanti',
  '04-03': 'Good Friday', '04-14': 'Ambedkar Jayanti',
  '05-01': 'Maharashtra Day', '05-28': 'Bakri Id', '06-26': 'Muharram',
  '09-14': 'Ganesh Chaturthi', '10-02': 'Gandhi Jayanti', '10-20': 'Dussehra',
  '11-10': 'Diwali Balipratipada', '11-24': 'Guru Nanak Jayanti', '12-25': 'Christmas',
}

export default function MarketEvents() {
  return <Tabs defaultValue="volrix" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <TabsList>
        <TabsTrigger value="volrix">Volrix calendar</TabsTrigger>
        <TabsTrigger value="year">NSE · 2026</TabsTrigger>
      </TabsList>
      <a className="flex gap-2 items-center text-sm underline" href={calendar} target="_blank" rel="noopener noreferrer">Open Volrix <ExternalLink size={14}/></a>
    </div>
    <TabsContent value="volrix">
      <iframe title="Volrix market calendar, expiries and holidays" src={calendar} referrerPolicy="no-referrer" className="w-full rounded-xl border h-[78dvh] min-h-[550px]"/>
    </TabsContent>
    <TabsContent value="year">
      <h2 className="text-lg font-semibold">NIFTY 50 expiries and NSE equity holidays</h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">Scheduled dates in IST. Monthly expiries are marked in blue. Confirm changes with the exchange.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 12 }, (_, month) => {
          const first = new Date(Date.UTC(2026, month, 1))
          const prefix = first.toISOString().slice(5, 7)
          const expiries = []
          for (let day = 1 + (9 - first.getUTCDay()) % 7; day <= new Date(Date.UTC(2026, month + 1, 0)).getUTCDate(); day += 7) {
            const date = new Date(Date.UTC(2026, month, day))
            while (holidays[date.toISOString().slice(5, 10)] || [0, 6].includes(date.getUTCDay())) date.setUTCDate(date.getUTCDate() - 1)
            expiries.push(date.getUTCDate())
          }
          const closed = Object.entries(holidays).filter(([key]) => key.startsWith(prefix))
          return <section key={month} className="rounded-xl border bg-card p-4">
            <h3 className="font-semibold">{first.toLocaleDateString('en-IN', { month: 'long', timeZone: 'UTC' })}</h3>
            <div className="my-3 flex gap-2">{expiries.map((day, i) => <span key={day} className={'rounded-md px-2 py-1 text-sm tabular-nums ' + (i === expiries.length - 1 ? 'bg-blue-600 text-white' : 'bg-muted')}><span className="sr-only">{i === expiries.length - 1 ? 'Monthly expiry ' : 'Weekly expiry '}</span>{day}</span>)}</div>
            {closed.map(([key, name]) => <p className="text-sm" key={key}><b className="text-orange-500 mr-2">{key.slice(3)}</b>{name}</p>)}
            {!closed.length && <p className="text-muted-foreground text-sm">No weekday holidays</p>}
            {month === 10 && <p className="text-sm text-emerald-500">08 · Muhurat trading</p>}
          </section>
        })}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">NSE sources · <a className="underline" href="https://nsearchives.nseindia.com/content/circulars/CMTR71775.pdf">Holidays</a> · <a className="underline" href="https://nsearchives.nseindia.com/content/circulars/CMTR72260.pdf">January update</a> · <a className="underline" href="https://www.nseindia.com/static/products-services/equity-derivatives-contract-specifications">Expiry rules</a></p>
    </TabsContent>
  </Tabs>
}
