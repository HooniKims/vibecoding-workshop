# 바이브코딩 교사 연수 삽화

Codex 내장 imagegen으로 투명 PNG 스프라이트 시트 한 장을 만들고, 네 장면을 잘라 투명 WebP로 저장했다.

| 원화 위치 | 파일 |
| --- | --- |
| 왼쪽 위 | `workshop-student.webp` |
| 오른쪽 위 | `workshop-blocks.webp` |
| 왼쪽 아래 | `workshop-colleagues.webp` |
| 오른쪽 아래 | `workshop-toolkit.webp` |

## 생성 프롬프트

> Create one transparent PNG production sprite sheet for a Korean teacher workshop about making small classroom tools with vibe coding. Use case scientific-educational, editorial classroom illustrations. Exactly FOUR separate fully isolated object groups, centered in strict 2 by 2 grid, each entire group including its shadow within central 75% of its respective quadrant. Big transparent gutters, no panels, no lines between cells, no shared ground, no cropping, genuinely transparent alpha. Top left: Korean middle-school student in navy pullover sitting at desk with open book, surprised thoughtfully by an empty teal question bubble above desk. Top right: three green and blue voxel platforms with tiny cute original block explorer and a single amber coin, no game branding. Bottom left: two Korean adult teachers in collaborative review, pointing at one small laptop on desk. Bottom right: compact pale blue laptop, golden pencil and two teal paper note cards, a tidy classroom toolkit still life. Editorial gouache and lightly textured clean bold shapes, color palette teal, indigo, ochre, ivory. Suitable for adult teacher training. No lettering, numbers, watermarks, or border. Keep even margins around isolated objects in each quadrant.

## 배경판

Codex 내장 imagegen으로 아래 배경판 시트 한 장을 생성했다. 중앙과 외곽의 경계를 4px씩 덜어 내고 각 구획을 760×504 WebP로 저장했다.

| 원화 위치 | 파일 |
| --- | --- |
| 왼쪽 위 · 빈 교실 | `workshop-plate-student.webp` |
| 오른쪽 위 · 블록 풍경 | `workshop-plate-blocks.webp` |
| 왼쪽 아래 · 빈 교무실 | `workshop-plate-colleagues.webp` |
| 오른쪽 아래 · 작업 공간 | `workshop-plate-toolkit.webp` |

### 배경판 생성 프롬프트

> Create one opaque landscape 1536x1024 production contact sheet of exactly four empty spatial backdrop plates in a precise 2 by 2 arrangement. Equal quadrants with hard seams exactly at center vertically and horizontally; no gutters, no frames, no labels. Each quadrant is an independent wide 3:2 editorial gouache image to be cropped into a background for Korean teacher workshop slides. Keep each quadrant's left 45 percent mostly paper-light with a gentle unbroken wash. Use spatial detail and contrast on the right, especially lower right. Top left: an empty warm ivory classroom at daylight with very soft tall window glow on the right, pale sage wall, light oak floor receding in perspective; architectural shell only. Top right: an empty hazy voxel landscape using faint stepped low-poly terrain way in the distance on the right, mint and ochre earth in the far lower right, cool pale blue sky; keep near field open. Bottom left: an empty staff room atmosphere, pale neutral walls, window light through warm vertical mullions only on the right, a subdued ochre wood floor. Bottom right: a quiet empty classroom workspace, broad ivory wall and pale blue-gray horizontal work surface, gauzy daylight and soft sunlight streaks from the right. Soft editorial gouache and matte paper grain, muted teal, ivory, desaturated indigo and pale ochre. Broad open space for existing foreground cutouts and text. Only space, light, walls, horizon and floor. No people, characters, desks, chairs, laptops, books, coins, speech bubbles, signage, logos, text, focal objects or strong lines on the left. No bleed across the center seams. Use light values throughout so a feather mask can blend with an off-white slide canvas.

기존 투명 WebP는 그대로 불러온다. CSS 클립으로 말풍선, 코인, 강조선, 연필을 앞그림에서 분리해 각각 움직인다.

## 무대 입장 리허설

학교에이전트 강의의 7장 캡처와 표지 원화를 비교해 크림색 종이 바탕, 청록색 클레이 소품, 따뜻한 빛과 페더 합성을 적용했다. 세 원화를 Codex 내장 imagegen에서 각각 생성한 뒤 WebP로 저장했다. 특정 학교의 교실이나 무대, 입장 절차를 재현한 그림은 아니다.

