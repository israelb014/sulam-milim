#!/usr/bin/env python3
"""Decode Hspell's hebrew.wgz (prefix-compressed word list, ISO-8859-8) to UTF-8 words, one per line."""
import gzip, sys
data = gzip.open(sys.argv[1]).read().decode('iso-8859-8')
out, word, num = [], '', ''
for ch in data:
    if ch.isdigit():
        num += ch
        continue
    if num:
        out.append(word); word = word[:len(word) - int(num)] if int(num) else word; num = ''
    word += ch
if word: out.append(word)
sys.stdout.write('\n'.join(out) + '\n')
