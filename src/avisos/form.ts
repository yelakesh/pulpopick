// Google Form that writes each report into the shared bug document. It is not a secret, but anyone who
// has it can send reports: change it here if it gets spammed. Also read by vite.config.ts, which only
// lets the app send data to this exact address.
export const FORM_ENDPOINT = 'https://docs.google.com/forms/d/e/1FAIpQLSfPNFvRSGRdnbBEVXBO9_v_QDSDCiLFlgxNL9J1a-WS6RaeOQ/formResponse'

// Ids of the questions. If one is deleted and created again in Google Forms its id changes, and as Google
// does not let the app read the answer, reports would stop arriving without any error.
export const FORM_FIELDS = {
  tipo: 'entry.2139745929',
  pantalla: 'entry.1307404654',
  texto: 'entry.473630721',
  version: 'entry.1951817188',
} as const
