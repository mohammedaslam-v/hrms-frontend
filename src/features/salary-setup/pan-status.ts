/** Where HR checks a PAN–Aadhaar link (the Income Tax e-filing portal, no login needed). */
export const LINK_STATUS_URL = 'https://eportal.incometax.gov.in/iec/foservices/#/pre-login/link-aadhaar-status'

/** ABCDE1234F → ••••••234F: enough to tell people apart, not enough to use. */
export const maskPan = (pan: string) => (pan.length > 4 ? `${'•'.repeat(pan.length - 4)}${pan.slice(-4)}` : pan)
