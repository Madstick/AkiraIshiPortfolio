"""The pieces a work page's viewer steps through (the arrows and the Random button under the picture, live.js).

Writes data/pools/<slug>.json: {"label", "heavy", "items": [{"name", "href", "live" | "img"}]}.
  live: a page that runs the piece (an inscription on Bitcoin, an Art Blocks generator)
  img:  a picture of it
The Ossuary's pool is not written here: the page reads ossuary/minted.js itself, so it always has every piece collected.

Sources: _build/pools_src.json (the Ordinals galleries and children, and the objkt tokens), the Jardin Algorithmique
gallery page (its 200 pictures) and the Googly Rocks pictures. Run after changing one of them:
    python _build/build_pools.py
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = json.load(open(os.path.join(ROOT, '_build', 'pools_src.json'), encoding='utf8'))
OUT = os.path.join(ROOT, 'data', 'pools')
ORD = 'https://ordinals.com'
AODACH = 'https://generator.artblocks.io/42161/0x47a91457a3a1f700097199fd63c039c4784384ab/%d'
OBJKT_ASSET = 'https://assets.objkt.media/file/assets-003/'


def ipfs(uri):
    """objkt's copy of an IPFS picture."""
    return OBJKT_ASSET + uri[len('ipfs://'):] + '/artifact'


def ordinals(ids, label):
    n = len(ids)
    return [dict(name='%s · %d of %d' % (label, i + 1, n), href='%s/inscription/%s' % (ORD, x), live='%s/content/%s' % (ORD, x))
            for i, x in enumerate(ids)]


def curated():
    """The hand-picked outputs (Tezos Curated Works), as pictures: also what What's the point. shows."""
    return [dict(name=t['name'], href='https://objkt.com/tokens/KT1TsR4XFGnNbBVRMotagBA9PoV1uRXtWC1o/' + t['id'], img=ipfs(t['display']))
            for t in SRC['tezos-curated-works']]


def jardin():
    page = open(os.path.join(ROOT, 'Jardin-Algorithmique.html'), encoding='utf8').read()
    names = re.findall(r"'([^']*)'", re.search(r'const images = \[(.*?)\];', page, re.S).group(1))
    out = []
    for nm in names:
        if not os.path.exists(os.path.join(ROOT, 'images', 'JardinAlgo', nm + '.webp')):
            continue
        shown = nm if not nm.startswith('0x') else 'Jardin Algorithmique · ' + nm[:10] + '…'
        out.append(dict(name=shown, href='/Jardin-Algorithmique', img='/images/JardinAlgo/' + nm + '.webp'))
    return out


def googly():
    rocks = sorted((f for f in os.listdir(os.path.join(ROOT, 'googly', 'img')) if re.match(r'rock-\d+\.webp$', f)),
                   key=lambda f: int(re.search(r'\d+', f).group()))
    return [dict(name='Googly Rocks', href='/GooglyRocks', img='/googly/img/' + f) for f in rocks]


POOLS = {
    'four-seasons': ('Four Seasons', True, ordinals(SRC['four-seasons'], 'Four Seasons')),
    'technosignatures': ('Technosignatures', True, ordinals(SRC['technosignatures'], 'Technosignatures')),
    'aodach': ('Aodach', False, [dict(name='Aodach #%d' % i, href=AODACH % (92000000 + i), live=AODACH % (92000000 + i)) for i in range(69)]),
    'jardin-algorithmique': ('Jardin Algorithmique', False, jardin()),
    'whats-the-point': ("What's the point.", False, curated()),
    'tezos-curated-works': ('Tezos Curated Works', False, curated()),
    'googly-rocks': ('Googly Rocks', False, googly()),
}


def main():
    os.makedirs(OUT, exist_ok=True)
    for slug, (label, heavy, items) in POOLS.items():
        with open(os.path.join(OUT, slug + '.json'), 'w', encoding='utf8') as f:
            json.dump(dict(label=label, heavy=heavy, items=items), f, ensure_ascii=False, separators=(',', ':'))
        print('%-22s %3d pieces' % (slug, len(items)))


if __name__ == '__main__':
    main()
