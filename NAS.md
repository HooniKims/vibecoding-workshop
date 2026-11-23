# NAS에서 연수 사이트 열기

이 사이트는 Node 서버 하나에서 강의 슬라이드, 실습 채팅, 강사 대시보드, 그리고 선생님들이 배포한 앱(`/<강의 주소>/<앱 주소>/`)을 함께 제공합니다. 운영 주소는 `https://vibecoding.alluser.kr`입니다. 기존 프로젝트에서 쓰는 Synology Container Manager와 Nginx Proxy Manager를 기준으로 설명합니다.

## 처음 올릴 때

1. NAS에 연수 전용 프로젝트 폴더를 만듭니다. `Dockerfile`, `.dockerignore`, `compose.yaml`, `package.json`, `server.mjs`, `.env.example`, `server/`, `public/`를 복사합니다.
2. NAS의 프로젝트 폴더에서 `.env.example`을 `.env`로 복사합니다. `HOST_PASSWORD`에 강사 비밀번호를, `UPSTAGE_API_KEY`에 API 키를 입력합니다. 실제 Solar Pro 4로 실습할 때는 `PRACTICE_MODE=0`으로 둡니다. 배포 앱 주소와 QR이 바깥 주소로 만들어지도록 `PUBLIC_URL=https://vibecoding.alluser.kr`을 넣습니다.
3. 호스트 포트는 열지 않습니다. 연수 사이트 컨테이너(`vibecoding`)는 Nginx Proxy Manager(`npm-app`)와 같은 Docker 네트워크 `npm_default`에 붙습니다(`compose.yaml`). 로컬 `.env`에서 운영용 `.env`와 배포 묶음을 만들 때는 `scripts/build-nas-bundle.sh`를 실행하고, `_deploy/vibecoding.zip`을 NAS의 `/volume1/docker/vibecoding`에 풀어 둡니다.
4. Container Manager에서 이 폴더와 `compose.yaml`로 프로젝트를 만들고 빌드·시작합니다. SSH에서는 아래 명령을 사용합니다.

```sh
docker compose up -d --build
docker compose ps
```

5. NPM에 프록시 호스트 `vibecoding.alluser.kr`을 추가합니다. 전달 대상은 `http://vibecoding:3210`입니다. 앞단은 Cloudflare이므로 SSL은 기존 `*.alluser.kr` 와일드카드 인증서를 고르고 Force SSL과 HTTP/2를 켭니다(`sudoai.alluser.kr`과 같은 방식). Websockets와 Block Common Exploits를 켭니다. Advanced에는 `proxy_read_timeout 300s; proxy_buffering off; client_max_body_size 2m;`를 넣습니다. 서버는 호스트 이름의 루트 경로에서 동작하고, 배포 앱 주소는 `PUBLIC_URL`로 만듭니다.
6. 참가자가 접속할 HTTPS 주소의 `/host`에서 강사 비밀번호로 로그인하고, 참가자 기기로 QR을 읽습니다. QR은 강사 창에서 연 주소를 그대로 사용합니다. 강사가 다음 장으로 넘기면 참가자 화면도 따라오는지, ‘내 실습’에서 채팅으로 앱을 한 번 만들고 고칠 수 있는지 확인합니다.

## 다음 수업을 준비할 때

> Container Manager의 ‘빌드’는 같은 이름의 이미지가 이미 있으면 새로 만들지 않고 컨테이너만 다시 만든다. 그래서 `scripts/build-nas-bundle.sh`가 묶음 안 `compose.yaml`의 이미지 이름에 커밋 번호를 붙인다(예: `vibecoding-workshop:f836a19`). 묶음을 풀어 덮어쓴 뒤 프로젝트를 **중지 → 작업 → 빌드** 순서로 누르고, 빌드 터미널에 `Successfully tagged vibecoding-workshop:<커밋 번호>`가 나오는지 확인한다. 실행 중에는 ‘빌드’가 비활성이다.

슬라이드나 코드를 바꾸면 같은 프로젝트 폴더에 파일을 갱신하고 `docker compose up -d --build`를 실행합니다. 참가자·세션·버전 기록은 `workshop-data` 볼륨의 SQLite에 보관됩니다. 업데이트 때는 같은 Compose 프로젝트 이름과 볼륨을 사용합니다. 데이터를 백업할 때는 서비스를 잠시 중지한 상태에서 이 볼륨 전체를 복사합니다.

## 강의마다 할 일

1. `/host`에 로그인해 `수업 메뉴`에서 강의 주소(예: `hallym-1127`)를 저장합니다. 지난 강의 방은 그대로 두고 `새 수업 만들기`로 새 방을 엽니다.
2. 연수가 끝나면 `참가자 현황` → `강의 배포 목록`에서 그 강의의 앱을 확인합니다. 실명이 들어갔거나 내려야 할 앱은 `숨기기`나 `삭제`를 누릅니다. 강의 주소가 다르므로 다른 강의의 앱과 섞이지 않습니다.
