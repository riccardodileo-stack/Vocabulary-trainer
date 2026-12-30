# Our selection of Tatoeba (weekly exports, CC BY 2.0 FR or CC0): sentences.tsv (id, language, text,
# author, licence) and pairs.tsv (id, id), short clean sentences that show a word of dictionary.tsv
# with one of its translations. Every sentence keeps its author: the licence asks to name him.
#   python3 sentences.py <folder of the exports> <freq folder> <blockedWords.ts> <out folder>
import bz2,collections,csv,re,sys,unicodedata,itertools
TAT,FREQ,BLOCK,OUT=sys.argv[1:5]
CODE={'en':'eng','it':'ita','es':'spa','fr':'fra','de':'deu'}; COL={'en':4,'it':5,'es':6,'fr':7,'de':8}
def fold(t):
    t=unicodedata.normalize('NFD',t.lower()); return re.sub('[\u0300-\u036f]','',t).replace('’',"'")
def key(t): return re.sub('^to ','',' '.join(fold(t).split()))
W=re.compile(r"[^\W\d_]+")
blocked=set(fold(x) for x in re.findall(r"'([^']+)'",open(BLOCK,encoding='utf-8').read()))
# Not for an app also used by 14-year-olds: violence, sex, drugs, insults, politics and religion as such
# (death, wine or smoking are ordinary words: allowed)
BAD={'en':'kill killed killer murder murdered suicide rape raped sex sexy sexual naked nude drug drugs cocaine heroin weed marijuana gun guns shoot corpse hitler nazi nazis terrorist terrorists bomb whore bastard damn hell shit fuck ass penis vagina breast breasts porn gay lesbian jew jews muslim muslims islam israel palestine trump putin biden abortion slave slaves racist hang hanged torture tortured stupid idiot fool condom condoms prostitute virgin boobs genocide esperanto tatoeba',
'it':'uccidere ucciso uccise assassino omicidio suicidio suicidarsi stupro sesso sessuale nudo nuda droga droghe cocaina eroina pistola sparare cadavere hitler nazista nazisti terrorista bomba puttana bastardo merda cazzo culo pene vagina seno pornografia ebreo ebrei musulmano musulmani islam israele trump putin aborto schiavo schiavi stupido stupida idiota scemo ubriaco ubriaca preservativo vergine genocidio esperanto tatoeba',
'es':'matar mato mataron asesino asesinato suicidio suicidarse violacion sexo sexual desnudo desnuda droga drogas cocaina heroina pistola disparar cadaver hitler nazi nazis terrorista bomba puta bastardo mierda joder culo pene vagina pornografia judio judios musulman musulmanes islam israel trump putin aborto esclavo esclavos estupido estupida idiota tonto borracho borracha condon virgen genocidio esperanto tatoeba',
'fr':'tuer tue tua assassin meurtre suicide suicider viol sexe sexuel nu nue drogue drogues cocaine heroine pistolet arme cadavre hitler nazi nazis terroriste bombe putain pute salaud merde cul penis vagin seins pornographie juif juifs musulman musulmans islam israel trump poutine avortement esclave esclaves stupide idiot imbecile ivre preservatif vierge genocide esperanto tatoeba',
'de':'toten getotet morder mord selbstmord vergewaltigung sex sexuell nackt droge drogen kokain heroin pistole schiessen leiche hitler nazi nazis terrorist bombe hure bastard scheisse ficken arsch penis vagina bruste pornografie jude juden muslim muslime islam israel trump putin abtreibung sklave sklaven dumm idiot narr betrunken wodka kondom jungfrau volkermord esperanto tatoeba'}
BAD={l:set(v.split()) for l,v in BAD.items()}
NAMES=set('tom mary maria john bob alice ken jim jane bill tony mike tom\'s sami layla ziri yanni mennad skura fadil linda tatoeba boston australia tomas'.split())
freq={l:{} for l in CODE}
for l in CODE:
    for i,line in enumerate(open(f'{FREQ}/{l}.txt',encoding='utf-8')): freq[l].setdefault(fold(line.split()[0]),i)
native=collections.defaultdict(set)
import tarfile
for name in ('user_languages.tsv.bz2',):
    with tarfile.open(f'{TAT}/{name}','r:bz2') as t:
        for line in t.extractfile(t.getmembers()[0]):
            p=line.decode('utf-8').rstrip('\n').split('\t')
            if len(p)>=3 and p[1]=='5': native[p[0]].add(p[2])
review=collections.Counter()
for line in open(f'{TAT}/users_sentences.csv',encoding='utf-8'):
    p=line.split('\t')
    try: review[int(p[1])]+=int(p[2])
    except ValueError: pass
S={}
def good(l,text):
    n=len(text.split())
    if not 3<=n<=13 or len(text)>90 or len(text)<12: return False
    if text[0]!=text[0].upper() or text[-1] not in '.!?' or re.search(r'[\d"“”«»()\[\]#@*…:;/–—-]',text) or text.count('.')+text.count('?')+text.count('!')>1: return False
    if not re.match(r"[¿¡A-ZÀ-Ý]",text) or re.search(r'\b[A-Z]{2,}\b',text): return False
    toks=W.findall(fold(text))
    if any(t in BAD[l] or t in blocked for t in toks): return False
    # words nobody uses: typos, names, foreign words
    return all(freq[l].get(t,99999)<45000 or len(t)>11 for t in toks)
