"""XROTA · baixa o SNV do DNIT (rodovias federais) e gera blocos leves para o app.

Fonte: DNIT, Sistema Nacional de Viação, base geométrica em shapefile.
Saída: dados/snv/<lat>_<lon>.json (blocos de 1 grau) e dados/snv/index.json.
Cada trecho: [situacao, br, uf, [lon, lat, lon, lat, ...]] com coordenadas em 5 casas.
Situação normalizada: DUP duplicada, PAV pavimentada, EOD em obras de duplicação,
EOP em obras de pavimentação, IMP implantada (terra), LEN leito natural (terra), PLA planejada, OUT outro.
"""
import io, json, math, os, re, sys, unicodedata, urllib.request, zipfile, datetime, collections
import shapefile  # pyshp

BASE = 'https://servicos.dnit.gov.br/dnitcloud/index.php/s/oTpPRmYs5AAdiNr/download?path=%2FSNV%20Bases%20Geom%C3%A9tricas%20%282013-Atual%29%20%28SHP%29&files={}.zip'
OUT = os.path.join(os.path.dirname(__file__), '..', 'dados', 'snv')
TOL = 0.0002  # ~22 m


def candidatos():
    v = os.environ.get('SNV_VERSAO')
    if v: return [v]
    # versões do DNIT têm o formato AAAAMMA; testa da mais nova para a mais antiga (18 meses)
    hoje = datetime.date.today(); out = []
    for k in range(0, 18):
        m = hoje.month - k; a = hoje.year
        while m <= 0: m += 12; a -= 1
        out.append(f'{a}{m:02d}A')
    return out


def baixar():
    for ver in candidatos():
        url = BASE.format(ver)
        for tent in range(2):
            try:
                req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 XROTA'})
                with urllib.request.urlopen(req, timeout=45) as r:
                    ini = r.read(4)
                    if ini[:2] != b'PK': print('sem arquivo:', ver); break
                    dados = ini + r.read()
                if len(dados) > 5_000_000:
                    print('SNV encontrado:', ver, len(dados), 'bytes', flush=True); return ver, dados
                print('arquivo pequeno demais:', ver, len(dados)); break
            except Exception as e:
                print('falha', ver, tent, e, flush=True)
                if 'HTTP Error 4' in str(e): break
    sys.exit('Não foi possível baixar o SNV')


def sem_acento(s):
    return unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().upper().strip()


def situacao(v):
    s = sem_acento(v)
    if not s: return 'OUT'
    if s in ('DUP', 'PAV', 'EOD', 'EOP', 'IMP', 'LEN', 'PLA', 'EOI'): return 'IMP' if s == 'EOI' else s
    if 'OBRAS DE DUPLIC' in s: return 'EOD'
    if 'OBRAS DE PAVIM' in s: return 'EOP'
    if 'DUPLIC' in s: return 'DUP'
    if 'PAVIM' in s and 'NAO' not in s: return 'PAV'
    if 'LEITO' in s: return 'LEN'
    if 'IMPLANT' in s: return 'IMP'
    if 'PLANEJ' in s: return 'PLA'
    return 'OUT'


def rdp(pts, tol):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy
    imax, dmax = 0, -1
    for i in range(1, len(pts) - 1):
        p = pts[i]
        if L == 0: d = math.hypot(p[0] - a[0], p[1] - a[1])
        else:
            t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L))
            d = math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
        if d > dmax: imax, dmax = i, d
    if dmax <= tol: return [a, b]
    return rdp(pts[:imax + 1], tol)[:-1] + rdp(pts[imax:], tol)


def densifica(pts, passo):
    # nenhum pedaço maior que `passo` graus: assim todo bloco por onde a estrada passa tem um ponto dela
    out = [pts[0]]
    for q in pts[1:]:
        p = out[-1]; n = int(max(abs(q[0] - p[0]), abs(q[1] - p[1])) / passo)
        for k in range(1, n + 1):
            t = k / (n + 1); out.append((round(p[0] + (q[0] - p[0]) * t, 5), round(p[1] + (q[1] - p[1]) * t, 5)))
        out.append(q)
    return out


