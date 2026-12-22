import csv,json,sys,re,hashlib
assert hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest()==open('docs/source.sha256').read().split()[0]
rows=[]
with open(sys.argv[1],encoding='utf8') as f:
 for r in csv.DictReader(f):
    w=r['word']
    if not re.fullmatch('[a-z]{2,25}',w) or not re.search('[一-龥]',r['translation']):continue
    tags=r['tag'].split()
    t='toefl' in tags
    if not t and not set(tags).intersection(['cet6','ielts','ky']):continue
    rank=int(r['frq'] or 0) or 999999
    rows.append((not t,rank,w,r['translation'].replace('\\n',' · '),r['phonetic']))
deck={}
for extra,_,w,z,p in sorted(rows):
    deck.setdefault(w,[w,z,p,int(extra)])
    if len(deck)==9000:break
assert len(deck)==9000
print(len(deck),sum(x[3]==0 for x in deck.values()))
json.dump(list(deck.values()),open('public/deck.json','w'),ensure_ascii=False,separators=(',',':'))
