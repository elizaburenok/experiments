/**
 * Generates SVG path data for CtaButton morph keyframes from Golos Text outlines.
 * Run: npm run generate:cta-paths
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'
import wawoff2 from 'wawoff2'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const FONT_PATH = path.join(
  ROOT,
  'node_modules/@fontsource-variable/golos-text/files/golos-text-cyrillic-wght-normal.woff2',
)
const OUTPUT_PATH = path.join(ROOT, 'components/CtaButton/CtaButton.pathAssets.ts')

const FONT_SIZE = 15
const FONT_WEIGHT = 500
const IDLE_LABEL = 'Отправить'
const SUCCESS_LABEL = 'Готово'

const VIEWBOX_HEIGHT = 28
const ARC_RADIUS = 10
const STROKE_WIDTH = 2
const UNWIND_STAGE_COUNT = 4
const WIND_STAGE_COUNT = 4
/** Visible arc (~100°) — large gap so it reads as a spinner, not a filled circle. */
const ARC_SWEEP = (5 * Math.PI) / 9
const LINE_CURL_SWEEP_FRACTION = 0.5
const CURL_STAGES = [
  { absorbedStage: 4, sweep: 0.2 },
  { absorbedStage: 4, sweep: 0.45 },
  { absorbedStage: 4, sweep: 0.7 },
]

async function loadFont() {
  const woff2Buffer = fs.readFileSync(FONT_PATH)
  const sfntBuffer = await wawoff2.decompress(woff2Buffer)
  const arrayBuffer =
    sfntBuffer.buffer instanceof ArrayBuffer
      ? sfntBuffer.buffer.slice(
          sfntBuffer.byteOffset,
          sfntBuffer.byteOffset + sfntBuffer.byteLength,
        )
      : sfntBuffer
  return opentype.parse(arrayBuffer)
}

function getTextBBox(font, text) {
  return font.getPath(text, 0, 0, FONT_SIZE).getBoundingBox()
}

function layoutGlyphs(font, text, startX, startY) {
  const glyphs = font.stringToGlyphs(text)
  let x = startX
  const scale = FONT_SIZE / font.unitsPerEm
  const laidOut = []

  for (let index = 0; index < glyphs.length; index += 1) {
    const glyph = glyphs[index]
    const glyphPath = glyph.getPath(x, startY, FONT_SIZE)
    const bbox = glyphPath.getBoundingBox()

    laidOut.push({
      index,
      char: text[index] ?? '',
      path: glyphPath,
      pathData: glyphPath.toPathData(2),
      x,
      centerX: (bbox.x1 + bbox.x2) / 2,
      centerY: (bbox.y1 + bbox.y2) / 2,
      bbox,
    })

    x += glyph.advanceWidth * scale
  }

  return laidOut
}

function joinGlyphSlots(parts) {
  return parts.join(' ')
}

function buildHorizontalLineRibbon(leftX, rightX, baselineY, strokeWidth) {
  const top = baselineY - strokeWidth / 2
  const bottom = baselineY + strokeWidth / 2

  return [
    `M ${leftX.toFixed(3)} ${top.toFixed(3)}`,
    `L ${rightX.toFixed(3)} ${top.toFixed(3)}`,
    `L ${rightX.toFixed(3)} ${bottom.toFixed(3)}`,
    `L ${leftX.toFixed(3)} ${bottom.toFixed(3)}`,
    'Z',
  ].join(' ')
}

function buildGlyphRibbonStub(glyph, baselineY, strokeWidth) {
  return buildHorizontalLineRibbon(
    glyph.bbox.x1,
    glyph.bbox.x2,
    baselineY,
    strokeWidth,
  )
}

function buildWordLineSlots(glyphs, anchorX, baselineY, strokeWidth) {
  return joinGlyphSlots(
    glyphs.map((glyph, index) => {
      const rightX = index === glyphs.length - 1 ? anchorX : glyph.bbox.x2
      return buildHorizontalLineRibbon(glyph.bbox.x1, rightX, baselineY, strokeWidth)
    }),
  )
}

