# Our dictionary, from Wiktionary (extract of kaikki.org, CC BY-SA 4.0): dictionary.tsv, one row per
# sense with its words in the five languages, and synonyms.tsv. Run in the folder with groups.jsonl
# (../topic-model/wiktionary/extract.py); needs the files <Language>.jsonl.gz of the five languages
# and the frequency lists. See README.md.
#   python3 dictionary.py <folder of the .jsonl.gz> <freq folder> <blockedWords.ts>
import gzip,json,os,re,sys,unicodedata,collections
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'topic-model', 'wiktionary'))
KAI,FREQ,BLOCK=sys.argv[1:4]
from mapping import topics_of
from trust import load
ORDER=['tech','health','food','travel','work','home','nature','people','school','sport','culture','feelings']
L={'en':'English','it':'Italian','es':'Spanish','fr':'French','de':'German'}
POS={'noun':'noun','name':'noun','verb':'verb','adj':'adjective','adv':'other','prep':'other','conj':'other','pron':'other','intj':'other','phrase':'other','prep_phrase':'other','num':'other','det':'other','proverb':'other','contraction':'other'}
def fold(t):
    t=unicodedata.normalize('NFD',t.lower()); t=re.sub('[\u0300-\u036f]','',t).replace('’',"'").strip(); return ' '.join(t.split())
freq={l:{} for l in L}
for l in L:
    for i,line in enumerate(open(f'{FREQ}/{l}.txt',encoding='utf-8')): freq[l].setdefault(fold(line.split()[0]),i)
def rank(l,w):
    ps=[freq[l].get(x,99999) for x in re.findall(r"[^\W\d_]+",fold(w))]
    return max(ps) if ps else 99999
blocked=set(fold(x) for x in re.findall(r"'([^']+)'",open(BLOCK,encoding='utf-8').read()))
def fine(w):
    return 0<len(w)<=60 and not re.search(r"[\[\]{}<>|=;:/()\d]",w) and len(w.split())<=5 and not any(x in blocked for x in fold(w).split())
def clean(ws,l,n):
    out=[]
    for w in ws:
        w=w.strip().replace('’',"'")
        if fine(w) and fold(w) not in [fold(o) for o in out]: out.append(w)
    # one word before expressions, then the most used (Wiktionary lists them alphabetically)
    out.sort(key=lambda w:(len(w.split())>1,rank(l,w)))
    return out[:n]
blocked|={'spliff','reefer','doobie','whore','slut','bitch','cunt','shag','bonk'}
# (not "sex" alone: "female" is "belonging to the sex which...")
UNFIT_RE=re.compile(r'\b(vulgar|offensive|slur|derogatory|sexual(ly)?|penis|vagina|genitals?|marijuana|cannabis|cocaine|heroin|prostitute|whore|masturbat\w*|sexual intercourse)\b',re.I)
class UNFIT:
    # "sexual orientation" is an ordinary word
    search=staticmethod(lambda text: UNFIT_RE.search(re.sub(r'sexual orientation', '', text, flags=re.I)))
OLD={'obsolete','archaic','rare','dated','historical','dialectal','nonstandard','misspelling','vulgar','offensive','slur','derogatory','ethnic'}
rows=[]; seen={}
for d in load():
    pos=POS.get(d['pos'])
    if not pos or not fine(d['w']): continue
    if d['pos']=='name' and d['pop']<15: continue
    tr={l:clean(d['tr'].get(l,[]),l,5) for l in('it','es','fr','de')}
    if not any(tr.values()): continue
    if d['pop']<3 and rank('en',d['w'])>30000: continue
    if len(d['w'].split())>1 and d['pop']<4: continue
    if set(d.get('raw') or [])&OLD: continue
    gloss=re.sub(r'\s+',' ',d['gloss'] or d['sgloss']).strip()[:120]
    if re.search(r'\b(obsolete|archaic)\b',gloss): continue
    # A dictionary for an app also used by 14-year-olds: no sexual, drug or insulting senses
    if UNFIT.search(gloss): continue
    # A table can be attached to the wrong sense: its topics count only when it surely isn't (trust.py)
    found=(topics_of(d['topics'],d['cats']) if d['trusted'] else set())|topics_of([d['label'] or ''],[])
    top=[t for t in ORDER if t in found][:3]
    en=('to ' if pos=='verb' else '')+d['w']
    key=(en,pos,json.dumps(tr,ensure_ascii=False))
    if key in seen:
        seen[key][2]=max(seen[key][2],d['pop']); continue
    r=[pos,gloss,min(d['pop'],999),top,[en],tr['it'],tr['es'],tr['fr'],tr['de'],'t']; seen[key]=r; rows.append(r)
print('dalle tabelle',len(rows),file=sys.stderr)
covered={l:set() for l in L}
for r in rows:
    for l,c in zip(('en','it','es','fr','de'),r[4:9]): covered[l]|={fold(re.sub('^to ','',w)) if l=='en' else fold(w) for w in c}
syn={l:collections.defaultdict(list) for l in L}
SKIP={'form-of','alt-of','misspelling','abbreviation','initialism','acronym'}
def splits(g):
    g=re.sub(r'\([^)]*\)|\[[^\]]*\]','',g); return [re.sub(r'^(a|an|the) ','',x.strip(' .')) for x in re.split('[;,]',g)]
