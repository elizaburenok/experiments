---
name: CTA morph animation
overview: Реализовать на `/cta` непрерывную SVG outline-анимацию «Отправить → RTL wave → spline → spinner arc → rotate → line → Готово» на одном векторном слое без fade/overlay, с тёмной CTA-кнопкой из Figma и генератором path-кадров из Golos Text.
todos:
  - id: deps-and-script
    content: Добавить flubber, motion, opentype.js, wawoff2 и npm script generate:cta-paths
    status: completed
  - id: path-generator
    content: "Создать scripts/generateCtaPaths.mjs: RTL unwind, wordLine spline, curl stages, spinnerArc/spinnerRing, wind stages; сгенерировать CtaButton.pathAssets.ts"
    status: completed
  - id: state-morph-engine
    content: Реализовать stateMachine, constants, animation.ts, morphEngine.ts с полной morph chain и отдельным rotation state
    status: completed
  - id: cta-button-ui
    content: "Обновить CtaButton.tsx + module.css: тёмная Figma CTA, один SVG path, stroke spinner в spin phase, a11y"
    status: completed
  - id: playground-tokens
    content: Обновить playground (Отправить), добавить CTA tokens в global.css
    status: completed
  - id: visual-qa
    content: Browser QA на /cta + bbox sampling morph chain; убедиться в RTL wave, open arc spinner, success morph
    status: completed
isProject: false
---

# CTA morph: «Отправить» → spinner → «Готово»

## Текущее состояние

