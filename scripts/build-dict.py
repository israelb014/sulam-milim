#!/usr/bin/env python3
"""
Builds the bundled dictionaries (run once; outputs are committed under public/dict/).

Hebrew
  valid  : every inflected form in Hspell (hebrew.wgz, AGPL word data, apt package `hspell`) of 3-5 letters,
           without niqqud, final letters folded (ך→כ ם→מ ן→נ ף→פ ץ→צ).
  puzzle : words that are common (FrequencyWords he_50k, OpenSubtitles 2018, CC-BY-SA-4.0) AND have a clean
           Hspell analysis as the word itself (noun / adjective without possessive suffix, or a basic verb form),
           never a proper noun (Hspell "פרטי"), minus a blocklist of offensive / slang words.
  common : the ONLY words hints, the shown shortest solution and the minimum for stars may use. Frequent words whose
           own Hspell analysis is a plain everyday form (noun / adjective not in construct state and without a possessive
           suffix, a verb in past / present / future, or a function word), never a prefixed form ("לדם") or a name,
           minus scripts/dict/rare-he.txt (archaic, biblical, names Hspell doesn't mark, crude words) – reviewed by hand.
           Every other Hspell form is still accepted as the player's own guess.
English (sources: scripts/fetch-en-sources.sh)
  valid  : ENABLE word list (public domain) 3-5 letters, minus the profanity blocklist scripts/dict/profanity-en.txt
           (LDNOOBW, CC-BY-4.0) and scripts/dict/blocklist-en.txt. Any of these is a legal move.
  common : the most frequent ENABLE words (FrequencyWords en_50k) minus both blocklists minus scripts/dict/rare-en.txt
           (names, abbreviations, subtitle slang, odd forms, archaic and crude words – reviewed by hand).
           Hints, the shown shortest solution and the minimum for stars use only these.
  puzzle : start / target words: the first 10,000 words of google-10000-english ∩ ENABLE ∩ common, in that list's order.

usage: python3 scripts/build-dict.py <src-dir with he_50k.txt en_50k.txt enable1.txt google-10000-english.txt> <out-dir>
"""
import gzip, json, re, subprocess, sys, os

SRC, OUT = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
FOLD = str.maketrans('ךםןףץ', 'כמנפצ')
HEB = re.compile('^[א-ת]+$')

def wunzip(path):
    data = gzip.open(path).read().decode('iso-8859-8')
    out, word, num = [], '', ''
    for ch in data:
        if ch.isdigit(): num += ch; continue
        if num:
            out.append(word); n = int(num); word = word[:len(word) - n] if n else word; num = ''
        word += ch
    if word: out.append(word)
    return out

def blocklist(name):
    p = os.path.join(HERE, 'dict', name)
    return set(l.strip() for l in open(p, encoding='utf-8') if l.strip() and not l.startswith('#'))

# ---------------- Hebrew ----------------
forms = [w for w in wunzip('/usr/share/hspell/hebrew.wgz') if HEB.match(w) and 3 <= len(w) <= 5]
valid_he = sorted(set(w.translate(FOLD) for w in forms))
spelled = {}  # folded -> original spelling (for hspell analysis)
for w in forms: spelled.setdefault(w.translate(FOLD), w)

freq_he = []
seen = set()
for line in open(os.path.join(SRC, 'he_50k.txt'), encoding='utf-8'):
    w = line.split()[0]
    if HEB.match(w) and 3 <= len(w) <= 5:
        f = w.translate(FOLD)
        if f in spelled and f not in seen: seen.add(f); freq_he.append(f)

def analyse(words):
    """hspell -l: analyses of each word itself (not prefix combinations)."""
    text = '\n'.join(spelled[w] for w in words) + '\n'
    p = subprocess.run(['hspell', '-l'], input=text.encode('iso-8859-8'), capture_output=True)
    res, cur, own = {}, None, False
    for line in p.stdout.decode('iso-8859-8').splitlines():
        if line.startswith('מילה חוקית: '):
            cur = line.split(': ', 1)[1].strip().translate(FOLD); own = True; res.setdefault(cur, [])
        elif line.startswith('צירוף חוקי') or line.startswith('מילה שגויה'):
            own = False
        elif line.startswith('\t') and own and cur:
            res[cur].append(line.strip())
    return res

def clean(analyses):
    if any('פרטי' in a for a in analyses): return False
    for a in analyses:
        m = re.match(r'^[^(]+\((.*)\)$', a)
        if not m: continue
        f = m.group(1).split(',')
        pos = f[0]
        if 'כינוי' in a: continue
        if pos in ('ע', 'ת') and 'סמיכות' not in f: return True
        if pos == 'פ' and ('עבר' in f and '3' in f and 'יחיד' in f and 'ז' in f): return True
        if pos == 'פ' and 'הווה' in f and 'סמיכות' not in f: return True
    return False

def words_file(name):
    p = os.path.join(HERE, 'dict', name)
    return set(w.translate(FOLD) for l in open(p, encoding='utf-8') if not l.startswith('#') for w in l.split())

