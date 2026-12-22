// Address of the app's server (Supabase project "vocabulary-trainer", see supabase/README.md on
// the `server` branch). The publishable key is public by design: it only allows what the database
// rules (Row Level Security) allow, so it can live in the app. The secret keys never go here.
// It replaced the old "anon" key (December 2026), which Supabase retires in 2027: the old one is
// switched off in the dashboard only when nobody uses an app from before (server README, "Chiavi").

export const SERVER = {
  url: 'https://siwureexhbcmfznposll.supabase.co',
  publishableKey: 'sb_publishable_eA1yPjFpvjvt7A5qW9OFdQ_FnWhvNds',
};
