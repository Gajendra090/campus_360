// Demo/test account emails that must remain blocked from authentication
// and excluded from real institutional administrator counts.
const DEMO_ACCOUNT_EMAILS = [
  'admin@sdit.ac.in',
  'hod.cse@sdit.ac.in',
  'anitha.faculty@sdit.ac.in',
  'rajesh.ece@sdit.ac.in',
  'rahul.student@sdit.ac.in',
  'accountant@sdit.ac.in',
  'placement.officer@sdit.ac.in',
];

const isDemoAccountEmail = (email) =>
  typeof email === 'string' && DEMO_ACCOUNT_EMAILS.includes(email.toLowerCase().trim());

module.exports = {
  DEMO_ACCOUNT_EMAILS,
  isDemoAccountEmail,
};