def main():
    sys.setrecursionlimit(100000)
    ver, dados = baixar()
    z = zipfile.ZipFile(io.BytesIO(dados))
    nomes = z.namelist(); shp = next(n for n in nomes if n.lower().endswith('.shp'))
    base = shp[:-4]
    pega = lambda ext: io.BytesIO(z.read(next(n for n in nomes if n.lower() == (base + ext).lower())))
    enc = 'utf-8'
    try: enc = z.read(next(n for n in nomes if n.lower() == (base + '.cpg').lower())).decode().strip() or 'utf-8'
    except StopIteration: pass
    sf = shapefile.Reader(shp=pega('.shp'), dbf=pega('.dbf'), encoding=enc, encodingErrors='replace')
    campos = [f[0] for f in sf.fields[1:]]
    print('campos:', campos)
    low = [c.lower() for c in campos]
    def acha(*pads):
        for p in pads:
            for i, c in enumerate(low):
                if re.search(p, c): return campos[i]
        return None
    c_sit = acha(r'^sg_legenda$', r'^ds_sup_fed$', r'superf', r'situa')
    c_est = acha(r'^sup_est_co$')  # situação da estadual coincidente (quando a BR é só planejada)
    c_br = acha(r'^vl_br$', r'^br$', r'rodovia', r'vl_br')
    c_uf = acha(r'^sg_uf$', r'^uf$', r'sg_uf')
    print('situação:', c_sit, '| BR:', c_br, '| UF:', c_uf)
    blocos = collections.defaultdict(list); cont = collections.Counter(); brutos = collections.Counter()
    for sr in sf.iterShapeRecords():
        rec = sr.record.as_dict(); shp_ = sr.shape
        if not shp_.points: continue
        bruto = rec.get(c_sit, '') if c_sit else ''
        sit = situacao(bruto); brutos[str(bruto)] += 1
        if sit in ('PLA', 'OUT') and c_est and rec.get(c_est):
            sit = situacao(rec.get(c_est))
        cont[sit] += 1
        if sit in ('PLA', 'OUT'): continue
        br = str(rec.get(c_br, '') or '').strip(); uf = str(rec.get(c_uf, '') or '').strip()
        partes = list(shp_.parts) + [len(shp_.points)]
        for k in range(len(partes) - 1):
            pts = [(round(x, 5), round(y, 5)) for x, y in shp_.points[partes[k]:partes[k + 1]]]
            pts = densifica(rdp(pts, TOL), 0.05)
            if len(pts) < 2: continue
            cur = [pts[0]]; cel = (math.floor(pts[0][1]), math.floor(pts[0][0]))
            for p in pts[1:]:
                c2 = (math.floor(p[1]), math.floor(p[0]))
                cur.append(p)
                if c2 != cel:
                    blocos[cel].append([sit, br, uf, [v for q in cur for v in q]]); cur = [p]; cel = c2
            if len(cur) > 1: blocos[cel].append([sit, br, uf, [v for q in cur for v in q]])
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith('.json'): os.remove(os.path.join(OUT, f))
    for (la, lo), segs in blocos.items():
        with open(os.path.join(OUT, f'{la}_{lo}.json'), 'w', encoding='utf-8') as fh:
            json.dump(segs, fh, ensure_ascii=False, separators=(',', ':'))
    idx = {'fonte': 'DNIT · Sistema Nacional de Viação (SNV)', 'versao': ver, 'gerado': datetime.datetime.utcnow().isoformat() + 'Z',
           'campo_situacao': c_sit, 'campos': campos, 'contagem': cont, 'valores_originais': dict(brutos.most_common(40)),
           'blocos': sorted(f'{la}_{lo}' for la, lo in blocos)}
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as fh:
        json.dump(idx, fh, ensure_ascii=False, indent=1)
    print('blocos:', len(blocos), 'contagem:', dict(cont))


if __name__ == '__main__':
    main()