for l,c in CODE.items():
    cc0={int(x.split(b'\t')[0]) for x in bz2.open(f'{TAT}/{c}-cc0.tsv.bz2')}
    n=0
    for line in bz2.open(f'{TAT}/{c}.tsv.bz2','rt',encoding='utf-8'):
        p=line.rstrip('\n').split('\t'); i=int(p[0]); text=p[2].strip().replace('’',"'"); who=p[3]
        if who in('','\\N') or re.search(r'[\]\s]',who) or review[i]<0 or not good(l,text): continue
        toks=W.findall(fold(text)); size=len(toks)
        q=(2 if who in native[c] else 0)+min(review[i],2)*.5-abs(size-7)*.25-(1.5 if any(t in NAMES for t in toks) else 0)-(.8 if re.search(r' [A-Z]',text) and l!='de' and not re.search(r" I\b",text) else 0)
        S[i]=(l,text,who,i in cc0,toks,q); n+=1
    print(l,n,file=sys.stderr)
def arr(a): return [] if a=='\\N' else re.findall(r'"([^"]*)"',a)
# word -> its translations, by pair
D=collections.defaultdict(lambda: collections.defaultdict(lambda: collections.Counter()))
for line in open('dictionary.tsv',encoding='utf-8'):
    r=line.rstrip('\n').split('\t'); w={l:arr(r[c]) for l,c in zip(COL,range(5,10))}
    pop=int(r[3])
    for a in COL:
        for b in COL:
            if a!=b:
                for x in w[a]:
                    for y in w[b]: D[a,b][key(x)][key(y)]+=pop
INF={'it':r'(ar|er|ir|or|ur)(e|si)$','es':r'(ar|er|ir)(se)?$','fr':r'(er|ir|re|oir)$','de':r'(e?n)$','en':r'$^'}
def prefix(l,w):
    r=re.sub(INF[l],'',w)
    if r!=w and len(r)>=4: return r,6
    return (w[:-1],3) if len(w)>=4 else (w,2)
def has(l,toks,phrase):
    ws=W.findall(phrase)
    if not ws: return False
    ps=[prefix(l,w) for w in ws]
    ok=lambda t,p,w: t==w or (t.startswith(p[0]) and len(t)-len(p[0])<=p[1] and len(w)>=4)
    if len(ws)==1: return any(ok(t,ps[0],ws[0]) for t in toks)
    return any(all(ok(toks[i+j],ps[j],ws[j]) for j in range(len(ws))) for i in range(len(toks)-len(ws)+1))
kept=set(); pairs=set(); stats={}
MAX_TERM=3
for a,b in itertools.combinations(sorted(CODE,key=lambda l:CODE[l]),2):
    P=[]
    for line in bz2.open(f'{TAT}/{CODE[a]}-{CODE[b]}.tsv.bz2','rt'):
        i,j=map(int,line.split())
        if i in S and j in S: P.append((i,j,S[i][5]+S[j][5]))
    best=sorted(P,key=lambda x:-x[2]); count=collections.Counter()
    # Each sentence is offered to the words it shows, in both directions; the best sentences first
    chosen=0
    index={x:collections.defaultdict(list) for x in(a,b)}
    for l,o in((a,b),(b,a)):
        for t in D[l,o]:
            ws=t.split()
            if len(ws)<=3 and max((freq[l].get(x,99999) for x in W.findall(t)),default=99999)<16000: 
                lead=max(ws,key=len); m=W.findall(lead)
                if m: index[l][prefix(l,max(m,key=len))[0]].append(t)
    for i,j,q in best:
        if q<0: break
        news=[]
        for l,o,x,y in((a,b,i,j),(b,a,j,i)):
            tx,ty=S[x][4],S[y][4]
            cand={t for tok in set(tx) for n in range(1,len(tok)+1) for t in index[l].get(tok[:n],()) }
            for t in cand:
                if count[l,t]>=MAX_TERM or not has(l,tx,t): continue
                for v,_ in D[l,o][t].most_common(12):
                    if count[l,t,v]<1 and has(o,ty,v): news.append((l,t,v)); break
        # a sentence has to be worth its place: rare words count, one common word already served doesn't
        if news and (len(news)>=2 or min(count[l,t] for l,t,_ in news)==0):
            for l,t,v in news: count[l,t]+=1; count[l,t,v]+=1
            pairs.add((i,j)); kept|={i,j}; chosen+=1
    words={l:sum(1 for k in count if len(k)==2 and k[0]==l) for l in(a,b)}
    print(a,b,'coppie buone',len(P),'scelte',chosen,'parole servite',words,file=sys.stderr)
with open(f'{OUT}/sentences.tsv','w',encoding='utf-8') as f:
    for i in sorted(kept): l,t,w,c,_,_=S[i]; f.write(f"{i}\t{l}\t{t}\t{w}\t{'t' if c else 'f'}\n")
with open(f'{OUT}/pairs.tsv','w') as f:
    for i,j in sorted(pairs): f.write(f'{i}\t{j}\n')
print('frasi',len(kept),'coppie',len(pairs),file=sys.stderr)