block_he = set(w.translate(FOLD) for w in blocklist('blocklist-he.txt'))
rare_he = words_file('rare-he.txt')
an = analyse(freq_he)
puzzle_he = [w for w in freq_he if clean(an.get(w, [])) and w not in block_he and w not in rare_he]

def kind(analyses):
    """plain = an everyday form of the word itself; semi = construct state / imperative only; reject = otherwise."""
    best = 'reject'
    for a in analyses:
        m = re.match(r'^[^(]+\((.*)\)$', a)
        if not m: continue
        f = m.group(1).split(',')
        if 'פרטי' in f or any(x.startswith('כינוי') for x in f): continue
        pos = f[0]
        if pos == 'x': return 'plain'
        if pos in ('ע', 'ת') and 'סמיכות' not in f: return 'plain'
        if pos == 'פ' and 'סמיכות' not in f and ('עבר' in f or 'הווה' in f or 'עתיד' in f): return 'plain'
        best = 'semi'
    return best

# words Hspell also knows as a name, but that are everyday words first
NAME_OK = set('''שלומ שלי שני מתי אלי נתנ קפה עשו צדק נפל שבט פרס דוב ברק גיא פרו אספ הבל חלמ קפא עוז חבש הדר קטר אדמ
שומר אדומ פרטי שמות שירה חווה ציונ זוהר למדה מנחמ אוהד יונה יבנה דרור תמנע עודד הילה
דברימ תקווה פרטית תהילה מלכימ יסמינ איילה'''.split())
COMMON_CAP = {3: 1150, 4: 4500, 5: 5500}   # frequency rank (per length) of the last word that can still be "common"
SEMI_CAP = {3: 300, 4: 0, 5: 0}            # construct-state / imperative only: just the very frequent (מדי, כדי, תני)

def common_he(n):
    out = []
    for i, w in enumerate(x for x in freq_he if len(x) == n):
        a = an.get(w, [])
        if w in block_he or w in rare_he: continue
        if any('פרטי' in x for x in a) and w not in NAME_OK: continue
        k = kind(a)
        if (k == 'plain' and i < COMMON_CAP[n]) or (k == 'semi' and i < SEMI_CAP[n]): out.append(w)
    return out

# ---------------- English ----------------
profanity_en = set(w.lower() for w in blocklist('profanity-en.txt') if re.match('^[a-zA-Z]+$', w))
block_en = blocklist('blocklist-en.txt') | profanity_en
enable = set(l.strip() for l in open(os.path.join(SRC, 'enable1.txt')) if re.match('^[a-z]{3,5}$', l.strip()))
enable -= block_en  # offensive words are not even legal moves
valid_en = sorted(enable)
freq_en, seen = [], set()
for line in open(os.path.join(SRC, 'en_50k.txt'), encoding='utf-8'):
    w = line.split()[0].lower()
    if w in enable and w not in seen: seen.add(w); freq_en.append(w)
rare_en = words_file('rare-en.txt')
COMMON_CAP_EN = {3: 900, 4: 2900, 5: 4200}  # frequency rank (per length) of the last word that can still be "common"
def common_en(n):
    ws = [w for w in freq_en if len(w) == n][:COMMON_CAP_EN[n]]
    return [w for w in ws if w not in block_en and w not in rare_en]
google_en = [l.strip().lower() for l in open(os.path.join(SRC, 'google-10000-english.txt'), encoding='utf-8')][:10000]
_common_all = set(common_en(3)) | set(common_en(4)) | set(common_en(5))
puzzle_en = list(dict.fromkeys(w for w in google_en if w in enable and w in _common_all))

# ---------------- write ----------------
LIMIT = {3: 900, 4: 2200, 5: 2600}       # most frequent clean words per length (Hebrew)
LIMIT_EN = {3: 10000, 4: 10000, 5: 10000}  # all of google-10000 ∩ common
os.makedirs(OUT, exist_ok=True)
stats = {}
for lang, valid, puzzle, lim in (('he', valid_he, puzzle_he, LIMIT), ('en', valid_en, puzzle_en, LIMIT_EN)):
    for n in (3, 4, 5):
        v = [w for w in valid if len(w) == n]
        p = [w for w in puzzle if len(w) == n][:lim[n]]
        vs = set(v)
        assert all(w in vs for w in p)
        # capped so that solutions don't run through rare words or names seen in subtitles
        fam = common_he(n) if lang == 'he' else common_en(n)
        fs = set(fam)
        p = [w for w in p if w in fs]   # a puzzle's start / target is always a common word
        # file: line 1 = puzzle words (frequency order), line 2 = all valid words (sorted),
        #       line 3 = common words (the only words hints / shortest solutions / the minimum for stars use)
        with open(os.path.join(OUT, f'{lang}-{n}.txt'), 'w', encoding='utf-8') as fh:
            fh.write(' '.join(p) + '\n' + ' '.join(v) + '\n' + ' '.join(fam) + '\n')
        stats[f'{lang}-{n}'] = {'valid': len(v), 'puzzle': len(p), 'common': len(fam)}
print(json.dumps(stats, ensure_ascii=False))