function deformGlyphToHorizontalLine(
  glyphPath,
  strength,
  leftX,
  rightX,
  baselineY,
  strokeWidth,
) {
  if (strength <= 0) {
    return glyphPath.toPathData(2)
  }

  const span = Math.max(rightX - leftX, 0.001)
  const top = baselineY - strokeWidth / 2
  const bottom = baselineY + strokeWidth / 2
  const deformed = new opentype.Path()

  const pull = (x, y) => {
    const t = Math.min(Math.max((x - leftX) / span, 0), 1)
    const targetX = leftX + t * span
    const targetY = y >= baselineY ? bottom : top
    return {
      x: x + (targetX - x) * strength,
      y: y + (targetY - y) * strength,
    }
  }

  for (const command of glyphPath.commands) {
    switch (command.type) {
      case 'M': {
        const point = pull(command.x, command.y)
        deformed.moveTo(point.x, point.y)
        break
      }
      case 'L': {
        const point = pull(command.x, command.y)
        deformed.lineTo(point.x, point.y)
        break
      }
      case 'C': {
        const c1 = pull(command.x1, command.y1)
        const c2 = pull(command.x2, command.y2)
        const point = pull(command.x, command.y)
        deformed.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, point.x, point.y)
        break
      }
      case 'Q': {
        const c1 = pull(command.x1, command.y1)
        const point = pull(command.x, command.y)
        deformed.quadraticCurveTo(c1.x, c1.y, point.x, point.y)
        break
      }
      case 'Z':
        deformed.closePath()
        break
      default:
        break
    }
  }

  return deformed.toPathData(2)
}

function getAbsorbedCount(stage, glyphCount) {
  const stageCounts = [
    1,
    Math.max(2, Math.ceil(glyphCount * 0.35)),
    Math.max(3, Math.ceil(glyphCount * 0.6)),
    Math.max(4, glyphCount - 1),
  ]

  return stageCounts[Math.min(stage - 1, stageCounts.length - 1)]
}

function getRevealedCount(stage, glyphCount) {
  const stageCounts = [
    Math.min(2, glyphCount),
    Math.max(2, Math.ceil(glyphCount * 0.35)),
    Math.max(3, Math.ceil(glyphCount * 0.6)),
    Math.max(4, glyphCount - 1),
  ]

  return stageCounts[Math.min(stage - 1, stageCounts.length - 1)]
}

/** Last glyph only — gentle RTL wave front before full unwind stages. */
function buildPartialLastGlyphUnwind(glyphs, anchorX, baselineY, strokeWidth, strength) {
  const parts = glyphs.map((glyph, index) => {
    if (index === glyphs.length - 1) {
      return deformGlyphToHorizontalLine(
        glyph.path,
        strength,
        glyph.bbox.x1,
        anchorX,
        baselineY,
        strokeWidth,
      )
    }

    return glyph.pathData
  })

  return joinGlyphSlots(parts)
}

function buildUnwindFrame(glyphs, absorbedCount, anchorX, baselineY, strokeWidth) {
  if (absorbedCount <= 0) {
    return joinGlyphSlots(glyphs.map((glyph) => glyph.pathData))
  }

  if (absorbedCount >= glyphs.length) {
    return buildWordLineSlots(glyphs, anchorX, baselineY, strokeWidth)
  }

  const mergeFrom = glyphs.length - absorbedCount
  const parts = []

  for (let index = 0; index < glyphs.length; index += 1) {
    if (index < mergeFrom) {
      parts.push(glyphs[index].pathData)
    } else if (index === mergeFrom) {
      const leftX = glyphs[index].bbox.x1
      const boundaryStrength = absorbedCount === 1 ? 0.85 : 0.55
      parts.push(
        deformGlyphToHorizontalLine(
          glyphs[index].path,
          boundaryStrength,
          leftX,
          anchorX,
          baselineY,
          strokeWidth,
        ),
      )
    } else {
      parts.push(buildGlyphRibbonStub(glyphs[index], baselineY, strokeWidth))
    }
  }

  return joinGlyphSlots(parts)
}

