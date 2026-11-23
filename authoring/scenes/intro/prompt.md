# 1장 창가 책상 장면

내장 imagegen으로 한 장면을 생성했습니다. 확정 캐릭터 시안을 인물 참고로, 학교 에이전트 강의의 `foundation-cover.webp`를 재질과 창가의 빛 참고로 사용했습니다. 두 번째 요청에서 노트북 화면과 키보드의 방향을 조정했습니다. `original.png`는 그 결과입니다.

## 장면 생성

```text
Use case: illustration-story. Create ONE 3:2 landscape full bleed scene intended as a right-side vignette of a Korean teacher workshop slide. Reference image 1 gives the approved identities of teacher and robot Koko. Reference image 2 gives the exact handmade cut paper and dense felt texture, window light, quiet cream and teal room and overall art direction. Design a NEW scene around a single small warm honey-wood open-leg writing table and its slim teal chair; beyond it a big sunlit window, a little shelf and a few leaves. Main grouping centered slightly LEFT OF CENTER within the artwork; top left and all outer margins are visually quiet softly lit ivory #f7f1e5 walls, with faces, hands, shoes and tails of furniture comfortably inside interior 78% of width and 80% of height. Large figures about 60 percent of the picture height, bottommost feet around 85-88 percent image height with quiet floor below. Exact teacher from approved sheet: same short side-swept brown hair and warm gender-neutral Korean face, oatmeal felt cardigan with coral stitching and cream collar, dark teal straight trousers, brown lace shoes, standing to the left of the table and addressing Koko with a friendly speaking expression. Teacher's open speaking palm held in front of them with a slight sideways extension toward the center, palm UP, clear visible full hand against an area of plain cream wall, with the cuff and wrist unobstructed; other hand cradles the familiar teal tablet. Koko at center-right is same exact approved small robot: round domed teal head, cream face, short coral offset tab, small friendly eyes, gold window with three marks on teal chest. Koko is clearly seated, both short legs and feet fully visible under the OPEN table, facing a dark teal open laptop on the right. The camera is at a modest side angle looking over the near side of the table: both of Koko's little hands clearly visible side by side (not touching or crossing), each aligned above a different part of the keyboard, and laptop screen is easily visible as a flat dark petrol-teal plane with no strong reflections, minimal perspective distortion. Place TWO SHORT abstract code dashes on upper part of screen; keep the lower 65% dark teal and clear for more lines. Both characters are fully shown head to feet, stand or sit naturally, and visually read as sharing the desk. Warm early-afternoon sunlight, tactile finely crafted fiber-grain matte paper and stitched felt, modest depth, limited cream/teal/coral/gold palette. Spacious, calm editorial composition. No graphics, logos, labels, speech bubbles, ornamental borders, black backgrounds, shadows at image border, or typography. Keep all figures and furniture intact with visible shoes and no overlap between teacher's open hand and robot.
```

## 노트북 화면 보정

```text
Use case: precise-object-edit. Preserve the exact same landscape illustration and identity, clothing, pose and placement of both figures and their full bodies, window, walls, open table and furniture. Correct just the laptop and Koko's lower wrists right by its keyboard so it clearly reads as a real open laptop screen viewed obliquely from the front edge. The laptop sits far enough to Koko's right, with its hinge aimed diagonally between the viewer and Koko, so both he and the viewer can see the SCREEN. Shift it a little right on the tabletop if necessary. Leave the keyboard as a clearly legible connected flat base with small cream keys, two paws over separate keys on the left and center, no overlapping paws. The screen has a visible dark teal rectangular bezel and a clearly inset matte charcoal petrol BLUE content area with TWO short gold and cream code-indent dashes near its top left. Not two marks painted on the outer back of a solid laptop lid. Keep screen large and plain enough for digitally adding three tiny code lines later. Match physically plausible perspective and lighting. No words or additional props. Maintain original cut-paper/felt grain, color, framing and all other pixel content as close to the reference as possible.
```

## 다시 만들기

Pillow, NumPy, SciPy, FFmpeg가 설치된 환경에서 `python3 authoring/scenes/intro/build.py`를 실행합니다. 크림색 종이 위에 페더를 굽고, 손목 주변의 작은 영역만 재표본화해 움직임을 줍니다. 노트북 화면의 줄은 화면 투시에 맞춰 그립니다.

## 시험판 보강

같은 원화에서 선생님의 설명 손짓을 평상시보다 크게 두 번 주고, 말끝에 고개를 조금 끄덕이게 했습니다. 어깨는 약 1픽셀만 오르내립니다. 코코의 타자와 코드 줄은 살리고 머리 위 붉은 탭을 가볍게 흔들었습니다.
