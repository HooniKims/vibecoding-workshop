#!/usr/bin/env python3
"""만든 음성을 일레븐랩스 받아쓰기(scribe_v1)로 다시 적어 원고(tts)와 견준다. 일치율이 낮은 토막만 보여 준다.
실행: python3 video/scripts/stt-check.py [--only a1,b2]"""
import json, os, sys, uuid, urllib.request, difflib, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
env = dict(l.strip().split('=', 1) for l in open(f'{ROOT}/.env') if '=' in l and not l.startswith('#'))
segs = json.load(open(f'{ROOT}/video/segments.json'))
only = set(sys.argv[sys.argv.index('--only') + 1].split(',')) if '--only' in sys.argv else None
norm = lambda t: re.sub(r'[^0-9가-힣a-zA-Z]', '', t)
out = {}
for s in segs:
    if only and s['id'] not in only: continue
    audio = open(f"{ROOT}/video/audio/{s['id']}.mp3", 'rb').read()
    b = uuid.uuid4().hex
    body = (f'--{b}\r\nContent-Disposition: form-data; name="model_id"\r\n\r\nscribe_v1\r\n'
            f'--{b}\r\nContent-Disposition: form-data; name="language_code"\r\n\r\nko\r\n'
            f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="a.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n').encode() + audio + f'\r\n--{b}--\r\n'.encode()
    req = urllib.request.Request('https://api.elevenlabs.io/v1/speech-to-text', data=body,
        headers={'xi-api-key': env['ELEVENLABS_API_KEY'], 'Content-Type': f'multipart/form-data; boundary={b}'})
    text = json.load(urllib.request.urlopen(req, timeout=120)).get('text', '')
    ratio = difflib.SequenceMatcher(None, norm(s['tts']), norm(text)).ratio()
    out[s['id']] = {'ratio': round(ratio, 3), 'heard': text}
    print(s['id'], f'{ratio:.3f}', '' if ratio > 0.93 else '| 들린 말: ' + text)
json.dump(out, open(f'{ROOT}/video/stt-check.json', 'w'), ensure_ascii=False, indent=1)
