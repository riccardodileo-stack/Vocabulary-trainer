# Checks the sentences written by the model, the same way for the test (test-<name>.json) and for new
# words: the word is in the sentence and its meaning in the translation, length, punctuation, the
# language is right (its words are among the 50,000 most used), no taboo word, sentence and
# translation differ. Our own sentences go through the same checks, as a yardstick.
#   python3 score.py test-base.json test-adapter.json ... [--freq ../work/freq]
import json, os, re, sys, unicodedata, collections
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))

def fold(text):
    return ''.join(c for c in unicodedata.normalize('NFD', text.lower()) if unicodedata.category(c) != 'Mn')

WORD = re.compile(r"[^\W\d_]+")
def words(text):
    # "l'équipe" -> l, equipe; "self-employed" -> self, employed
    return [fold(w) for w in WORD.findall(text.replace('’', "'"))]

def roots(term, lang):
    # The beginnings the word may have when it changes (plural, verb forms): "umbrella" -> "umbrell",
    # "to stop" -> "stop", "andare" -> "and"
    out = []
    for part in words(term):
        if lang == 'en' and part == 'to' and len(term.split()) > 1:
            continue
        if part in ('the', 'a', 'an', 'il', 'lo', 'la', 'le', 'gli', 'i', 'un', 'una', 'el', 'los', 'las', 'der', 'die', 'das', 'les', 'l', 's', 'se', 'sich', 'si'):
            continue
        p = part
        if lang in ('it', 'es', 'fr') and re.search(r'(are|ere|ire|ar|er|ir|re)$', p) and len(p) > 4:
            p = re.sub(r'(are|ere|ire|ar|er|ir|re)$', '', p)
        elif lang == 'de' and p.endswith('en') and len(p) > 4:
            p = p[:-2]
        elif len(p) > 4:
            p = p[:-1]
        out.append(p)
    return out or [fold(term)]

def mentions(text, term, lang):
    # "Reue / Bedauern": one of the two is enough
    if '/' in term:
        return any(mentions(text, part, lang) for part in term.split('/'))
    ws = words(text)
    # German joins words: "Lieblingshobby" has "hobby"
    return all(any(w.startswith(r) or (lang == 'de' and len(r) > 3 and r in w) for w in ws) for r in roots(term, lang))

def load_freq(folder):
    freq = {}
    for lang in ('en', 'it', 'es', 'fr', 'de'):
        path = os.path.join(folder, f'{lang}.txt')
        freq[lang] = {fold(line.split()[0]) for line in open(path, encoding='utf-8') if line.strip()} if os.path.exists(path) else set()
    return freq

def load_bad():
    # The taboo words of sentences.py
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sentences.py'), encoding='utf-8').read()
    found = dict(re.findall(r"'(en|it|es|fr|de)':'([^']*)'", src))
    return {lang: set(v.split()) for lang, v in found.items()}

def problems(sentence, translation, word, meaning, source, target, freq, bad):
    out = []
    for text, lang, term, name in ((sentence, source, word, 'sentence'), (translation, target, meaning, 'translation')):
        ws = words(text)
        if not 3 <= len(ws) <= 16: out.append(f'{name}: length')
        if not re.match(r'^[A-ZÀ-ÖØ-Þ¿¡"«]', text.strip()): out.append(f'{name}: capital')
        if not re.search(r'[.!?]["»]?$', text.strip()): out.append(f'{name}: end')
        if re.search(r'\d', text): out.append(f'{name}: digits')
        if not mentions(text, term, lang): out.append(f'{name}: no word')
        if bad.get(lang) and set(ws) & bad[lang]: out.append(f'{name}: taboo')
        if freq.get(lang):
            # Right language and no made-up words: all the other words are among the 50,000 most used
            # of that language (one rare word is allowed: names, numbers in letters...), and more of
            # them than of any other language
            rs = [r for part in term.split('/') for r in roots(part, lang)]
            rest = [w for w in ws if not any(w.startswith(r) or r in w for r in rs)]
            unknown = sum(w not in freq[lang] for w in rest)
            if unknown > 1 or (len(rest) > 3 and unknown / len(rest) > 0.2): out.append(f'{name}: unknown words')
            elif any(sum(w in freq[o] for w in rest) > sum(w in freq[lang] for w in rest) for o in freq if o != lang):
                out.append(f'{name}: other language')
    if fold(sentence) == fold(translation): out.append('same text')
    return out

if __name__ == '__main__':
    args = sys.argv[1:]
    folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'work', 'freq')
    if '--freq' in args:
        i = args.index('--freq'); folder = args[i + 1]; del args[i:i + 2]
    freq, bad = load_freq(folder), load_bad()
    ours_done = False
    for path in args:
        rows = json.load(open(path, encoding='utf-8'))
        def report(name, get):
            ok = 0; why = collections.Counter(); per = collections.Counter(); per_ok = collections.Counter()
            for r in rows:
                pair = f"{r['source']}-{r['target']}"; per[pair] += 1
                a = get(r)
                p = ['no answer'] if not a else problems(a[0], a[1], r['word'], r['meaning'], r['source'], r['target'], freq, bad)
                why.update(p)
                if not p: ok += 1; per_ok[pair] += 1
            print(f'{name}: {ok}/{len(rows)} ({100 * ok / len(rows):.0f}%) pass  ' + '  '.join(f'{p} {100 * per_ok[p] / per[p]:.0f}%' for p in per))
            print('   ', ', '.join(f'{k} {v}' for k, v in why.most_common(8)))
        if not ours_done:
            report('ours', lambda r: r['ours']); ours_done = True
        report(os.path.basename(path), lambda r: r['answer'])