| 레이어 | 파일 | 크기와 비율 | 배치 |
| --- | --- | --- | --- |
| 배경 | `workshop-plate-stage.webp` | 1600 × 900, 16:9 | 전체 스테이지에 먼저 깐다. 왼쪽 절반은 제목과 발문 영역으로 남긴다. 대기선은 원화 기준 x 76–89%, y 76–80%에 있다. |
| 학생 | `workshop-stage.webp` | 340 × 960, 17:48, 투명 | 무대 오른쪽에 신발이 대기선과 같은 높이로 오게 배치한다. 기다리는 동안 발을 고정하고 몸만 작게 움직인다. |
| 큐 조명 | `workshop-stage-cue.webp` | 332 × 372, 83:93, 투명 | 학생의 시선 앞쪽에 독립 배치한다. 가상의 입장 신호를 시각화하며, 신호 전에는 낮은 밝기, 신호가 있는 단계에서는 점등으로 표현할 수 있다. |

### 무대 원화 생성 프롬프트

**배경판**

> Use case: illustration-story. Make ONE broad landscape background plate for a fictional high-school stage entrance rehearsal in a Korean teacher workshop. Composition for a 16:9 slide, approximately 1536 by 1024 landscape artwork. The LEFT HALF stays very light warm cream matte paper, close to #f5efe2 from far left through center, open negative space for overlaid slide title and question, no objects or hard lines there. In the RIGHT HALF show only an empty stage wing viewed at performer eye level, deep muted teal-black blackout curtain with vertical folded fabric on the far right, a subtly visible light oak stage floor in the lower right, one short unlettered yellow tape waiting line visible on that floor, and a warm soft amber theatrical light spilling outward from off-screen right. Hint at a clear passage from wing onto stage. Keep the middle-right floor open for a separately composited full-body performer. Feather the stage atmosphere gradually into the cream paper, especially at the left and lower edges, with a warm cream haze. Handcrafted miniature stage set, tactile clay, pressed paper grain and matte wood. Teal #155c59, deep evergreen, pale cream, honey amber. Quiet school rehearsal mood, natural materials and soft bounce light. No people, chairs, props, equipment silhouettes, lamp fixtures, lettering, signage, school name, logo, border or watermarks.

**학생 연기자**

> Use case: illustration-story. Production foreground cutout for a fictional Korean high-school theatre rehearsal teacher workshop. ONE Korean teenage student performer, an ordinary high school student about 16–18, full body with both sneakers visible, turned three-quarter toward the right, waiting attentively and calmly for an off-screen stage manager's entrance cue. Weight on back foot, one knee relaxed, arms naturally resting, eyes looking to the right. Simple deep teal rehearsal overshirt, cream tee, dark charcoal loose rehearsal trousers, worn cream sneakers. Contemporary everyday neutral attire, minimal styling. Modest facial proportions and expression; a tactile handcrafted miniature clay-and-paper stop-motion character with matte paper-grain paint, warm amber light from upper right, muted teal and cream with subtle warm ochre accents, natural adolescent proportions. Editorial classroom illustration, quiet and candid, no glamour, fashion posing, advertising, or photorealism. Portrait framing with broad clear margins, isolated on genuinely transparent alpha across the whole canvas except the performer. No drawn floor, curtain, fake solid background, cue, hand prop, microphone, lettering, school insignia, text, logo or watermark.

**큐 조명**

> Use case: illustration-story. A single isolated small theatrical wing cue lamp, an optional visual metaphor for the stage manager giving permission to enter in a fictional rehearsal. True transparent background. Center one front-facing compact warm amber pilot light, circular translucent honey-yellow lens inside a dark muted teal shallow round hood and a tiny mounting bracket, like a handmade stage model prop. Tactile matte clay and layers of pressed paper, soft hand-worked edges, cream reflected highlight, restrained amber glow contained close to the lamp. Readable at a small size. Square framing with wide empty transparent margins, full lamp and short bracket within frame, no stand, cables, context, gradient backdrop, extra lamp, rays that stretch to the edges, writing, numbers, icon labels, school insignia, branding, or watermarks.

## 수업 끝나기 3분 전

학교에이전트 강의의 7장 캡처와 `foundation-relay.webp`를 참고했다. `foundation-relay.webp`를 재질·채색 참고 이미지로 첨부해 내장 imagegen에서 세 레이어를 각각 생성했다.

| 레이어 | 파일 | 크기와 비율 |
| --- | --- | --- |
| 교실 배경 | `workshop-plate-classroom.webp` | 1600 × 900, 16:9. 왼쪽과 아래에 크림색 페더를 적용한 원화 |
| 학생 두 명·노트·책상 | `workshop-classroom.webp` | 1040 × 840, 26:21, 투명. 좌우 여백을 좁게 잘라 한 그룹으로 배치 |
| 교실 시계 | `workshop-classroom-clock.webp` | 400 × 400, 1:1, 투명. 벽 위에 독립 배치할 소품 |

**교실 배경**

