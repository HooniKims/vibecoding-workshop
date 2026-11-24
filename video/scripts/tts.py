#!/usr/bin/env python3
"""video/segments.json 의 tts 문장을 일레븐랩스로 읽혀 video/audio/<id>.mp3 와 video/timing.json 을 만든다.
키와 목소리는 .env(ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID). 문장이 바뀐 토막만 다시 만든다.
실행: python3 video/scripts/tts.py [--only a1,b3] [--force]"""
import base64, hashlib, json, os, subprocess, sys, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
env = dict(l.strip().split('=', 1) for l in open(f'{ROOT}/.env') if '=' in l and not l.startswith('#'))
MODEL = 'eleven_multilingual_v2'
SETTINGS = {'stability': 0.7, 'similarity_boost': 0.85, 'speed': 0.95}   # 사용자가 고른 B
segs = json.load(open(f'{ROOT}/video/segments.json'))
tpath = f'{ROOT}/video/timing.json'
timing = json.load(open(tpath)) if os.path.exists(tpath) else {}
only = None; force = '--force' in sys.argv
if '--only' in sys.argv: only = set(sys.argv[sys.argv.index('--only') + 1].split(','))
os.makedirs(f'{ROOT}/video/audio', exist_ok=True)
used = 0
for i, s in enumerate(segs):
    sid = s['id']
    if only and sid not in only: continue
    key = hashlib.sha1((MODEL + json.dumps(SETTINGS, sort_keys=True) + s['tts']).encode()).hexdigest()[:12]
    out = f'video/audio/{sid}.mp3'
    if not force and timing.get(sid, {}).get('key') == key and os.path.exists(f'{ROOT}/{out}'): continue
    body = {'text': s['tts'], 'model_id': MODEL, 'voice_settings': SETTINGS, 'language_code': 'ko'}
    if i > 0: body['previous_text'] = segs[i - 1]['tts'][-300:]
    if i + 1 < len(segs): body['next_text'] = segs[i + 1]['tts'][:300]
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{env['ELEVENLABS_VOICE_ID']}/with-timestamps?output_format=mp3_44100_128",
        data=json.dumps(body).encode(), headers={'xi-api-key': env['ELEVENLABS_API_KEY'], 'Content-Type': 'application/json'})
    try:
        r = json.load(urllib.request.urlopen(req, timeout=180))
    except urllib.error.HTTPError as e:
        print(sid, 'HTTP', e.code, e.read().decode()[:300]); sys.exit(1)
    open(f'{ROOT}/{out}', 'wb').write(base64.b64decode(r['audio_base64']))
    al = r.get('alignment') or {}
    words, cur = [], None
    for ch, a, b in zip(al.get('characters', []), al.get('character_start_times_seconds', []), al.get('character_end_times_seconds', [])):
        if ch.isspace():
            if cur: words.append(cur); cur = None
        elif cur is None: cur = {'text': ch, 'start': a, 'end': b}
        else: cur['text'] += ch; cur['end'] = b
    if cur: words.append(cur)
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{ROOT}/{out}']).decode())
    timing[sid] = {'audio': out, 'duration': round(dur, 3), 'words': words, 'key': key}
    used += len(s['tts'])
    json.dump(timing, open(tpath, 'w'), ensure_ascii=False, indent=1)
    print(sid, f'{dur:.1f}s', len(words), 'words')
print('새로 만든 글자 수', used, '| 전체 음성', round(sum(timing[s['id']]['duration'] for s in segs if s['id'] in timing), 1), '초')