function buildArcRingAtAnchor(anchorX, anchorY, radius, strokeWidth, sweep = ARC_SWEEP) {
  const cx = anchorX - radius
  const cy = anchorY
  const inner = radius - strokeWidth / 2
  const outer = radius + strokeWidth / 2
  const startAngle = 0
  const endAngle = sweep

  const ox1 = cx + outer * Math.cos(startAngle)
  const oy1 = cy + outer * Math.sin(startAngle)
  const ox2 = cx + outer * Math.cos(endAngle)
  const oy2 = cy + outer * Math.sin(endAngle)
  const ix2 = cx + inner * Math.cos(endAngle)
  const iy2 = cy + inner * Math.sin(endAngle)
  const ix1 = cx + inner * Math.cos(startAngle)
  const iy1 = cy + inner * Math.sin(startAngle)

  const largeArc = sweep > Math.PI ? 1 : 0

  const path = [
    `M ${ox1.toFixed(3)} ${oy1.toFixed(3)}`,
    `A ${outer.toFixed(3)} ${outer.toFixed(3)} 0 ${largeArc} 1 ${ox2.toFixed(3)} ${oy2.toFixed(3)}`,
    `L ${ix2.toFixed(3)} ${iy2.toFixed(3)}`,
    `A ${inner.toFixed(3)} ${inner.toFixed(3)} 0 ${largeArc} 0 ${ix1.toFixed(3)} ${iy1.toFixed(3)}`,
    'Z',
  ].join(' ')

  return {
    path,
    spinCenter: { x: cx, y: cy },
  }
}

/** Open arc for the spinning phase (stroke-rendered, classic loader shape). */
function buildOpenSpinnerArc(anchorX, anchorY, radius, sweep = ARC_SWEEP) {
  const cx = anchorX - radius
  const cy = anchorY
  const startAngle = -Math.PI / 4
  const endAngle = startAngle + sweep
  const x1 = cx + radius * Math.cos(startAngle)
  const y1 = cy + radius * Math.sin(startAngle)
  const x2 = cx + radius * Math.cos(endAngle)
  const y2 = cy + radius * Math.sin(endAngle)
  const largeArc = sweep > Math.PI ? 1 : 0

  return [
    `M ${x1.toFixed(3)} ${y1.toFixed(3)}`,
    `A ${radius.toFixed(3)} ${radius.toFixed(3)} 0 ${largeArc} 1 ${x2.toFixed(3)} ${y2.toFixed(3)}`,
  ].join(' ')
}

