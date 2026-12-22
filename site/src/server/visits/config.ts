// Things the family may want to change. Nothing here is a secret.
export const CONFIG = {
  siteUrl: 'https://drsrmittal.com',
  jaipur: {
    place: 'Saket Hospital, Jaipur',
    bookVia: 'the hospital',
    // Dr. Mittal's own OPD hours are NOT listed on the hospital's website (checked 2026-12-13:
    // sakethospital.in/our-doctors/ and /doctors/ have no page for him), so hours stay null.
    // Add e.g. 'Mon to Sat, 10am to 1pm' here once the hospital or family confirms them.
    hours: null as string | null,
    // Hospital's general contact details, from its official contact page. Never Dr. Mittal's own phone.
    hospitalPhone: '0141-2785075',
    hospitalAddress: 'Sector 10, Meera Marg, Agrawal Farm, Mansarover, Jaipur 302020',
    source: 'https://www.sakethospital.in/contact/ (read 2026-12-13)',
  },
  ajmer: {
    // The Ajmer address is never published. It is sent to the patient after he confirms.
    addressNote: 'The address will be sent to you separately.',
  },
  // Patients per day over a stay: first days busiest, tapering off. The last value repeats.
  dayCaps: [6, 6, 5, 5, 4, 4, 3],
  maxStayDays: 21,
  reminderDaysBefore: 1, // TODO(family): how long before a visit to remind
  timezoneOffsetMinutes: 330, // India
  rateLimit: { max: 12, windowSeconds: 600 },
  lookupLimit: { perIp: 20, allIps: 300 }, // status lookups per 10 minutes
};
export const capForDay = (index: number) => CONFIG.dayCaps[Math.min(index, CONFIG.dayCaps.length - 1)];
