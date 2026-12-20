#!/usr/bin/env python3
"""XROTA · monta dados/radares.json a partir de listas oficiais de radares.

Uso:
    python3 ferramentas/radares_build.py arquivo1.csv [arquivo2.csv ...]

Aceita o CSV "Dados dos Radares" da ANTT (dados.antt.gov.br, rodovias concedidas)
e qualquer planilha CSV com colunas de latitude e longitude. Colunas reconhecidas
(sem diferenciar maiúsculas): latitude/lat, longitude/lon/lng, velocidade_leve/
velocidade/vel, velocidade_pesado, rodovia/br, situacao, concessionaria/orgao.

Saída: lista [lat, lon, vel_leve, vel_pesado, rodovia, fonte, km, sentido (C/D), tipo (C radar, R lombada)].
Radares com situação "inativo"/"desativado" ficam de fora.
"""
import csv, io, json, os, re, sys

def num(v):
    if v is None: return None
    v = str(v).strip().replace(' ', '')
    if not v: return None
    if ',' in v and '.' in v: v = v.replace('.', '').replace(',', '.')
    elif ',' in v: v = v.replace(',', '.')
    try: return float(v)
    except ValueError: return None

def ler(caminho):
    bruto = open(caminho, 'rb').read()
    for enc in ('utf-8-sig', 'latin-1'):
        try: txt = bruto.decode(enc); break
        except UnicodeDecodeError: continue
    sep = ';' if txt.splitlines()[0].count(';') > txt.splitlines()[0].count(',') else ','
    return list(csv.DictReader(io.StringIO(txt), delimiter=sep))

def col(linha, *nomes):
    m = {k.strip().lower(): v for k, v in linha.items() if k}
    for n in nomes:
        for k, v in m.items():
            if re.fullmatch(n, k): return v
    return None

def main(arqs):
    saida, vistos = [], set()
    for a in arqs:
        for l in ler(a):
            sit = (col(l, r'situa[cç][aã]o') or '').lower()
            if re.search(r'inativ|desativ|removid|retirad', sit): continue
            lat, lon = num(col(l, 'latitude', 'lat')), num(col(l, 'longitude', 'lon', 'lng'))
            if lat is None or lon is None or not (-34 < lat < 6 and -75 < lon < -28): continue
            vl = num(col(l, 'velocidade_leve', 'velocidade', 'vel', r'velocidade.*leve'))
            vp = num(col(l, 'velocidade_pesado', r'velocidade.*pesad'))
            rod = (col(l, 'rodovia', 'br') or '').strip()
            if rod and re.fullmatch(r'\d+', rod): rod = 'BR-' + rod.zfill(3)
            fonte = (col(l, 'concessionaria', r'[oó]rg[aã]o', 'fonte') or 'lista oficial').strip()
            km = num(col(l, 'km_m', 'km'))
            sen = (col(l, 'sentido') or '').strip().lower()
            sen = 'C' if sen.startswith('cresc') else 'D' if sen.startswith('decresc') else ''
            tp = 'R' if re.search(r'redutor|lombada', (col(l, 'tipo_de_radar', 'tipo') or ''), re.I) else 'C'
            k = (round(lat, 4), round(lon, 4), sen)
            if k in vistos: continue
            vistos.add(k)
            saida.append([round(lat, 5), round(lon, 5), int(vl) if vl else None, int(vp) if vp else None, rod, fonte, round(km, 3) if km is not None else None, sen, tp])
    os.makedirs('dados', exist_ok=True)
    json.dump({'gerado': __import__('datetime').date.today().isoformat(), 'radares': saida}, open('dados/radares.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(saida), 'radares gravados em dados/radares.json')

if __name__ == '__main__':
    if len(sys.argv) < 2: print(__doc__); sys.exit(1)
    main(sys.argv[1:])
