// apri: a normal https link that opens Echo in Expo Go, for the testers.
//
//   https://<project>.supabase.co/functions/v1/apri
//
// The `exp://` address of the app opens only in Expo Go: chats, mails and docs don't make it
// tappable and Safari doesn't open it when pasted. This link is a plain web address that
// sends the phone on to it (HTTP redirect), so the phone asks "Open in Expo Go?" and Echo starts
// with the latest update published on the `tester` channel (`npm run pubblica`).
// Public on purpose (deployed without JWT check): it gives nothing away, Expo Go still asks to
// be in the shiningbulbs organization.

const PROJECT_ID = 'c1f97a78-5fc9-4eef-b36b-f6cdb5535514';
const RUNTIME_VERSION = 'exposdk:58.0.0';
const CHANNEL = 'tester';

const TARGET = `exp://u.expo.dev/${PROJECT_ID}?runtime-version=${encodeURIComponent(RUNTIME_VERSION)}&channel-name=${CHANNEL}`;

Deno.serve(() => new Response(null, { status: 302, headers: { location: TARGET, 'cache-control': 'no-store' } }));