function buildLineCurlSlots(
  glyphs,
  anchorX,
  anchorY,
  radius,
  strokeWidth,
  sweepFraction,
) {
  const baselineY = anchorY
  const lineLeftX = glyphs[0].bbox.x1
  const flatEndX = anchorX - radius

  if (sweepFraction <= 0.001) {
    return buildWordLineSlots(glyphs, anchorX, baselineY, strokeWidth)
  }

  const sweep = ARC_SWEEP * sweepFraction
  const cx = anchorX - radius
  const cy = anchorY
  const inner = radius - strokeWidth / 2
  const outer = radius + strokeWidth / 2
  const top = anchorY - strokeWidth / 2
  const bottom = anchorY + strokeWidth / 2
  const startAngle = 0
  const endAngle = sweep
  const ox1 = cx + outer * Math.cos(startAngle)
  const oy1 = cy + outer * Math.sin(startAngle)
  const ox2 = cx + outer * Math.cos(endAngle)
  const oy2 = cy + outer * Math.sin(endAngle)
  const ix2 = cx + inner * Math.cos(endAngle)
  const iy2 = cy + inner * Math.sin(endAngle)
  const ix1 = cx + inner * Math.cos(startAngle)
  const iy1 = cy + inner * Math.sin(startAngle)
  const largeArc = sweep > Math.PI ? 1 : 0

  const lineAndCurlTail = [
    `M ${lineLeftX.toFixed(3)} ${top.toFixed(3)}`,
    `L ${flatEndX.toFixed(3)} ${top.toFixed(3)}`,
    `L ${ox1.toFixed(3)} ${oy1.toFixed(3)}`,
    `A ${outer.toFixed(3)} ${outer.toFixed(3)} 0 ${largeArc} 1 ${ox2.toFixed(3)} ${oy2.toFixed(3)}`,
    `L ${ix2.toFixed(3)} ${iy2.toFixed(3)}`,
    `A ${inner.toFixed(3)} ${inner.toFixed(3)} 0 ${largeArc} 0 ${ix1.toFixed(3)} ${iy1.toFixed(3)}`,
    `L ${flatEndX.toFixed(3)} ${bottom.toFixed(3)}`,
    `L ${lineLeftX.toFixed(3)} ${bottom.toFixed(3)}`,
    'Z',
  ].join(' ')

  const parts = glyphs.slice(0, -1).map((glyph) =>
    buildGlyphRibbonStub(glyph, baselineY, strokeWidth),
  )
  parts.push(lineAndCurlTail)

  return joinGlyphSlots(parts)
}

/** 9 glyph slots: stubs + open arc in the last slot (stroke spinner, no filled ring). */
function buildSpinnerOpenSlots(glyphs, anchorX, anchorY, radius, strokeWidth) {
  const parts = glyphs.slice(0, -1).map((glyph) =>
    buildGlyphRibbonStub(glyph, anchorY, strokeWidth),
  )
  parts.push(buildOpenSpinnerArc(anchorX, anchorY, radius))
  return joinGlyphSlots(parts)
}

function buildWindFrame(glyphs, revealedCount, anchorX, baselineY, strokeWidth) {
  if (revealedCount <= 0) {
    return buildWordLineSlots(glyphs, anchorX, baselineY, strokeWidth)
  }

  if (revealedCount >= glyphs.length) {
    return joinGlyphSlots(glyphs.map((glyph) => glyph.pathData))
  }

  const mergeFrom = glyphs.length - revealedCount
  const parts = []

  if (mergeFrom > 0) {
    parts.push(
      buildHorizontalLineRibbon(
        glyphs[0].bbox.x1,
        glyphs[mergeFrom].bbox.x1,
        baselineY,
        strokeWidth,
      ),
    )
  }

  const boundaryStrength = revealedCount === 1 ? 0.85 : 0.55
  parts.push(
    deformGlyphToHorizontalLine(
      glyphs[mergeFrom].path,
      boundaryStrength,
      glyphs[mergeFrom].bbox.x1,
      anchorX,
      baselineY,
      strokeWidth,
    ),
  )

  for (let index = mergeFrom + 1; index < glyphs.length; index += 1) {
    parts.push(glyphs[index].pathData)
  }

  return joinGlyphSlots(parts)
}