for l in('it','es','fr','de','en'):
    n=0
    for line in gzip.open(f'{KAI}/{L[l]}.jsonl.gz','rt',encoding='utf-8'):
        d=json.loads(line); w=d.get('word',''); pos=POS.get(d.get('pos'))
        if d.get('lang_code')!=l or not pos or not fine(w): continue
        k=fold(w); rk=rank(l,w)
        if rk<50000 or k in covered[l]:
            for s in (d.get('synonyms') or [])+[x for se in d['senses'] if not set(se.get('tags',[]))&OLD for x in se.get('synonyms',[])]:
                v=s.get('word','')
                if fine(v) and fold(v)!=k and not set(s.get('tags',[]))&OLD and rank(l,v)<50000 and v not in syn[l][k] and not v.startswith('Thesaurus'): syn[l][k].append(v)
        if l=='en' or (d['pos']=='name'): continue
        if rk>=40000 and k not in covered[l]: continue
        if len(w.split())>1 and k not in covered[l] and rk>=20000: continue
        i=0
        for s in d['senses']:
            tags=set(s.get('tags',[]))
            if tags&SKIP or tags&OLD or s.get('form_of') or s.get('alt_of') or not s.get('glosses'): continue
            g=s['glosses'][-1]
            if UNFIT.search(' '.join(s['glosses'])) or UNFIT.search(' '.join(s.get('raw_glosses') or [])): continue
            if len(s['glosses'])>1 and len(splits(g))==1 and len(g.split())>5: g=s['glosses'][0]
            en=[x for x in splits(g) if x and len(x.split())<=4]
            en=[x for x in dict.fromkeys(en) if fine(x)][:4]
            if not en: continue
            i+=1
            if i>6: break
            cats=[c if isinstance(c,str) else c.get('name') for c in s.get('categories',[])]
            raw=(s.get('raw_glosses') or [''])[-1]; m=re.match(r'\(([^)]{2,40})\)',raw)
            r=[pos,('('+m.group(1)+')') if m else '',max(1,60-i*4),[t for t in ORDER if t in topics_of(s.get('topics',[]),[(c or '').split(':')[-1] for c in cats])][:3],en,[],[],[],[],'d']
            r[{'it':5,'es':6,'fr':7,'de':8}[l]]=[w]; rows.append(r); n+=1
    print(l,'definizioni',n,'sinonimi',len(syn[l]),file=sys.stderr)
def arr(a): return '\\N' if not a else '{'+','.join('"'+x.replace('\\','').replace('"','')+'"' for x in a)+'}'
def esc(s): return s.replace('\\','').replace('\t',' ').replace('\n',' ')
with open('dictionary.tsv','w',encoding='utf-8') as f:
    for r in rows: f.write('\t'.join([r[9],r[0],esc(r[1]),str(r[2]),arr(r[3])]+[arr(c) for c in r[4:9]])+'\n')
# Synonyms: those Wiktionary lists and the words side by side in the same sense, kept only when they
# also share a translation (Wiktionary mixes in idioms and loose relatives: happy -> "please").
C={'en':4,'it':5,'es':6,'fr':7,'de':8}
def k_(l,w): return re.sub('^to ','',fold(w)) if l=='en' else fold(w)
trans={l:collections.defaultdict(set) for l in L}; name={l:{} for l in L}; side={l:collections.defaultdict(collections.Counter) for l in L}
for r in rows:
    for l in L:
        for w in r[C[l]]:
            k=k_(l,w); name[l].setdefault(k,w)
            if r[9]=='t' and l=='en' or l!='en':
                trans[l][k]|={(m,k_(m,x)) for m in L if m!=l for x in r[C[m]]}
            if r[9]=='t':
                for x in r[C[l]]:
                    if k_(l,x)!=k: side[l][k][k_(l,x)]+=r[2]
back={l:collections.defaultdict(set) for l in L}
for l in L:
    for k,t in trans[l].items():
        for x in t: back[l][x].add(k)
with open('synonyms.tsv','w',encoding='utf-8') as f:
    m=0
    for l in L:
        for k,t in trans[l].items():
            if rank(l,k)>=50000: continue
            score={}
            near=collections.Counter()
            for x in t:
                if len(back[l][x])<=40:
                    for o in back[l][x]:
                        if o!=k: near[o]+=1
            langs=lambda o:len({x[0] for x in t&trans[l][o]})
            listed={k_(l,v) for v in syn[l].get(k,[])}
            for o,n in near.items():
                g=langs(o); share=n/min(len(t),len(trans[l][o]))
                points=g*share+(1.5 if o in listed else 0)+(1 if side[l][k][o]>=20 else 0)
                if (o in listed and g>=1) or (g>=3 and share>=.34) or (side[l][k][o]>=20 and g>=2): score[o]=points
            best=sorted(score,key=lambda o:(-score[o],rank(l,o)))[:12]
            best=[name[l][o] for o in best if rank(l,o)<50000 and fine(name[l][o])]
            if best: f.write(f'{l}\t{k}\t{arr(best)}\n'); m+=1
print(len(rows),m,file=sys.stderr)
