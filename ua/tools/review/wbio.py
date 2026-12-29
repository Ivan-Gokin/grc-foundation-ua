"""Lossless-enough load/save of the workbooks (mappings/*.xlsx of this country and of the shared folders in country.txt)
via the project's mapdata module.
load(repo) -> {workbook_name: {"provisions":[prov dicts (PROV_COLS fields, codes, derived grounds)], "links":{fw:[link dicts (LINK_COLS fields, codes, derived grounds)]}}}
save(repo, data) rewrites every workbook with mapdata.write_workbook."""
import sys, csv
from pathlib import Path

COUNTRY = Path(__file__).resolve().parents[2].name  # this country's folder

def country(repo):
    return Path(repo) / COUNTRY

def folders(repo):
    """This country's folder and those of shared law (the other lines of country.txt)."""
    listed = Path(repo) / 'country.txt'
    names = listed.read_text(encoding='utf-8').split()[1:] if listed.exists() else []
    return [country(repo), *(Path(repo) / n for n in names)]

def workbooks(repo):
    """{workbook name: its file}: a workbook stands in the folder of its acts."""
    return {f.name: f for d in folders(repo) for f in (d / 'mappings').glob('*.xlsx') if not f.name.startswith('~$')}

def table(repo, name):
    """A table of data/ as the build reads it: the rows of the engine, this country and the shared folders together."""
    _md(repo)
    import paths
    root = Path(repo).resolve()
    if paths.ROOT == root:
        return paths.DATA / name
    # another checkout than the one whose modules are loaded: its own folders
    return paths.Tables(root / COUNTRY / 'data', root / 'engine' / 'catalogs', [d.resolve() / 'data' for d in folders(repo)[1:]]) / name

def _md(repo):
    sys.path.insert(0, str(Path(repo) / 'engine' / 'scripts'))
    import mapdata
    return mapdata

def frameworks(repo):
    return [r['id'] for r in csv.DictReader(open(table(repo, 'frameworks.csv')))]

def load(repo):
    md = _md(repo)
    prov, maps, errs = md.read_all(frameworks(repo), list(workbooks(repo).values()))
    if errs: raise SystemExit(errs)
    out, pid2 = {}, {}
    for p in prov:
        wb = p['_where'].split(' / ')[0]
        d = out.setdefault(wb, {'provisions': [], 'links': {}})
        row = {f: p.get(f, '') for f, *_ in md.PROV_COLS}
        row['code'] = p['id'].split(':', 1)[1]
        row['id'] = p['id']
        d['provisions'].append(row)
        pid2[p['id']] = (wb, p)
    for m in maps:
        wb, p = pid2[m['provision_id']]
        fw = m['framework_id']
        row = {f: m.get(f, '') for f, *_ in md.LINK_COLS}
        row['source_id'], row['ref_uk'] = p['source_id'], p['ref_uk']
        row['provision_id'] = p['id']
        out[wb]['links'].setdefault(fw, []).append(row)
    # what each row rests on, derived from the decisions it cites (data/decisions.csv), as read_all does
    kinds = md.decision_kinds(table(repo, 'decisions.csv'))
    for d in out.values():
        for r in d['provisions'] + [x for rs in d['links'].values() for x in rs]:
            r['grounds'] = md.grounds_of(r.get('decisions', ''), kinds)
        for rs in d['links'].values():
            for r in rs:
                r['coverage'] = md.DEFAULT_COVERAGE.get(r.get('relationship') or 'no_relationship', '')  # derived, as in read_all
    # keep framework sheet order as in file
    import openpyxl
    files = workbooks(repo)
    for wb in out:
        names = openpyxl.load_workbook(files[wb], read_only=True).sheetnames
        out[wb]['sheets'] = [n for n in names if n != md.PROV_SHEET]
    return out

def save(repo, data):
    md = _md(repo)
    files, homes = workbooks(repo), {}
    for d in folders(repo):
        if (d / 'data' / 'sources.csv').exists():
            homes.update({r['id']: d for r in csv.DictReader(open(d / 'data' / 'sources.csv', encoding='utf-8'))})
    for wb, d in data.items():
        links = {}
        for fw in d.get('sheets') or list(d['links']):
            rows = []
            for r in d['links'].get(fw, []):
                r = dict(r)
                if not r.get('control_id'): r['control_id'] = '—'
                if r.get('relationship') == 'no_relationship' and r['control_id'] == '—': r['relationship'] = ''
                rows.append(r)
            links[fw] = rows
        for fw in d['links']:
            if fw not in links: links[fw] = d['links'][fw]
        # a new workbook goes to the folder of its acts
        path = files.get(wb) or homes.get(d['provisions'][0]['source_id'], country(repo)) / 'mappings' / wb
        md.write_workbook(path, d['provisions'], links)
