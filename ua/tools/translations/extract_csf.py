"""Extract the Ukrainian CSF 2.0 texts of an edition for ua/data/translations_csf-2.0.csv.

usage: extract_csf.py o75 ua/corpus/ua/ssscip/ua-ssscip-75-2026.73419.md out.json   (the Order 75 catalogue)
       extract_csf.py std <pdftotext -layout of СТД-04-002-2026-В> out.json       (Annex A of the standard)
The СТД text is not kept in the repository (rights reserved by the state): convert the PDF from csi.cip.gov.ua locally.
The machine translation (edition ai-mt-2026-12) is written by hand into the CSV, not extracted.
"""
import re,sys,json,csv
ID=r'(?:GV|ID|PR|DE|RS|RC)'
import pathlib
CSF={r['id']:r for r in csv.DictReader(open(pathlib.Path(__file__).resolve().parents[3]/'engine'/'catalogs'/'controls_csf-2.0.csv',encoding='utf-8-sig'))}
def norm(s): return re.sub(r'\s+',' ',s).strip()
def clean_lines(text,kind):
    out=[]
    for l in text.split('\n'):
        s=l.strip()
        if re.fullmatch(r'\d{1,3}',s) or s.startswith('СТД-04-002-2026') or s.startswith('Продовження додатка'): continue
        out.append(s)
    return out
def parse(text,kind):
    L=clean_lines(text,kind)
    if kind=='std':
        start=re.compile(r'^А\.\d+(?:\.\d+){0,2}\s+'+ID+r'\b')
        stop=re.compile(r'^(Додаток|ДОДАТОК|Таблиця|Примітка|Бібліографія|БІБЛІОГРАФІЯ)')
    else:
        start=re.compile(r'^(\d+\.(?:\d+\.)?\s+[^:]*\('+ID+r'(?:\.[A-Z]{2})?\)\s*:|'+ID+r'\.[A-Z]{2}-\d\d\s*:?\s|\d+\.(?:\d+\.)?\s+\S)')
        stop=re.compile(r'^(Нормативні посилання|Примітка|Таблиця|Додаток)')
    chunks=[];cur=None
    for s in L:
        if start.match(s) and (kind=='std' or re.search(ID+r'(?:\.[A-Z]{2}(?:-\d\d)?)?\)?\s*:?\s',s) or re.match(r'\d+\.(?:\d+\.)?\s',s)):
            if cur: chunks.append(cur)
            cur=[s]; continue
        if cur is None: continue
        if (not s and kind!='std') or stop.match(s):
            chunks.append(cur); cur=None; continue
        if s: cur.append(s)
    if cur: chunks.append(cur)
    out={}
    for c in chunks:
        t=norm(' '.join(c))
        if kind=='std':
            m=re.match(r'А\.[\d.]+\s+('+ID+r'(?:\.[A-Z]{2}(?:-\d\d)?)?)\s*(?:\((.*?)\))?\s*:\s*(.*)$',t)
            if not m: continue
            i,name,body=m.groups()
            # name may contain nested parens: fix by balancing
            mm=re.match(r'А\.[\d.]+\s+\S+\s*\((.*)\)\s*:\s*(.*)$',t)
            if mm and name is not None:
                # take balanced prefix
                s=t[t.index('(')+1:]; depth=1;j=0
                while j<len(s) and depth: depth+= {'(':1,')':-1}.get(s[j],0); j+=1
                name=s[:j-1]; body=s[j:].lstrip(' :')
        else:
            m=re.match(r'(?:\d+\.(?:\d+\.)?\s+(.*?)\s*\(('+ID+r'(?:\.[A-Z]{2})?)\)|('+ID+r'\.[A-Z]{2}-\d\d))\s*:?\s*(.*)$',t)
            if not m: continue
            name,i1,i2,body=m.groups(); i=i1 or i2
        if i not in CSF or i in out: continue
        out[i]=body.strip()
        if name: out[i+'#name']=norm(name)
    return out
if __name__=='__main__':
    kind,path,dst=sys.argv[1:4]
    d=parse(open(path).read(),kind); json.dump(d,open(dst,'w'),ensure_ascii=False,indent=0)
    ids=[k for k in d if '#' not in k]; print(kind,len(ids),'of',len(CSF),'missing',[k for k in CSF if k not in d])