async function main() {
  const font = await loadFont()

  const idleBBox = getTextBBox(font, IDLE_LABEL)
  const successBBox = getTextBBox(font, SUCCESS_LABEL)

  const idleWidth = idleBBox.x2 - idleBBox.x1
  const viewBoxWidth = Math.ceil(
    Math.max(idleWidth, successBBox.x2 - successBBox.x1, ARC_RADIUS * 2 + 4) + 4,
  )

  const centerX = viewBoxWidth / 2
  const centerY = VIEWBOX_HEIGHT / 2

  const idleTextCenterX = (idleBBox.x1 + idleBBox.x2) / 2
  const idleTextCenterY = (idleBBox.y1 + idleBBox.y2) / 2
  const successTextCenterX = (successBBox.x1 + successBBox.x2) / 2
  const successTextCenterY = (successBBox.y1 + successBBox.y2) / 2

  const idleOffsetX = centerX - idleTextCenterX
  const idleOffsetY = centerY - idleTextCenterY + 1
  const successOffsetX = centerX - successTextCenterX
  const successOffsetY = centerY - successTextCenterY + 1

  const idleGlyphs = layoutGlyphs(font, IDLE_LABEL, idleOffsetX, idleOffsetY)
  const successGlyphs = layoutGlyphs(font, SUCCESS_LABEL, successOffsetX, successOffsetY)

  const wordIdle = joinGlyphSlots(idleGlyphs.map((glyph) => glyph.pathData))
  const wordSuccess = joinGlyphSlots(successGlyphs.map((glyph) => glyph.pathData))

  const lastIdleGlyph = idleGlyphs[idleGlyphs.length - 1]
  const anchorX = lastIdleGlyph.bbox.x2
  const anchorY = centerY

  const wordLine = buildWordLineSlots(idleGlyphs, anchorX, anchorY, STROKE_WIDTH)

  const unwind0 = buildPartialLastGlyphUnwind(
    idleGlyphs,
    anchorX,
    anchorY,
    STROKE_WIDTH,
    0.25,
  )

  const unwindPaths = {}
  for (let stage = 1; stage <= UNWIND_STAGE_COUNT; stage += 1) {
    const absorbedCount = getAbsorbedCount(stage, idleGlyphs.length)
    unwindPaths[`unwind${stage}`] = buildUnwindFrame(
      idleGlyphs,
      absorbedCount,
      anchorX,
      anchorY,
      STROKE_WIDTH,
    )
  }

  const curlPaths = {}
  for (let index = 0; index < CURL_STAGES.length; index += 1) {
    const { sweep } = CURL_STAGES[index]
    curlPaths[`curl${index + 1}`] = buildLineCurlSlots(
      idleGlyphs,
      anchorX,
      anchorY,
      ARC_RADIUS,
      STROKE_WIDTH,
      sweep,
    )
  }

  const { spinCenter } = buildArcRingAtAnchor(
    anchorX,
    anchorY,
    ARC_RADIUS,
    STROKE_WIDTH,
  )
  const spinnerRing = buildOpenSpinnerArc(anchorX, anchorY, ARC_RADIUS)

  const lineCurl = buildLineCurlSlots(
    idleGlyphs,
    anchorX,
    anchorY,
    ARC_RADIUS,
    STROKE_WIDTH,
    LINE_CURL_SWEEP_FRACTION,
  )

  /** Full curl (9 slots) — morph keyframe before open arc. */
  const spinnerArc = buildLineCurlSlots(
    idleGlyphs,
    anchorX,
    anchorY,
    ARC_RADIUS,
    STROKE_WIDTH,
    1,
  )

  /** Same 9 slots as spinnerArc, open arc tail for stroke spin phase handoff. */
  const spinnerRingSlots = buildSpinnerOpenSlots(
    idleGlyphs,
    anchorX,
    anchorY,
    ARC_RADIUS,
    STROKE_WIDTH,
  )

  const curlOpen = lineCurl

  const windPaths = {}
  for (let stage = 1; stage <= WIND_STAGE_COUNT; stage += 1) {
    const revealedCount = getRevealedCount(stage, successGlyphs.length)
    windPaths[`wind${stage}`] = buildWindFrame(
      successGlyphs,
      revealedCount,
      anchorX,
      anchorY,
      STROKE_WIDTH,
    )
  }

  const viewBox = `0 0 ${viewBoxWidth} ${VIEWBOX_HEIGHT}`

  const morphChain =
    'wordIdle → unwind0 → unwind1..4 → wordLine → curl1..3 → lineCurl → spinnerArc → spinnerRingSlots → curlOpen → wind1..4 → wordSuccess'

  const output = `/**
 * Pre-baked SVG path keyframes for CtaButton morph animation.
 * Generated by scripts/generateCtaPaths.mjs — re-run when label or font changes.
 *
 * Morph chain:
 *   ${morphChain}
 *
 * All paths share viewBox "${viewBox}".
 * MORPH_ANCHOR: trailing edge of idle label (last letter).
 * SPIN_CENTER: geometric center of the spinner ring.
 */

export const MORPH_VIEWBOX = '${viewBox}' as const

export const MORPH_ANCHOR = {
  x: ${anchorX},
  y: ${anchorY},
} as const

export const SPIN_CENTER = {
  x: ${spinCenter.x},
  y: ${spinCenter.y},
} as const

export const PATHS = {
  /** Golos Text 500 / 15px — "${IDLE_LABEL}" */
  wordIdle: '${wordIdle}',
  /** Golos Text 500 / 15px — "${SUCCESS_LABEL}" */
  wordSuccess: '${wordSuccess}',
  /** RTL wave front — last glyph only, strength ~25% */
  unwind0: '${unwind0}',
  /** RTL unwind stage 1 — last letter(s) collapse into line at anchor */
  unwind1: '${unwindPaths.unwind1}',
  /** RTL unwind stage 2 */
  unwind2: '${unwindPaths.unwind2}',
  /** RTL unwind stage 3 */
  unwind3: '${unwindPaths.unwind3}',
  /** RTL unwind stage 4 */
  unwind4: '${unwindPaths.unwind4}',
  /** Full idle word as horizontal ribbon (per-glyph slots) */
  wordLine: '${wordLine}',
  /** Line curling — sweep ~20% */
  curl1: '${curlPaths.curl1}',
  /** Line curling — sweep ~45% */
  curl2: '${curlPaths.curl2}',
  /** Line curling — sweep ~70% */
  curl3: '${curlPaths.curl3}',
  /** Partial curl — line bending into ring at anchor */
  lineCurl: '${lineCurl}',
  /** Collapsed line stubs + arc ring at anchor (morph keyframe only) */
  spinnerArc: '${spinnerArc}',
  /** Open arc (~100°) — stroke spinner while rotating */
  spinnerRing: '${spinnerRing}',
  /** Collapsed stubs + open arc — end of morphToSpinner / start of morphToSuccess */
  spinnerRingSlots: '${spinnerRingSlots}',
  /** Ring partially opened back to line at anchor */
  curlOpen: '${curlOpen}',
  /** RTL wind stage 1 — success text grows from spinner end */
  wind1: '${windPaths.wind1}',
  /** RTL wind stage 2 */
  wind2: '${windPaths.wind2}',
  /** RTL wind stage 3 */
  wind3: '${windPaths.wind3}',
  /** RTL wind stage 4 */
  wind4: '${windPaths.wind4}',
} as const

export const PATH_METADATA = {
  fontSize: ${FONT_SIZE},
  fontWeight: ${FONT_WEIGHT},
  idleLabel: '${IDLE_LABEL}',
  successLabel: '${SUCCESS_LABEL}',
  viewBoxWidth: ${viewBoxWidth},
  viewBoxHeight: ${VIEWBOX_HEIGHT},
  anchorX: ${anchorX},
  anchorY: ${anchorY},
  spinCenterX: ${spinCenter.x},
  spinCenterY: ${spinCenter.y},
  glyphSlotCount: ${idleGlyphs.length},
} as const
`

  fs.writeFileSync(OUTPUT_PATH, output, 'utf8')
  console.log(`Wrote ${OUTPUT_PATH}`)
  console.log(`ViewBox: ${viewBox}`)
  console.log(`Anchor: (${anchorX}, ${anchorY})`)
  console.log(`Spin center: (${spinCenter.x}, ${spinCenter.y})`)
  console.log(`Glyphs: ${idleGlyphs.length}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