> Use case: illustration-story. Create ONE 16:9 background plate for compositing into a Korean secondary school teacher-training motion slide. The supplied picture is a STYLE REFERENCE only for warm cream paper, recognizable tactile hand-cut paper and matte clay grain, simple dimensional objects, honey oak, diffuse soft warm lighting, and muted deep teal. The subject is an ordinary contemporary Korean middle/high school classroom near the end of a lesson. Show the classroom architecture and ordinary furniture ONLY at the right: faint cream-painted back wall, low pale oak floor, a tall softly sunlit classroom window at far right, a few empty individual light oak laminate student desks with slender muted charcoal metal legs in the DISTANT right background. Keep the closer middle-right floor open for a separate desk and two students. Broad empty warm cream matte paper for text across the whole left half, approximately #f5efe2. Blend the right-side scene gradually into that warm cream paper at left and at the bottom, using a soft studio paper vignette, no obvious rectangle or abrupt border. The scene is constructed from painted clay and cardstock like the reference, with moderately stylized proportions, soft edges and little details rather than flat vector, anime or photorealism. No foreground desk, people, faces, human silhouettes, clock, visible writing, lettering, numbers, speech bubbles, logos or watermark.

**학생 두 명·노트·책상**

> Use case: illustration-story. Generate exactly two Korean secondary school students at the end of an ordinary class as ONE grouped foreground cutout for a motion slide. Supplied image is a STYLE REFERENCE only, borrowing tactile miniature clay and pressed paper texture, warm cream highlights, simple rounded volumes, honey oak and muted teal color, restrained soft diffuse warm lighting. Actual subjects are human Korean teens (not robots), naturally stylized adolescent proportions, recognizable as teens, natural dark hair and simple classroom clothing. A teen girl in a muted teal cardigan sits to the left and a teen boy in a navy-gray sweater sits to the right, close together at the same ordinary light-oak school desk. Angle the desk subtly so the viewer sees the tabletop and especially the OPEN cream notebook across the center. The girl holds the notebook open with one hand and points with the other to a spot on the page as she explains something they learned today. The boy turns his upper body toward her and looks at the exact same page, listening. Friendly engaged expressions, quiet peer conversation, not advertising smiles or posing toward camera. The group includes a single complete shared classroom desk and subtle chairs if needed, including desk legs, so it can be placed on another image. The notebook can have extremely faint ruled lines and has NO legible notes, text, glyphs or diagrams. Both faces, hands and notebook should be unobstructed. Composition compact horizontal group, entirely within frame with breathing room on all sides. True transparent alpha around group. No walls, floor, horizon, separate objects, bubbles, writing, numbers, logo or watermark.

**교실 시계**

> Use case: illustration-story. Generate a single ordinary wall-mounted classroom analog clock as an isolated prop for a clip about the last three minutes of a Korean school lesson. Match the supplied material STYLE REFERENCE only: warm matte miniature paper and sculpted clay texture, muted deep teal rim, soft amber reflected light, small rounded edges. The circular dial is ivory with twelve simple dark teal raised tick marks instead of numerals, and two simple dark hands. Show approximately 10:47, both hands clearly distinguishable. Face nearly front on, tiny depth visible along the right edge, nothing else in the image. Easy to read as a clock when small. Full round silhouette, transparent background with genuine alpha, margins around all sides. No text, letters, numerals, scenery, speech bubble, wall, school branding, border or watermark.

## 강의 도식에 놓을 종이 소품

`foundation-relay.webp`를 재질·채색 참고 이미지로 첨부해 Codex 내장 imagegen에서 만든 2×2 투명 원화다. 네 구획을 잘라 `workshop-scene-request.webp`, `workshop-scene-plan.webp`, `workshop-scene-versions.webp`, `workshop-scene-notebook.webp`로 저장했다.

> Generate one 2 by 2 contact sheet of exactly four independent classroom teaching props, genuine transparency, in the precise tactile clay/card-stock miniature visual style of the supplied teacher-workshop illustration. Reference for color, scale, lighting, and surface only. Strong silhouettes, quiet warm ambient light, paper grain, warm cream, muted deep teal, honey oak, restrained amber and terracotta. Each group is entirely isolated in the central 78% of its own quadrant, wide transparent gaps in both directions, no tiles or borders, no shared floor. Upper left: visual metaphor for asking AI to build a tool, one teal folded paper message card with blank face and a little golden pencil, partly inserted into a landscape stack of cream UI prototype sheets with two simple unlabeled raised tabs; the model looks like stationery, not a branded device. Upper right: planning a classroom exercise, a large blank ivory draft page on a small honey oak clipboard with three visibly separate paper slips in teal, cream, and ochre, a stubby sharpened pencil alongside. Lower left: checking two versions, two offset portrait ivory paper prototypes with simple block-print blank lines and square choice marks, one small handheld teal magnifying glass with honey rim over the upper right corner; pages readable as different drafts without any characters. Lower right: classroom follow-up memo, an open small pale cream lined notebook with blank pages and a teal cloth cover, a thick amber pencil and narrow blank teal page marker. Matte hand-cut paper, tactile clay and wood, same scale and camera angle for all four. No houses, people, faces, robots, text, letters, numbers, realistic words, lettering, watermark, scenery or background. Each cropped item will be enlarged in a 16:9 projection slide.