- Маршрут `/cta` уже подключён в `[src/App.tsx](src/App.tsx)` → `[components/CtaButton/CtaButton.playground.tsx](components/CtaButton/CtaButton.playground.tsx)`.
- `[components/CtaButton/CtaButton.tsx](components/CtaButton/CtaButton.tsx)` — статическая заглушка без SVG/анимации.
- Полная реализация `components/CTAButton/` была удалена после UX-багов (кружок поверх текста, filled arc вместо spinner).
- Figma-референсы ([Send 112:401](https://www.figma.com/design/43TlSmLElxWrAkbM26OhRZ/Untitled?node-id=112-401), [Done 112:408](https://www.figma.com/design/43TlSmLElxWrAkbM26OhRZ/Untitled?node-id=112-408)) задают outline-типографику и финальный success-state; в коде используем **«Отправить» / «Гotovo»** на Golos Text 500/15px.

## Целевой motion

```mermaid
flowchart LR
  idle["wordIdle: Отправить"]
  unwind["unwind1..4: RTL wave"]
  spline["wordLine: единая spline"]
  curl["curl1..3 + lineCurl"]
  arc["spinnerArc: morph keyframe"]
  spin["spinnerRing + rotate transform"]
  open["curlOpen: line"]
  wind["wind1..4: RTL grow"]
  done["wordSuccess: Гotovo"]

  idle --> unwind --> spline --> curl --> arc --> spin --> open --> wind --> done
```



**Жёсткие ограничения (из ТЗ):**

- один SVG `<path>`, один непрерывный morph по `d`
- без `opacity` / crossfade / HTML↔SVG handoff
- без отдельного spinner overlay
- rotation — только `transform: rotate()` на `<motion.g>`, не через morph path
- RTL-волна стартует с «ь» и идёт справа налево; поглощённые буквы не исчезают, а деформируются в ribbon-stub (сохраняется typographic mass)

## Архитектура

Расширить `[components/CtaButton/](components/CtaButton/)` до полноценного модуля:


| Файл                           | Назначение                                                          |
| ------------------------------ | ------------------------------------------------------------------- |
| `CtaButton.tsx`                | Кнопка: один SVG-слой, state machine, a11y                          |
| `CtaButton.module.css`         | Тёмная CTA из Figma + SVG layout                                    |
| `CtaButton.stateMachine.ts`    | Фазы: `idle → morphToSpinner → spinning → morphToSuccess → success` |
| `CtaButton.morphEngine.ts`     | Flubber mixers + Motion progress/rotation                           |
| `CtaButton.constants.ts`       | Тайминги, easing, `MORPH_CHAIN` weights                             |
| `CtaButton.animation.ts`       | Durations per phase + reduced motion                                |
| `CtaButton.pathAssets.ts`      | Pre-baked SVG paths (generated)                                     |
| `scripts/generateCtaPaths.mjs` | Генератор keyframe-путей из Golos Text                              |


### Зависимости

Добавить в `[package.json](package.json)`:

- runtime: `flubber`, `motion`
- dev (генератор): `opentype.js`, `wawoff2`
- script: `"generate:cta-paths": "node scripts/generateCtaPaths.mjs"`

`@fontsource-variable/golos-text` уже есть — используем для outline extraction.

## 1. Генератор path-кадров

Создать `[scripts/generateCtaPaths.mjs](scripts/generateCtaPaths.mjs)` (адаптация проверенной логики из удалённого `generateCTAPaths.mjs` с фиксами):

**RTL wave (unwind1..4):**

- фиксированное число subpath = число глифов «Отправить» (9)
- `absorbedCount` растёт справа налевo: 2 → 35% → 60% → N-1
- граничный глиф: `deformGlyphToHorizontalLine(strength: 0.55–0.85)` — **волновой фронт**, не pop-out
- поглощённые: `buildGlyphRibbonStub()` на их X-слоте (не удалять subpath)

**Единая spline (`wordLine`):**

- все глифы → горизонтальные ribbon-сегменты, последний до anchor (хвост «и»/«ь»)
- визуально читается как одна линия typographic mass

**Заворот в spinner:**

- `curl1..3` — нарастающий `sweepFraction` (0.2 → 0.45 → 0.7)
- `lineCurl` — sweep 0.5
- `spinnerArc` — collapsed stubs + **filled arc ring** (morph-only keyframe, та же топология)
- `spinnerRing` — **открытая дуга ~100°** (`ARC_SWEEP = 5π/9`), только для фазы `spinning`

**Success (зеркало):**

- `curlOpen` = `lineCurl`
- `wind1..4` — LTR grow «Гotovo» от anchor
- `wordSuccess` — outline «Гotovo»

**Anchor:** trailing edge последней буквы «ь»; `SPIN_CENTER` — геом. центр дуги.

Запуск: `npm run generate:cta-paths` → `[CtaButton.pathAssets.ts](components/CtaButton/CtaButton.pathAssets.ts)`.

## 2. Morph engine

`[CtaButton.morphEngine.ts](components/CtaButton/CtaButton.morphEngine.ts)`:

**Цепочка toSpinner (10 сегментов):**

```
wordIdle → unwind1..4 → wordLine → curl1 → curl2 → curl3 → lineCurl → spinnerArc
```

**Цепочка toSuccess (6 сегментов):**

```
spinnerArc → curlOpen → wind1..4 → wordSuccess
```

**Flubber:** `maxSegmentLength: 0.5`, pre-built `interpolate()` mixers.

**Фазы:**

- `idle` / `success` → статические `PATHS.wordIdle` / `PATHS.wordSuccess`
- `morphToSpinner` / `morphToSuccess` → weighted chain по `MORPH_CHAIN`
- `spinning` → `PATHS.spinnerRing` (не `spinnerArc`), rotation через `animate(rotation, 360 * turns)`

**Reduced motion:** та же цепочка, укороченные durations (не direct jump word→arc).

## 3. Компонент и стили

`[CtaButton.tsx](components/CtaButton/CtaButton.tsx)`:

- один `<svg>` + `<motion.g style={{ rotate: rotation }}>` + `<motion.path d={morphedD}>`
- **никакого** `<span>` с видимым текстом; `aria-label` для a11y
- `fill="currentColor"` всегда; во время `spinning` — `fill="none"`, `stroke="currentColor"`, `strokeLinecap="round"` (open arc читается как loader, не круг)
- click → `morphToSpinner`; auto-advance через `setTimeout` + `getNextPhase()`

`[CtaButton.module.css](components/CtaButton/CtaButton.module.css)` — тёмная CTA из Figma:

- width 125px, padding 16px 30px 16px 16px, radius 12px
- background `#181819`, color `#F5F5F6`, Golos Text 500/15px
- SVG: `position: absolute; inset: 0`, `preserveAspectRatio="xMidYMid meet"`
- CTA tokens в `[tokens/global.css](tokens/global.css)`: `--dimension-cta-button-width`, `--dimension-cta-content-height`

## 4. Playground

Обновить `[CtaButton.playground.tsx](components/CtaButton/CtaButton.playground.tsx)`:

- кнопка с label «Отправить»
- subtitle: описание анимации
- без лишних demo-элементов

## 5. Валидация (критично — уроки прошлых итераций)

Перед завершением — **browser QA на `/cta`**:


| Checkpoint    | Ожидание                                                                |
| ------------- | ----------------------------------------------------------------------- |
| idle          | виден SVG-outline «Отправить», не HTML                                  |
| 0–300ms morph | RTL-волна от «ь», нет отдельного blob/круга над текстом                 |
| ~60% morph    | слово → одна горизонтальная spline                                      |
| ~90% morph    | spline загибается в дугу у правого края                                 |
| spinning      | **открытая дуга** (~100° gap), вращается вокруг anchor, без glyph-stubs |
| success       | arc → line → «Гotovo» плавно, зеркало unwind                            |


Программная проверка: bbox sampling morph chain (progress 0, 0.1, 0.3, 0.6, 0.9, 1) — width не должен схлопываться < 5px на ранних кадрах.

## Ключевые риски и mitigations


| Риск                                 | Mitigation                                                     |
| ------------------------------------ | -------------------------------------------------------------- |
| Flubber blob при смене subpath count | фиксированные glyph slots на всех keyframes                    |
| «Кружок» вместо spinner              | open arc ~100° + stroke-only в spin phase                      |
| Вращаются glyph-stubs                | spin phase использует `spinnerRing`, не `spinnerArc`           |
| «Точка» в начале morph               | ~27% budget на `wordIdle→unwind1`, boundaryStrength wave front |
| Figma vs generated paths drift       | anchor/bbox сверка с Figma nodes после генерации               |


## Scope

- Реализация только в `components/CtaButton/` + `scripts/generateCtaPaths.mjs` + tokens + package.json
- Без git commit (по запросу пользователя)
- Без opacity/crossfade/HTML-layer — принципиально

