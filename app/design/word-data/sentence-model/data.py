# Training data of the sentence model: our own example sentences (table bank_examples, written by
# us: the same sentence in the five languages) with the words of the built-in list.
#   python3 data.py <app/src/content/wordBank.ts> <sql files with the sentences>... -> data.json
import json, random, re, sys
bank = open(sys.argv[1], encoding='utf-8').read()
cell = r"'((?:[^'\\]|\\.)*)'|\"([^\"]*)\""
words = {}
for level, rest in re.findall(r"^\s*\['([ABC][12])',\s*(.+?)\],?\s*$", bank, re.M):
    texts = [a or b for a, b in re.findall(cell, rest)][:5]
    if len(texts) < 5:
        continue
    texts = [t.replace("\\'", "'") for t in texts]
    key = texts[0].split('/')[0].strip().lower().replace(' ', '-')
    words[key] = {'level': level, **dict(zip(('en', 'it', 'es', 'fr', 'de'), texts))}
sentences = {}
for path in sys.argv[2:]:
    sql = open(path, encoding='utf-8').read()
    for key, lang, text in re.findall(r"\('((?:[^']|'')+)', '(en|it|es|fr|de)', '((?:[^']|'')+)'\)", sql):
        sentences.setdefault(key.replace("''", "'"), {})[lang] = text.replace("''", "'")
items = [{'id': k, **w, 'sentences': sentences[k]} for k, w in words.items() if len(sentences.get(k, {})) == 5]
random.Random(7).shuffle(items)
# 120 words never seen in training: the test
json.dump({'test': items[:120], 'train': items[120:]}, open('data.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(words), 'parole', len(items), 'con le frasi', file=sys.stderr)
