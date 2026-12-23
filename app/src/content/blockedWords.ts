// Offensive words refused in the name of the profile (domain/nameFilter.ts): the same list as the
// nicknames', which the server checks (table blocked_words, `server` branch). The name never leaves
// the phone, so it is checked here. A word added there goes here too.

const list = (words: string) => words.trim().split(/\s+/);

/** Refused anywhere in the name, also inside a longer word. */
export const BLOCKED_ANYWHERE = list(`
  arschloch asshole bastard bitch cabron cazzi cazzo coglion connard culattone dildo diocane dioporco
  encule faggot fanculo ficken fotze frocio handicappat jerkoff jihad madonnaputt maricon merda mierda
  mignott minchia mongoloid nigga nigger pedofil pendejo polla pompino porcamadonna porcodio porno
  pussy putain puttan rapist retard ricchion salope scheisse schwuchtel stronz succhiacazz vaffanc
  vagina whore wichser zoccola
`);

/** Refused only as a whole word: short, or also part of normal words. */
export const BLOCKED_WHOLE = list(`
  anal cock coño cum cunt dick fica figa froci fuck fuk heil hitler hure isis joder kkk merde nazi
  negri negro nique pede pedo penis porn puta puto rape sex shit slut troia verga wank
`);

/** Real names and surnames that the lists would refuse. */
export const REAL_NAMES = list('dick isis negri negro troia verga cazzola cazzolato cazzoli');
