#!/bin/zsh
# NAS 배포 묶음 만들기: _deploy/vibecoding/ 와 _deploy/vibecoding.zip (둘 다 저장소에 올리지 않는다)
# 사용: scripts/build-nas-bundle.sh   (같은 폴더의 .env에서 키·비밀번호를 읽는다)
set -e
cd "$(dirname "$0")/.."
[ -f .env ] || { echo ".env가 없습니다. HOST_PASSWORD와 UPSTAGE_API_KEY를 넣은 .env를 먼저 만드세요."; exit 1; }
OUT=_deploy/vibecoding
rm -rf "$OUT" _deploy/vibecoding.zip
mkdir -p "$OUT"
cp -R Dockerfile .dockerignore compose.yaml package.json server.mjs server public "$OUT"/
rm -rf "$OUT/public/art/_temp" "$OUT/public/stage-kit-demo.html"
# Container Manager의 '빌드'는 같은 이름의 이미지가 있으면 새로 만들지 않는다. 배포마다 커밋 번호를 꼬리표로 붙인다.
TAG=$(git rev-parse --short HEAD)$(git diff --quiet HEAD -- public server || echo "-dirty")
sed -i '' "s/^    image: vibecoding-workshop$/    image: vibecoding-workshop:$TAG/" "$OUT/compose.yaml"
echo "이미지 꼬리표: vibecoding-workshop:$TAG"
# 운영용 .env: 로컬 .env의 키·비밀번호를 그대로 쓰고 운영 값만 덮어쓴다(값은 출력하지 않는다).
python3 - "$OUT/.env" <<'PY'
import os, sys
keep = {}
for line in open('.env'):
    line = line.rstrip('\n')
    if not line or line.lstrip().startswith('#') or '=' not in line: continue
    k, v = line.split('=', 1); keep[k.strip()] = v
# 서버가 읽는 설정만 넣는다(영상 제작용 ELEVENLABS_* 같은 다른 키는 운영 서버에 두지 않는다).
SERVER_KEYS = {'HOST_PASSWORD', 'UPSTAGE_API_KEY', 'UPSTAGE_BASE_URL', 'UPSTAGE_MODEL', 'UPSTAGE_SOLAR_MODEL',
               'UPSTAGE_MAX_TOKENS', 'UPSTAGE_TIMEOUT_MS', 'UPSTAGE_RETRY_BASE_MS', 'UPSTAGE_QUEUE_LIMIT', 'GENERATE_WAIT_MS'}
keep = {k: v for k, v in keep.items() if k in SERVER_KEYS}
keep.update({
  'PRACTICE_MODE': '0',
  'PUBLIC_URL': 'https://vibecoding.alluser.kr',
  'COOKIE_SECURE': '1',
  'TRUST_PROXY': '1',
  'UPSTAGE_CONCURRENCY': '15',
})
with open(sys.argv[1], 'w') as f:
    f.write('# vibecoding.alluser.kr 운영 설정 (자동 생성: scripts/build-nas-bundle.sh)\n')
    for k, v in keep.items(): f.write(f'{k}={v}\n')
os.chmod(sys.argv[1], 0o600)
print('운영 .env 항목:', ', '.join(keep))
PY
(cd _deploy && zip -qr vibecoding.zip vibecoding -x '*.DS_Store')
du -sh "$OUT" _deploy/vibecoding.zip
