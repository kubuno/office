import {
  useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo,
} from 'react'
import { useTranslation } from 'react-i18next'
import { DLG_BTN } from './lib'
import { useOfficeInstance } from './useOfficeInstance'
import type { TFunction } from 'i18next'
import { useParams, useNavigate } from 'react-router-dom'
import { api, formatDate, signedUrl } from '@kubuno/sdk'
import { downloadBlob } from './pdfExport'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Grid2x2, TableProperties } from 'lucide-react'
import {
  AlignCenterIcon, AlignLeftIcon, AlignRightIcon, ArrowLeftIcon, ArrowsVerticalIcon, BoldIcon,
  BordersIcon, BringToFrontIcon, CellsDeleteIcon, CellsInsertIcon, ChartColumnIcon, CheckIcon,
  ChevronDownIcon, ChipIcon, CloseIcon, ColumnDeleteIcon, ColumnInsertLeftIcon, ColumnInsertRightIcon,
  ColumnWidthIcon, CommentRemoveIcon, CopyIcon, CopyRemoveIcon, CutIcon, DeleteIcon, DuplicateIcon,
  EraserIcon, EuroIcon, FileSpreadsheetIcon, FillColorIcon, FilterIcon, FindIcon, FontIcon,
  FormatPainterIcon, Grid2Icon, Grid3Icon, GroupCollapseIcon, GroupColumnsIcon, GroupExpandIcon,
  GroupRowsIcon, HashIcon, ImageAddIcon, ImageOffIcon, ItalicIcon, LinkIcon, ListChecksIcon, LockIcon,
  MergeCellsIcon, MoreVerticalIcon, OpenExternalIcon, PaletteIcon, PasteIcon, PasteSpecialIcon,
  PercentIcon, PivotIcon, PlusIcon, PrintIcon, PulseIcon, RefreshIcon, RotateRightIcon, RowDeleteIcon,
  RowInsertAboveIcon, RowInsertBelowIcon, SendToBackIcon, ShieldCheckIcon, ShieldOffIcon, SigmaIcon,
  SmileIcon, SnowflakeIcon, SortAscendingIcon, SortDescendingIcon, SplitCellsIcon, StarIcon,
  StarToggleIcon, TagIcon, TargetIcon, UnderlineIcon, UnlockIcon, WorkflowIcon, WrapTextIcon,
} from './icons'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { spreadsheetsApi, officeApi, SheetData, SheetImage, SheetEquation, SheetChart, CellData, SpreadsheetSheet, SheetMeta , type PivotDef, type SheetProtection, type SheetShape, type SheetShapeKind } from './api'
import { ChartWizard, type ChartWizardStep } from './sheet-chart/ChartWizard'
import { hitAdjust, adjustHandles, adjustFromDrag } from './sheet-shape/adjust'
import { paintShapeGhost, drawBoxFrom } from './shapes/draw'
// Historique itinérant du presse-papiers (service publié par le core).
import { pushClipboard, openClipboardPane, type KubunoDataEnvelope } from './kubunoData'
// Traits/courbes : poignées d'extrémité au lieu du rectangle (façon LibreOffice).
import { isLineShape, hitLineShape, drawLineChrome } from './sheet-shape/lines'
import { shapeDefaultSize } from './shapes/catalog'
import { hitObject, applyDrag, rotationFor, drawObjectChrome, cursorFor, toLocal, type ObjRect, type ObjBox, type ObjHandle } from './sheet-chart/interaction'
import { useModulePrefs } from './userPrefs'
import { NameBox } from './sheet-formula-bar/NameBox'
import { BarGrip, EditActions, ExpandToggle, BarResizeEdge } from './sheet-formula-bar/BarControls'
import { FormulaArea } from './sheet-formula-bar/FormulaArea'
import { dragNameBox, dragBarHeight, isExpanded, toggleHeight, NAME_BOX_DEFAULT, BAR_ROW_HEIGHT } from './sheet-formula-bar/geometry'
import {
  MiniToolbar,
  canPaste as canPasteObj, copyObj, cutObj, takeObj, useObjClipboard,
  canOrder, reorderAt, reorderById, reorderMany, imageRef, refIndex, copyObjs, cutObjs, type ObjClipItem,
  clickSelection, activeRef, inSelection, sameRef, refKey, selectionKinds, soleKind, selectionSig, alignBoxes,
  type MiniControl, type ObjActions, type ObjBinding, type AlignMode,
  type ObjKind, type ObjOrderOp, type ObjPatch, type ObjRef, type ObjStyle,
} from './sheet-object'
// Multi-selection: the group context menu (block 1 + block 2) and the contextual
// ribbon tabs, both driven by the natures present in the selection.
import { buildGroupMenu, groupMiniControls, type GroupMenuArgs } from './sheet-object/groupMenu'
import { objectRibbonTabs } from './sheet-object/ribbonTabs'
// Per-type context menus (block 1 = mini bar, block 2 = menu), pure builders.
import { buildChartMenu, chartMiniControls, type ChartMenuArgs } from './sheet-object/chartMenu'
import { buildImageMenu, imageMiniControls, type ImageMenuArgs } from './sheet-object/imageMenu'
import { buildShapeMenu, shapeMiniControls, type ShapeMenuArgs } from './sheet-shape/shapeMenu'
import { useChartTemplates } from './sheet-object/chartTemplates'
// Shapes: presentational view, inline caption editor, insertion gallery, defaults.
import { ShapeView } from './sheet-shape/ShapeView'
import { ShapeTextEditor } from './sheet-shape/ShapeTextEditor'
// La galerie/insertion de formes vient désormais du paquet PARTAGÉ shapes/.
import { shapesIllustrationGroup } from './shapes/ShapesInsertButton'
import type { ShapeKind } from './shapes/catalog'
import { shapeGeometry, asNative} from './sheet-shape/geometry'
import {
  newShape, useDefaultShapeStyle,
  DEFAULT_SHAPE_WIDTH, DEFAULT_SHAPE_HEIGHT, type DefaultShapeStyle,
} from './sheet-shape/defaults'
// Canvas painting of a picture's frame (pictures are drawn, not DOM overlays).
import { drawImageBorder, drawImageShadow } from './sheet-object/imageFrame'
// Shared object dialogs (controlled: value in, next value out).
import { AltTextDialog } from './sheet-object/AltTextDialog'
import { SizePropsDialog } from './sheet-object/SizePropsDialog'
import { FormatObjectDialog } from './sheet-object/FormatObjectDialog'
import { MoveObjectDialog } from './sheet-object/MoveObjectDialog'
import { ObjectLinkDialog } from './sheet-object/ObjectLinkDialog'
import { NameDialog } from './sheet-object/NameDialog'
import { WizardPreview } from './sheet-chart/wizard/Preview'
import { CHART_CATALOG, applySubtype } from './sheet-chart/wizard/catalog'
import { ChartThumb } from './sheet-chart/wizard/thumbs'
import { useSystemFonts } from './systemAssets'
import CollaboratorsDialog from './CollaboratorsDialog'
import { FormulaInput } from './FormulaInput'
import { parseRefs, refBounds, nameTokenAt, argContextAt, parseSyntaxArgs } from './formula-refs'
import * as Y from 'yjs'
import { Awareness } from 'y-protocols/awareness'
import { useCollab } from './collab/collabProvider'
import { collabRoom, useCollabEpoch, type ReplacedReason } from './collab/collabEpoch'
import { CollabReplacedBanner, useCollabReload } from './collab/ReplacedBanner'
import { usePresenceUsers, PresenceAvatarList, userColor, usePublishCursor, RemoteCursors, type PresenceUser } from './collab/presence'
import { useAuthStore } from '@kubuno/sdk'
import { evaluate, formatValue, formatCode, colToIndex, indexToCol, computeSpills, computeCondFormats, type SpillIndex, type CondStyle } from './formula-engine'
import { drawCfIcon } from './cfIcons'
import { fillSeries } from './fill-series'

const rangeAsc  = (a: number, b: number): number[] => { const o: number[] = []; for (let i = a; i <= b; i++) o.push(i); return o }
const rangeDesc = (a: number, b: number): number[] => { const o: number[] = []; for (let i = a; i >= b; i--) o.push(i); return o }

// Décale les références relatives d'une formule de (dCol, dRow) - pour le
// copier/coller et la recopie (les refs `$` restent figées).
function translateFormula(f: string, dCol: number, dRow: number): string {
  return f.replace(/(\$?)([A-Za-z]{1,3})(\$?)(\d+)/g, (_m, ad: string, col: string, ar: string, row: string) => {
    let c = colToIndex(col.toUpperCase()) + (ad ? 0 : dCol)
    let r = parseInt(row) + (ar ? 0 : dRow)
    if (c < 0 || r < 1) return '#REF!'
    return `${ad}${indexToCol(c)}${ar}${r}`
  })
}
import katex from 'katex'
import 'katex/dist/katex.min.css'
import LatexEditor from './LatexEditor'
import { Dropdown, Button, StartPage, ColorField, GradientField, gradientToCss, rgbaFromHex, DEFAULT_GRADIENT, ColorSwatchPicker, AnchoredPopover, MenuDropdown, FloatingWindow, FontPicker, FontSizeField, type MenuItem, Checkbox, ConfirmDialog } from '@ui'
import { OfficeShell } from './shell/OfficeShell'
import { SaveButton } from './ribbon/SaveButton'
import { ShareButton } from './ribbon/ShareButton'
import { UndoRedoButtons } from './ribbon/UndoRedoButtons'
import { clipboardGroup } from './ribbon/clipboardGroup'
import type { RibbonTab } from './ribbon/types'
import { StatusBar, StatusButton, StatusSep, StatusSpacer, StatusZoom } from './shell/StatusBar'
import { MacrosMenu } from './macros/MacrosMenu'
import NameManagerDialog from './NameManagerDialog'
import ConditionalFormatDialog from './ConditionalFormatDialog'
import type { CondBlock } from './formula-engine'
import DataValidationDialog from './DataValidationDialog'
import { validateValue, isCheckbox, hasDropdown, type DVBlock, type DataValidation } from './data-validation'
import type { OutlineGroup } from './api'
import SortDialog, { type SortColumn, type SortLevel } from './SortDialog'
import PivotDialog, { type PivotColumn, type PivotResult } from './PivotDialog'
import { buildPivot, distinctValues } from './pivot-engine'
import PrintDialog from './PrintDialog'
import SheetProtectDialog from './SheetProtectDialog'
import { createSheetProtection, verifySheetPassword } from './sheetProtect'
import WorkbookEncryptDialog from './WorkbookEncryptDialog'
import { isUnlocked as wbIsUnlocked, beginEncryption, unlockWorkbook, forgetWorkbookKey } from './wbEncryption'
import { DEFAULT_PRINT_OPTIONS, type PrintGrid, type PrintCell, type PrintObject, type PrintOptions } from './sheetPrint'
import { FUNCTION_CATALOG, ALL_FN_NAMES, CAT_COLOR as FN_CAT_COLOR, CAT_LABEL as FN_CAT_LABEL, type CatalogFn } from './formula-catalog'
import FunctionBrowserDialog from './FunctionBrowserDialog'
import { rankFunctions, applyF4, autoPair, autoBalance, normalizeFormula, errorHelp, didYouMean } from './formula-edit'
import { appAlert, appConfirm, appPrompt } from './macros/FormRuntime'
import { THEME_SPREADSHEET } from './ribbon/officeThemes'
import { ModuleHome, useFileTab, backstageLabels, BackstageInfo } from './ribbon/ModuleBackstage'
import { useOpenError } from './ribbon/useOpenError'
import type { StartPageRecentItem, StartPageTab } from '@ui'
import { pickImageSrc } from './imagePicker'
import { ModuleFileBrowser } from '@kubuno/drive'
import type { FileItem } from '@kubuno/drive'
// Random id for floating objects. Unlike crypto.randomUUID, this also works in
// insecure (plain-HTTP) contexts where randomUUID is undefined.
function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6)
}

// ── Formula autocomplete ──────────────────────────────────────────────────────

const FORMULA_FUNCTIONS = [
  { name: 'SUM',        descKey: 'sheet_fn_sum',       syntax: 'SUM(nombre1, ...)' },
  { name: 'AVERAGE',    descKey: 'sheet_fn_average',   syntax: 'AVERAGE(nombre1, ...)' },
  { name: 'COUNT',      descKey: 'sheet_fn_count',     syntax: 'COUNT(val1, ...)' },
  { name: 'COUNTA',     descKey: 'sheet_fn_counta',    syntax: 'COUNTA(val1, ...)' },
  { name: 'MIN',        descKey: 'sheet_fn_min',       syntax: 'MIN(nombre1, ...)' },
  { name: 'MAX',        descKey: 'sheet_fn_max',       syntax: 'MAX(nombre1, ...)' },
  { name: 'IF',         descKey: 'sheet_fn_if',        syntax: 'IF(condition, si_vrai, si_faux)' },
  { name: 'IFERROR',    descKey: 'sheet_fn_iferror',   syntax: 'IFERROR(valeur, si_erreur)' },
  { name: 'AND',        descKey: 'sheet_fn_and',       syntax: 'AND(val1, val2, ...)' },
  { name: 'OR',         descKey: 'sheet_fn_or',        syntax: 'OR(val1, val2, ...)' },
  { name: 'NOT',        descKey: 'sheet_fn_not',       syntax: 'NOT(valeur)' },
  { name: 'ROUND',      descKey: 'sheet_fn_round',     syntax: 'ROUND(nombre, décimales)' },
  { name: 'FLOOR',      descKey: 'sheet_fn_floor',     syntax: 'FLOOR(nombre, [multiple])' },
  { name: 'CEILING',    descKey: 'sheet_fn_ceiling',   syntax: 'CEILING(nombre, [multiple])' },
  { name: 'ABS',        descKey: 'sheet_fn_abs',       syntax: 'ABS(nombre)' },
  { name: 'MOD',        descKey: 'sheet_fn_mod',       syntax: 'MOD(nombre, diviseur)' },
  { name: 'POWER',      descKey: 'sheet_fn_power',     syntax: 'POWER(nombre, exposant)' },
  { name: 'SQRT',       descKey: 'sheet_fn_sqrt',      syntax: 'SQRT(nombre)' },
  { name: 'SUMIF',      descKey: 'sheet_fn_sumif',     syntax: 'SUMIF(plage, critère, [plage_somme])' },
  { name: 'COUNTIF',    descKey: 'sheet_fn_countif',   syntax: 'COUNTIF(plage, critère)' },
  { name: 'AVERAGEIF',  descKey: 'sheet_fn_averageif', syntax: 'AVERAGEIF(plage, critère, [plage_moy])' },
  { name: 'VLOOKUP',    descKey: 'sheet_fn_vlookup',   syntax: 'VLOOKUP(valeur, plage, colonne, [exact])' },
  { name: 'HLOOKUP',    descKey: 'sheet_fn_hlookup',   syntax: 'HLOOKUP(valeur, plage, ligne, [exact])' },
  { name: 'INDEX',      descKey: 'sheet_fn_index',     syntax: 'INDEX(plage, ligne, [colonne])' },
  { name: 'MATCH',      descKey: 'sheet_fn_match',     syntax: 'MATCH(valeur, plage, [type])' },
  { name: 'LEN',        descKey: 'sheet_fn_len',       syntax: 'LEN(texte)' },
  { name: 'LEFT',       descKey: 'sheet_fn_left',      syntax: 'LEFT(texte, [nb_car])' },
  { name: 'RIGHT',      descKey: 'sheet_fn_right',     syntax: 'RIGHT(texte, [nb_car])' },
  { name: 'MID',        descKey: 'sheet_fn_mid',       syntax: 'MID(texte, début, nb_car)' },
  { name: 'TRIM',       descKey: 'sheet_fn_trim',      syntax: 'TRIM(texte)' },
  { name: 'UPPER',      descKey: 'sheet_fn_upper',     syntax: 'UPPER(texte)' },
  { name: 'LOWER',      descKey: 'sheet_fn_lower',     syntax: 'LOWER(texte)' },
  { name: 'CONCAT',     descKey: 'sheet_fn_concat',    syntax: 'CONCAT(texte1, texte2, ...)' },
  { name: 'TEXT',       descKey: 'sheet_fn_text',      syntax: 'TEXT(valeur, format)' },
  { name: 'TODAY',      descKey: 'sheet_fn_today',     syntax: 'TODAY()' },
  { name: 'NOW',        descKey: 'sheet_fn_now',       syntax: 'NOW()' },
  { name: 'YEAR',       descKey: 'sheet_fn_year',      syntax: 'YEAR(date)' },
  { name: 'MONTH',      descKey: 'sheet_fn_month',     syntax: 'MONTH(date)' },
  { name: 'DAY',        descKey: 'sheet_fn_day',       syntax: 'DAY(date)' },
  { name: 'ISBLANK',    descKey: 'sheet_fn_isblank',   syntax: 'ISBLANK(valeur)' },
  { name: 'ISNUMBER',   descKey: 'sheet_fn_isnumber',  syntax: 'ISNUMBER(valeur)' },
  { name: 'ISTEXT',     descKey: 'sheet_fn_istext',    syntax: 'ISTEXT(valeur)' },
]
type FormulaFn = typeof FORMULA_FUNCTIONS[number]
// Noms de fonctions valides (pour souligner les fautes dans la barre de formule).
const FN_NAMES = new Set(FORMULA_FUNCTIONS.map(f => f.name))

// Catégorie de chaque fonction → couleur « pertinente » dans l'autocomplétion
// (math = bleu, stat = cyan, logique = violet, recherche = vert, texte = orange,
//  date = rouge, info = brun). Donne un repère visuel comme dans Google Sheets.
type FnCat = 'math' | 'stat' | 'logical' | 'lookup' | 'text' | 'date' | 'info'
const FN_CATEGORY: Record<string, FnCat> = {
  SUM: 'math', ROUND: 'math', FLOOR: 'math', CEILING: 'math', ABS: 'math', MOD: 'math', POWER: 'math', SQRT: 'math',
  AVERAGE: 'stat', COUNT: 'stat', COUNTA: 'stat', MIN: 'stat', MAX: 'stat', SUMIF: 'stat', COUNTIF: 'stat', AVERAGEIF: 'stat',
  IF: 'logical', IFERROR: 'logical', AND: 'logical', OR: 'logical', NOT: 'logical',
  VLOOKUP: 'lookup', HLOOKUP: 'lookup', INDEX: 'lookup', MATCH: 'lookup',
  LEN: 'text', LEFT: 'text', RIGHT: 'text', MID: 'text', TRIM: 'text', UPPER: 'text', LOWER: 'text', CONCAT: 'text', TEXT: 'text',
  TODAY: 'date', NOW: 'date', YEAR: 'date', MONTH: 'date', DAY: 'date',
  ISBLANK: 'info', ISNUMBER: 'info', ISTEXT: 'info',
}
const CAT_COLOR: Record<FnCat, string> = {
  math:    '#1a73e8',
  stat:    '#12b5cb',
  logical: '#9334e6',
  lookup:  '#188038',
  text:    '#e8710a',
  date:    '#d93025',
  info:    '#795548',
}
const fnColor = (name: string): string => CAT_COLOR[FN_CATEGORY[name] ?? 'math']

// Liste d'autocomplétion = catalogue COMPLET (~270 fonctions) enrichi des
// descriptions des fonctions les plus courantes (FORMULA_FUNCTIONS).
type Suggestion = CatalogFn & { descKey?: string; isName?: boolean }
const DESC_BY_NAME = new Map(FORMULA_FUNCTIONS.map(f => [f.name, f.descKey]))
const SUGGESTIONS: Suggestion[] = FUNCTION_CATALOG.map(f => ({ ...f, descKey: DESC_BY_NAME.get(f.name) }))

// ── Constants ─────────────────────────────────────────────────────────────────

// Dimensions à l'échelle d'Excel : 16 384 colonnes (A..XFD) × 1 048 576 lignes.
// On n'affiche/calcule JAMAIS tout d'un coup : la grille est virtualisée (canvas =
// fenêtre visible), la géométrie des lignes est analytique (pas de tableau de 1M),
// et les boucles « tout le tableur » sont bornées à la plage RÉELLEMENT utilisée.
const MAX_COLS = 16384
const MAX_ROWS = 1048576
const DEFAULT_COL_WIDTH = 100
const DEFAULT_ROW_HEIGHT = 24
const ROW_HEADER_WIDTH = 46
const COL_HEADER_HEIGHT = 24

// Accès colonne ⇄ nom sans allouer 16 384 chaînes : un Proxy qui calcule à la volée
// via indexToCol/colToIndex. `COLS[c]` (nom), `COLS.indexOf(nom)` (index), `COLS.length`
// restent identiques au code existant (zéro churn) mais en O(1)/O(log) sans tableau.
const COLS = new Proxy([] as unknown as string[], {
  get(_t, prop) {
    if (prop === 'indexOf') return (name: unknown) => colToIndex(String(name))
    if (prop === 'length')  return MAX_COLS
    if (typeof prop === 'string' && /^[0-9]+$/.test(prop)) return indexToCol(Number(prop))
    return (Array.prototype as unknown as Record<PropertyKey, unknown>)[prop as PropertyKey]
  },
})

// ── Helpers ───────────────────────────────────────────────────────────────────

// Constrain a fill-handle drag to a SINGLE axis (Excel behaviour): the fill grows
// either vertically (the source columns, more rows) or horizontally (the source
// rows, more columns) - never a 2-D block. The axis is chosen by whichever
// direction the pointer travelled furthest OUTSIDE the source range.
type FillBox = { c1: number; c2: number; r1: number; r2: number; axis: 'v' | 'h' | 'none' }
function fillBounds(fs: { c1: number; c2: number; r1: number; r2: number }, to: { col: string; row: number }): FillBox {
  const fc = COLS.indexOf(to.col)
  const outRow = to.row < fs.r1 ? fs.r1 - to.row : to.row > fs.r2 ? to.row - fs.r2 : 0
  const outCol = fc   < fs.c1 ? fs.c1 - fc   : fc   > fs.c2 ? fc   - fs.c2 : 0
  if (outRow === 0 && outCol === 0) return { c1: fs.c1, c2: fs.c2, r1: fs.r1, r2: fs.r2, axis: 'none' }
  if (outRow >= outCol) return { c1: fs.c1, c2: fs.c2, r1: Math.min(fs.r1, to.row), r2: Math.max(fs.r2, to.row), axis: 'v' }
  return { c1: Math.min(fs.c1, fc), c2: Math.max(fs.c2, fc), r1: fs.r1, r2: fs.r2, axis: 'h' }
}

function cellKey(col: string, row: number) { return `${col}${row}` }

function cellDisplay(cell: CellData | undefined): string {
  if (!cell) return ''
  if (cell.v === null || cell.v === undefined) return ''
  return String(cell.v)
}

// Valeur numérique d'une cellule (formule évaluée ou nombre brut), sinon null.
function asNumber(s: unknown): number | null {
  if (typeof s === 'number') return s
  if (typeof s === 'string' && s !== '' && !isNaN(Number(s))) return Number(s)
  return null
}

function numericValue(cell: CellData | undefined, data: SheetData, key?: string, spill?: SpillIndex): number | null {
  if (!cell) {
    // Empty cell may carry a spilled value from a dynamic-array anchor.
    if (key && spill) return asNumber(spill.values[key])
    return null
  }
  if (cell.f && cell.f.startsWith('=')) {
    if (key && spill?.anchors[key]?.blocked) return null
    const v = evaluate(cell.f, data, undefined, spill)
    const s = Array.isArray(v) ? v[0]?.[0] : v
    return typeof s === 'number' ? s : null
  }
  if (typeof cell.v === 'number') return cell.v
  if (typeof cell.v === 'string' && cell.v !== '' && !isNaN(Number(cell.v))) return Number(cell.v)
  return null
}

// Parse une adresse « B3 » → {c,r} (0-based col, 1-based row), bornée à la grille.
function parseRefAddr(ref: string): { c: number; r: number } | null {
  const m = /^([A-Za-z]{1,3})([0-9]{1,7})$/.exec(ref.trim())
  if (!m) return null
  const c = colToIndex(m[1].toUpperCase()), r = +m[2]
  if (c < 0 || c >= MAX_COLS || r < 1 || r > MAX_ROWS) return null
  return { c, r }
}
// Parse une plage « A1:C5 » (ou une cellule seule) → rectangle de bords inclusifs.
function parseRangeAddr(range: string): { c1: number; r1: number; c2: number; r2: number } | null {
  const parts = range.split(':')
  const a = parseRefAddr(parts[0]); if (!a) return null
  const b = parts[1] ? parseRefAddr(parts[1]) : a; if (!b) return null
  return { c1: Math.min(a.c, b.c), r1: Math.min(a.r, b.r), c2: Math.max(a.c, b.c), r2: Math.max(a.r, b.r) }
}

// Excel-style aggregate of a rectangular selection for the status bar:
// count of non-empty cells + numeric count/sum/avg/min/max (formulas resolved).
// Aggregate the selection. Iterates ONLY the existing cells (+ spilled values) that
// fall inside the rectangle - O(populated cells), not O(area). Selecting a whole
// column (1 048 576 rows) would otherwise scan a million empty cells on every render.
function selectionAggregate(data: SheetData, c1: number, c2: number, r1: number, r2: number, spill?: SpillIndex) {
  let count = 0, num = 0, sum = 0, min = Infinity, max = -Infinity
  const add = (key: string, cell: CellData | undefined) => {
    const m = /^([A-Z]+)([0-9]+)$/.exec(key); if (!m) return
    const c = colToIndex(m[1]), r = +m[2]
    if (c < c1 || c > c2 || r < r1 || r > r2) return
    const spilled = !cell && spill ? spill.values[key] !== undefined : false
    if (!spilled && (!cell || (cell.v == null && !cell.f))) return
    count++
    const n = numericValue(cell, data, key, spill)
    if (n != null && !isNaN(n)) { num++; sum += n; if (n < min) min = n; if (n > max) max = n }
  }
  for (const key in data.cells) add(key, data.cells[key])
  if (spill) for (const key in spill.values) if (!(key in data.cells)) add(key, undefined)
  return { count, num, sum, avg: num ? sum / num : 0, min: num ? min : 0, max: num ? max : 0 }
}

// Applique le format numérique d'une cellule (devise / pourcentage / décimales /
// séparateur de milliers) via Intl, en respectant la langue de l'app.
function formatNumber(n: number, s: NonNullable<CellData['s']>, lang: string): string {
  const dec = s.decimals
  const fmt = s.numFmt
  if (fmt === 'scientific') return n.toExponential(dec ?? 2)
  const opts: Intl.NumberFormatOptions = { useGrouping: s.thousands ?? (fmt === 'currency' || fmt === 'number') }
  if (dec != null) { opts.minimumFractionDigits = dec; opts.maximumFractionDigits = dec }
  else { opts.maximumFractionDigits = (fmt === 'currency' || fmt === 'percent') ? 2 : 10; if (fmt === 'currency') opts.minimumFractionDigits = 2 }
  if (fmt === 'currency') { opts.style = 'currency'; opts.currency = 'EUR' }
  else if (fmt === 'percent') { opts.style = 'percent' }
  try { return new Intl.NumberFormat(lang, opts).format(n) } catch { return String(n) }
}

function resolveValue(cell: CellData | undefined, data: SheetData, key?: string, spill?: SpillIndex): string {
  if (!cell) {
    // Empty cell may show a value spilled from a dynamic-array anchor.
    if (key && spill) { const sv = spill.values[key]; if (sv !== undefined) return formatValue(sv) }
    return ''
  }
  if (cell.f && cell.f.startsWith('=')) {
    if (key && spill?.anchors[key]?.blocked) return '#SPILL!'
    return formatValue(evaluate(cell.f, data, undefined, spill))
  }
  return cellDisplay(cell)
}

// ── Canvas drawing helpers ────────────────────────────────────────────────────

// Builds a CanvasGradient matching the cell's stored Gradient (same convention as
// the CSS gradientToCss helper: angle 0° points up, increasing clockwise).
function makeCanvasGradient(
  ctx: CanvasRenderingContext2D, g: import('@ui').Gradient,
  x: number, y: number, w: number, h: number,
): CanvasGradient {
  let grad: CanvasGradient
  if (g.type === 'radial') {
    const cx = x + w / 2, cy = y + h / 2
    grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) / 2)
  } else {
    const cx = x + w / 2, cy = y + h / 2
    const dx = Math.sin(g.angle * Math.PI / 180), dy = -Math.cos(g.angle * Math.PI / 180)
    const half = (Math.abs(dx) * w + Math.abs(dy) * h) / 2
    grad = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half)
  }
  for (const s of [...g.stops].sort((a, b) => a.position - b.position)) {
    grad.addColorStop(Math.min(1, Math.max(0, s.position / 100)), rgbaFromHex(s.color, s.opacity))
  }
  return grad
}

// Small funnel glyph drawn in a column header (filter affordance). Filled blue when
// the column has an active filter, hollow grey otherwise.
// Bouton de plan (outline) : un carré avec « − » (groupe ouvert) ou « + » (réduit).
const OUTLINE_BTN = 11
function drawOutlineToggle(ctx: CanvasRenderingContext2D, x: number, y: number, collapsed: boolean) {
  const bs = OUTLINE_BTN
  ctx.save()
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#5f6368'; ctx.lineWidth = 1
  ctx.fillRect(x + 0.5, y + 0.5, bs, bs); ctx.strokeRect(x + 0.5, y + 0.5, bs, bs)
  ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 1.4; ctx.beginPath()
  ctx.moveTo(x + 3, y + bs / 2 + 0.5); ctx.lineTo(x + bs - 2, y + bs / 2 + 0.5)
  if (collapsed) { ctx.moveTo(x + bs / 2 + 0.5, y + 3); ctx.lineTo(x + bs / 2 + 0.5, y + bs - 2) }
  ctx.stroke()
  ctx.restore()
}

function drawFunnel(ctx: CanvasRenderingContext2D, cx: number, cy: number, active: boolean) {
  const w = 9, h = 8, x = cx - w / 2, y = cy - h / 2
  ctx.save()
  ctx.strokeStyle = active ? '#1a73e8' : '#9aa0a6'
  ctx.fillStyle = active ? '#1a73e8' : '#9aa0a6'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x, y); ctx.lineTo(x + w, y)
  ctx.lineTo(x + w * 0.6, y + h * 0.5); ctx.lineTo(x + w * 0.6, y + h)
  ctx.lineTo(x + w * 0.4, y + h * 0.78); ctx.lineTo(x + w * 0.4, y + h * 0.5)
  ctx.closePath()
  if (active) ctx.fill(); else ctx.stroke()
  ctx.restore()
}

// Greedy word-wrap of `text` to fit `maxWidth` (px) using the ctx's current font.
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (line && ctx.measureText(test).width > maxWidth) { lines.push(line); line = word }
    else line = test
  }
  if (line) lines.push(line)
  return lines
}

// ── Border selector glyphs ──────────────────────────────────────────────────

// Glyphes du sélecteur de bordures : grille grise faible + arêtes actives en bleu.
function borderGlyph(edges: { t?: boolean; r?: boolean; b?: boolean; l?: boolean; inner?: boolean }) {
  const A = '#1a73e8', G = '#bdc1c6'
  return (
    <svg width="18" height="18" viewBox="0 0 18 18">
      {/* contour faible */}
      <rect x="2" y="2" width="14" height="14" fill="none" stroke={G} strokeWidth="1" />
      {/* arêtes actives */}
      {edges.t && <line x1="2" y1="2"  x2="16" y2="2"  stroke={A} strokeWidth="2" />}
      {edges.b && <line x1="2" y1="16" x2="16" y2="16" stroke={A} strokeWidth="2" />}
      {edges.l && <line x1="2" y1="2"  x2="2"  y2="16" stroke={A} strokeWidth="2" />}
      {edges.r && <line x1="16" y1="2" x2="16" y2="16" stroke={A} strokeWidth="2" />}
      {edges.inner && <>
        <line x1="9" y1="2" x2="9" y2="16" stroke={A} strokeWidth="2" />
        <line x1="2" y1="9" x2="16" y2="9" stroke={A} strokeWidth="2" />
      </>}
    </svg>
  )
}
const BorderIcon = {
  all:    borderGlyph({ t: true, r: true, b: true, l: true, inner: true }),
  inner:  borderGlyph({ inner: true }),
  outer:  borderGlyph({ t: true, r: true, b: true, l: true }),
  none:   borderGlyph({}),
  top:    borderGlyph({ t: true }),
  bottom: borderGlyph({ b: true }),
  left:   borderGlyph({ l: true }),
  right:  borderGlyph({ r: true }),
}

// ── Cell editor overlay ───────────────────────────────────────────────────────
// In the canvas grid, only the cell being edited needs a real DOM input. It is
// positioned absolutely over the canvas in content (scrollable) coordinates.

interface CellEditorProps {
  col: string
  row: number
  left: number
  top: number
  width: number
  height: number
  value: string
  onChange: (val: string, el: HTMLInputElement) => void
  onSelect: (el: HTMLInputElement) => void
  onCommit: (col: string, row: number, val: string) => void
  onAbort: () => void
  assistKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => boolean
  formulaKey?: (e: React.KeyboardEvent<HTMLInputElement>, el: HTMLInputElement) => boolean
  names?: Set<string>
  onArrow: (dir: 'up' | 'down' | 'left' | 'right') => void
  onTab: (shift: boolean) => void
  fontSize?: number
}

function CellEditor({
  col, row, left, top, width, height, value,
  onChange, onSelect, onCommit, onAbort, assistKeyDown, formulaKey, names, onArrow, onTab, fontSize = 13,
}: CellEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.focus()
    const n = el.value.length
    el.setSelectionRange(n, n)   // caret en fin (compatible avec la saisie directe d'un caractère)
    onSelect(el)                 // enregistre l'input actif (activeInputRef) → active le point mode dès l'ouverture
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (assistKeyDown(e)) return   // autocomplétion ouverte : ↑↓/Tab/Entrée/Échap lui reviennent
    if (formulaKey?.(e, e.currentTarget)) return   // F4 ($), auto-fermeture ( " )
    // Enter commits then moves to the next row (Shift+Enter = previous), like Excel/Sheets.
    if (e.key === 'Enter') { onCommit(col, row, e.currentTarget.value); onArrow(e.shiftKey ? 'up' : 'down'); e.preventDefault() }
    if (e.key === 'Escape') { onAbort(); e.preventDefault() }
    if (e.key === 'Tab') { onCommit(col, row, e.currentTarget.value); onTab(e.shiftKey); e.preventDefault() }
    if (e.key === 'ArrowUp')    { onCommit(col, row, e.currentTarget.value); onArrow('up');    e.preventDefault() }
    if (e.key === 'ArrowDown')  { onCommit(col, row, e.currentTarget.value); onArrow('down');  e.preventDefault() }
    if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0)
      { onCommit(col, row, e.currentTarget.value); onArrow('left');  e.preventDefault() }
    if (e.key === 'ArrowRight' && e.currentTarget.selectionStart === e.currentTarget.value.length)
      { onCommit(col, row, e.currentTarget.value); onArrow('right'); e.preventDefault() }
  }

  return (
    <FormulaInput
      inputRef={inputRef}
      value={value}
      knownFunctions={ALL_FN_NAMES}
      names={names}
      onChange={e => onChange(e.target.value, e.target)}
      onSelect={e => onSelect(e.currentTarget)}
      onKeyDown={handleKeyDown}
      onBlur={e => onCommit(col, row, e.target.value)}
      containerStyle={{
        position: 'absolute', left, top, width, height, zIndex: 20,
        border: '2px solid #1a73e8', background: 'white', boxSizing: 'border-box',
      }}
      inputStyle={{
        width: '100%', height: '100%', padding: '0 4px',
        fontSize, fontFamily: 'inherit', border: 'none', outline: 'none', boxSizing: 'border-box',
      }}
    />
  )
}

// ── Column filter popup ───────────────────────────────────────────────────────
// Lists the distinct displayed values of a column with checkboxes; applying keeps
// only the checked values (null = no filter, i.e. all values allowed).

function ColumnFilterPopup({ x, y, values, initialAllowed, onApply, onClose, t }: {
  x: number; y: number; values: string[]; initialAllowed: Set<string> | null
  onApply: (allowed: Set<string> | null) => void; onClose: () => void
  t: TFunction<'office'>
}) {
  const [checked, setChecked] = useState<Set<string>>(() => initialAllowed ? new Set(initialAllowed) : new Set(values))
  const [q, setQ] = useState('')
  const shown = values.filter(v => v.toLowerCase().includes(q.toLowerCase()))
  const toggle = (v: string) => setChecked(prev => { const n = new Set(prev); if (n.has(v)) n.delete(v); else n.add(v); return n })
  const label = (v: string) => v === '' ? t('sheet_filter_blanks', '(Vides)') : v
  const apply = () => { onApply(checked.size === values.length ? null : new Set(checked)); onClose() }

  return (
    <>
      <div className="fixed inset-0 z-[60]" onMouseDown={onClose} />
      <div
        className="fixed z-[61] bg-white border border-[#dadce0] rounded-lg shadow-xl flex flex-col"
        style={{ left: Math.min(x, window.innerWidth - 248), top: y + 4, width: 230, maxHeight: 360 }}
        onMouseDown={e => e.stopPropagation()}
      >
        <div className="p-2 border-b border-[#eee]">
          <input
            autoFocus value={q} onChange={e => setQ(e.target.value)}
            placeholder={t('sheet_filter_search', 'Rechercher…')}
            className="w-full h-7 px-2 text-xs border border-[#dadce0] rounded outline-none"
          />
          <div className="flex gap-3 mt-1.5 text-[11px] text-primary">
            <button onClick={() => setChecked(new Set(values))} className="hover:underline">{t('sheet_filter_all', 'Tout sélectionner')}</button>
            <button onClick={() => setChecked(new Set())} className="hover:underline">{t('sheet_filter_clear', 'Effacer')}</button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto py-1">
          {shown.length === 0 && <div className="px-3 py-2 text-xs text-text-tertiary">-</div>}
          {shown.map(v => (
            <button key={v} onClick={() => toggle(v)} className="w-full flex items-center gap-2 px-3 py-1 hover:bg-[#f1f3f4] text-xs text-left">
              <span className={`w-4 h-4 flex-shrink-0 flex items-center justify-center rounded border ${checked.has(v) ? 'bg-primary border-primary text-white' : 'border-[#bbb]'}`}>
                {checked.has(v) && <CheckIcon size={11} />}
              </span>
              <span className="truncate">{label(v)}</span>
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2 p-2 border-t border-[#eee]">
          <button onClick={apply} className={`px-3 h-7 text-xs rounded bg-primary text-white hover:opacity-90 ${DLG_BTN}`}>{t('common_ok', 'OK')}</button>
          <button onClick={onClose} className={`px-3 h-7 text-xs rounded hover:bg-[#f1f3f4] ${DLG_BTN}`}>{t('common_cancel', 'Annuler')}</button>
        </div>
      </div>
    </>
  )
}

// ── Main SpreadsheetEditor ────────────────────────────────────────────────────

interface SpreadsheetEditorProps {
  ssId: string
  sheetMetas: SheetMeta[]
  onSheetMetasChange: (metas: SheetMeta[]) => void
  onSavingChange?: (saving: boolean) => void   // remonte l'état d'enregistrement à la topbar
  onFlushReady?: (flush: () => void) => void   // surface la fonction de sauvegarde immédiate au parent (bouton « Enregistrer »)
  onPresenceChange?: (users: PresenceUser[]) => void  // remonte les avatars de présence à la topbar
  // Le ruban est construit ICI (où vivent les actions + le style sélectionné) puis
  // remonté au parent qui le rend dans OfficeShell.
  onRibbonChange?: (ribbon: RibbonTab[]) => void
  // Surface les actions Annuler/Rétablir au parent (boutons de l'en-tête, façon flush).
  onUndoRedoReady?: (h: { undo: () => void; redo: () => void }) => void
  onNew?: () => void
  onDuplicate?: () => void
  onPrintReady?: (fn: () => void) => void   // surface l'ouverture du dialogue d'impression au backstage
  /** Collaboration epoch of the spreadsheet (names its Yjs room), and the time
   *  it was fetched: only an epoch fetched after this editor mounted is used. */
  collabEpoch?: number | null
  collabEpochAt?: number
  /** The room was abandoned (content replaced from outside it): reload. */
  onReplaced?: (reason: ReplacedReason) => void
}

const SHEET_FONTS = ['Arial', 'Helvetica', 'Times New Roman', 'Courier New', 'Georgia', 'Verdana']
const SHEET_FONT_SIZES = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24', '28', '36', '48', '72']

function SpreadsheetEditor({ ssId, sheetMetas, onSheetMetasChange, onSavingChange, onFlushReady, onPresenceChange, onRibbonChange, onUndoRedoReady, onNew, onDuplicate, onPrintReady, collabEpoch = null, collabEpochAt = 0, onReplaced }: SpreadsheetEditorProps) {
  const { t, i18n } = useTranslation('office')
  const qc = useQueryClient()
  const fontFamilies = useSystemFonts(SHEET_FONTS)
  const [activeSheetId, setActiveSheetId] = useState<string>(sheetMetas[0]?.id ?? '')
  // Keep a valid active sheet: on first load the sheet list may arrive after mount,
  // and navigating to another spreadsheet reuses this component with a stale id - in
  // both cases fall back to the first sheet (e.g. opening an .xlsx selects sheet 1).
  useEffect(() => {
    if (sheetMetas.length && !sheetMetas.some(m => m.id === activeSheetId)) {
      setActiveSheetId(sheetMetas[0].id)
    }
  }, [sheetMetas, activeSheetId])

  // ── Collaboration temps réel (Yjs) ──────────────────────────────────────────
  // Un Y.Doc par tableur ; les cellules de chaque feuille vivent dans un Y.Map
  // `cells:<sheetId>`. Présence (sélection) via awareness. Room ACL = owner.
  const editorNavigate = useNavigate()
  const ydoc = useMemo(() => new Y.Doc(), [ssId])
  const awareness = useMemo(() => new Awareness(ydoc), [ydoc])
  const authUser = useAuthStore(s => s.user)
  const [collabEmpty, setCollabEmpty] = useState<boolean | null>(null)
  useEffect(() => { setCollabEmpty(null) }, [ssId])
  // Whole-workbook encryption: when on, cells must NOT travel in clear over the Yjs room,
  // so real-time collaboration is disabled (the payload lives encrypted at rest).
  const [wbEncrypted, setWbEncrypted] = useState(false)
  const [unlockTick, setUnlockTick] = useState(0)
  // Content is trusted only once fetched after this mount: the room's name carries
  // the collaboration epoch, and an empty room is seeded from the stored cells - a
  // cached copy from an earlier visit could predate a replacement made elsewhere.
  const [mountedAt] = useState(() => Date.now())
  useEffect(() => {
    void qc.invalidateQueries({ queryKey: ['spreadsheet', ssId] })
    void qc.invalidateQueries({ queryKey: ['spreadsheet-sheet', ssId] })
    void qc.invalidateQueries({ queryKey: ['spreadsheet-allsheets', ssId] })
  }, [qc, ssId])
  const loadedEpoch = collabEpoch !== null && collabEpochAt >= mountedAt ? collabEpoch : null
  // Bound once per mount: another epoch means another room, hence a remount.
  const [boundEpoch, setBoundEpoch] = useState<number | null>(null)
  useEffect(() => {
    if (boundEpoch === null && loadedEpoch !== null) setBoundEpoch(loadedEpoch)
  }, [boundEpoch, loadedEpoch])
  // Every cell save of THIS editor names this epoch (see collab/collabEpoch.ts).
  const collabEpochRef = useRef<number | null>(null)
  collabEpochRef.current = boundEpoch
  // Once the room is known to be abandoned, pending saves are dropped (they would
  // be refused) and reported as lost edits; set below, where the save queue lives.
  const replacedRef = useRef(false)
  const discardPendingRef = useRef<() => boolean>(() => false)
  const { signalClosed, checkEpoch } = useCollabEpoch('spreadsheet', ssId, boundEpoch, (reason) => {
    if (!replacedRef.current) {
      replacedRef.current = true
      if (discardPendingRef.current()) reason = 'stale-save'
    }
    onReplaced?.(reason)
  })
  useCollab(collabRoom('spreadsheet', ssId, boundEpoch ?? 0), ydoc, !!ssId && !wbEncrypted && boundEpoch !== null, {
    awareness, onSync: setCollabEmpty, onReplaced: signalClosed, onConnectionLost: checkEpoch,
  })
  useEffect(() => () => awareness.destroy(), [awareness])
  useEffect(() => {
    if (!authUser) return
    awareness.setLocalStateField('user', {
      id: authUser.id, name: authUser.display_name || authUser.username || authUser.email,
      color: userColor(authUser.id), avatar: authUser.avatar_url,
    })
  }, [awareness, authUser])
  // Présence : curseur souris (coords contenu de la grille, scroll inclus).
  const publishCursor = usePublishCursor(awareness)
  const gridRef = useRef<HTMLDivElement>(null)
  const onGridCursor = useCallback((e: React.MouseEvent) => {
    const el = gridRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    publishCursor({ x: e.clientX - r.left + el.scrollLeft, y: e.clientY - r.top + el.scrollTop })
  }, [publishCursor])
  const cellsMap = useMemo(() => ydoc.getMap<CellData>(`cells:${activeSheetId}`), [ydoc, activeSheetId])
  // Remonte les avatars de présence à la topbar (WorkspaceShell). `presenceUsers`
  // est un nouveau tableau à chaque rendu → on ne remonte qu'au changement de contenu
  // (sinon boucle de rendu parent↔enfant).
  const presenceUsers = usePresenceUsers(awareness, awareness.clientID)
  const lastPresenceRef = useRef('')
  useEffect(() => {
    const json = JSON.stringify(presenceUsers)
    if (json !== lastPresenceRef.current) { lastPresenceRef.current = json; onPresenceChange?.(presenceUsers) }
  })

  // Selection: anchor + range end (for multi-cell selection)
  const [selectedCell, setSelectedCell] = useState<{ col: string; row: number } | null>(null)
  const [rangeEnd,     setRangeEnd]     = useState<{ col: string; row: number } | null>(null)
  const rangeEndRef = useRef(rangeEnd); rangeEndRef.current = rangeEnd
  // Format painter: the captured style to stamp onto the NEXT selected range (null = off).
  const [painterStyle, setPainterStyle] = useState<CellData['s'] | null>(null)
  const painterRef = useRef(painterStyle); painterRef.current = painterStyle
  const painterApplyRef = useRef<() => void>(() => {})
  // Find & Replace.
  const [frOpen, setFrOpen] = useState<false | 'find' | 'replace'>(false)
  const [frFind, setFrFind] = useState('')
  const [frReplace, setFrReplace] = useState('')
  const [frCase, setFrCase] = useState(false)
  const isDragSelecting = useRef(false)
  // Full row/column header selection drag (kind + anchor index/row).
  const headerSelect = useRef<{ kind: 'col' | 'row'; anchor: number } | null>(null)
  // Drag-to-MOVE selected columns/rows by their header: lo..hi = moved block, plus the live
  // insertion boundary (index before which the block drops). `moved` flips once the pointer
  // actually leaves the block, so a plain click still re-selects a single column/row.
  const headerMove = useRef<{ axis: 'col' | 'row'; lo: number; hi: number; moved: boolean } | null>(null)
  const headerMoveTarget = useRef<number | null>(null)
  const performHeaderMoveRef = useRef<() => void>(() => {})
  // Presse-papier interne (copier/couper une plage) + poignée de recopie.
  const clipboard = useRef<{ cells: (CellData | undefined)[][]; rows: number; cols: number; cut: boolean; originCol: number; originRow: number } | null>(null)
  const fillStart = useRef<{ c1: number; c2: number; r1: number; r2: number } | null>(null)
  const [fillTo, setFillTo] = useState<{ col: string; row: number } | null>(null)
  const isFilling = useRef(false)
  // Animated grey fill-preview rectangle (mirrors the selection tween) + a flag to make the
  // selection SNAP (not animate) right after a fill, so it cleanly replaces the fill rect.
  const animFillRef = useRef<{ x: number; y: number; w: number; h: number; fx: boolean; fy: boolean } | null>(null)
  const fillAnimRaf = useRef<number | null>(null)
  const lastFillKey = useRef<string | null>(null)
  const suppressSelAnim = useRef(false)
  const performFillRef = useRef<() => void>(() => {})

  const [editingCell,      setEditingCell]      = useState<{ col: string; row: number } | null>(null)
  const [cellDraft,        setCellDraft]        = useState('')  // valeur live de la cellule en édition (contrôlée)
  const [editingSheetName, setEditingSheetName] = useState<string | null>(null)
  const [sheetNameDraft,   setSheetNameDraft]   = useState('')

  // Freeze panes: number of rows (from the top) / columns (from the left) that stay
  // pinned while scrolling. Persisted on the sheet (frozen_rows / frozen_cols).
  // Groupes (outline) de lignes / colonnes - façon Excel « Grouper ».
  const [rowGroups, setRowGroups] = useState<OutlineGroup[]>([])
  const [colGroups, setColGroups] = useState<OutlineGroup[]>([])
  const [frozenRows, setFrozenRows] = useState(0)
  const [frozenCols, setFrozenCols] = useState(0)
  // Column filters: colIndex → set of allowed display values (absent = no filter).
  // A row is hidden when any filtered column's cell value is not in its allowed set.
  const [colFilters, setColFilters] = useState<Record<number, Set<string>>>({})
  const [filterMode, setFilterMode] = useState(false)  // show the funnel buttons in headers
  const [filterPopup, setFilterPopup] = useState<{ col: number; x: number; y: number } | null>(null)

  // Formula bar state (independent from cell editing)
  const [fbDraft, setFbDraft] = useState('')
  const formulaBarRef = useRef<HTMLInputElement>(null)
  const formulaAreaRef = useRef<HTMLTextAreaElement>(null)
  const fbActiveRef = useRef(false)
  // Bar geometry: Name Box width and bar height, both user-draggable and remembered
  // per user (backend preferences, so they follow across devices).
  const { prefs: sheetPrefs, update: savePrefs } = useModulePrefs('office', { fbNameWidth: NAME_BOX_DEFAULT, fbHeight: BAR_ROW_HEIGHT })
  const [nameBoxWidth, setNameBoxWidth] = useState(sheetPrefs.fbNameWidth)
  const [barHeight, setBarHeight] = useState(sheetPrefs.fbHeight)
  const nameBoxWidthStart = useRef(nameBoxWidth)
  const barHeightStart = useRef(barHeight)
  const lastExpandedHeight = useRef<number | undefined>(undefined)

  const [barFocused, setBarFocused] = useState(false)

  // Autocomplete / assistance de formule (barre OU cellule)
  const [acOpen,        setAcOpen]        = useState(false)
  const [acSuggestions, setAcSuggestions] = useState<Suggestion[]>([])
  const [acIdx,         setAcIdx]         = useState(0)
  const [argInfo,       setArgInfo]       = useState<{ name: string; argIndex: number } | null>(null)
  // « Vouliez-vous dire ? » pour une fonction mal orthographiée (prévention #NOM?).
  const [dymHint,       setDymHint]       = useState<{ typed: string; suggest: string } | null>(null)
  const ALL_FN_LIST = useMemo(() => [...ALL_FN_NAMES], [])
  // Fonctions récemment insérées (remontées en tête de l'autocomplétion).
  const recentFnsRef = useRef<string[]>([])
  const [assistPos,     setAssistPos]     = useState<{ left: number; top: number } | null>(null)
  const activeInputRef  = useRef<HTMLInputElement | null>(null)
  const activeSetterRef = useRef<(v: string) => void>(() => {})

  // Column / row resize
  const [localColWidths,  setLocalColWidths]  = useState<Record<string, number>>({})
  const [localRowHeights, setLocalRowHeights] = useState<Record<string, number>>({})
  const [localMerges,     setLocalMerges]     = useState<string[]>([])
  const [localPivots,     setLocalPivots]     = useState<PivotDef[]>([])
  const [showGridlines,   setShowGridlines]   = useState(true)
  const [zoom,            setZoom]            = useState(1)   // 1 = 100% ; scale la grille canvas
  const [bordersOpen, setBordersOpen] = useState(false)
  const [freezeOpen, setFreezeOpen] = useState(false)
  const [fillOpen, setFillOpen] = useState(false)
  const [textColorOpen, setTextColorOpen] = useState(false)
  const [nameManagerOpen, setNameManagerOpen] = useState(false)
  const [cfDialogOpen, setCfDialogOpen] = useState(false)
  const [dvDialogOpen, setDvDialogOpen] = useState(false)
  // Menu déroulant ouvert (validation « liste ») sur une cellule.
  const [dvDropdown, setDvDropdown] = useState<{ col: string; row: number; x: number; y: number; values: string[] } | null>(null)
  // Boîte de dialogue de tri multi-colonnes (façon Excel).
  const [sortDialog, setSortDialog] = useState<{ b: { c1: number; r1: number; c2: number; r2: number }; columns: SortColumn[]; headers: boolean; label: string } | null>(null)
  // Boîte de dialogue de tableau croisé dynamique.
  const [pivotDialog, setPivotDialog] = useState<{ b: { c1: number; r1: number; c2: number; r2: number }; columns: PivotColumn[]; label: string; target: string; rows: unknown[][]; editId?: string; initial?: PivotResult } | null>(null)
  const [fnBrowserOpen, setFnBrowserOpen] = useState(false)
  const textColorBtnRef = useRef<HTMLButtonElement>(null)
  const fillBtnRef = useRef<HTMLButtonElement>(null)
  const bordersBtnRef = useRef<HTMLButtonElement>(null)
  const freezeBtnRef = useRef<HTMLButtonElement>(null)
  const insertBtnRef = useRef<HTMLButtonElement>(null)
  const deleteBtnRef = useRef<HTMLButtonElement>(null)
  const symbolsBtnRef = useRef<HTMLButtonElement>(null)
  const equationBtnRef = useRef<HTMLButtonElement>(null)
  const [insertCellsOpen, setInsertCellsOpen] = useState(false)
  const [deleteCellsOpen, setDeleteCellsOpen] = useState(false)
  const [symbolsOpen, setSymbolsOpen] = useState(false)
  const [equationOpen, setEquationOpen] = useState(false)
  const resizingCol = useRef<{ col: string; startX: number; startW: number } | null>(null)
  const resizingRow = useRef<{ row: number; startY: number; startH: number } | null>(null)
  // Canvas grid rendering: the body cells, headers, gridlines and selection are
  // painted on a single viewport-sized <canvas>; only the editing input + overlays
  // remain in the DOM. `hoverEdge` drives the resize cursor on header borders.
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Transparent overlay canvas, stacked ABOVE the floating objects (images on the grid canvas,
  // DOM equations/charts), that paints only the selection chrome - so the selection shows over
  // any object while letting it remain visible underneath. Clipped to the grid body (never over
  // the sticky headers).
  const selCanvasRef = useRef<HTMLCanvasElement>(null)
  // Wraps the content-coord presence overlays (remote selections + cursors). Clipped to the
  // cell area so they never paint OVER the (viewport-pinned) row/column headers. The clip is
  // expressed in content coords and refreshed on scroll - the headers occupy content
  // [sl, sl+ROW_HEADER_WIDTH] × [st, st+COL_HEADER_HEIGHT], i.e. the top/left strip just inside
  // the viewport; clipping those off leaves exactly the visible cell rectangle.
  const presenceClipRef = useRef<HTMLDivElement>(null)
  const updatePresenceClip = useCallback(() => {
    const el = gridRef.current
    // Floating objects (charts, shapes, equations) are DOM overlays living in the
    // SCROLLING content, while the headers are painted on the sticky canvas BELOW
    // them in z-order: without a clip they slide over the frozen headers as soon as
    // the sheet is scrolled. Same fix - and same geometry - as the presence layer.
    const inset = `inset(${el ? el.scrollTop + COL_HEADER_HEIGHT : 0}px 0px 0px ${el ? el.scrollLeft + ROW_HEADER_WIDTH : 0}px)`
    if (el && presenceClipRef.current) presenceClipRef.current.style.clipPath = inset
    if (el && objectClipRef.current) objectClipRef.current.style.clipPath = inset
  }, [])
  const objectClipRef = useRef<HTMLDivElement>(null)
  const [hoverEdge, setHoverEdge] = useState<'col' | 'row' | null>(null)
  // Commentaires de cellule (notes) : info-bulle au survol + éditeur ancré.
  const [commentHover, setCommentHover] = useState<{ left: number; top: number; text: string } | null>(null)
  const [commentEdit, setCommentEdit] = useState<{ col: string; row: number; text: string } | null>(null)
  // Valeur cible (Goal Seek).
  const [gsOpen, setGsOpen] = useState(false)
  const [gsTarget, setGsTarget] = useState('')
  const [gsValue, setGsValue] = useState('')
  const [gsChanging, setGsChanging] = useState('')
  const [gsResult, setGsResult] = useState<{ ok: boolean; x: number; achieved: number } | null>(null)
  // Cursor over a floating object (chart body / resize handle / rotation knob).
  const [objCursor, setObjCursor] = useState<string | null>(null)
  const [armedShape, setArmedShape] = useState<SheetShapeKind | null>(null)
  const armedShapeRef = useRef<SheetShapeKind | null>(null); armedShapeRef.current = armedShape
  // Rubber band in CONTENT coordinates while drawing (null = not drawing).
  const [drawBand, setDrawBand] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const drawBandRef = useRef(drawBand); drawBandRef.current = drawBand

  const resizeCursor = armedShape ? 'crosshair'
    : resizingCol.current || hoverEdge === 'col' ? 'col-resize'
    : resizingRow.current || hoverEdge === 'row' ? 'row-resize'
    : objCursor ?? undefined

  const sheetQuery = useQuery({
    queryKey: ['spreadsheet-sheet', ssId, activeSheetId],
    queryFn:  () => spreadsheetsApi.getSheet(ssId, activeSheetId),
    enabled:  !!activeSheetId,
    staleTime: Infinity,
    // On gère l'état localement (optimiste) + autosauvegarde ; un refetch au
    // retour sur l'onglet écraserait les saisies non encore sauvegardées.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  const sheet = sheetQuery.data
  // Cells fetched after this mount (see `mountedAt`): only those may seed the room.
  const sheetFresh = sheetQuery.dataUpdatedAt >= mountedAt

  // ── Chiffrement du classeur (Agile Encryption façon Excel) ──────────────────
  const wbEnc = sheet?.data?.enc ?? null
  const isWbEncrypted = !!wbEnc
  useEffect(() => { setWbEncrypted(isWbEncrypted) }, [isWbEncrypted])
  // Locked = encrypted but this session hasn't provided the password yet.
  void unlockTick // recompute gate after an unlock
  const wbLocked = isWbEncrypted && !wbIsUnlocked(ssId)

  // Workbook-level defined names (named ranges / values / LAMBDAs), shared across
  // every sheet. Stored in a collaborative Y.Map (persisted with the doc) and fed
  // to the formula engine via `sheetData.names` so formulas can reference them.
  const namesMap = useMemo(() => ydoc.getMap<string>('names'), [ydoc])
  const [definedNames, setDefinedNames] = useState<Record<string, string>>({})
  // Noms définis en MAJUSCULES → coloration des plages nommées dans les formules.
  const definedNamesUpper = useMemo(() => new Set(Object.keys(definedNames).map(n => n.toUpperCase())), [definedNames])
  useEffect(() => {
    const sync = () => { const o: Record<string, string> = {}; namesMap.forEach((v, k) => { o[k] = v }); setDefinedNames(o) }
    sync(); namesMap.observe(sync)
    return () => namesMap.unobserve(sync)
  }, [namesMap])
  const setDefinedName = useCallback((name: string, def: string) => { namesMap.set(name.trim().toUpperCase(), def) }, [namesMap])
  const deleteDefinedName = useCallback((name: string) => { namesMap.delete(name.toUpperCase()) }, [namesMap])

  // Seed workbook names from the backend (e.g. after importing an .xlsx/.ods) into
  // the Y.Map once, when the collab room has none yet.
  const namesSeeded = useRef(false)
  useEffect(() => {
    if (namesSeeded.current || collabEmpty === null || !sheetFresh) return
    const backendNames = sheet?.names
    if (!backendNames || Object.keys(backendNames).length === 0) return
    namesSeeded.current = true
    if (namesMap.size === 0) ydoc.transact(() => { for (const [k, v] of Object.entries(backendNames)) namesMap.set(k.toUpperCase(), v) }, 'local')
  }, [collabEmpty, sheet, sheetFresh, namesMap, ydoc])

  // All sheets' cells by name - required to resolve cross-sheet references
  // ('Feuille'!A1). The active sheet's live cells are overlaid below.
  const activeSheetName = sheetMetas.find(m => m.id === activeSheetId)?.name
  const allSheetsQuery = useQuery({
    queryKey: ['spreadsheet-allsheets', ssId, sheetMetas.map(m => m.id).join(',')],
    queryFn: async () => {
      const out: Record<string, Record<string, CellData>> = {}
      await Promise.all(sheetMetas.map(async m => {
        try { const s = await spreadsheetsApi.getSheet(ssId, m.id); out[m.name] = s.data.cells } catch { out[m.name] = {} }
      }))
      return out
    },
    enabled: sheetMetas.length > 1,
    staleTime: Infinity, refetchOnWindowFocus: false,
  })

  const sheetData: SheetData = useMemo(() => {
    const cells = sheet?.data?.cells ?? {}
    const sheets = allSheetsQuery.data
      ? { ...allSheetsQuery.data, ...(activeSheetName ? { [activeSheetName]: cells } : {}) }
      : undefined
    return { cells, names: definedNames, merges: localMerges, sheets, cf: sheet?.data?.cf ?? [], colStyles: sheet?.data?.colStyles ?? {}, rowStyles: sheet?.data?.rowStyles ?? {} }
  }, [sheet?.data, definedNames, localMerges, allSheetsQuery.data, activeSheetName])

  // Effective style of a cell = column default < row default < cell-specific.
  // Whole-column/row formatting is stored at the col/row level (O(1)) instead of
  // being materialised onto every cell, so it also applies to future-empty cells.
  const colStyles = sheetData.colStyles ?? {}
  const rowStyles = sheetData.rowStyles ?? {}
  const styleAt = useCallback((col: string, row: number, cellS?: CellData['s']): NonNullable<CellData['s']> => {
    const cs = colStyles[col], rs = rowStyles[String(row)]
    if (!cs && !rs) return cellS ?? {}
    return { ...cs, ...rs, ...cellS }
  }, [colStyles, rowStyles])
  const sheetDataRef = useRef(sheetData); sheetDataRef.current = sheetData

  // Dynamic-array spill layout: which empty cells receive values spilled from a
  // formula anchor, and which anchors are blocked (#SPILL!). Recomputed only when
  // the sheet data changes. Drives the renderer, the status-bar aggregate and the
  // spill-aware value resolvers (`A1#` references the whole spilled range).
  const spill = useMemo(() => computeSpills(sheetData), [sheetData])
  const spillRef = useRef(spill); spillRef.current = spill

  // Status-bar aggregate (count/sum/avg/min/max over the selection). Memoised on the
  // selection rectangle + data so it is NOT recomputed (O(cells)) on every unrelated
  // re-render (ribbon dropdowns, zoom, hover…) - only when selection or data changes.
  const selAgg = useMemo(() => {
    if (!selectedCell) return null
    const end = rangeEnd ?? selectedCell
    const a1 = colToIndex(selectedCell.col), a2 = colToIndex(end.col)
    return selectionAggregate(sheetData, Math.min(a1, a2), Math.max(a1, a2), Math.min(selectedCell.row, end.row), Math.max(selectedCell.row, end.row), spill)
  }, [selectedCell, rangeEnd, sheetData, spill])

  // Merged cell ranges: the top-left "anchor" spans the rectangle; the other
  // "covered" cells are hidden. Derived from sheetData.merges (imported or edited).
  const mergeInfo = useMemo(() => {
    const anchors = new Map<string, { c1: number; r1: number; c2: number; r2: number }>()
    const covered = new Map<string, string>()
    for (const ref of (sheetData.merges ?? [])) {
      const b = parseRangeAddr(ref); if (!b) continue
      const aKey = `${COLS[b.c1]}${b.r1}`
      anchors.set(aKey, b)
      // Defensive: a pathological merge (e.g. a whole-column B1:D1048576 sneaking in via
      // import) must not build a million-entry covered map. The anchor still renders as a
      // single spanned block; only far-off covered hit-testing is skipped. Real merges are
      // tiny, so this never trips in practice.
      if ((b.r2 - b.r1 + 1) * (b.c2 - b.c1 + 1) > 100_000) continue
      for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) { const k = `${COLS[c]}${r}`; if (k !== aKey) covered.set(k, aKey) }
    }
    return { anchors, covered }
  }, [sheetData.merges])
  const mergeInfoRef = useRef(mergeInfo); mergeInfoRef.current = mergeInfo

  // Conditional formatting → per-cell style overrides (bg / colour / bold), computed
  // once per data change (evaluates each rule's formula anchored to the cell).
  const cfOverrides = useMemo(() => computeCondFormats(sheetData), [sheetData])

  // Per-sheet default row height (imported from xlsx sheetFormatPr; else the app default).
  const sheetRowH = sheet?.data?.defaultRowHeight ?? DEFAULT_ROW_HEIGHT
  const sheetColW = sheet?.data?.defaultColWidth ?? DEFAULT_COL_WIDTH
  const getColWidth = (col: string) => localColWidths[col] ?? sheetColW
  // Auto-fit: a row WITHOUT an explicit height grows to fit its tallest cell font
  // (e.g. a 48pt title sitting in an otherwise-default row). Rows with a stored
  // height (xlsx customHeight) keep it. ~1.2× the px font size matches Excel/Calc.
  const autoRowHeight = useMemo(() => {
    const m: Record<number, number> = {}
    for (const key in sheetData.cells) {
      const mm = /^([A-Z]+)(\d+)$/.exec(key); if (!mm) continue
      const row = +mm[2]
      if (localRowHeights[String(row)] != null) continue
      const fs = sheetData.cells[key]?.s?.fontSize
      if (!fs) continue
      const h = Math.round(fs * 1.2)
      if (h > sheetRowH && h > (m[row] ?? 0)) m[row] = h
    }
    return m
  }, [sheetData.cells, localRowHeights, sheetRowH])

  // Embedded pictures (imported from xlsx drawings). Held in local state so they can
  // be moved/resized/rotated, then persisted. Decoded into HTMLImageElement objects
  // once each; a bumped tick forces a redraw as each finishes loading.
  const [localImages, setLocalImages] = useState<SheetImage[]>([])
  const localImagesRef = useRef(localImages); localImagesRef.current = localImages
  const [selectedImage, setSelectedImage] = useState<number | null>(null)
  // Index of the picture currently in interactive crop mode (double-click to enter).
  const [cropMode, setCropMode] = useState<number | null>(null)
  const cropModeRef = useRef(cropMode); cropModeRef.current = cropMode
  const sheetImages = localImages
  const imageCache = useRef<Map<string, HTMLImageElement>>(new Map())
  const [imagesTick, setImagesTick] = useState(0)
  useEffect(() => {
    for (const im of sheetImages) {
      if (!imageCache.current.has(im.src)) {
        const el = new Image()
        el.onload = () => setImagesTick(n => n + 1)
        // Cache keyed by the stored (bare) URL; private URLs are signed at load time.
        const bare = im.src
        void signedUrl(bare).then(u => { el.src = u }, () => { el.src = bare })
        imageCache.current.set(im.src, el)
      }
    }
  }, [sheetImages])

  // Mirror what we just persisted into the CACHED sheet. The effect that seeds
  // `localImages` / `localCharts` / `localShapes` / `localEquations` keys on `sheet?.id`
  // and therefore re-reads that cache every time the sheet is left and revisited: without
  // this mirror it would replay the copy loaded before any object was added, and the
  // objects would vanish from the view until a full page reload (they are on the server
  // all along). The floating-object PATCHes echo only the patched key, so the merge is
  // done here rather than from the response.
  const syncSheetObjCache = (patch: Partial<SheetData>) => {
    qc.setQueryData(['spreadsheet-sheet', ssId, activeSheetId], (old: SpreadsheetSheet | undefined) =>
      old ? { ...old, data: { ...old.data, ...patch } } : old)
  }

  // Persist the picture list (position/size/rotation) to the sheet content.
  const saveImagesMut = useMutation({
    mutationFn: (imgs: SheetImage[]) => spreadsheetsApi.updateSheet(ssId, activeSheetId, { images: imgs }),
    onSuccess: (_res, imgs) => syncSheetObjCache({ images: imgs }),
  })

  /**
   * Save SEVERAL object families in ONE request.
   *
   * The sheet PATCH is a read-modify-write of the whole content blob server-side
   * (handlers/spreadsheets.rs): two PATCHes fired in the same tick - say `{charts}`
   * and `{shapes}` - both read the same content and the second one writes back a
   * STALE copy of the other family, silently reverting it. Every group command
   * therefore builds one payload instead of one mutation per kind.
   */
  interface ObjFamilies { charts?: SheetChart[]; shapes?: SheetShape[]; images?: SheetImage[]; equations?: SheetEquation[] }
  const saveObjectsMut = useMutation({
    mutationFn: (p: ObjFamilies) => spreadsheetsApi.updateSheet(ssId, activeSheetId, p),
    onSuccess: (_res, p) => syncSheetObjCache(p),
  })
  const persistObjects = (p: ObjFamilies) => {
    if (!p.charts && !p.shapes && !p.images && !p.equations) return
    if (p.charts) setLocalCharts(p.charts)
    if (p.shapes) setLocalShapes(p.shapes)
    if (p.images) setLocalImages(p.images)
    if (p.equations) setLocalEquations(p.equations)
    saveObjectsMut.mutate(p)
  }

  // Equation objects (LaTeX → KaTeX), floating DOM overlays over the grid.
  const [localEquations, setLocalEquations] = useState<SheetEquation[]>([])
  const localEquationsRef = useRef(localEquations); localEquationsRef.current = localEquations
  const [selectedEq, setSelectedEq] = useState<string | null>(null)
  const selectedEqRef = useRef(selectedEq); selectedEqRef.current = selectedEq
  const [editingEq, setEditingEq] = useState<{ id: string; latex: string } | null>(null)
  const [eqMenu, setEqMenu] = useState<{ x: number; y: number; id: string } | null>(null)
  // Chart objects (SVG, computed from a cell range), floating over the grid.
  const [localCharts, setLocalCharts] = useState<SheetChart[]>([])
  const localChartsRef = useRef(localCharts); localChartsRef.current = localCharts
  const [selectedChart, setSelectedChart] = useState<string | null>(null)
  const selectedChartRef = useRef(selectedChart); selectedChartRef.current = selectedChart
  // Set when a mousedown grabbed a chart, so the trailing `click` on the grid
  // container does not also select the cell underneath (same guard as pictures).
  const chartClickGuard = useRef(false)
  // Chart wizard (Calc-style 4 steps): creation (editId undefined) or edition of an existing chart.
  // `step` lands the wizard on a given page: the context menu's « Modifier le type de
  // graphique… » opens it on Type, « Sélectionner des données… » on Plage de données.
  const [chartWizard, setChartWizard] = useState<{ chart: SheetChart; editId?: string; step?: ChartWizardStep } | null>(null)
  // Ribbon chart gallery (type/subtype thumbnails, direct insertion).
  const [chartGalleryOpen, setChartGalleryOpen] = useState(false)
  const chartGalleryBtnRef = useRef<HTMLButtonElement>(null)
  // Shape objects (preset geometries drawn as SVG), floating DOM overlays like charts.
  const [localShapes, setLocalShapes] = useState<SheetShape[]>([])
  const localShapesRef = useRef(localShapes); localShapesRef.current = localShapes
  const [selectedShape, setSelectedShape] = useState<string | null>(null)
  const selectedShapeRef = useRef(selectedShape); selectedShapeRef.current = selectedShape
  // Set when a mousedown grabbed a shape, so the trailing `click` on the grid container
  // does not also select the cell underneath (same guard as charts and pictures).
  const shapeClickGuard = useRef(false)
  // Same guard for equations (they are objects like the rest since 2026-07-29).
  const eqClickGuard = useRef(false)
  // Id of the shape whose caption is being typed in place (`ShapeTextEditor`).
  const [editingShape, setEditingShape] = useState<string | null>(null)

  // ── Multi-selection of floating objects ──────────────────────────────────────
  // THE selection (see sheet-object/selection.ts): an ordered list of refs whose
  // LAST entry is the active object. The three single-selection states above hold
  // that active object only - they keep driving everything that is inherently
  // single (crop mode, caption editing, the format dialogs), while this list drives
  // the chrome, the group commands, the context menu and the contextual ribbon tabs.
  const [objSel, setObjSel] = useState<ObjRef[]>([])
  const objSelRef = useRef(objSel); objSelRef.current = objSel
  // Ribbon shape gallery (geometry thumbnails, direct insertion).
  const saveEquationsMut = useMutation({
    mutationFn: (eqs: SheetEquation[]) => spreadsheetsApi.updateSheet(ssId, activeSheetId, { equations: eqs }),
    onSuccess: (_res, eqs) => syncSheetObjCache({ equations: eqs }),
  })
  const persistEquations = (eqs: SheetEquation[]) => { setLocalEquations(eqs); saveEquationsMut.mutate(eqs) }
  // Insert an equation at the active cell. `openEditor` opens the mini editor (for a
  // blank/new equation); predefined gallery equations are inserted directly.
  const insertEquation = (latex = '', openEditor = false) => {
    const col = selectedCell ? COLS.indexOf(selectedCell.col) : 0
    const row = selectedCell ? selectedCell.row : 1
    const bx = (geom.colLeft[col] - ROW_HEADER_WIDTH) / zoom, by = (geom.rowTop[row] - COL_HEADER_HEIGHT) / zoom
    const eq: SheetEquation = { id: crypto.randomUUID(), bx, by, latex }
    persistEquations([...localEquationsRef.current, eq])
    selectObj({ kind: 'equation', id: eq.id })
    if (openEditor) setEditingEq({ id: eq.id, latex: eq.latex })
  }
  const deleteEquation = (id: string) => { persistEquations(localEquationsRef.current.filter(e => e.id !== id)); if (selectedEqRef.current === id) setSelectedEq(null); setEqMenu(null) }
  const renderKatex = (latex: string) => {
    try { return katex.renderToString(latex || '\\,', { displayMode: true, throwOnError: false, strict: false, output: 'html' }) }
    catch { return `<span style="color:#d93025">${(latex || '').replace(/</g, '&lt;')}</span>` }
  }
  /**
   * NATURAL size of each rendered equation, in base px - measured on the KaTeX node
   * itself, since a formula has no intrinsic model size. An equation that has never
   * been resized takes this as its box; once resized (`bw`/`bh`), the rendering is
   * scaled to fill the box and this stays its reference size.
   */
  const eqNatRef = useRef<Record<string, { w: number; h: number }>>({})
  /**
   * One ResizeObserver per equation. Measuring once at mount is NOT enough: KaTeX
   * lays out with fallback metrics and the node grows when its web fonts arrive
   * (36 px → 74 px here), with no React render in between - the hit box would stay
   * frozen at the pre-font size and clicks near the bottom of a formula would fall
   * through to the cell underneath.
   */
  const eqObsRef = useRef<Record<string, ResizeObserver>>({})

  /** Content-space rect of an equation - the SAME contract as charts and shapes. */
  const equationRect = (eq: SheetEquation): ObjRect => {
    const nat = eqNatRef.current[eq.id]
    const bw = eq.bw ?? (nat ? nat.w : 48)
    const bh = eq.bh ?? (nat ? nat.h : 24)
    return {
      x: ROW_HEADER_WIDTH + eq.bx * zoom,
      y: COL_HEADER_HEIGHT + eq.by * zoom,
      w: bw * zoom,
      h: bh * zoom,
      rot: eq.rot ?? 0,
    }
  }
  const equationRectRef = useRef(equationRect); equationRectRef.current = equationRect

  /**
   * Topmost equation (+ handle) under a content-space point. Equations are DOM
   * overlays with NO pointer handler of their own: every gesture goes through the
   * grid container's hit tests, exactly like charts - which is what guarantees a
   * click on a formula never falls through to the cell underneath.
   */
  const eqHitTest = (px: number, py: number): { id: string; handle: ObjHandle } | null => {
    const eqs = localEquationsRef.current
    for (let i = eqs.length - 1; i >= 0; i--) {
      const eq = eqs[i]
      const handle = hitObject(equationRectRef.current(eq), px, py,
        inSelection(objSelRef.current, { kind: 'equation', id: eq.id }), COL_HEADER_HEIGHT)
      if (handle) return { id: eq.id, handle }
    }
    return null
  }

  const patchEquation = (id: string, patch: Partial<SheetEquation>) =>
    setLocalEquations(prev => prev.map(e => (e.id === id ? { ...e, ...patch } : e)))

  /** Move / resize / rotate an equation - the chart drag, with the equation's box. */
  const startEqDrag = (hit: { id: string; handle: ObjHandle }, e: React.MouseEvent) => {
    if (e.button !== 0) return // left button only: a right-click opens the menu
    e.preventDefault()
    eqClickGuard.current = true
    const additive = e.shiftKey || e.ctrlKey || e.metaKey
    selectObj({ kind: 'equation', id: hit.id }, additive)
    if (additive) { didDrag.current = true; return }
    if (hit.handle === 'move' && objSelRef.current.length > 1) { startGroupMove(e); return }
    const eq = localEquationsRef.current.find(x => x.id === hit.id); if (!eq) return
    const r = equationRectRef.current(eq)
    // Bake the box so a never-resized equation becomes box-based for the whole drag.
    const box: ObjBox = { bx: eq.bx, by: eq.by, bw: r.w / zoom, bh: r.h / zoom }
    patchEquation(hit.id, { ...box, rot: r.rot })
    const p = contentFromClient(e.clientX, e.clientY); if (!p) return
    const start = { x: p.x, y: p.y }, z = zoom
    let moved = false
    const onMove = (ev: MouseEvent) => {
      const cp = contentFromClient(ev.clientX, ev.clientY); if (!cp) return
      moved = true
      if (hit.handle === 'rotate') {
        const cx = ROW_HEADER_WIDTH + (box.bx + box.bw / 2) * z, cy = COL_HEADER_HEIGHT + (box.by + box.bh / 2) * z
        patchEquation(hit.id, { rot: rotationFor(cx, cy, cp.x, cp.y, ev.shiftKey) })
        return
      }
      patchEquation(hit.id, applyDrag(box, hit.handle, cp.x - start.x, cp.y - start.y, r.rot, z))
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp)
      didDrag.current = true
      if (moved) saveEquationsMut.mutate(localEquationsRef.current)
    }
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp)
  }

  // ── Chart objects ─────────────────────────────────────────────────────────────
  const saveChartsMut = useMutation({
    mutationFn: (charts: SheetChart[]) => spreadsheetsApi.updateSheet(ssId, activeSheetId, { charts }),
    onSuccess: (_res, charts) => syncSheetObjCache({ charts }),
  })
  const persistCharts = (charts: SheetChart[]) => { setLocalCharts(charts); saveChartsMut.mutate(charts) }
  // « Déplacer le graphique… »: hand the chart over to another sheet. The destination is
  // not loaded in this editor, so its own chart list is read back first and the chart is
  // APPENDED to it - nothing else of that sheet is rewritten. The geometry is baked into
  // an explicit box on the way out: an imported cell anchor means nothing on a sheet
  // with different column widths. Both writes go through the usual sheet PATCH.
  const moveChartMut = useMutation({
    mutationFn: async ({ id, targetSheetId }: { id: string; targetSheetId: string }) => {
      const chart = localChartsRef.current.find(c => c.id === id)
      if (!chart) return
      const box = objBox({ kind: 'chart', id })
      const moved: SheetChart = { ...chart, ...(box ?? {}) }
      const target = await spreadsheetsApi.getSheet(ssId, targetSheetId)
      await spreadsheetsApi.updateSheet(ssId, targetSheetId, { charts: [...(target.data.charts ?? []), moved] })
      persistCharts(localChartsRef.current.filter(c => c.id !== id))
      if (selectedChartRef.current === id) setSelectedChart(null)
    },
    onSuccess: (_res, vars) => {
      setObjMove(null)
      // DROP the destination sheet's cached copy rather than invalidate it: the effect
      // that seeds `localCharts` from a loaded sheet keys on `sheet?.id`, so a refetch
      // that merely replaces the data of an already-seen sheet would not re-seed and the
      // chart would stay invisible until a page reload. Removing the entry makes the
      // next visit a genuine first load.
      qc.removeQueries({ queryKey: ['spreadsheet-sheet', ssId, vars.targetSheetId] })
    },
    onError: err => { console.error('move chart failed', err) },
  })
  // A bare cell ref ("R18") → its numeric value (else its displayed text).
  // Memoized on the sheet revision: ChartView/WizardPreview use its identity as
  // the memo key for data resolution, so charts recompute exactly when a cell
  // (or a formula input) changes - and not on unrelated renders.
  const cellRefVal = useCallback((ref: string): number | string => {
    const m = /^([A-Z]+)(\d+)$/.exec(ref); if (!m) return ''
    const key = `${m[1]}${m[2]}`; const cell = sheetData.cells[key]
    const n = numericValue(cell, sheetData, key, spill)
    return n != null ? n : resolveValue(cell, sheetData, key, spill)
  }, [sheetData, spill])
  // Content-space rect of a chart: explicit box (UI / once manipulated) else its
  // imported cell anchor (EMU offsets, like images). `rot` completes the ObjRect
  // contract shared with the direct-manipulation helpers.
  const chartRect = (chart: SheetChart): ObjRect => {
    const rot = chart.rot ?? 0
    if (chart.bx != null && chart.by != null && chart.bw != null && chart.bh != null) {
      return { x: ROW_HEADER_WIDTH + chart.bx * zoom, y: COL_HEADER_HEIGHT + chart.by * zoom, w: chart.bw * zoom, h: chart.bh * zoom, rot }
    }
    if (chart.fromCol != null && chart.fromRow != null) {
      const EMU = 9525
      const fc = Math.min(Math.max(chart.fromCol, 0), MAX_COLS), fr = Math.min(Math.max(chart.fromRow + 1, 1), MAX_ROWS)
      const x = geom.colLeft[fc] + (chart.fromColOff ?? 0) / EMU * zoom, y = geom.rowTop[fr] + (chart.fromRowOff ?? 0) / EMU * zoom
      let w: number, h: number
      if (chart.toCol != null && chart.toRow != null) {
        const tc = Math.min(Math.max(chart.toCol, 0), MAX_COLS), tr = Math.min(Math.max(chart.toRow + 1, 1), MAX_ROWS)
        w = (geom.colLeft[tc] + (chart.toColOff ?? 0) / EMU * zoom) - x; h = (geom.rowTop[tr] + (chart.toRowOff ?? 0) / EMU * zoom) - y
      } else { w = (chart.extCx ?? 0) / EMU * zoom; h = (chart.extCy ?? 0) / EMU * zoom }
      return { x, y, w, h, rot }
    }
    return { x: ROW_HEADER_WIDTH + (chart.bx ?? 0) * zoom, y: COL_HEADER_HEIGHT + (chart.by ?? 0) * zoom, w: (chart.bw ?? 380) * zoom, h: (chart.bh ?? 240) * zoom, rot }
  }
  const chartRectRef = useRef(chartRect); chartRectRef.current = chartRect
  // A1-range for a NEW chart: the current selection - grown to the contiguous
  // data block when it is a single cell (Calc-like auto range at insertion) -
  // capped to the used extent so a whole-column/row selection yields a finite
  // chart source (not D1:D1048576).
  const chartAutoRange = () => {
    const b = bounds(); if (!b) return 'A1:B5'
    let { c1, r1, c2, r2 } = b
    if (c1 === c2 && r1 === r2) {
      const filled = (c: number, r: number) => {
        if (c < 0 || r < 1 || c > usedBounds.maxCol || r > usedBounds.maxRow) return false
        const cell = sheetData.cells[`${COLS[c]}${r}`]
        return !!cell && (cell.f != null || (cell.v != null && cell.v !== ''))
      }
      const anyInRow = (r: number) => { for (let c = c1; c <= c2; c++) if (filled(c, r)) return true; return false }
      const anyInCol = (c: number) => { for (let r = r1; r <= r2; r++) if (filled(c, r)) return true; return false }
      let grown = true, guard = 0
      while (grown && guard++ < 4096) {
        grown = false
        if (r1 > 1 && anyInRow(r1 - 1)) { r1--; grown = true }
        if (anyInRow(r2 + 1)) { r2++; grown = true }
        if (c1 > 0 && anyInCol(c1 - 1)) { c1--; grown = true }
        if (anyInCol(c2 + 1)) { c2++; grown = true }
      }
    }
    const rEnd = Math.min(r2, Math.max(usedBounds.maxRow, r1)), cEnd = Math.min(c2, Math.max(usedBounds.maxCol, c1))
    return `${COLS[c1]}${r1}:${COLS[cEnd]}${rEnd}`
  }
  // Insert a chart object (from the wizard or the ribbon gallery), placed to
  // the right of the selection with the default 380x240 box.
  const insertChartObj = (proto: SheetChart) => {
    const b = bounds()
    const col = b ? b.c2 + 1 : 2, row = b ? b.r1 : 1
    const bx = (geom.colLeft[Math.min(col, MAX_COLS)] - ROW_HEADER_WIDTH) / zoom, by = (geom.rowTop[row] - COL_HEADER_HEIGHT) / zoom
    const chart: SheetChart = { bw: 380, bh: 240, ...proto, id: uid(), bx, by }
    persistCharts([...localChartsRef.current, chart])
    setSelectedChart(chart.id ?? null); setSelectedImage(null); setSelectedShape(null); setSelectedEq(null); setSelectedCell(null)
  }
  // Chart wizard entry points: creation (Calc defaults: auto-grown range,
  // clustered columns, auto legend) and edition of an existing chart.
  const openChartWizard = () => setChartWizard({ chart: { type: 'bar', range: chartAutoRange() } })
  const openChartWizardEdit = (id: string, step?: ChartWizardStep) => {
    const c = localChartsRef.current.find(x => x.id === id)
    if (c) setChartWizard({ chart: c, editId: id, step })
  }
  const deleteChart = (id: string) => { persistCharts(localChartsRef.current.filter(c => c.id !== id)); if (selectedChartRef.current === id) setSelectedChart(null); setObjMenu(null) }
  // Quarter-turn (or reset) from the context menu; the rotation knob covers free angles.
  const rotateChart = (id: string, deg: number, reset = false) =>
    persistCharts(localChartsRef.current.map(c =>
      c.id === id ? { ...c, rot: reset ? 0 : Math.round((((c.rot ?? 0) + deg) % 360 + 360) % 360) } : c))
  // Duplicate a chart slightly offset. The copy gets an explicit px box (which
  // takes precedence over any imported EMU anchor, both here and at export).
  const duplicateChart = (id: string) => {
    const c = localChartsRef.current.find(x => x.id === id); if (!c) return
    const r = chartRectRef.current(c)
    const copy: SheetChart = {
      ...c, id: uid(),
      bx: (r.x - ROW_HEADER_WIDTH) / zoom + 16, by: (r.y - COL_HEADER_HEIGHT) / zoom + 16,
      bw: r.w / zoom, bh: r.h / zoom,
    }
    persistCharts([...localChartsRef.current, copy])
    setSelectedChart(copy.id ?? null); setObjMenu(null)
  }
  // Topmost chart (+ which handle) under a content-space point - the chart
  // counterpart of `imageHitTest`. Charts render as DOM overlays but ALL their
  // pointer interaction goes through this hit test, so a click can never fall
  // through to the cell underneath. Handles are live for the selected chart only.
  const chartHitTest = (px: number, py: number): { id: string; handle: ObjHandle } | null => {
    const charts = localChartsRef.current
    for (let i = charts.length - 1; i >= 0; i--) {
      const ch = charts[i]; if (!ch.id) continue
      const handle = hitObject(chartRectRef.current(ch), px, py, inSelection(objSelRef.current, { kind: 'chart', id: ch.id }), COL_HEADER_HEIGHT)
      if (handle) return { id: ch.id, handle }
    }
    return null
  }
  const patchChart = (id: string, patch: Partial<SheetChart>) =>
    setLocalCharts(prev => prev.map(c => c.id === id ? { ...c, ...patch } : c))
  // Move / resize (8 handles) / rotate a chart, mirroring the picture behaviour.
  const startChartDrag = (hit: { id: string; handle: ObjHandle }, e: React.MouseEvent) => {
    if (e.button !== 0) return // left button only: a right-click opens the menu
    e.preventDefault()
    // The trailing click fires on the grid container: guard it like pictures do.
    chartClickGuard.current = true
    // Ctrl/Cmd or Shift adds the chart to (or removes it from) the selection and
    // stops there: a modifier click selects, it never drags.
    const additive = e.shiftKey || e.ctrlKey || e.metaKey
    selectObj({ kind: 'chart', id: hit.id }, additive)
    if (additive) { didDrag.current = true; return }
    // Grabbing the body of a multi-selection moves the WHOLE group.
    if (hit.handle === 'move' && objSelRef.current.length > 1) { startGroupMove(e); return }
    const chart = localChartsRef.current.find(c => c.id === hit.id); if (!chart) return
    const r = chartRectRef.current(chart)
    // Bake the full box so an anchor-based (imported) chart becomes box-based for
    // the whole drag and every later patch keeps all four fields populated.
    const box: ObjBox = { bx: (r.x - ROW_HEADER_WIDTH) / zoom, by: (r.y - COL_HEADER_HEIGHT) / zoom, bw: r.w / zoom, bh: r.h / zoom }
    patchChart(hit.id, { ...box, rot: r.rot })
    const p = contentFromClient(e.clientX, e.clientY); if (!p) return
    const start = { x: p.x, y: p.y }, z = zoom
    let moved = false
    const onMove = (ev: MouseEvent) => {
      const cp = contentFromClient(ev.clientX, ev.clientY); if (!cp) return
      moved = true
      if (hit.handle === 'rotate') {
        const cx = ROW_HEADER_WIDTH + (box.bx + box.bw / 2) * z, cy = COL_HEADER_HEIGHT + (box.by + box.bh / 2) * z
        patchChart(hit.id, { rot: rotationFor(cx, cy, cp.x, cp.y, ev.shiftKey) })
        return
      }
      patchChart(hit.id, applyDrag(box, hit.handle, cp.x - start.x, cp.y - start.y, r.rot, z))
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp)
      didDrag.current = true
      if (moved) saveChartsMut.mutate(localChartsRef.current)
    }
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp)
  }
  // Render a chart object at its real pixel size (v2 pipeline: normalize →
  // resolve data → layout → SVG). WizardPreview dispatches cartesian kinds to
  // the real ChartView renderer and keeps a small fallback for pie/radar until
  // their dedicated plots land (single branch point, see wizard/Preview.tsx).
  const renderChart = (chart: SheetChart, w: number, h: number) => (
    <WizardPreview chart={chart} getCell={cellRefVal} width={w} height={h} t={t} />
  )

  // ── Shape objects ─────────────────────────────────────────────────────────────
  // Drawing shapes (rect, arrow, callout…) are DOM overlays rendered by
  // sheet-shape/ShapeView, wired exactly like charts: no pointer handler of their own,
  // every gesture goes through the grid container's hit tests below.
  const saveShapesMut = useMutation({
    mutationFn: (shapes: SheetShape[]) => spreadsheetsApi.updateSheet(ssId, activeSheetId, { shapes }),
    onSuccess: (_res, shapes) => syncSheetObjCache({ shapes }),
  })
  const persistShapes = (shapes: SheetShape[]) => { setLocalShapes(shapes); saveShapesMut.mutate(shapes) }
  // The user's default fill/outline, persisted per user on the BACKEND (never
  // localStorage) - read at insertion, written by « Définir comme style par défaut ».
  const shapeStylePref = useDefaultShapeStyle()
  // Feedback of that command; `appAlert` is unavailable outside the ribbon's Affichage
  // tab (its host lives in the macros menu), so a one-button dialog is used instead.
  const [shapeStyleSaved, setShapeStyleSaved] = useState(false)
  // Same reason, for the notices an object menu raises (empty clipboard…): null = none.
  const [objNotice, setObjNotice] = useState<string | null>(null)

  // Content-space rect of a shape. Unlike charts and pictures a shape has NO imported
  // cell anchor to fall back on (the model requires bx/by/bw/bh), so this is a plain
  // zoom of its box - the very same ObjRect contract the shared helpers read.
  const shapeRect = (s: SheetShape): ObjRect => ({
    x: ROW_HEADER_WIDTH + s.bx * zoom,
    y: COL_HEADER_HEIGHT + s.by * zoom,
    w: s.bw * zoom,
    h: s.bh * zoom,
    rot: s.rot ?? 0,
  })
  const shapeRectRef = useRef(shapeRect); shapeRectRef.current = shapeRect

  // Topmost shape (+ which handle) under a content-space point. Handles are live for
  // the selected shape only, and `COL_HEADER_HEIGHT` lets `hitObject` flip the rotation
  // knob BELOW a shape pinned to the top of the sheet (where the knob would otherwise
  // land in the column headers, which are hit-tested first and would swallow it).
  const shapeHitTest = (px: number, py: number): { id: string; handle: ObjHandle } | null => {
    const shapes = localShapesRef.current
    for (let i = shapes.length - 1; i >= 0; i--) {
      const s = shapes[i]
      const rect = shapeRectRef.current(s)
      const selected = inSelection(objSelRef.current, { kind: 'shape', id: s.id })
      // A line / connector / curve has no frame: only its two ends are grabbable,
      // and its body is the STROKE, not the bounding box (see sheet-shape/lines.ts).
      if (isLineShape(s.kind)) {
        const lh = hitLineShape(s.kind, rect, px, py, selected)
        if (lh) return { id: s.id, handle: lh }
        continue
      }
      // Adjustment knobs first: they sit INSIDE the shape, so the body would
      // otherwise swallow them and start a move instead of a reshape.
      if (s.id === selectedShapeRef.current) {
        // The knobs live in the shape's OWN frame: a rotated shape must have the
        // pointer un-rotated first, exactly like `hitObject` does for the eight
        // resize handles - otherwise they stay where the shape USED to be.
        const lp = toLocal(rect, px, py)
        const ai = hitAdjust(s.kind, rect, lp.lx, lp.ly, s.adj)
        if (ai >= 0) return { id: s.id, handle: `adj${ai}` as ObjHandle }
      }
      const handle = hitObject(rect, px, py, selected, COL_HEADER_HEIGHT)
      if (handle) return { id: s.id, handle }
    }
    return null
  }
  // Local-only patch, used at every mouse move of a drag (one save on mouse up).
  const patchShape = (id: string, patch: Partial<SheetShape>) =>
    setLocalShapes(prev => prev.map(s => s.id === id ? { ...s, ...patch } : s))
  // Persisting patch, for the one-shot commands of the menus and dialogs.
  const persistShapePatch = (id: string, patch: Partial<SheetShape>) =>
    persistShapes(localShapesRef.current.map(s => (s.id === id ? { ...s, ...patch } : s)))

  // Move / resize (8 handles) / free rotation of a shape, mirroring the chart behaviour.
  const startShapeDrag = (hit: { id: string; handle: ObjHandle }, e: React.MouseEvent) => {
    if (e.button !== 0) return // left button only: a right-click opens the menu
    e.preventDefault()
    // The trailing click fires on the grid container: guard it like charts do.
    shapeClickGuard.current = true
    const additive = e.shiftKey || e.ctrlKey || e.metaKey
    selectObj({ kind: 'shape', id: hit.id }, additive)
    if (additive) { didDrag.current = true; return }
    if (hit.handle === 'move' && objSelRef.current.length > 1) { startGroupMove(e); return }
    // Grabbing the frame leaves caption editing (the click already committed the text).
    if (editingShape && editingShape !== hit.id) setEditingShape(null)
    const shape = localShapesRef.current.find(s => s.id === hit.id); if (!shape) return
    const r = shapeRectRef.current(shape)
    const box: ObjBox = { bx: shape.bx, by: shape.by, bw: shape.bw, bh: shape.bh }
    const p = contentFromClient(e.clientX, e.clientY); if (!p) return
    const start = { x: p.x, y: p.y }, z = zoom
    let moved = false
    const onMove = (ev: MouseEvent) => {
      const cp = contentFromClient(ev.clientX, ev.clientY); if (!cp) return
      moved = true
      if (hit.handle === 'rotate') {
        const cx = ROW_HEADER_WIDTH + (box.bx + box.bw / 2) * z, cy = COL_HEADER_HEIGHT + (box.by + box.bh / 2) * z
        // Shift snaps to 15° steps (same as charts and pictures).
        patchShape(hit.id, { rot: rotationFor(cx, cy, cp.x, cp.y, ev.shiftKey) })
        return
      }
      // Yellow knob: reshape the geometry (arrow head, corner radius…) WITHOUT
      // touching the box - the shape keeps its position and size.
      if (typeof hit.handle === 'string' && hit.handle.startsWith('adj')) {
        const idx = Number(hit.handle.slice(3))
        const lp = toLocal(r, cp.x, cp.y)
        patchShape(hit.id, { adj: adjustFromDrag(shape.kind, r, idx, lp.lx, lp.ly, shape.adj) })
        return
      }
      patchShape(hit.id, applyDrag(box, hit.handle, cp.x - start.x, cp.y - start.y, r.rot, z))
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp)
      didDrag.current = true
      if (moved) saveShapesMut.mutate(localShapesRef.current)
    }
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp)
  }

  const deleteShape = (id: string) => {
    persistShapes(localShapesRef.current.filter(s => s.id !== id))
    if (selectedShapeRef.current === id) setSelectedShape(null)
    // Functional form: this also runs from the global key handler, whose closure can be
    // one render behind, and a stale `editingShape` would leave a ghost editor mounted.
    setEditingShape(cur => (cur === id ? null : cur))
    setObjMenu(null); setObjMini(null)
  }
  // Duplicate a shape 16 px off its source, and select the copy.
  const duplicateShape = (id: string) => {
    const s = localShapesRef.current.find(x => x.id === id); if (!s) return
    const copy = { ...s, id: uid(), bx: s.bx + 16, by: s.by + 16 }
    persistShapes([...localShapesRef.current, copy])
    setSelectedShape(copy.id); closeObjMenu()
  }
  // Insert a shape CENTRED on the current selection (Excel drops it at a fixed size and
  // lets you drag it; centring on what the user just selected is the closer intent).
  // It gets the user's own default style, which is exactly what the gallery previewed.
  // ── Drawing a shape ──────────────────────────────────────────────────────────
  // Picking a shape ARMS the tool (crosshair); the user then draws its box on the
  // grid, as in LibreOffice and Office. A shape appearing on its own at a size
  // nobody asked for is the behaviour this replaces. Modifiers follow
  // sd/source/ui/func/fudraw.cxx: Shift = keep proportions (SetOrtho), Alt = draw
  // from the centre (SetCreate1stPointAsCenter), and Ctrl snaps to the cell grid.

  /** Snap a content-space coordinate to the nearest cell edge (Ctrl). */
  const snapToGrid = (px: number, py: number): { x: number; y: number } => {
    const c = colAtX(px), r = rowAtY(py)
    if (c < 0 || r < 1) return { x: px, y: py }
    const x0 = geom.colLeft[c], x1 = geom.colLeft[c + 1]
    const y0 = geom.rowTop[r], y1 = geom.rowTop[r + 1]
    return { x: px - x0 < x1 - px ? x0 : x1, y: py - y0 < y1 - py ? y0 : y1 }
  }

  /**
   * Box drawn between two content points, honouring the modifiers. Thin wrapper
   * over the SHARED rubber band (shapes/draw) so Shift/Alt behave identically in
   * every office sub-editor.
   */
  const bandBetween = (
    a: { x: number; y: number }, b: { x: number; y: number },
    shift: boolean, alt: boolean,
  ) => drawBoxFrom(a.x, a.y, b.x, b.y, { square: shift, fromCentre: alt })

  /** Create the shape for a drawn box (content space), or at the default size. */
  const createShapeAt = (box: { x: number; y: number; w: number; h: number } | null) => {
    const kind = armedShapeRef.current
    if (!kind) return
    const def = shapeDefaultSize(kind as never)
    const small = !box || box.w < 6 || box.h < 6
    const bw = small ? (def?.w ?? DEFAULT_SHAPE_WIDTH) : box.w / zoom
    const bh = small ? (def?.h ?? DEFAULT_SHAPE_HEIGHT) : box.h / zoom
    const bx = Math.max(0, ((box?.x ?? ROW_HEADER_WIDTH) - ROW_HEADER_WIDTH) / zoom - (small ? bw / 2 : 0))
    const by = Math.max(0, ((box?.y ?? COL_HEADER_HEIGHT) - COL_HEADER_HEIGHT) / zoom - (small ? bh / 2 : 0))
    const s = newShape(kind, { bx, by, bw, bh }, shapeStylePref.style)
    persistShapes([...localShapesRef.current, s])
    setSelectedShape(s.id); setSelectedChart(null); setSelectedImage(null); setSelectedEq(null); setSelectedCell(null)
    setArmedShape(null); setDrawBand(null)
  }

  /** Arm the tool: the gallery calls this instead of inserting straight away. */
  const armShape = (kind: SheetShapeKind) => {
    setArmedShape(kind); setDrawBand(null)
    setSelectedShape(null); setSelectedChart(null); setSelectedImage(null)
  }

  const insertShape = (kind: SheetShapeKind) => {
    const b = bounds()
    const c1 = b ? b.c1 : 0, c2 = b ? b.c2 : c1
    const r1 = b ? b.r1 : 1, r2 = b ? b.r2 : r1
    const x1 = geom.colLeft[Math.min(Math.max(c1, 0), MAX_COLS)], x2 = geom.colLeft[Math.min(c2 + 1, MAX_COLS)]
    const y1 = geom.rowTop[Math.min(Math.max(r1, 1), MAX_ROWS)], y2 = geom.rowTop[Math.min(r2 + 1, MAX_ROWS)]
    const bw = DEFAULT_SHAPE_WIDTH, bh = DEFAULT_SHAPE_HEIGHT
    let bx = ((x1 + x2) / 2 - ROW_HEADER_WIDTH) / zoom - bw / 2
    let by = ((y1 + y2) / 2 - COL_HEADER_HEIGHT) / zoom - bh / 2
    bx = Math.max(0, bx); by = Math.max(0, by)
    // Inserting takes the object as the new selection, so the cell selection is gone
    // by the time the NEXT shape is picked: `bounds()` then falls back to A1 and a
    // whole gallery run would stack every shape on the exact same spot. Cascade by the
    // object clipboard's 16 px step until the slot is free, as pasting does.
    const occupied = (x: number, y: number) =>
      localShapesRef.current.some(s => Math.abs(s.bx - x) < 1 && Math.abs(s.by - y) < 1)
    for (let i = 0; i < 64 && occupied(bx, by); i++) { bx += 16; by += 16 }
    const s = newShape(kind, { bx, by, bw, bh }, shapeStylePref.style)
    persistShapes([...localShapesRef.current, s])
    setSelectedShape(s.id); setSelectedChart(null); setSelectedImage(null); setSelectedEq(null); setSelectedCell(null)
  }

  // ── Floating objects: shared layer (charts, pictures, shapes) ─────────────────
  // Type-agnostic plumbing built on `sheet-object/`: the object clipboard, the
  // Excel-style TWO-BLOCK context menu (block 1 = a MiniToolbar card, block 2 = a
  // MenuDropdown whose first item is the Windows-11 row of icon buttons), and the
  // shared dialogs. Each object type only contributes its own menu builders - see
  // the « EXTENSION POINTS » comment below.
  const objClip = useObjClipboard()
  // Anchor of the open object menu: the click point (client coords) + the object.
  // ONE piece of state for BOTH blocks, so dismissing either tears down both.
  // The two blocks are OPENED together and DISMISSED separately, like Excel: using the
  // mini bar closes the menu (it sees a click outside itself) but keeps the bar up so
  // its palette can be used; running a menu command closes both.
  const [objMenu, setObjMenu] = useState<{ x: number; y: number; ref: ObjRef } | null>(null)
  const [objMini, setObjMini] = useState<{ x: number; y: number; ref: ObjRef } | null>(null)
  const closeObjMenu = () => { setObjMenu(null); setObjMini(null) }
  const openObjMenu = (ref: ObjRef, x: number, y: number) => { setObjMenu({ x, y, ref }); setObjMini({ x, y, ref }) }
  // Shared dialogs. Each holds the ObjRef it edits, so one piece of state is both the
  // "is it open" flag and its target; the dialogs themselves are generic and stateless
  // (see sheet-object/*Dialog.tsx). `objFormat` carries the per-TYPE format pane, whose
  // sections are chosen from the ref's kind at the render site.
  const [objAltText, setObjAltText] = useState<ObjRef | null>(null)
  const [objSizeProps, setObjSizeProps] = useState<ObjRef | null>(null)
  const [objFormat, setObjFormat] = useState<ObjRef | null>(null)
  // Tab the format pane opens on: « Police… » lands straight on Texte instead of
  // duplicating a font-only dialog. Reset on every open so it never sticks.
  const [objFormatTab, setObjFormatTab] = useState<'fill' | 'line' | 'text' | undefined>()
  const openObjFormat = (ref: ObjRef, tab?: 'fill' | 'line' | 'text') => {
    setObjFormatTab(tab); setObjFormat(ref); closeObjMenu()
  }
  const [objLink, setObjLink] = useState<ObjRef | null>(null)
  // « Déplacer le graphique… »: the chart whose sheet is being chosen.
  const [objMove, setObjMove] = useState<ObjRef | null>(null)
  // « Enregistrer comme modèle… »: the chart being snapshotted, plus the suggested name.
  const [objSaveTemplate, setObjSaveTemplate] = useState<{ ref: ObjRef; name: string } | null>(null)
  // Chart look templates, persisted in the user's backend preferences (never
  // localStorage) - « Enregistrer comme modèle… » / « Appliquer un modèle ».
  const chartTemplates = useChartTemplates()

  // Box of any object in BASE px from the data origin (+ rotation in degrees),
  // baking an imported cell anchor into an explicit box on the way out - the single
  // geometry contract every shared dialog and generic command reads.
  const objBox = (ref: ObjRef): { bx: number; by: number; bw: number; bh: number; rot: number } | null => {
    if (ref.kind === 'chart') {
      const c = localChartsRef.current.find(x => x.id === ref.id); if (!c) return null
      const r = chartRectRef.current(c)
      return { ...rectToBox(r), rot: r.rot }
    }
    if (ref.kind === 'image') {
      const im = localImagesRef.current[refIndex(ref)]; if (!im) return null
      const r = imageRectRef.current(im)
      return { ...rectToBox(r), rot: r.rot }
    }
    if (ref.kind === 'shape') {
      // A shape always carries an explicit box (no imported cell anchor to bake).
      const s = localShapesRef.current.find(x => x.id === ref.id); if (!s) return null
      return { bx: s.bx, by: s.by, bw: s.bw, bh: s.bh, rot: s.rot ?? 0 }
    }
    if (ref.kind === 'equation') {
      // An equation with no explicit box falls back to its MEASURED natural size.
      const eq = localEquationsRef.current.find(x => x.id === ref.id); if (!eq) return null
      const r = equationRectRef.current(eq)
      return { bx: eq.bx, by: eq.by, bw: r.w / zoom, bh: r.h / zoom, rot: eq.rot ?? 0 }
    }
    return null
  }

  // Write the shared subset (box / rotation / fill / outline / alt text / link) back
  // on any object, then persist. Fields the type does not model are dropped rather
  // than smuggled into the JSON: pictures have no fill, charts have no hyperlink.
  const applyObjPatch = (ref: ObjRef, patch: ObjPatch) => {
    if (ref.kind === 'chart') {
      const { link: _link, ...chartPatch } = patch
      persistCharts(localChartsRef.current.map(c => (c.id === ref.id ? { ...c, ...chartPatch } : c)))
      return
    }
    if (ref.kind === 'image') {
      const idx = refIndex(ref); if (idx < 0) return
      const { fill: _fill, ...imgPatch } = patch
      const next = localImagesRef.current.map((im, i) => {
        if (i !== idx) return im
        // Bake the anchor first, so a partial patch never leaves half the box unset.
        const base = im.bx != null ? im : { ...im, ...rectToBox(imageRectRef.current(im)), rot: im.rot ?? 0 }
        return { ...base, ...imgPatch }
      })
      setLocalImages(next); saveImagesMut.mutate(next)
      return
    }
    if (ref.kind === 'shape') {
      // Every field of ObjPatch exists on a shape (box, rotation, fill, outline, alt
      // text, link), so the patch goes through whole.
      persistShapes(localShapesRef.current.map(s => (s.id === ref.id ? { ...s, ...patch } : s)))
      return
    }
    if (ref.kind === 'equation') {
      // An equation models geometry only: its look comes from the LaTeX.
      const { fill: _f, border: _b, borderWidth: _bw, altText: _a, link: _l, ...geo } = patch
      persistEquations(localEquationsRef.current.map(e => (e.id === ref.id ? { ...e, ...geo } : e)))
    }
  }

  const objBinding = (ref: ObjRef): ObjBinding | null => {
    const box = objBox(ref); if (!box) return null
    if (ref.kind === 'chart') {
      const c = localChartsRef.current.find(x => x.id === ref.id); if (!c) return null
      return {
        ref, ...box,
        style: { fill: c.fill, border: c.border, borderWidth: c.borderWidth },
        altText: c.altText ?? '', link: '', linkable: false,
        apply: p => applyObjPatch(ref, p),
      }
    }
    if (ref.kind === 'image') {
      const im = localImagesRef.current[refIndex(ref)]; if (!im) return null
      return {
        ref, ...box,
        style: { border: im.border, borderWidth: im.borderWidth },
        altText: im.altText ?? '', link: im.link ?? '', linkable: true,
        apply: p => applyObjPatch(ref, p),
      }
    }
    if (ref.kind === 'shape') {
      const s = localShapesRef.current.find(x => x.id === ref.id); if (!s) return null
      return {
        ref, ...box,
        style: { fill: s.fill, border: s.border, borderWidth: s.borderWidth },
        altText: s.altText ?? '', link: s.link ?? '', linkable: true,
        apply: p => applyObjPatch(ref, p),
      }
    }
    if (ref.kind === 'equation') {
      return { ref, ...box, style: {}, altText: '', link: '', linkable: false, apply: p => applyObjPatch(ref, p) }
    }
    return null
  }

  // Human name of an object, used in the dialog titles ("Image 2", "Graphique 1").
  const objLabel = (ref: ObjRef): string => {
    if (ref.kind === 'chart') {
      const i = localChartsRef.current.findIndex(c => c.id === ref.id)
      return `${t('sheet_obj_chart_name', { defaultValue: 'Graphique' })}${i >= 0 ? ` ${i + 1}` : ''}`
    }
    if (ref.kind === 'image') {
      const i = refIndex(ref)
      return `${t('sheet_obj_img_name', { defaultValue: 'Image' })}${i >= 0 ? ` ${i + 1}` : ''}`
    }
    if (ref.kind === 'equation') {
      const i = localEquationsRef.current.findIndex(e => e.id === ref.id)
      return `${t('sheet_obj_eq_name', { defaultValue: 'Équation' })}${i >= 0 ? ` ${i + 1}` : ''}`
    }
    const i = localShapesRef.current.findIndex(s => s.id === ref.id)
    return `${t('sheet_obj_shape_name', { defaultValue: 'Forme' })}${i >= 0 ? ` ${i + 1}` : ''}`
  }

  // The ACTIVE floating object, whatever its type - the last one clicked. With a
  // single object selected this is the whole selection; with several it is the
  // anchor the single-object dialogs and the kind-specific commands act on.
  const selectedObjRef = (): ObjRef | null => {
    if (selectedShapeRef.current) return { kind: 'shape', id: selectedShapeRef.current }
    if (selectedChartRef.current) return { kind: 'chart', id: selectedChartRef.current }
    if (selectedEqRef.current) return { kind: 'equation', id: selectedEqRef.current }
    if (selectedImageRef.current != null) return imageRef(selectedImageRef.current)
    return null
  }

  // ── Multi-selection: click routing, safety net and group commands ─────────────

  /**
   * Apply a click on an object. `additive` (Ctrl/Cmd or Shift) toggles it in the
   * selection; otherwise the click replaces the selection - except inside an
   * existing group, which it only re-anchors (see clickSelection). Passing `null`
   * clears everything.
   *
   * The three single-selection states are written here, and ONLY here, from the
   * active ref: that is what keeps them in step with the list.
   */
  const setSelectionRefs = (refs: ObjRef[]) => {
    objSelRef.current = refs
    setObjSel(refs)
    const act = activeRef(refs)
    setSelectedShape(act?.kind === 'shape' ? act.id : null)
    setSelectedChart(act?.kind === 'chart' ? act.id : null)
    setSelectedImage(act?.kind === 'image' ? refIndex(act) : null)
    setSelectedEq(act?.kind === 'equation' ? act.id : null)
  }

  const selectObj = (ref: ObjRef | null, additive = false) => {
    const next = ref ? clickSelection(objSelRef.current, ref, additive) : []
    setSelectionRefs(next)
    const act = activeRef(next)
    if (act) { setSelectedCell(null); setRangeEnd(null); setEditingCell(null) }
    if (!act || act.kind !== 'shape') setEditingShape(null)
    if (!act || act.kind !== 'equation') setEditingEq(null)
  }

  /**
   * Safety net for the single-selection setters still called directly all over this
   * file (Escape, sheet change, insertion, paste, crop…): whenever they no longer
   * agree with the active ref of the list, the list is rebuilt from them. Without
   * it a `setSelectedShape(null)` somewhere would leave a phantom selection painted.
   */
  useEffect(() => {
    const singles: ObjRef[] = []
    if (selectedShape) singles.push({ kind: 'shape', id: selectedShape })
    if (selectedChart) singles.push({ kind: 'chart', id: selectedChart })
    if (selectedImage != null) singles.push(imageRef(selectedImage))
    if (selectedEq) singles.push({ kind: 'equation', id: selectedEq })
    const act = activeRef(objSelRef.current)
    const agrees = singles.length === (act ? 1 : 0) && (!act || inSelection(singles, act))
    if (!agrees) { objSelRef.current = singles.slice(-1); setObjSel(objSelRef.current) }
  }, [selectedShape, selectedChart, selectedImage, selectedEq])

  /** Does this ref still point at a live object? (indices shift when a picture goes.) */
  const objExists = (ref: ObjRef): boolean => {
    if (ref.kind === 'chart') return localChartsRef.current.some(c => c.id === ref.id)
    if (ref.kind === 'shape') return localShapesRef.current.some(s => s.id === ref.id)
    if (ref.kind === 'equation') return localEquationsRef.current.some(e => e.id === ref.id)
    return refIndex(ref) >= 0 && refIndex(ref) < localImagesRef.current.length
  }

  /**
   * Patch every selected object at once, with ONE persist per kind.
   *
   * Going through `applyObjPatch` in a loop would silently lose all but the last
   * change of a kind: it rebuilds its array from `localXRef.current`, which is only
   * refreshed on the next render. Hence the batching, and hence the single seam all
   * the group commands below share.
   */
  const patchSelection = (
    patchFor: (ref: ObjRef, box: { bx: number; by: number; bw: number; bh: number; rot: number }) => ObjPatch | null,
  ) => {
    const sel = objSelRef.current
    if (!sel.length) return
    const charts = new Map<string, ObjPatch>()
    const shapes = new Map<string, ObjPatch>()
    const images = new Map<number, ObjPatch>()
    const eqs = new Map<string, ObjPatch>()
    for (const ref of sel) {
      const box = objBox(ref); if (!box) continue
      const p = patchFor(ref, box); if (!p) continue
      if (ref.kind === 'chart') charts.set(ref.id, p)
      else if (ref.kind === 'shape') shapes.set(ref.id, p)
      else if (ref.kind === 'equation') eqs.set(ref.id, p)
      else images.set(refIndex(ref), p)
    }
    persistObjects({
      charts: charts.size ? localChartsRef.current.map(c => {
        const p = c.id ? charts.get(c.id) : undefined
        if (!p) return c
        const { link: _link, ...rest } = p   // a chart carries no hyperlink
        return { ...c, ...rest }
      }) : undefined,
      shapes: shapes.size ? localShapesRef.current.map(s => {
        const p = shapes.get(s.id)
        return p ? { ...s, ...p } : s
      }) : undefined,
      equations: eqs.size ? localEquationsRef.current.map(e => {
        const p = eqs.get(e.id)
        if (!p) return e
        // Geometry only - an equation has no fill, outline, alt text or link.
        const { fill: _f, border: _b, borderWidth: _bw, altText: _a, link: _l, ...geo } = p
        return { ...e, ...geo }
      }) : undefined,
      images: images.size ? localImagesRef.current.map((im, i) => {
        const p = images.get(i)
        if (!p) return im
        // Bake an imported anchor first, exactly like applyObjPatch does.
        const base = im.bx != null ? im : { ...im, ...rectToBox(imageRectRef.current(im)), rot: im.rot ?? 0 }
        const { fill: _fill, ...rest } = p   // a picture has no fill
        return { ...base, ...rest }
      }) : undefined,
    })
  }

  /** « Aligner » / « Distribuer » - relative to the selection's bounding box. */
  const alignSelection = (mode: AlignMode) => {
    const sel = objSelRef.current
    const boxes = sel.map(objBox)
    if (boxes.some(b => !b)) return
    const moved = alignBoxes(boxes as { bx: number; by: number; bw: number; bh: number }[], mode)
    const byKey = new Map(sel.map((ref, i) => [refKey(ref), moved[i]]))
    patchSelection(ref => {
      const p = byKey.get(refKey(ref))
      return p ? { bx: Math.round(p.bx), by: Math.round(p.by) } : null
    })
  }

  /** Quarter-turn / reset, applied to each selected object around its own centre. */
  const rotateSelection = (deg: number, reset = false) => {
    patchSelection((_ref, box) => ({
      ...box, rot: reset ? 0 : ((Math.round(box.rot + deg) % 360) + 360) % 360,
    }))
  }

  /** Fill / outline of the whole selection (homogeneous selections only). */
  const styleSelection = (patch: ObjStyle) => patchSelection(() => patch)

  /**
   * Paint order for the group. Each kind is reordered inside ITS OWN array (see
   * order.ts) and as a BLOCK, so the objects keep their relative order.
   */
  const orderSelection = (op: ObjOrderOp) => {
    const sel = objSelRef.current
    const chartIdx = sel.filter(r => r.kind === 'chart').map(r => localChartsRef.current.findIndex(c => c.id === r.id))
    const shapeIdx = sel.filter(r => r.kind === 'shape').map(r => localShapesRef.current.findIndex(s => s.id === r.id))
    const imageIdx = sel.filter(r => r.kind === 'image').map(refIndex)
    const eqIdx = sel.filter(r => r.kind === 'equation').map(r => localEquationsRef.current.findIndex(e => e.id === r.id))
    const nextImages = imageIdx.length ? reorderMany(localImagesRef.current, imageIdx, op) : undefined
    persistObjects({
      charts: chartIdx.length ? reorderMany(localChartsRef.current, chartIdx, op) : undefined,
      shapes: shapeIdx.length ? reorderMany(localShapesRef.current, shapeIdx, op) : undefined,
      equations: eqIdx.length ? reorderMany(localEquationsRef.current, eqIdx, op) : undefined,
      images: nextImages,
    })
    if (nextImages) {
      // Picture refs ARE indices: reordering renumbers them, so the selection is
      // rebuilt from where each picture landed instead of pointing at neighbours.
      const moved = imageIdx.map(i => nextImages.indexOf(localImagesRef.current[i]))
      let k = 0
      setSelectionRefs(sel.map(r => (r.kind === 'image' ? imageRef(moved[k++]) : r)))
    }
  }

  /** Delete every selected object - one persist per kind, then drop the selection. */
  const removeSelection = () => {
    const sel = objSelRef.current
    if (!sel.length) return
    const chartIds = new Set(sel.filter(r => r.kind === 'chart').map(r => r.id))
    const shapeIds = new Set(sel.filter(r => r.kind === 'shape').map(r => r.id))
    const imageIdx = new Set(sel.filter(r => r.kind === 'image').map(refIndex))
    const eqIds = new Set(sel.filter(r => r.kind === 'equation').map(r => r.id))
    persistObjects({
      charts: chartIds.size ? localChartsRef.current.filter(c => !c.id || !chartIds.has(c.id)) : undefined,
      shapes: shapeIds.size ? localShapesRef.current.filter(s => !shapeIds.has(s.id)) : undefined,
      equations: eqIds.size ? localEquationsRef.current.filter(e => !eqIds.has(e.id)) : undefined,
      images: imageIdx.size ? localImagesRef.current.filter((_, i) => !imageIdx.has(i)) : undefined,
    })
    selectObj(null)
    setEditingShape(null); setCropMode(null); closeObjMenu()
  }

  /**
   * Drag the WHOLE selection: grabbing the body of any selected object moves them
   * all, the way Excel and Impress do. Every position is recomputed from the
   * SNAPSHOT taken here rather than accumulated, so a drag that comes back to its
   * starting point leaves the objects exactly where they were.
   */
  const startGroupMove = (e: React.MouseEvent) => {
    const snap = objSelRef.current
      .map(ref => ({ ref, box: objBox(ref) }))
      .filter((s): s is { ref: ObjRef; box: { bx: number; by: number; bw: number; bh: number; rot: number } } => !!s.box)
    if (!snap.length) return
    const p = contentFromClient(e.clientX, e.clientY); if (!p) return
    const start = { x: p.x, y: p.y }, z = zoom
    const kinds = new Set(snap.map(s => s.ref.kind))
    let moved = false
    const onMove = (ev: MouseEvent) => {
      const cp = contentFromClient(ev.clientX, ev.clientY); if (!cp) return
      moved = true
      const dx = (cp.x - start.x) / z, dy = (cp.y - start.y) / z
      const at = (ref: ObjRef) => snap.find(s => sameRef(s.ref, ref))?.box
      if (kinds.has('chart')) {
        setLocalCharts(prev => prev.map(c => {
          const b = c.id ? at({ kind: 'chart', id: c.id }) : undefined
          return b ? { ...c, bx: b.bx + dx, by: b.by + dy, bw: b.bw, bh: b.bh } : c
        }))
      }
      if (kinds.has('shape')) {
        setLocalShapes(prev => prev.map(sh => {
          const b = at({ kind: 'shape', id: sh.id })
          return b ? { ...sh, bx: b.bx + dx, by: b.by + dy } : sh
        }))
      }
      if (kinds.has('equation')) {
        setLocalEquations(prev => prev.map(eq => {
          const b = at({ kind: 'equation', id: eq.id })
          return b ? { ...eq, bx: b.bx + dx, by: b.by + dy } : eq
        }))
      }
      if (kinds.has('image')) {
        setLocalImages(prev => prev.map((im, i) => {
          const b = at(imageRef(i))
          return b ? { ...im, bx: b.bx + dx, by: b.by + dy, bw: b.bw, bh: b.bh, rot: im.rot ?? b.rot } : im
        }))
      }
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp)
      didDrag.current = true
      if (!moved) return
      // ONE request for every kind touched (see persistObjects: concurrent sheet
      // PATCHes overwrite each other).
      saveObjectsMut.mutate({
        charts: kinds.has('chart') ? localChartsRef.current : undefined,
        shapes: kinds.has('shape') ? localShapesRef.current : undefined,
        equations: kinds.has('equation') ? localEquationsRef.current : undefined,
        images: kinds.has('image') ? localImagesRef.current : undefined,
      })
    }
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp)
  }

  /** Duplicate every selected object 16 px off its source, and select the copies. */
  const duplicateSelection = () => {
    const sel = objSelRef.current; if (!sel.length) return
    const created: ObjRef[] = []
    const chartCopies: SheetChart[] = []
    for (const ref of sel.filter(r => r.kind === 'chart')) {
      const c = localChartsRef.current.find(x => x.id === ref.id); const box = objBox(ref)
      if (!c || !box) continue
      const copy: SheetChart = { ...c, id: uid(), bx: box.bx + 16, by: box.by + 16, bw: box.bw, bh: box.bh }
      chartCopies.push(copy); created.push({ kind: 'chart', id: copy.id as string })
    }
    const shapeCopies: SheetShape[] = []
    for (const ref of sel.filter(r => r.kind === 'shape')) {
      const sh = localShapesRef.current.find(x => x.id === ref.id); if (!sh) continue
      const copy: SheetShape = { ...sh, id: uid(), bx: sh.bx + 16, by: sh.by + 16 }
      shapeCopies.push(copy); created.push({ kind: 'shape', id: copy.id })
    }
    const eqCopies: SheetEquation[] = []
    for (const ref of sel.filter(r => r.kind === 'equation')) {
      const eq = localEquationsRef.current.find(x => x.id === ref.id); if (!eq) continue
      const copy: SheetEquation = { ...eq, id: uid(), bx: eq.bx + 16, by: eq.by + 16 }
      eqCopies.push(copy); created.push({ kind: 'equation', id: copy.id })
    }
    const imgCopies: SheetImage[] = []
    for (const ref of sel.filter(r => r.kind === 'image')) {
      const im = localImagesRef.current[refIndex(ref)]; const box = objBox(ref)
      if (!im || !box) continue
      imgCopies.push({ ...im, ...box, bx: box.bx + 16, by: box.by + 16 })
    }
    const base = localImagesRef.current
    imgCopies.forEach((_, i) => created.push(imageRef(base.length + i)))
    persistObjects({
      charts: chartCopies.length ? [...localChartsRef.current, ...chartCopies] : undefined,
      shapes: shapeCopies.length ? [...localShapesRef.current, ...shapeCopies] : undefined,
      equations: eqCopies.length ? [...localEquationsRef.current, ...eqCopies] : undefined,
      images: imgCopies.length ? [...base, ...imgCopies] : undefined,
    })
    if (created.length) setSelectionRefs(created)
  }

  /**
   * Everything the group menu, its mini bar and the contextual ribbon tabs need.
   * Returns null for an empty selection; the callers decide whether they also
   * require more than one object (the menus do, the ribbon does not).
   */
  const groupArgs = (): GroupMenuArgs | null => {
    const sel = objSelRef.current
    const act = activeRef(sel); if (!act) return null
    const only = soleKind(sel)
    return {
      count: sel.length,
      kinds: selectionKinds(sel),
      activeLabel: objLabel(act),
      t,
      cut: () => copySelectionObjs(true),
      copy: () => copySelectionObjs(false),
      paste: pasteObjFromClipboard,
      canPaste: canPasteObj(),
      duplicate: duplicateSelection,
      remove: removeSelection,
      align: alignSelection,
      order: orderSelection,
      rotate: rotateSelection,
      openFormat: () => openObjFormat(act),
      openSizeProps: () => setObjSizeProps(act),
      // Quick formatting only survives a homogeneous selection: a mixed group has
      // no style all its members understand.
      style: only ? objBinding(act)?.style : undefined,
      setStyle: only ? styleSelection : undefined,
      fillable: only === 'chart' || only === 'shape',
    }
  }

  /**
   * The copied objects as a cross-module envelope, so the ROAMING HISTORY (and
   * any other module) sees them. The system clipboard cannot carry our object
   * model, hence the dedicated `office.sheet-objects` type: the history is what
   * makes a copy survive a reload and reach the other tabs.
   */
  const sheetObjectsEnvelope = (items: ObjClipItem[]): KubunoDataEnvelope => {
    const counts = new Map<string, number>()
    for (const it of items) counts.set(it.kind, (counts.get(it.kind) ?? 0) + 1)
    const label = (kind: string, n: number) => {
      const one = kind === 'chart' ? 'graphique' : kind === 'image' ? 'image' : kind === 'equation' ? 'équation' : 'forme'
      return `${n} ${one}${n > 1 ? 's' : ''}`
    }
    const summary = [...counts].map(([k, n]) => label(k, n)).join(', ')
    return {
      kubuno: 1,
      type: 'office.sheet-objects',
      module: 'office',
      title: t('sheet_clip_objects_title', { defaultValue: 'Objets du tableur' }),
      text: summary,
      href: `/office/spreadsheets/${ssId}`,
      data: { items: items.map(i => ({ kind: i.kind, data: i.data })) },
    }
  }

  /**
   * Open the core's clipboard pane and, when the user picks an entry that holds
   * sheet objects, drop them into THIS sheet. Anything else is left on the system
   * clipboard, where the normal paste path picks it up.
   */
  const openClipboardHistory = async () => {
    const picked = await openClipboardPane()
    if (!picked || picked.type !== 'office.sheet-objects') return
    const raw = (picked.data as { items?: { kind: ObjKind; data: unknown }[] } | null)?.items
    if (!Array.isArray(raw) || !raw.length) return
    copyObjs(raw.map(i => ({ kind: i.kind, data: i.data, source: null })))
    pasteObjFromClipboard()
  }

  /**
   * Cut / copy the WHOLE selection. Each object is snapshotted with its geometry
   * baked (an imported cell anchor means nothing once pasted elsewhere), and the
   * list keeps paint order so a group pastes back as it looked.
   */
  const copySelectionObjs = (cut: boolean) => {
    const sel = objSelRef.current
    const items: ObjClipItem[] = []
    for (const ref of sel) {
      const box = objBox(ref)
      if (!box) continue
      if (ref.kind === 'chart') {
        const c = localChartsRef.current.find(x => x.id === ref.id)
        if (c) items.push({ kind: 'chart', data: { ...c, ...box }, source: ref })
      } else if (ref.kind === 'shape') {
        const sh = localShapesRef.current.find(x => x.id === ref.id)
        if (sh) items.push({ kind: 'shape', data: { ...sh, ...box }, source: ref })
      } else if (ref.kind === 'equation') {
        const eq = localEquationsRef.current.find(x => x.id === ref.id)
        if (eq) items.push({ kind: 'equation', data: { ...eq, ...box }, source: ref })
      } else {
        const im = localImagesRef.current[refIndex(ref)]
        if (im) items.push({ kind: 'image', data: { ...im, ...box }, source: ref })
      }
    }
    if (!items.length) return
    if (cut) cutObjs(items); else copyObjs(items)
    // Roaming copy: fire-and-forget, the local slot is what a paste reads first.
    void pushClipboard(sheetObjectsEnvelope(items))
  }

  // Quarter-turn / reset, generic over the three types (Excel's "Rotation 3D" is
  // replaced by this 2-D rotation; free angles already come from the rotation knob).
  const objRotate = (ref: ObjRef, deg: number, reset = false) => {
    const box = objBox(ref); if (!box) return
    applyObjPatch(ref, { ...box, rot: reset ? 0 : ((Math.round(box.rot + deg) % 360) + 360) % 360 })
  }

  // Paste the object clipboard: the copy lands 16 px off its source (a cut lands in
  // place) and becomes the selection. A CUT removes its source HERE, not when it was
  // cut - so an abandoned cut is a no-op instead of a data loss. Pictures are indexed,
  // so the source is only removed when it is still the object that was cut.
  const pasteObjFromClipboard = () => {
    const entry = takeObj(); if (!entry) return
    // A copy lands 16 px off its source so it does not hide it; a cut lands in
    // place, since its source is about to disappear.
    const off = entry.cut ? 0 : 16

    // Sources of a CUT, removed HERE (not when the cut was made) so an abandoned
    // cut is a no-op instead of a data loss.
    const cutCharts = new Set<string>()
    const cutShapes = new Set<string>()
    const cutEqs = new Set<string>()
    const cutImages = new Set<number>()
    if (entry.cut) {
      for (const it of entry.items) {
        const src = it.source; if (!src) continue
        if (src.kind === 'chart') cutCharts.add(src.id)
        else if (src.kind === 'shape') cutShapes.add(src.id)
        else if (src.kind === 'equation') cutEqs.add(src.id)
        else {
          // Pictures are addressed by INDEX: only remove the one that is still the
          // picture that was cut.
          const i = refIndex(src)
          const data = it.data as SheetImage
          if (i >= 0 && localImagesRef.current[i]?.src === data.src) cutImages.add(i)
        }
      }
    }

    const charts = localChartsRef.current.filter(c => !c.id || !cutCharts.has(c.id))
    const shapes = localShapesRef.current.filter(s => !cutShapes.has(s.id))
    const eqs = localEquationsRef.current.filter(e => !cutEqs.has(e.id))
    const images = localImagesRef.current.filter((_, i) => !cutImages.has(i))
    const created: ObjRef[] = []
    const touched = { charts: false, shapes: false, equations: false, images: false }

    for (const it of entry.items) {
      if (it.kind === 'chart') {
        const src = it.data as SheetChart
        const copy: SheetChart = { ...src, id: uid(), bx: (src.bx ?? 0) + off, by: (src.by ?? 0) + off }
        charts.push(copy); created.push({ kind: 'chart', id: copy.id as string }); touched.charts = true
      } else if (it.kind === 'shape') {
        const src = it.data as SheetShape
        const copy: SheetShape = { ...src, id: uid(), bx: src.bx + off, by: src.by + off }
        shapes.push(copy); created.push({ kind: 'shape', id: copy.id }); touched.shapes = true
      } else if (it.kind === 'equation') {
        const src = it.data as SheetEquation
        const copy: SheetEquation = { ...src, id: uid(), bx: (src.bx ?? 0) + off, by: (src.by ?? 0) + off }
        eqs.push(copy); created.push({ kind: 'equation', id: copy.id }); touched.equations = true
      } else {
        const src = it.data as SheetImage
        images.push({ ...src, bx: (src.bx ?? 0) + off, by: (src.by ?? 0) + off })
        created.push(imageRef(images.length - 1)); touched.images = true
      }
    }

    // ONE request for every family touched, removals included (concurrent sheet
    // PATCHes overwrite each other - see persistObjects).
    persistObjects({
      charts: touched.charts || cutCharts.size ? charts : undefined,
      shapes: touched.shapes || cutShapes.size ? shapes : undefined,
      equations: touched.equations || cutEqs.size ? eqs : undefined,
      images: touched.images || cutImages.size ? images : undefined,
    })
    setCropMode(null)
    // The whole paste becomes the selection - a group pasted as a group.
    if (created.length) setSelectionRefs(created)
  }

  // The generic commands of one object - the contract the three menu builders read.
  // Returns null when the ref no longer resolves (object deleted meanwhile).
  const objActionsFor = (ref: ObjRef): ObjActions | null => {
    const count = ref.kind === 'chart' ? localChartsRef.current.length
      : ref.kind === 'image' ? localImagesRef.current.length
      : ref.kind === 'equation' ? localEquationsRef.current.length
      : localShapesRef.current.length
    const index = ref.kind === 'chart'
      ? localChartsRef.current.findIndex(c => c.id === ref.id)
      : ref.kind === 'shape'
        ? localShapesRef.current.findIndex(s => s.id === ref.id)
        : ref.kind === 'equation'
          ? localEquationsRef.current.findIndex(e => e.id === ref.id)
          : refIndex(ref)
    if (index < 0 || index >= count) return null

    // Snapshot with its geometry baked: a pasted copy must never depend on the cell
    // anchor of an imported source it has no claim to.
    const snapshot = (): SheetChart | SheetImage | SheetShape | SheetEquation | null => {
      const box = objBox(ref); if (!box) return null
      if (ref.kind === 'chart') { const c = localChartsRef.current[index]; return c ? { ...c, ...box } : null }
      if (ref.kind === 'image') { const im = localImagesRef.current[index]; return im ? { ...im, ...box } : null }
      if (ref.kind === 'shape') { const s = localShapesRef.current[index]; return s ? { ...s, ...box } : null }
      if (ref.kind === 'equation') { const e = localEquationsRef.current[index]; return e ? { ...e, ...box } : null }
      return null
    }

    const remove = () => {
      if (ref.kind === 'chart') { deleteChart(ref.id); return }
      if (ref.kind === 'shape') { deleteShape(ref.id); return }
      if (ref.kind === 'equation') { deleteEquation(ref.id); return }
      if (ref.kind === 'image') {
        const next = localImagesRef.current.filter((_, i) => i !== index)
        setLocalImages(next); saveImagesMut.mutate(next)
        setSelectedImage(null); setCropMode(null)
      }
    }

    // Paint order is per TYPE (pictures live on the grid canvas, charts and shapes are
    // DOM overlays in their own z-index bands): reordering moves the object inside its
    // OWN array only and can never lift a picture above a chart. See sheet-object/order.ts.
    const order = (op: ObjOrderOp) => {
      if (ref.kind === 'chart') {
        const res = reorderById(localChartsRef.current, ref.id, op)
        if (res.changed) persistCharts(res.items)
        return
      }
      if (ref.kind === 'shape') {
        const res = reorderById(localShapesRef.current, ref.id, op)
        if (res.changed) persistShapes(res.items)
        return
      }
      if (ref.kind === 'equation') {
        const res = reorderById(localEquationsRef.current, ref.id, op)
        if (res.changed) persistEquations(res.items)
        return
      }
      if (ref.kind === 'image') {
        const res = reorderAt(localImagesRef.current, index, op)
        if (!res.changed) return
        setLocalImages(res.items); saveImagesMut.mutate(res.items); setSelectedImage(res.index)
      }
    }

    const binding = objBinding(ref)
    const link = binding?.link ?? ''
    const openLink = binding?.linkable
      ? () => { setObjLink(ref); closeObjMenu() }
      : undefined
    const followLink = link && /^https?:\/\//i.test(link)
      ? () => { window.open(link, '_blank', 'noopener,noreferrer') }
      : undefined

    return {
      ref,
      label: objLabel(ref),
      cut:  () => { const s = snapshot(); if (s) cutObj(ref.kind, s, ref) },
      copy: () => { const s = snapshot(); if (s) copyObj(ref.kind, s, ref) },
      paste: pasteObjFromClipboard,
      canPaste: objClip != null,
      duplicate: ref.kind === 'chart'
        ? () => duplicateChart(ref.id)
        : ref.kind === 'shape'
          ? () => duplicateShape(ref.id)
          : () => { const s = snapshot(); if (s) { copyObj(ref.kind, s, ref); pasteObjFromClipboard() } },
      order,
      canOrder: op => canOrder(count, index, op),
      remove,
      openFormat:    () => openObjFormat(ref),
      openAltText:   () => { setObjAltText(ref); closeObjMenu() },
      openSizeProps: () => { setObjSizeProps(ref); closeObjMenu() },
      openLink,
      followLink,
      hasLink: !!link,
      style: binding?.style ?? {},
      setStyle: (patch: ObjStyle) => applyObjPatch(ref, patch),
    }
  }

  // ── The three object context menus ────────────────────────────────────────────
  // One pair of PURE builders per type, consumed by the single renderer near the
  // bottom of this file (search « objMenu &&  »):
  //
  //   chart : buildChartMenu / chartMiniControls   - sheet-object/chartMenu.tsx
  //   image : buildImageMenu / imageMiniControls   - sheet-object/imageMenu.tsx
  //   shape : buildShapeMenu / shapeMiniControls   - sheet-shape/shapeMenu.tsx
  //
  // Both builders take the object's ObjActions and return MenuItem[] / MiniControl[];
  // they never touch state directly, so replacing a menu means rewriting ONE function.
  //
  // The clipboard commands are NOT text entries: each builder puts them in the row of
  // icon buttons every menu spreads at its head (Windows 11 Explorer).
  // Running a COMMAND dismisses both blocks; MenuDropdown's plain `onClose` (an outside
  // click - which is what touching the mini bar looks like to it) dismisses the menu
  // only, so the bar survives long enough to show its palette. Applied once, at the
  // render site, so the three per-type builders get it for free.
  // `custom` items are wrapped too: the icon row at the head of every object menu gets
  // its `close` from MenuDropdown, which only knows about the menu - routing it through
  // here is what makes an icon-button command dismiss the mini bar as well.
  const withJointClose = (items: MenuItem[]): MenuItem[] => items.map(it =>
    it.type === 'action' ? { ...it, onClick: () => { it.onClick(); closeObjMenu() } }
      : it.type === 'submenu' ? { ...it, items: withJointClose(it.items) }
      : it.type === 'custom' ? { ...it, render: (close: () => void) => it.render(() => { close(); closeObjMenu() }) }
      : it)

  // « Premier plan » / « Arrière-plan » submenus, identical for the three types.
  const objOrderItems = (a: ObjActions): MenuItem[] => [
    { type: 'submenu', icon: <BringToFrontIcon size={15} />, label: t('sheet_obj_front_menu', { defaultValue: 'Premier plan' }), items: [
      { type: 'action', label: t('sheet_obj_order_front', { defaultValue: 'Mettre au premier plan' }), disabled: !a.canOrder('front'), onClick: () => a.order('front') },
      { type: 'action', label: t('sheet_obj_order_forward', { defaultValue: 'Avancer d’un plan' }), disabled: !a.canOrder('forward'), onClick: () => a.order('forward') },
    ] },
    { type: 'submenu', icon: <SendToBackIcon size={15} />, label: t('sheet_obj_back_menu', { defaultValue: 'Arrière-plan' }), items: [
      { type: 'action', label: t('sheet_obj_order_back', { defaultValue: 'Mettre en arrière-plan' }), disabled: !a.canOrder('back'), onClick: () => a.order('back') },
      { type: 'action', label: t('sheet_obj_order_backward', { defaultValue: 'Reculer d’un plan' }), disabled: !a.canOrder('backward'), onClick: () => a.order('backward') },
    ] },
  ]

  // « Rotation » submenu (our 2-D stand-in for Excel's greyed-out "Rotation 3D…").
  const objRotateItem = (ref: ObjRef): MenuItem => ({
    type: 'submenu', icon: <RotateRightIcon size={15} />, label: t('sheet_obj_rotate_menu', { defaultValue: 'Rotation' }), items: [
      { type: 'action', label: t('sheet_obj_rotate_right', { defaultValue: 'Pivoter à droite 90°' }), onClick: () => objRotate(ref, 90) },
      { type: 'action', label: t('sheet_obj_rotate_left', { defaultValue: 'Pivoter à gauche 90°' }), onClick: () => objRotate(ref, -90) },
      { type: 'action', label: t('sheet_obj_rotate_reset', { defaultValue: 'Réinitialiser la rotation' }), onClick: () => objRotate(ref, 0, true) },
    ],
  })

  // ── Per-type menu wiring ──────────────────────────────────────────────────────
  // Persisting single-object patchers. The drag helpers (`patchChart` / `patchImage`)
  // stay LOCAL on purpose - they fire on every mouse move and save once on mouse up -
  // so the menus, whose commands are one-shot, go through these instead.
  const persistChartPatch = (id: string, patch: Partial<SheetChart>) =>
    persistCharts(localChartsRef.current.map(c => (c.id === id ? { ...c, ...patch } : c)))

  const persistImagePatch = (idx: number, patch: Partial<SheetImage>) => {
    if (idx < 0) return
    const next = localImagesRef.current.map((im, i) => {
      if (i !== idx) return im
      // Bake the imported cell anchor first, so a partial patch never leaves half a box.
      const base = im.bx != null ? im : { ...im, ...rectToBox(imageRectRef.current(im)), rot: im.rot ?? 0 }
      return { ...base, ...patch }
    })
    setLocalImages(next); saveImagesMut.mutate(next)
  }

  // « Rétablir la taille de l'image » - back to the bitmap's own pixel size (base px,
  // i.e. at zoom 1). The crop insets are KEPT and factored in, so what is restored is
  // the natural size of the visible part: resetting the size does not un-crop, exactly
  // as in Excel. Position and rotation are untouched.
  //
  // Returns the RESULTING geometry (the size dialog re-seeds its fields from it). It has
  // to be computed here rather than read back: `localImagesRef` only catches up with the
  // next render, so an immediate `objBox` would still report the old size.
  const resetImageNaturalSize = (idx: number): { bx: number; by: number; bw: number; bh: number; rot: number } | null => {
    const im = localImagesRef.current[idx]; if (!im) return null
    const el = imageCache.current.get(im.src)
    if (!el || !el.naturalWidth || !el.naturalHeight) return null
    const base = objBox(imageRef(idx)); if (!base) return null
    const kw = Math.max(0.02, 1 - (im.cropL ?? 0) - (im.cropR ?? 0))
    const kh = Math.max(0.02, 1 - (im.cropT ?? 0) - (im.cropB ?? 0))
    const bw = el.naturalWidth * kw, bh = el.naturalHeight * kh
    persistImagePatch(idx, { bw, bh })
    return { ...base, bw, bh }
  }

  // Arguments handed to the CHART menu builders. Everything the pure builder cannot do
  // by itself (open the wizard on a given step, open a pane, move the chart) arrives as
  // a callback; the shared Rotation / order submenus are reused so all three types
  // rotate through the very same `applyObjPatch` path.
  const chartMenuArgs = (a: ObjActions): ChartMenuArgs | null => {
    const chart = localChartsRef.current.find(c => c.id === a.ref.id)
    if (!chart) return null
    return {
      actions: a, chart, t,
      patchChart: patch => persistChartPatch(a.ref.id, patch),
      onChangeType: () => openChartWizardEdit(a.ref.id, 'type'),
      onSelectData: () => openChartWizardEdit(a.ref.id, 'range'),
      onFont: () => openObjFormat(a.ref, 'text'),
      // A single-sheet workbook has nowhere to move the chart TO, and we do not offer
      // Excel's dedicated "chart sheet" (the grid has no such kind) - no dead entry.
      onMoveChart: sheetMetas.length > 1 ? () => { setObjMove(a.ref); closeObjMenu() } : undefined,
      templates: chartTemplates.templates,
      // The name is asked for by a real dialog, not by the menu's default `appPrompt`
      // flow: that prompt's host only exists while the ribbon's Affichage tab is
      // rendered, so from any other tab it would resolve null and save nothing.
      onSaveTemplate: () => {
        setObjSaveTemplate({
          ref: a.ref,
          name: chart.title?.trim()
            || t('sheet_obj_chart_template_default', { defaultValue: 'Modèle {{n}}', n: chartTemplates.templates.length + 1 }),
        })
        closeObjMenu()
      },
      rotateItem: objRotateItem(a.ref),
      orderItems: objOrderItems(a),
    }
  }

  // Arguments handed to the PICTURE menu builders. `patchImage` is the seam the frame
  // presets and « Changer d'image » write through (the frame's `shadow` lives outside
  // ObjStyle, so it cannot travel via `actions.setStyle`).
  const imageMenuArgs = (a: ObjActions): ImageMenuArgs | null => {
    const idx = refIndex(a.ref)
    const image = localImagesRef.current[idx]
    if (!image) return null
    return {
      actions: a, image, t,
      patchImage: patch => persistImagePatch(idx, patch),
      // A toggle, like Excel's Crop button: a second click leaves crop mode.
      onCrop: () => { setCropMode(cropMode === idx ? null : idx); closeObjMenu() },
      cropping: cropMode === idx,
      onResetSize: () => { resetImageNaturalSize(idx) },
      // « Depuis le presse-papiers » reports an empty clipboard through OUR dialog:
      // the menu's fallback (`appAlert`) needs the macros DialogHost, which only the
      // ribbon's Affichage tab mounts, so the message would otherwise be swallowed.
      notify: msg => setObjNotice(msg),
      rotateItem: objRotateItem(a.ref),
      orderItems: objOrderItems(a),
    }
  }

  const chartObjMenu = (a: ObjActions): MenuItem[] => {
    const args = chartMenuArgs(a); return args ? buildChartMenu(args) : []
  }
  const chartObjMini = (a: ObjActions): MiniControl[] => {
    const args = chartMenuArgs(a); return args ? chartMiniControls(args) : []
  }
  const imageObjMenu = (a: ObjActions): MenuItem[] => {
    const args = imageMenuArgs(a); return args ? buildImageMenu(args) : []
  }
  const imageObjMini = (a: ObjActions): MiniControl[] => {
    const args = imageMenuArgs(a); return args ? imageMiniControls(args) : []
  }

  // Arguments handed to the SHAPE menu builders. Only two things are shape-specific:
  // starting the inline caption editor, and promoting the shape's look to the user's
  // default style; everything else comes from the shared ObjActions.
  // « Renommer l'objet… » (Calc's RenameObject): the shape being renamed.
  const [shapeRename, setShapeRename] = useState<{ id: string; name: string } | null>(null)

  const shapeMenuArgs = (a: ObjActions): ShapeMenuArgs | null => {
    const shape = localShapesRef.current.find(s => s.id === a.ref.id)
    if (!shape) return null
    return {
      actions: a, shape, t,
      onEditText: () => { setSelectedShape(shape.id); setEditingShape(shape.id); closeObjMenu() },
      // Overrides the builder's default flow, whose confirmation goes through
      // `appAlert` - muted outside the ribbon's Affichage tab (its dialog host lives in
      // the macros menu). Saved silently, then confirmed by a one-button dialog.
      onSaveDefaultStyle: () => {
        const style: DefaultShapeStyle = {
          fill: shape.fill ?? shapeStylePref.style.fill,
          border: shape.border ?? shapeStylePref.style.border,
          borderWidth: shape.borderWidth ?? shapeStylePref.style.borderWidth,
        }
        void shapeStylePref.setStyle(style).then(() => setShapeStyleSaved(true))
        closeObjMenu()
      },
      rotateItem: objRotateItem(a.ref),
      orderItems: objOrderItems(a),
      onResetDefaultStyle: () => { void shapeStylePref.reset(); closeObjMenu() },

      // ── LibreOffice Calc's shape commands ──
      patch: (patch: Partial<SheetShape>) => {
        persistShapes(localShapesRef.current.map(x => x.id === shape.id ? { ...x, ...patch } : x))
      },
      // « Adapter à la taille de la cellule »: snap the shape onto the cell it starts
      // in, so it covers exactly that cell - Calc's FitCellSize.
      onFitCell: () => {
        const r = shapeRectRef.current(shape)
        const c = colAtX(r.x), row = rowAtY(r.y)
        if (c < 0 || row < 1) return
        const box = {
          bx: (geom.colLeft[c] - ROW_HEADER_WIDTH) / zoom,
          by: (geom.rowTop[row] - COL_HEADER_HEIGHT) / zoom,
          bw: (geom.colLeft[c + 1] - geom.colLeft[c]) / zoom,
          bh: (geom.rowTop[row + 1] - geom.rowTop[row]) / zoom,
        }
        persistShapes(localShapesRef.current.map(x => x.id === shape.id ? { ...x, ...box } : x))
        closeObjMenu()
      },
      // « Aligner »: against the cell the shape starts in (horizontal axis) or the
      // sheet's visible data area (vertical), mirroring Calc's ObjectAlign.
      onAlign: how => {
        const r = shapeRectRef.current(shape)
        const c = colAtX(r.x), row = rowAtY(r.y)
        if (c < 0 || row < 1) return
        const cellL = (geom.colLeft[c] - ROW_HEADER_WIDTH) / zoom
        const cellR = (geom.colLeft[c + 1] - ROW_HEADER_WIDTH) / zoom
        const cellT = (geom.rowTop[row] - COL_HEADER_HEIGHT) / zoom
        const cellB = (geom.rowTop[row + 1] - COL_HEADER_HEIGHT) / zoom
        const patch: Partial<SheetShape> =
          how === 'left'    ? { bx: cellL }
          : how === 'right'   ? { bx: cellR - shape.bw }
          : how === 'centerH' ? { bx: cellL + (cellR - cellL - shape.bw) / 2 }
          : how === 'top'     ? { by: cellT }
          : how === 'bottom'  ? { by: cellB - shape.bh }
          :                     { by: cellT + (cellB - cellT - shape.bh) / 2 }
        persistShapes(localShapesRef.current.map(x => x.id === shape.id ? { ...x, ...patch } : x))
        closeObjMenu()
      },
      onRename: () => { setShapeRename({ id: shape.id, name: shape.name ?? '' }); closeObjMenu() },
      onCopyLink: shape.link
        ? () => { void navigator.clipboard?.writeText(shape.link ?? ''); closeObjMenu() }
        : undefined,
      onRemoveLink: shape.link
        ? () => {
            persistShapes(localShapesRef.current.map(x => x.id === shape.id ? { ...x, link: undefined } : x))
            closeObjMenu()
          }
        : undefined,
    }
  }
  const shapeObjMenu = (a: ObjActions): MenuItem[] => {
    const args = shapeMenuArgs(a); return args ? buildShapeMenu(args) : []
  }
  const shapeObjMini = (a: ObjActions): MiniControl[] => {
    const args = shapeMenuArgs(a); return args ? shapeMiniControls(args) : []
  }

  // Ctrl+X / Ctrl+C / Ctrl+V belong to the SELECTED OBJECT - and only then; with no
  // object selected the CELL clipboard keeps them untouched. Held in a ref so the
  // global key handler (declared further down, with its own dependency list) always
  // runs the fresh closure. Returns true when the keystroke was consumed.
  const objKeyRef = useRef<(e: KeyboardEvent) => boolean>(() => false)
  objKeyRef.current = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return false
    if (editingCell || cropModeRef.current !== null) return false
    const ref = selectedObjRef(); if (!ref) return false
    const k = e.key.toLowerCase()
    // The whole selection, single object included (a one-element group).
    if (k === 'x') { copySelectionObjs(true); return true }
    if (k === 'c') { copySelectionObjs(false); return true }
    if (k === 'v') { if (!canPasteObj()) return false; pasteObjFromClipboard(); return true }
    return false
  }

  const getRowHeight = (row: number) => localRowHeights[String(row)] ?? autoRowHeight[row] ?? sheetRowH

  // Plage RÉELLEMENT utilisée (dernière ligne/colonne contenant une cellule). Sert à
  // borner les rares parcours « tout le tableur » (filtres, valeurs uniques) - sinon
  // ils itéreraient 1 048 576 lignes. Les cellules sont stockées de façon éparse.
  const usedBounds = useMemo(() => {
    let maxRow = 1, maxCol = 0
    for (const k of Object.keys(sheetData.cells)) {
      const m = /^([A-Za-z]+)([0-9]+)$/.exec(k)
      if (!m) continue
      const r = +m[2]; if (r > maxRow) maxRow = r
      const c = colToIndex(m[1]); if (c > maxCol) maxCol = c
    }
    return { maxRow: Math.min(maxRow, MAX_ROWS), maxCol: Math.min(maxCol, MAX_COLS - 1) }
  }, [sheetData])

  // Étendue de défilement DYNAMIQUE (façon Excel/Sheets) : la barre ne couvre PAS
  // d'emblée les 1 048 576 lignes (le thumb serait microscopique et inutilisable).
  // L'étendue est DÉRIVÉE (pas monotone) du max entre : plage utilisée, cellule active
  // (gère les sauts Name Box/clavier), et bas/droite actuellement visibles (`viewEnd`,
  // mis à jour au défilement). → thumb toujours utilisable, qui GRANDIT quand on
  // descend dans le vide et RÉTRÉCIT quand on remonte. Réinitialisé par feuille.
  const [viewEnd, setViewEnd] = useState({ row: 0, col: 0 })
  const selR = selectedCell ? selectedCell.row : 0
  const selC = selectedCell ? colToIndex(selectedCell.col) : 0
  const extentRows = Math.min(MAX_ROWS, Math.max(usedBounds.maxRow + 40, selR + 40, viewEnd.row + 40, 60))
  const extentCols = Math.min(MAX_COLS, Math.max(usedBounds.maxCol + 6, selC + 6, viewEnd.col + 6, 30))

  // Name Box (zone Nom) : champ d'adresse éditable pour SAUTER à une cellule/plage
  // (ex. « A1 », « XFD1048576 ») - seul moyen pratique d'atteindre les bords Excel.
  const [nameBox, setNameBox] = useState('')
  const nameBoxFocused = useRef(false)
  const nameBoxRef = useRef<HTMLInputElement>(null)

  // Displayed text of a cell (formula evaluated + number format applied) - shared by
  // the canvas renderer and the column-filter value list.
  const cellText = useCallback((col: string, row: number): string => {
    const key = `${col}${row}`
    const sp = spillRef.current
    const cell = sheetDataRef.current.cells[key]
    if (!cell) return resolveValue(undefined, sheetDataRef.current, key, sp)
    const style = cell.s ?? {}
    const num = numericValue(cell, sheetDataRef.current, key, sp)
    return (num != null && (style.numFmt || style.decimals != null || style.thousands))
      ? formatNumber(num, style, i18n.language)
      : resolveValue(cell, sheetDataRef.current, key, sp)
  }, [i18n.language])

  // Rows hidden by active column filters (a row is hidden if any filtered column's
  // value is not in that column's allowed set). Empty when no filter is active.
  const hiddenRows = useMemo(() => {
    const hidden = new Set<number>()
    // Groupes (outline) réduits → masquent leurs lignes (sauf la 1ʳᵉ, gardée comme
    // en-tête pour pouvoir développer ; les hauteurs ne sont pas détruites).
    for (const g of rowGroups) if (g.collapsed) for (let r = g.start + 1; r <= g.end; r++) hidden.add(r)
    const active = Object.entries(colFilters).filter(([, s]) => s && s.size >= 0) as [string, Set<string>][]
    if (active.length === 0) return hidden
    // Borné à la plage utilisée (les lignes vides au-delà ne sont jamais « filtrées »).
    for (let r = 1; r <= usedBounds.maxRow; r++) {
      for (const [ci, allowed] of active) {
        if (!allowed.has(cellText(COLS[+ci], r))) { hidden.add(r); break }
      }
    }
    return hidden
  }, [colFilters, sheetData, cellText, usedBounds, rowGroups]) // eslint-disable-line react-hooks/exhaustive-deps
  // Colonnes masquées par un groupe (outline) réduit.
  const hiddenCols = useMemo(() => {
    const hidden = new Set<number>()
    for (const g of colGroups) if (g.collapsed) for (let c = g.start + 1; c <= g.end; c++) hidden.add(c)
    return hidden
  }, [colGroups])

  // Cumulative pixel geometry for the canvas renderer + hit-testing. `colLeft[c]` is
  // the left edge of column `c`; `rowTop[r]` the top of row `r` (1-based, indexed
  // 1..MAX_ROWS+1). Filter-hidden rows contribute 0 height (collapsed), so the rest
  // of the renderer/hit-test simply skips them.
  const geom = useMemo(() => {
    // Colonnes : tableau réel (16 384 nombres ≈ 130 Ko, construit en <1 ms - négligeable).
    const colLeft = new Array<number>(MAX_COLS + 1)
    colLeft[0] = ROW_HEADER_WIDTH
    for (let c = 0; c < MAX_COLS; c++) colLeft[c + 1] = colLeft[c] + (hiddenCols.has(c) ? 0 : getColWidth(indexToCol(c)) * zoom)

    // Lignes : géométrie ANALYTIQUE (échelle Excel, jusqu'à 1 048 576 lignes). On ne
    // construit JAMAIS de tableau par ligne : seules les rares lignes redimensionnées
    // ou masquées sont stockées (indices triés + préfixes des écarts au défaut), donc
    // rowY()/rowAtY() sont en O(log overrides). 1-based, valide 1..MAX_ROWS+1.
    const sset = new Set<number>()
    for (const k of Object.keys(localRowHeights)) { const n = +k; if (n >= 1 && n <= MAX_ROWS) sset.add(n) }
    for (const k of Object.keys(autoRowHeight)) { const n = +k; if (n >= 1 && n <= MAX_ROWS) sset.add(n) }
    hiddenRows.forEach(r => sset.add(r))
    const sIdx = [...sset].sort((a, b) => a - b)
    const zRowH = sheetRowH * zoom // scaled default row height (cells scale; headers stay fixed)
    const sPrefix = new Array<number>(sIdx.length + 1); sPrefix[0] = 0
    for (let i = 0; i < sIdx.length; i++) {
      const r = sIdx[i]
      const size = hiddenRows.has(r) ? 0 : getRowHeight(r) * zoom
      sPrefix[i + 1] = sPrefix[i] + (size - zRowH)
    }
    const cntBelow = (r: number) => {                          // nb d'overrides d'indice < r
      let lo = 0, hi = sIdx.length
      while (lo < hi) { const m = (lo + hi) >> 1; if (sIdx[m] < r) lo = m + 1; else hi = m }
      return lo
    }
    const rowYof = (r: number) => COL_HEADER_HEIGHT + (r - 1) * zRowH + sPrefix[cntBelow(r)]
    // Proxy : le code existant continue d'écrire `rowTop[r]` sans modification.
    const rowTop = new Proxy({} as Record<number, number>, { get: (_t, prop) => rowYof(Number(prop)) })
    return { colLeft, rowTop, rowYof, totalW: colLeft[MAX_COLS], totalH: rowYof(MAX_ROWS + 1) }
  }, [localColWidths, localRowHeights, autoRowHeight, hiddenRows, hiddenCols, sheetRowH, sheetColW, zoom]) // eslint-disable-line react-hooks/exhaustive-deps

  // Content-space rectangle (pre-scroll, current zoom) of a picture: an explicit box
  // override (base px from the data origin, set when the user manipulates it) if present,
  // else derived from its cell anchor. `rot` is in degrees.
  const EMU_PER_PX = 9525
  const imageRect = useCallback((im: SheetImage) => {
    const { colLeft, rowTop } = geom
    const rot = im.rot ?? 0
    if (im.bx != null && im.by != null && im.bw != null && im.bh != null) {
      return { x: ROW_HEADER_WIDTH + im.bx * zoom, y: COL_HEADER_HEIGHT + im.by * zoom, w: im.bw * zoom, h: im.bh * zoom, rot }
    }
    const fc = Math.min(Math.max(im.fromCol, 0), MAX_COLS), fr = Math.min(Math.max(im.fromRow + 1, 1), MAX_ROWS)
    const x = colLeft[fc] + (im.fromColOff ?? 0) / EMU_PER_PX * zoom
    const y = rowTop[fr] + (im.fromRowOff ?? 0) / EMU_PER_PX * zoom
    let w: number, h: number
    if (im.toCol != null && im.toRow != null) {
      const tc = Math.min(Math.max(im.toCol, 0), MAX_COLS), tr = Math.min(Math.max(im.toRow + 1, 1), MAX_ROWS)
      w = (colLeft[tc] + (im.toColOff ?? 0) / EMU_PER_PX * zoom) - x
      h = (rowTop[tr] + (im.toRowOff ?? 0) / EMU_PER_PX * zoom) - y
    } else { w = (im.extCx ?? 0) / EMU_PER_PX * zoom; h = (im.extCy ?? 0) / EMU_PER_PX * zoom }
    return { x, y, w, h, rot }
  }, [geom, zoom])
  const imageRectRef = useRef(imageRect); imageRectRef.current = imageRect

  // Convert a content-space rect back to a persisted base-px box (zoom=1, from origin).
  const rectToBox = useCallback((r: { x: number; y: number; w: number; h: number }) => ({
    bx: (r.x - ROW_HEADER_WIDTH) / zoom, by: (r.y - COL_HEADER_HEIGHT) / zoom, bw: r.w / zoom, bh: r.h / zoom,
  }), [zoom])

  // Column index whose span contains content-x (or -1 outside the grid body).
  const colAtX = (x: number): number => {
    const { colLeft } = geom
    if (x < colLeft[0] || x >= colLeft[MAX_COLS]) return -1
    let lo = 0, hi = MAX_COLS
    while (lo < hi) { const m = (lo + hi) >> 1; if (colLeft[m + 1] <= x) lo = m + 1; else hi = m }
    return lo
  }
  // Row number whose span contains content-y (or -1 outside the grid body).
  const rowAtY = (y: number): number => {
    const { rowTop } = geom
    if (y < rowTop[1] || y >= rowTop[MAX_ROWS + 1]) return -1
    let lo = 1, hi = MAX_ROWS + 1
    while (lo < hi) { const m = (lo + hi) >> 1; if (rowTop[m + 1] <= y) lo = m + 1; else hi = m }
    return lo
  }

  // Suit le bas/la droite VISIBLES pour dimensionner l'étendue (throttle rAF). Quand on
  // descend dans le vide, `viewEnd` avance → l'étendue grandit (on peut continuer) ;
  // quand on remonte, elle rétrécit → thumb toujours proportionné.
  const viewEndRaf = useRef(0)
  const trackViewEnd = (el: HTMLElement) => {
    if (viewEndRaf.current) return
    viewEndRaf.current = requestAnimationFrame(() => {
      viewEndRaf.current = 0
      const row = rowAtY(el.scrollTop + el.clientHeight)
      const col = colAtX(el.scrollLeft + el.clientWidth)
      setViewEnd(prev => {
        const nr = row < 0 ? MAX_ROWS : row, nc = col < 0 ? MAX_COLS - 1 : col
        return (prev.row === nr && prev.col === nc) ? prev : { row: nr, col: nc }
      })
    })
  }

  // Défile pour rendre la cellule (c index, r ligne) visible - tient compte des volets
  // gelés. Aucun effet si déjà visible. Le navigateur clampe scrollTop à la hauteur du
  // spacer : on ne l'appelle donc qu'APRÈS extension de l'étendue (cf. layout effect).
  const doScrollIntoView = (c: number, r: number) => {
    const el = gridRef.current; if (!el) return
    const { colLeft, rowYof } = geom
    const fX = colLeft[Math.min(frozenCols, MAX_COLS)], fY = rowYof(Math.min(frozenRows, MAX_ROWS) + 1)
    const cx = colLeft[c], cw = colLeft[c + 1] - colLeft[c], cy = rowYof(r), ch = rowYof(r + 1) - rowYof(r)
    if (cx < el.scrollLeft + fX)                el.scrollLeft = Math.max(0, cx - fX)
    else if (cx + cw > el.scrollLeft + el.clientWidth) el.scrollLeft = cx + cw - el.clientWidth
    if (cy < el.scrollTop + fY)                 el.scrollTop = Math.max(0, cy - fY)
    else if (cy + ch > el.scrollTop + el.clientHeight) el.scrollTop = cy + ch - el.clientHeight
  }

  // Mise en vue de la cellule active (clavier / Name Box). Si elle est au-delà de
  // l'étendue, on l'agrandit D'ABORD puis on défile au rendu suivant (sinon le spacer
  // trop court fait clamper scrollTop). `lastScrolled` évite de re-défiler quand
  // l'étendue grandit pour une autre raison (défilement de fond).
  // L'étendue inclut déjà `selR/selC` (dérivée) → dans CE rendu le spacer est assez
  // grand pour la cellule active ; on défile donc directement (pas de double passe).
  const lastScrolled = useRef('')
  useLayoutEffect(() => {
    if (!selectedCell) return
    const key = `${selectedCell.col}${selectedCell.row}`
    if (lastScrolled.current === key) return
    lastScrolled.current = key
    doScrollIntoView(colToIndex(selectedCell.col), selectedCell.row)
  }, [selectedCell]) // eslint-disable-line react-hooks/exhaustive-deps

  // Saute à la cellule/plage saisie dans la Name Box (l'effet ci-dessus fait défiler
  // + étend l'étendue). Accepte « A1 » ou « A1:C10 » (insensible à la casse).
  const jumpToRef = (raw: string): boolean => {
    let target = raw.trim()
    // A defined name → resolve to its range definition ("=A1:C3" / "=Sheet!A1:C3").
    const named = definedNames[target.toUpperCase()]
    if (named) target = named.replace(/^=/, '').replace(/^[^!]+!/, '').replace(/\$/g, '')
    const m = /^([A-Za-z]{1,3})([0-9]{1,7})(?::([A-Za-z]{1,3})([0-9]{1,7}))?$/.exec(target)
    if (!m) return false
    const c1 = colToIndex(m[1].toUpperCase()), r1 = +m[2]
    if (c1 < 0 || c1 >= MAX_COLS || r1 < 1 || r1 > MAX_ROWS) return false
    // Snap a single-cell target to its merge anchor (a merge behaves as one cell).
    const mi = mergeInfoRef.current, k0 = `${indexToCol(c1)}${r1}`
    const aKey = mi.anchors.has(k0) ? k0 : mi.covered.get(k0)
    const a = !m[3] && aKey ? mi.anchors.get(aKey) : null
    setSelectedCell(a ? { col: indexToCol(a.c1), row: a.r1 } : { col: indexToCol(c1), row: r1 })
    if (m[3]) {
      const c2 = Math.min(colToIndex(m[3].toUpperCase()), MAX_COLS - 1), r2 = Math.min(+m[4], MAX_ROWS)
      setRangeEnd({ col: indexToCol(c2), row: r2 })
    } else setRangeEnd(null)
    return true
  }

  // Formule en cours d'édition (barre OU cellule) → encadrés colorés des plages.
  const editingFormula =
    editingCell ? cellDraft :
    (barFocused && fbDraft.startsWith('=') ? fbDraft : '')
  // Aperçu du résultat en direct pendant la saisie d'une formule (parenthèses
  // auto-complétées pour prévisualiser même en cours de frappe).
  const fxPreview = useMemo((): string | null => {
    if (!editingFormula.startsWith('=') || editingFormula.length < 2) return null
    try {
      const s = formatValue(evaluate(autoBalance(editingFormula), sheetData, new Set(), spill))
      if (s === '' || s === editingFormula) return null
      return s.length > 60 ? s.slice(0, 60) + '…' : s
    } catch { return null }
  }, [editingFormula, sheetData, spill])
  const refHighlights = (() => {
    if (!editingFormula.startsWith('=')) return [] as { color: string; left: number; top: number; width: number; height: number }[]
    const boxFor = (text: string, color: string) => {
      const b = refBounds(text)
      if (!b || b.c1 >= MAX_COLS || b.r1 > MAX_ROWS) return null
      // Colonnes/lignes entières (r2/c2 = max) : on borne l'encadré à la zone utilisée.
      const wholeCol = b.r2 >= MAX_ROWS, wholeRow = b.c2 >= MAX_COLS - 1
      const r2 = wholeCol ? Math.min(MAX_ROWS, Math.max(usedBounds.maxRow + 1, b.r1)) : Math.min(b.r2, MAX_ROWS)
      const c2 = wholeRow ? Math.min(MAX_COLS - 1, Math.max(usedBounds.maxCol + 1, b.c1)) : Math.min(b.c2, MAX_COLS - 1)
      return { color, left: geom.colLeft[b.c1], top: geom.rowTop[b.r1],
        width: geom.colLeft[c2 + 1] - geom.colLeft[b.c1], height: geom.rowTop[r2 + 1] - geom.rowTop[b.r1] }
    }
    const out: { color: string; left: number; top: number; width: number; height: number }[] = []
    // Références A1 - on encadre uniquement celles de la feuille COURANTE (on ignore
    // les références cross-feuilles « Feuille!A1 » qui pointent ailleurs).
    for (const r of parseRefs(editingFormula)) {
      if (r.text.includes('!')) continue
      const box = boxFor(r.text, r.color); if (box) out.push(box)
    }
    // Plages NOMMÉES présentes dans la formule → encadrées via leur définition.
    if (definedNamesUpper.size) {
      const idRe = /[A-Za-z_][A-Za-z0-9_.]*/g
      let m: RegExpExecArray | null
      while ((m = idRe.exec(editingFormula)) !== null) {
        if (editingFormula[m.index + m[0].length] === '(') continue
        const def = definedNames[m[0]] ?? definedNames[m[0].toUpperCase()]
        if (!def) continue
        const ref = def.replace(/^=/, '').trim()
        const box = boxFor(ref, '#b06000'); if (box) out.push(box)
      }
    }
    return out
  })()

  // Sélections des autres participants (présence) → cadres colorés + étiquette nom.
  // `presenceUsers` (usePresenceUsers) force déjà un re-render à chaque changement d'awareness.
  const remoteSelections: { color: string; name: string; left: number; top: number; width: number; height: number }[] = []
  awareness.getStates().forEach((st, cid) => {
    if (cid === awareness.clientID) return
    const s = st as { user?: { name: string; color: string }; sel?: { col: string; row: number; sheet?: string } }
    if (!s.user || !s.sel || (s.sel.sheet && s.sel.sheet !== activeSheetId)) return
    const ci = COLS.indexOf(s.sel.col)
    if (ci < 0 || s.sel.row < 1 || s.sel.row > MAX_ROWS) return
    remoteSelections.push({
      color: s.user.color, name: s.user.name,
      left: geom.colLeft[ci], top: geom.rowTop[s.sel.row],
      width: geom.colLeft[ci + 1] - geom.colLeft[ci], height: geom.rowTop[s.sel.row + 1] - geom.rowTop[s.sel.row],
    })
  })

  // Init local sizes + freeze from server (and reset filters) when the sheet changes.
  useEffect(() => {
    if (sheet) {
      setLocalColWidths(sheet.col_widths ?? {})
      setLocalRowHeights(sheet.row_heights ?? {})
      setFrozenRows(sheet.frozen_rows ?? 0)
      setFrozenCols(sheet.frozen_cols ?? 0)
      setRowGroups(sheet.data?.rowGroups ?? [])
      setColGroups(sheet.data?.colGroups ?? [])
      setLocalMerges(sheet.data?.merges ?? [])
      setLocalPivots(sheet.data?.pivots ?? [])
      setShowGridlines(sheet.data?.gridlines !== false)
      setLocalImages(sheet.data?.images ?? [])
      setSelectedImage(null)
      setLocalEquations(sheet.data?.equations ?? [])
      setSelectedEq(null); setEditingEq(null)
      setLocalCharts((sheet.data?.charts ?? []).map(c => c.id ? c : { ...c, id: uid() }))
      setSelectedChart(null)
      // An id is mandatory in the model, but a hand-edited / imported payload may still
      // be missing one - mint it here rather than let the whole overlay key on undefined.
      setLocalShapes((sheet.data?.shapes ?? []).map(s => s.id ? s : { ...s, id: uid() }))
      setSelectedShape(null); setEditingShape(null)
    }
    setColFilters({})
    // An imported auto-filter range shows the header funnels right away.
    setFilterMode(!!sheet?.data?.autoFilter)
    setFilterPopup(null)
    setViewEnd({ row: 0, col: 0 })
  }, [sheet?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveMut = useMutation({
    mutationFn: (data: SheetData) => spreadsheetsApi.updateSheet(ssId, activeSheetId, { data }, { collabEpoch: collabEpochRef.current }),
    onSuccess: (updated) => {
      // KEEP the cached (optimistic) data: the PATCH echoes only `{ cells }` and as a FRESH
      // object (same content, new ref) - replacing it would wipe col/row styles AND make the
      // undo/redo recorder see a phantom edit on every save. Our optimistic cells already equal
      // what the server stored (and supersede it if a collab peer edited meanwhile).
      qc.setQueryData(['spreadsheet-sheet', ssId, activeSheetId], (old: SpreadsheetSheet | undefined) =>
        old ? { ...old, ...updated, data: { ...updated.data, ...old.data } } : updated)
    },
  })

  // Remonte l'état d'enregistrement au parent (affiché dans la topbar WorkspaceShell).
  useEffect(() => { onSavingChange?.(saveMut.isPending) }, [saveMut.isPending, onSavingChange])

  const saveDimensionsMut = useMutation({
    mutationFn: (dims: { col_widths?: Record<string, number>; row_heights?: Record<string, number>; frozen_rows?: number; frozen_cols?: number; merges?: string[]; gridlines?: boolean; cf?: CondBlock[]; validations?: DVBlock[]; row_groups?: OutlineGroup[]; col_groups?: OutlineGroup[]; pivots?: PivotDef[]; protection?: SheetProtection | null }) =>
      spreadsheetsApi.updateSheet(ssId, activeSheetId, dims),
    onSuccess: (updated) => {
      // A dimensions-only save must NOT touch the cached data blob: its response echoes the
      // server's CURRENT cells, which may be STALE relative to an in-flight (debounced) cell
      // save (e.g. a column move commits cells then saves merges/widths). Keep `old.data`.
      qc.setQueryData(['spreadsheet-sheet', ssId, activeSheetId], (old: SpreadsheetSheet | undefined) =>
        old ? { ...old, ...updated, data: { ...updated.data, ...old.data } } : updated)
    },
  })

  // Current selection rectangle (0-based col, 1-based row), or null.
  const selRect = useCallback((): { c1: number; r1: number; c2: number; r2: number } | null => {
    if (!selectedCell) return null
    const a = { c: colToIndex(selectedCell.col), r: selectedCell.row }
    const b = rangeEnd ? { c: colToIndex(rangeEnd.col), r: rangeEnd.row } : a
    return { c1: Math.min(a.c, b.c), r1: Math.min(a.r, b.r), c2: Math.max(a.c, b.c), r2: Math.max(a.r, b.r) }
  }, [selectedCell, rangeEnd])

  // Persist + apply the merge list (optimistic).
  const applyMerges = useCallback((next: string[]) => {
    setLocalMerges(next)
    saveDimensionsMut.mutate({ merges: next })
  }, [saveDimensionsMut])

  // Persist conditional-formatting blocks (sheet.data.cf) - optimistic cache + server.
  // Re-rendering picks them up via sheetData → cfOverrides (computeCondFormats).
  const persistCf = useCallback((blocks: CondBlock[]) => {
    qc.setQueryData(['spreadsheet-sheet', ssId, activeSheetId], (old: SpreadsheetSheet | undefined) =>
      old ? { ...old, data: { ...old.data, cf: blocks } } : old)
    saveDimensionsMut.mutate({ cf: blocks })
  }, [qc, ssId, activeSheetId, saveDimensionsMut])

  // ── Data validation (validation de données) ─────────────────────────────────
  const validations: DVBlock[] = useMemo(() => sheet?.data?.validations ?? [], [sheet?.data?.validations])
  const persistValidations = useCallback((blocks: DVBlock[]) => {
    qc.setQueryData(['spreadsheet-sheet', ssId, activeSheetId], (old: SpreadsheetSheet | undefined) =>
      old ? { ...old, data: { ...old.data, validations: blocks } } : old)
    saveDimensionsMut.mutate({ validations: blocks })
  }, [qc, ssId, activeSheetId, saveDimensionsMut])
  // Règle de validation couvrant la cellule (c 0-based, r 1-based), ou null.
  const dvAt = useCallback((c: number, r: number): DataValidation | null => {
    for (const b of validations) for (const ref of b.ranges) {
      const m = parseRangeAddr(ref)
      if (m && c >= m.c1 && c <= m.c2 && r >= m.r1 && r <= m.r2) return b.rule
    }
    return null
  }, [validations])
  // Valeurs proposées par une règle « liste » (explicites ou résolues d'une plage).
  const dvListValues = useCallback((rule: DataValidation): string[] => {
    const crit = rule.crit
    if (crit.kind === 'list') return crit.values
    if (crit.kind === 'listRange') {
      const m = parseRangeAddr(crit.source); if (!m) return []
      const out: string[] = []
      for (let rr = m.r1; rr <= m.r2; rr++) for (let cc = m.c1; cc <= m.c2; cc++) {
        const key = `${COLS[cc]}${rr}`
        const s = String(resolveValue(sheetData.cells[key], sheetData, key, spill) ?? '').trim()
        if (s) out.push(s)
      }
      return [...new Set(out)]
    }
    return []
  }, [sheetData, spill])

  // Normalised A1 ref of the current selection (e.g. "A1:C10"), top-left → bottom-right.
  const selectionRefNorm = useCallback((): string => {
    const b = selRect()
    if (!b) return 'A1'
    return b.c1 === b.c2 && b.r1 === b.r2 ? `${COLS[b.c1]}${b.r1}` : `${COLS[b.c1]}${b.r1}:${COLS[b.c2]}${b.r2}`
  }, [selRect])

  const rectsOverlap = (a: { c1: number; r1: number; c2: number; r2: number }, b: { c1: number; r1: number; c2: number; r2: number }) =>
    a.c1 <= b.c2 && a.c2 >= b.c1 && a.r1 <= b.r2 && a.r2 >= b.r1

  const mergeSelection = useCallback(() => {
    const b = selRect(); if (!b || (b.c1 === b.c2 && b.r1 === b.r2)) return
    // Cap a whole-column/row merge to the used extent - a B1:D1048576 merge would make
    // mergeInfo build a million-entry covered map and freeze the sheet.
    const r2 = Math.min(b.r2, Math.max(usedBounds.maxRow, b.r1))
    const c2 = Math.min(b.c2, Math.max(usedBounds.maxCol, b.c1))
    if (b.c1 === c2 && b.r1 === r2) return
    const ref = `${COLS[b.c1]}${b.r1}:${COLS[c2]}${r2}`
    const kept = localMerges.filter(m => { const mb = parseRangeAddr(m); return !mb || !rectsOverlap(mb, b) })
    applyMerges([...kept, ref])
  }, [selRect, localMerges, applyMerges, usedBounds])

  const unmergeSelection = useCallback(() => {
    const b = selRect(); if (!b) return
    const kept = localMerges.filter(m => { const mb = parseRangeAddr(m); return !mb || !rectsOverlap(mb, b) })
    if (kept.length !== localMerges.length) applyMerges(kept)
  }, [selRect, localMerges, applyMerges])

  // Is the current selection (partly) merged? Drives the toggle button state.
  const selectionHasMerge = useMemo(() => {
    const b = selRect(); if (!b) return false
    return localMerges.some(m => { const mb = parseRangeAddr(m); return mb && rectsOverlap(mb, b) })
  }, [selRect, localMerges])
  const toggleMerge = useCallback(() => { if (selectionHasMerge) unmergeSelection(); else mergeSelection() }, [selectionHasMerge, unmergeSelection, mergeSelection])

  // Hide / show rows & columns (width/height 0 = hidden). Persisted like a resize.
  const hideCols = useCallback(() => {
    const b = selRect(); if (!b) return
    const cw = { ...localColWidths }
    for (let c = b.c1; c <= b.c2; c++) cw[COLS[c]] = 0
    setLocalColWidths(cw); saveDimensionsMut.mutate({ col_widths: cw })
  }, [selRect, localColWidths, saveDimensionsMut])
  const unhideCols = useCallback(() => {
    const b = selRect(); if (!b) return
    const cw = { ...localColWidths }; let changed = false
    for (let c = b.c1; c <= b.c2; c++) if ((cw[COLS[c]] ?? DEFAULT_COL_WIDTH) === 0) { cw[COLS[c]] = DEFAULT_COL_WIDTH; changed = true }
    if (changed) { setLocalColWidths(cw); saveDimensionsMut.mutate({ col_widths: cw }) }
  }, [selRect, localColWidths, saveDimensionsMut])
  const hideRows = useCallback(() => {
    const b = selRect(); if (!b) return
    const rh = { ...localRowHeights }
    for (let r = b.r1; r <= b.r2; r++) rh[String(r)] = 0
    setLocalRowHeights(rh); saveDimensionsMut.mutate({ row_heights: rh })
  }, [selRect, localRowHeights, saveDimensionsMut])
  const unhideRows = useCallback(() => {
    const b = selRect(); if (!b) return
    const rh = { ...localRowHeights }; let changed = false
    for (let r = b.r1; r <= b.r2; r++) if ((rh[String(r)] ?? DEFAULT_ROW_HEIGHT) === 0) { rh[String(r)] = DEFAULT_ROW_HEIGHT; changed = true }
    if (changed) { setLocalRowHeights(rh); saveDimensionsMut.mutate({ row_heights: rh }) }
  }, [selRect, localRowHeights, saveDimensionsMut])

  // ── Groupement (outline) de lignes / colonnes - façon Excel ──────────────────
  const mergeGroups = (groups: OutlineGroup[], add: { start: number; end: number }): OutlineGroup[] => {
    // Évite les doublons exacts ; on garde l'imbrication (un groupe peut en contenir un autre).
    if (groups.some(g => g.start === add.start && g.end === add.end)) return groups
    return [...groups, { start: add.start, end: add.end, collapsed: false }].sort((a, b) => a.start - b.start || a.end - b.end)
  }
  const groupRows = useCallback(() => {
    const b = selRect(); if (!b) return
    const next = mergeGroups(rowGroups, { start: b.r1, end: b.r2 })
    setRowGroups(next); saveDimensionsMut.mutate({ row_groups: next })
  }, [selRect, rowGroups, saveDimensionsMut])
  const groupCols = useCallback(() => {
    const b = selRect(); if (!b) return
    const next = mergeGroups(colGroups, { start: b.c1, end: b.c2 })
    setColGroups(next); saveDimensionsMut.mutate({ col_groups: next })
  }, [selRect, colGroups, saveDimensionsMut])
  // Dégroupe : retire les groupes recouvrant la sélection.
  const ungroupRows = useCallback(() => {
    const b = selRect(); if (!b) return
    const next = rowGroups.filter(g => g.end < b.r1 || g.start > b.r2)
    if (next.length !== rowGroups.length) { setRowGroups(next); saveDimensionsMut.mutate({ row_groups: next }) }
  }, [selRect, rowGroups, saveDimensionsMut])
  const ungroupCols = useCallback(() => {
    const b = selRect(); if (!b) return
    const next = colGroups.filter(g => g.end < b.c1 || g.start > b.c2)
    if (next.length !== colGroups.length) { setColGroups(next); saveDimensionsMut.mutate({ col_groups: next }) }
  }, [selRect, colGroups, saveDimensionsMut])
  // Réduit / développe le groupe de lignes (resp. colonnes) couvrant la sélection.
  const toggleRowGroup = useCallback((collapse?: boolean) => {
    const b = selRect(); if (!b) return
    let done = false
    const next = rowGroups.map(g => {
      if (g.start <= b.r2 && g.end >= b.r1) { done = true; return { ...g, collapsed: collapse ?? !g.collapsed } }
      return g
    })
    if (done) { setRowGroups(next); saveDimensionsMut.mutate({ row_groups: next }) }
  }, [selRect, rowGroups, saveDimensionsMut])
  const toggleColGroup = useCallback((collapse?: boolean) => {
    const b = selRect(); if (!b) return
    let done = false
    const next = colGroups.map(g => {
      if (g.start <= b.c2 && g.end >= b.c1) { done = true; return { ...g, collapsed: collapse ?? !g.collapsed } }
      return g
    })
    if (done) { setColGroups(next); saveDimensionsMut.mutate({ col_groups: next }) }
  }, [selRect, colGroups, saveDimensionsMut])
  const selInRowGroup = rowGroups.some(g => { const b = selRect(); return b && g.start <= b.r2 && g.end >= b.r1 })
  const selInColGroup = colGroups.some(g => { const b = selRect(); return b && g.start <= b.c2 && g.end >= b.c1 })
  // Set an exact height (px) on every selected row / width (px) on every selected column.
  const promptRowHeight = async () => {
    const b = selRect(); if (!b) return
    const v = await appPrompt(t('sheet_set_row_height', { defaultValue: 'Hauteur de ligne (pixels) :' }), String(Math.round(getRowHeight(b.r1))))
    if (v == null) return
    const px = Math.round(Number(v)); if (!Number.isFinite(px) || px < 0) return
    const rh = { ...localRowHeights }
    for (let r = b.r1; r <= b.r2; r++) rh[String(r)] = px
    setLocalRowHeights(rh); saveDimensionsMut.mutate({ row_heights: rh })
  }
  const promptColWidth = async () => {
    const b = selRect(); if (!b) return
    const v = await appPrompt(t('sheet_set_col_width', { defaultValue: 'Largeur de colonne (pixels) :' }), String(Math.round(getColWidth(COLS[b.c1]))))
    if (v == null) return
    const px = Math.round(Number(v)); if (!Number.isFinite(px) || px < 0) return
    const cw = { ...localColWidths }
    for (let c = b.c1; c <= b.c2; c++) cw[COLS[c]] = px
    setLocalColWidths(cw); saveDimensionsMut.mutate({ col_widths: cw })
  }

  // Autofit columns [c1..c2] to their widest cell content (double-click the header edge).
  const autofitColumns = (c1: number, c2: number) => {
    const ctx = canvasRef.current?.getContext('2d'); if (!ctx) return
    const max: Record<number, number> = {}
    for (const key in sheetData.cells) {
      const m = /^([A-Z]+)(\d+)$/.exec(key); if (!m) continue
      const c = colToIndex(m[1]); if (c < c1 || c > c2) continue
      const txt = cellText(m[1], +m[2]); if (!txt) continue
      const s = sheetData.cells[key].s ?? {}
      ctx.font = `${s.italic ? 'italic ' : ''}${s.bold ? 'bold ' : ''}${s.fontSize ?? 13}px ${s.fontFamily || 'Arial'}, sans-serif`
      const w = ctx.measureText(String(txt)).width + 12
      if (w > (max[c] ?? 0)) max[c] = w
    }
    const cw = { ...localColWidths }
    for (let c = c1; c <= c2; c++) cw[COLS[c]] = Math.max(40, Math.min(Math.round(max[c] ?? DEFAULT_COL_WIDTH), 600))
    setLocalColWidths(cw); saveDimensionsMut.mutate({ col_widths: cw })
  }

  // Toggle the sheet's default gridlines (persisted).
  const toggleGridlines = useCallback(() => {
    setShowGridlines(v => { const next = !v; saveDimensionsMut.mutate({ gridlines: next }); return next })
  }, [saveDimensionsMut])

  // Set the frozen panes (optimistic state + persisted on the sheet).
  const applyFreeze = useCallback((rows: number, cols: number) => {
    const r = Math.max(0, Math.min(MAX_ROWS, rows)), c = Math.max(0, Math.min(MAX_COLS, cols))
    setFrozenRows(r); setFrozenCols(c)
    saveDimensionsMut.mutate({ frozen_rows: r, frozen_cols: c })
  }, [saveDimensionsMut])

  const pendingDataRef = useRef<SheetData | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Autosave cadence: the instance default in ms, refreshed each render so the
  // memoised scheduler always reads the current value. 0 = disabled.
  const officeInstance = useOfficeInstance()
  const autosaveMsRef  = useRef(30000)
  autosaveMsRef.current = officeInstance.spreadsheetAutosaveS > 0 ? officeInstance.spreadsheetAutosaveS * 1000 : 0

  const schedulesSave = useCallback((data: SheetData) => {
    if (replacedRef.current) return   // room abandoned: this save would be refused
    pendingDataRef.current = data
    if (saveTimer.current) clearTimeout(saveTimer.current)
    if (autosaveMsRef.current > 0) {
      saveTimer.current = setTimeout(() => {
        if (pendingDataRef.current) { saveMut.mutate(pendingDataRef.current); pendingDataRef.current = null }
      }, autosaveMsRef.current)
    }
  }, [saveMut])

  // ── Écriture centralisée : cache RQ (rendu) + Y.Map (collab) + sauvegarde ──────
  // ── Protection par mot de passe (façon Excel : hash OOXML sheetProtection) ──
  const sheetProtection: SheetProtection | null | undefined = sheet?.data?.protection
  const isProtected = !!sheetProtection
  // Lu par commitData (mémoïsé) : la ref reste fraîche là où `isProtected` capturé serait périmé.
  const protectedRef = useRef(false); protectedRef.current = isProtected
  const [protectDialog, setProtectDialog] = useState<null | 'protect' | 'unlock'>(null)
  const [protNotice, setProtNotice] = useState(false)
  const protNoticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  /** Returns true (and flashes a notice) when the sheet is locked → callers must abort. */
  const guardProtected = (): boolean => {
    if (!protectedRef.current) return false
    setProtNotice(true)
    if (protNoticeTimer.current) clearTimeout(protNoticeTimer.current)
    protNoticeTimer.current = setTimeout(() => setProtNotice(false), 3200)
    return true
  }

  // `applyingRemote` empêche de re-diffuser un changement reçu d'un pair.
  const applyingRemote = useRef(false)
  const commitData = useCallback((newData: SheetData) => {
    if (!applyingRemote.current && guardProtected()) return
    // FUSION (pas remplacement) : `newData` (issu du memo sheetData) ne porte PAS
    // `validations`/`rowGroups`/`colGroups` → un remplacement les effacerait du cache
    // (et ferait disparaître flèches de liste, cases à cocher, boutons de plan).
    qc.setQueryData(['spreadsheet-sheet', ssId, activeSheetId], (old: SpreadsheetSheet | undefined) =>
      old ? { ...old, data: { ...old.data, ...newData } } : old)
    schedulesSave(newData)
    if (!applyingRemote.current) {
      // Diff contre la vue PRÉCÉDENTE (pas la map entière) : on ne touche QUE les
      // cellules que ce client a réellement changées/supprimées → ne piétine jamais
      // les cellules ajoutées par un autre participant.
      const prev = sheetDataRef.current.cells
      ydoc.transact(() => {
        for (const [k, c] of Object.entries(newData.cells)) {
          const cj = JSON.stringify(c)
          if (JSON.stringify(prev[k]) !== cj) cellsMap.set(k, JSON.parse(cj))  // JSON pur (pas d'`undefined`) → encodable par Yjs
        }
        for (const k of Object.keys(prev)) if (!(k in newData.cells)) cellsMap.delete(k)
      }, 'local')
    }
  }, [qc, ssId, activeSheetId, schedulesSave, ydoc, cellsMap])

  // ── Undo / Redo ───────────────────────────────────────────────────────────────
  // A snapshot holds REFERENCES to the immutable editable state (cells, col/row styles,
  // merges, dimensions, freeze) - replaced wholesale on each edit, so reference inequality
  // means a real change and the recording effect stays O(1). Recording is centralised: any
  // change to the watched state (not from a remote sync or a restore) pushes the previous
  // snapshot onto the undo stack.
  type HistSnap = { cells: Record<string, CellData>; colStyles?: SheetData['colStyles']; rowStyles?: SheetData['rowStyles']; merges: string[]; colW: Record<string, number>; rowH: Record<string, number>; fr: number; fc: number }
  const histRef = useRef<{ undo: HistSnap[]; redo: HistSnap[]; last: HistSnap | null; restoreTo: HistSnap | null }>({ undo: [], redo: [], last: null, restoreTo: null })
  const [, setHistTick] = useState(0)
  const snapNow = useCallback((): HistSnap => ({
    cells: sheet?.data?.cells ?? {}, colStyles: sheet?.data?.colStyles, rowStyles: sheet?.data?.rowStyles,
    merges: localMerges, colW: localColWidths, rowH: localRowHeights, fr: frozenRows, fc: frozenCols,
  }), [sheet?.data, localMerges, localColWidths, localRowHeights, frozenRows, frozenCols])
  const sameSnap = (a: HistSnap, b: HistSnap) => a.cells === b.cells && a.colStyles === b.colStyles && a.rowStyles === b.rowStyles && a.merges === b.merges && a.colW === b.colW && a.rowH === b.rowH && a.fr === b.fr && a.fc === b.fc
  useEffect(() => {
    const h = histRef.current, cur = snapNow()
    if (h.last == null) { h.last = cur; return }
    if (sameSnap(cur, h.last)) return
    if (h.restoreTo) { h.last = cur; if (sameSnap(cur, h.restoreTo)) h.restoreTo = null; return }
    if (applyingRemote.current) { h.last = cur; return }
    h.undo.push(h.last); if (h.undo.length > 200) h.undo.shift()
    h.redo = []; h.last = cur
    setHistTick(t => t + 1)
  }, [snapNow]) // eslint-disable-line react-hooks/exhaustive-deps
  // Reset history when switching sheets (snapshots are sheet-specific).
  useEffect(() => { histRef.current = { undo: [], redo: [], last: null, restoreTo: null }; setHistTick(t => t + 1) }, [activeSheetId])
  const applySnapshot = useCallback((s: HistSnap) => {
    histRef.current.restoreTo = s
    setLocalMerges(s.merges); setLocalColWidths(s.colW); setLocalRowHeights(s.rowH)
    setFrozenRows(s.fr); setFrozenCols(s.fc)
    commitData({ ...sheetDataRef.current, cells: s.cells, colStyles: s.colStyles, rowStyles: s.rowStyles })
    saveDimensionsMut.mutate({ merges: s.merges, col_widths: s.colW, row_heights: s.rowH, frozen_rows: s.fr, frozen_cols: s.fc })
  }, [commitData, saveDimensionsMut])
  const undo = useCallback(() => {
    const h = histRef.current; if (!h.undo.length) return
    h.redo.push(snapNow()); const s = h.undo.pop() as HistSnap; h.last = s
    applySnapshot(s); setHistTick(t => t + 1)
  }, [snapNow, applySnapshot])
  const redo = useCallback(() => {
    const h = histRef.current; if (!h.redo.length) return
    h.undo.push(snapNow()); const s = h.redo.pop() as HistSnap; h.last = s
    applySnapshot(s); setHistTick(t => t + 1)
  }, [snapNow, applySnapshot])
  const canUndo = histRef.current.undo.length > 0
  const canRedo = histRef.current.redo.length > 0

  // Fresh ref so the (memoised) observer never exposes plaintext for a locked workbook.
  const wbLockedRef = useRef(false); wbLockedRef.current = wbLocked
  // Changements distants (autre participant) → reconstruit les cellules dans le cache RQ.
  useEffect(() => {
    const mirror = () => {
      // Encrypted-and-locked: never surface cells from the local Yjs replica (IndexedDB may
      // hold cleartext from before encryption). Content only comes back via a decrypting fetch.
      if (wbLockedRef.current) return
      const cells: Record<string, CellData> = {}
      cellsMap.forEach((v, k) => { cells[k] = v })
      applyingRemote.current = true
      qc.setQueryData(['spreadsheet-sheet', ssId, activeSheetId], (old: SpreadsheetSheet | undefined) =>
        old ? { ...old, data: { ...old.data, cells } } : old)
      applyingRemote.current = false
    }
    const handler = (_e: Y.YMapEvent<CellData>, txn: Y.Transaction) => { if (txn.origin !== 'local') mirror() }
    cellsMap.observe(handler)
    return () => cellsMap.unobserve(handler)
  }, [cellsMap, qc, ssId, activeSheetId])

  // Locked workbook: force the cached cells empty and drop the local Yjs replica, closing the
  // race where IndexedDB seeds cleartext before `enc` is detected.
  useEffect(() => {
    if (!wbLocked) return
    qc.setQueryData(['spreadsheet-sheet', ssId, activeSheetId], (old: SpreadsheetSheet | undefined) =>
      old ? { ...old, data: { ...old.data, cells: {} } } : old)
    try { ydoc.transact(() => cellsMap.clear(), 'local') } catch { /* noop */ }
  }, [wbLocked, cellsMap, qc, ssId, activeSheetId, ydoc])

  // Seed : à la 1ʳᵉ synchro, si la salle Yjs n'a pas (encore) cette feuille mais que
  // le backend a des cellules → on alimente le Y.Map ; sinon on adopte le Y.Map.
  const seededSheets = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (collabEmpty === null || !sheet || !sheetFresh) return
    if (seededSheets.current.has(activeSheetId)) return
    seededSheets.current.add(activeSheetId)
    const backendCells = (sheet.data?.cells) ?? {}
    if (cellsMap.size === 0 && Object.keys(backendCells).length > 0) {
      ydoc.transact(() => { for (const [k, c] of Object.entries(backendCells)) cellsMap.set(k, JSON.parse(JSON.stringify(c))) }, 'local')
    } else if (cellsMap.size > 0) {
      const cells: Record<string, CellData> = {}
      cellsMap.forEach((v, k) => { cells[k] = v })
      applyingRemote.current = true
      qc.setQueryData(['spreadsheet-sheet', ssId, activeSheetId], (old: SpreadsheetSheet | undefined) =>
        old ? { ...old, data: { ...old.data, cells } } : old)
      applyingRemote.current = false
    }
  }, [collabEmpty, sheet, sheetFresh, activeSheetId, cellsMap, ydoc, qc, ssId])

  // Présence : publie la cellule sélectionnée (+ feuille) pour les autres participants.
  useEffect(() => {
    awareness.setLocalStateField('sel', selectedCell ? { col: selectedCell.col, row: selectedCell.row, sheet: activeSheetId } : null)
  }, [selectedCell, activeSheetId, awareness])

  // Room abandoned (content replaced from outside it): drop the pending save - it
  // would be refused - and tell whether edits were lost with it.
  discardPendingRef.current = () => {
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null }
    const had = pendingDataRef.current !== null
    pendingDataRef.current = null
    return had
  }

  // Vide la sauvegarde différée immédiatement (avant de quitter / masquer l'onglet)
  // pour ne pas perdre les saisies non encore envoyées.
  const flushSave = useCallback(() => {
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null }
    if (pendingDataRef.current) { saveMut.mutate(pendingDataRef.current); pendingDataRef.current = null }
  }, [saveMut])

  // Surface the immediate-save function to the parent so the shared « Save » button can trigger it.
  useEffect(() => { onFlushReady?.(flushSave) }, [flushSave, onFlushReady])
  useEffect(() => { onPrintReady?.(openPrint) }, [onPrintReady]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onUndoRedoReady?.({ undo, redo }) }, [undo, redo, onUndoRedoReady])

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') flushSave() }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flushSave)
    window.addEventListener('beforeunload', flushSave)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flushSave)
      window.removeEventListener('beforeunload', flushSave)
      flushSave() // flush au démontage (changement de feuille / sortie de l'éditeur)
    }
  }, [flushSave])

  const updateCell = useCallback((col: string, row: number, raw0: string) => {
    if (guardProtected()) return
    // Validation façon Excel : parenthèses fermantes auto-complétées + MAJ des
    // références et noms de fonctions.
    const raw = raw0.startsWith('=') ? normalizeFormula(autoBalance(raw0)) : raw0
    const key = cellKey(col, row)
    const isFormula = raw.startsWith('=')
    // Validation de données : refuser une saisie invalide (règle « refuser »).
    if (raw !== '' && !isFormula) {
      const rule = dvAt(colToIndex(col), row)
      if (rule && !isCheckbox(rule) && rule.reject) {
        const allowed = rule.crit.kind === 'listRange' ? dvListValues(rule) : undefined
        if (!validateValue(rule.crit, raw, allowed)) {
          void appAlert(rule.help || t('dv_rejected', { defaultValue: 'Valeur refusée : elle ne respecte pas la règle de validation de cette cellule.' }))
          return
        }
      }
    }
    let v: string | number | null = raw
    if (!isFormula && raw !== '') {
      const n = Number(raw)
      if (!isNaN(n) && raw.trim() !== '') v = n
    }
    if (raw === '') v = null

    const newData: SheetData = {
      ...sheetData,
      cells: {
        ...sheetData.cells,
        [key]: { ...sheetData.cells[key], v: isFormula ? undefined : v, f: isFormula ? raw : undefined },
      },
    }
    commitData(newData)
  }, [sheetData, commitData, dvAt, dvListValues, t])

  // Bascule une cellule « case à cocher » (stocke un booléen).
  const toggleCheckbox = useCallback((col: string, row: number) => {
    const key = cellKey(col, row); const cur = sheetData.cells[key]
    const checked = cur?.v === true || cur?.v === 'TRUE' || cur?.v === 1
    commitData({ ...sheetData, cells: { ...sheetData.cells, [key]: { ...cur, v: !checked, f: undefined } } })
  }, [sheetData, commitData])

  // ── Selection helpers ───────────────────────────────────────────────────────

  // Coin bas-droit de la sélection (emplacement de la poignée de recopie). Étendu au
  // coin bas-droit d'une fusion présente à ce coin (la fusion = une seule cellule).

  function isInSelection(col: string, row: number): boolean {
    if (!selectedCell) return false
    const end = rangeEnd ?? selectedCell
    const c1 = Math.min(COLS.indexOf(selectedCell.col), COLS.indexOf(end.col))
    const c2 = Math.max(COLS.indexOf(selectedCell.col), COLS.indexOf(end.col))
    const r1 = Math.min(selectedCell.row, end.row)
    const r2 = Math.max(selectedCell.row, end.row)
    const ci = COLS.indexOf(col)
    if (ci >= c1 && ci <= c2 && row >= r1 && row <= r2) return true
    // Fill-handle preview area while dragging (constrained to a single axis).
    if (fillTo && fillStart.current) {
      const fb = fillBounds(fillStart.current, fillTo)
      if (ci >= fb.c1 && ci <= fb.c2 && row >= fb.r1 && row <= fb.r2) return true
    }
    return false
  }

  function isColHighlighted(col: string): boolean {
    if (!selectedCell) return false
    const end = rangeEnd ?? selectedCell
    const c1 = Math.min(COLS.indexOf(selectedCell.col), COLS.indexOf(end.col))
    const c2 = Math.max(COLS.indexOf(selectedCell.col), COLS.indexOf(end.col))
    return COLS.indexOf(col) >= c1 && COLS.indexOf(col) <= c2
  }

  function isRowHighlighted(row: number): boolean {
    if (!selectedCell) return false
    const end = rangeEnd ?? selectedCell
    const r1 = Math.min(selectedCell.row, end.row)
    const r2 = Math.max(selectedCell.row, end.row)
    return row >= r1 && row <= r2
  }

  // ── Formula bar sync ────────────────────────────────────────────────────────

  useEffect(() => {
    if (fbActiveRef.current) return // don't override while user is typing in formula bar
    const val = selectedCell
      ? (sheetData.cells[cellKey(selectedCell.col, selectedCell.row)]?.f
        ?? cellDisplay(sheetData.cells[cellKey(selectedCell.col, selectedCell.row)]))
      : ''
    setFbDraft(val)
  }, [selectedCell, sheetData])

  // ── Formula bar actions (shared by the single-line and expanded editors) ─────

  /** Value the bar shows for the active cell (formula when there is one). */
  const barOriginal = () => selectedCell
    ? (sheetData.cells[cellKey(selectedCell.col, selectedCell.row)]?.f
      ?? cellDisplay(sheetData.cells[cellKey(selectedCell.col, selectedCell.row)]))
    : ''

  const blurBar = () => { formulaBarRef.current?.blur(); formulaAreaRef.current?.blur() }

  // Set while cancelling: blurring the field runs `commitBarOnBlur`, whose closure
  // still holds the PRE-cancel draft (the state update has not re-rendered yet), so
  // without this guard clicking ✕ committed exactly what it was meant to discard.
  const cancellingRef = useRef(false)

  /** ✕ - drop the edit and restore the cell's value (same as Escape). */
  const cancelBarEdit = () => {
    cancellingRef.current = true
    if (editingCell) { setCellDraft(barOriginal()); setEditingCell(null) }
    setFbDraft(barOriginal())
    closeAssist(); blurBar()
    // Cleared on the next tick, once the blur has been processed.
    setTimeout(() => { cancellingRef.current = false }, 0)
  }

  /** ✓ - commit to the active cell and stay on it (Excel keeps the selection). */
  const confirmBarEdit = () => {
    if (!selectedCell) return
    const v = editingCell ? cellDraft : fbDraft
    updateCell(selectedCell.col, selectedCell.row, v)
    setEditingCell(null)
    closeAssist(); blurBar()
  }

  const commitBarOnBlur = () => {
    fbActiveRef.current = false
    setBarFocused(false)
    closeAssist()
    if (cancellingRef.current) return // ✕ / Escape: discard, never commit
    // Commit on blur only if the value actually changed.
    if (selectedCell && fbDraft !== barOriginal()) updateCell(selectedCell.col, selectedCell.row, fbDraft)
  }

  const barKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (assistKeyDown(e)) return
    if (formulaKeyHandler(e, e.currentTarget, editingCell ? setCellDraft : setFbDraft)) return
    if (e.key === 'Enter' && selectedCell) {
      updateCell(selectedCell.col, selectedCell.row, fbDraft)
      moveSelection('down')
      closeAssist(); blurBar()
      e.preventDefault()
    }
    if (e.key === 'Escape') { cancelBarEdit(); e.preventDefault() }
  }

  /** Workbook names offered by the Name Box dropdown, with their target. */
  const nameBoxEntries = useMemo(
    () => Object.entries(definedNames)
      .map(([name, def]) => ({ name, target: name, hint: String(def).replace(/^=/, '').slice(0, 24) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [definedNames],
  )

  // ── Cell interactions ───────────────────────────────────────────────────────

  // Valide la saisie de la cellule en cours d'édition (les `<td>` ne sont pas
  // focusables → cliquer ailleurs ne déclenche pas le `blur` de l'input ; on
  // committe donc explicitement le brouillon avant de quitter la cellule).
  const commitEditingDraft = () => {
    if (!editingCell) return
    updateCell(editingCell.col, editingCell.row, cellDraft)
    setEditingCell(null)
  }

  // The merge rectangle covering (col,row), or null. A merged region behaves as a
  // single cell: clicking it selects its anchor + spans it; arrows skip over it.
  const mergeRectAt = (col: string, row: number): { c1: number; r1: number; c2: number; r2: number } | null => {
    const mi = mergeInfoRef.current
    const k = `${col}${row}`
    if (mi.anchors.has(k)) return mi.anchors.get(k) ?? null
    const a = mi.covered.get(k)
    return a ? (mi.anchors.get(a) ?? null) : null
  }
  // Snap (col,row) to its merge anchor (top-left) when it is part of a merge.
  const anchorOf = (col: string, row: number): { col: string; row: number } => {
    const r = mergeRectAt(col, row)
    return r ? { col: COLS[r.c1], row: r.r1 } : { col, row }
  }

  const handleCellClick = (col: string, row: number, e: React.MouseEvent) => {
    commitEditingDraft()
    if (e.shiftKey && selectedCell) {
      setRangeEnd({ col, row })
    } else {
      setSelectedCell(anchorOf(col, row))
      setRangeEnd(null)
    }
  }

  // ── Point mode (construction de formule au clic, façon Excel/Sheets) ─────────
  // Quand on édite une formule et que le curseur attend une référence (juste après
  // `= ( , + - * / ^ & < > % :`), cliquer/glisser une cellule INSÈRE sa référence
  // dans la formule au lieu de valider la saisie.
  // `prefix`/`suffix` figent le texte autour de la référence pointée → un glissé la
  // remplace par une plage sans dépendre de la valeur (asynchrone) de l'<input>.
  const pointDragRef = useRef<{ anchorC: number; anchorR: number; prefix: string; suffix: string } | null>(null)
  const lastPointSpanRef = useRef<{ start: number; end: number } | null>(null)

  const refExpecting = (text: string, caret: number): boolean => {
    if (!text.startsWith('=')) return false
    let i = caret - 1
    while (i >= 0 && text[i] === ' ') i--
    return i >= 0 && '=+-*/^&<>%(,:'.includes(text[i])
  }

  // Cellule sous un point écran (event natif) - version « libre » de pointerPos.
  const cellFromClient = (clientX: number, clientY: number): { col: string; row: number } | null => {
    const el = gridRef.current; if (!el) return null
    const rect = el.getBoundingClientRect()
    const sx = clientX - rect.left, sy = clientY - rect.top
    const freezeX = geom.colLeft[Math.min(frozenCols, MAX_COLS)]
    const freezeY = geom.rowTop[Math.min(frozenRows, MAX_ROWS) + 1]
    const cx = sx < freezeX ? sx : sx + el.scrollLeft
    const cy = sy < freezeY ? sy : sy + el.scrollTop
    const c = colAtX(cx), r = rowAtY(cy)
    return c >= 0 && r >= 1 ? { col: COLS[c], row: r } : null
  }

  // Insère (ou remplace) une référence au curseur ; arme le glissé.
  const beginPointInsert = (col: string, row: number, replace: boolean) => {
    const el = activeInputRef.current, setter = activeSetterRef.current
    if (!el) return false
    const text = el.value
    const lps = lastPointSpanRef.current
    const start = replace && lps ? lps.start : (el.selectionStart ?? text.length)
    const removeEnd = replace && lps ? lps.end : start
    const refText = `${col}${row}`
    const prefix = text.slice(0, start), suffix = text.slice(removeEnd)
    pointDragRef.current = { anchorC: colToIndex(col), anchorR: row, prefix, suffix }
    const newVal = prefix + refText + suffix
    setter(newVal)
    const end = start + refText.length
    lastPointSpanRef.current = { start, end }
    requestAnimationFrame(() => { el.focus(); try { el.setSelectionRange(end, end) } catch { /* ignore */ } refreshAssist(newVal, end, el, setter) })
    return true
  }

  // Étend la référence pointée en plage pendant le glissé.
  const updatePointRange = (col: string, row: number) => {
    const pd = pointDragRef.current, el = activeInputRef.current, setter = activeSetterRef.current
    if (!pd || !el) return
    const c = colToIndex(col)
    const c1 = Math.min(pd.anchorC, c), c2 = Math.max(pd.anchorC, c)
    const r1 = Math.min(pd.anchorR, row), r2 = Math.max(pd.anchorR, row)
    const refText = (c1 === c2 && r1 === r2) ? `${indexToCol(c1)}${r1}` : `${indexToCol(c1)}${r1}:${indexToCol(c2)}${r2}`
    const newVal = pd.prefix + refText + pd.suffix
    setter(newVal)
    const end = pd.prefix.length + refText.length
    lastPointSpanRef.current = { start: pd.prefix.length, end }
    requestAnimationFrame(() => { try { el.setSelectionRange(end, end) } catch { /* ignore */ } })
  }

  // Si on édite une formule en position « référence attendue », démarre le point mode.
  // Renvoie true si le clic a été consommé (insertion de référence).
  const tryPointMode = (col: string, row: number, e: React.MouseEvent): boolean => {
    const el = activeInputRef.current
    if (!el || document.activeElement !== el || !el.value.startsWith('=')) return false
    const caret = el.selectionStart ?? el.value.length
    const exp = refExpecting(el.value, caret)
    const lps = lastPointSpanRef.current
    const replace = !exp && !!lps && caret >= lps.start && caret <= lps.end
    if (!exp && !replace) return false
    e.preventDefault() // garde le focus dans l'éditeur (sinon blur → validation)
    didDrag.current = true // neutralise le clic résiduel (handleGridClick → handleCellClick)
    beginPointInsert(col, row, replace)
    const onMove = (ev: MouseEvent) => { const cc = cellFromClient(ev.clientX, ev.clientY); if (cc) updatePointRange(cc.col, cc.row) }
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); pointDragRef.current = null; el.focus() }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return true
  }

  const handleCellMouseDown = (col: string, row: number, e: React.MouseEvent) => {
    if (e.shiftKey) return // handled by onClick
    if (e.button !== 0) return
    if (tryPointMode(col, row, e)) return // insertion de référence (formule en cours)
    lastPointSpanRef.current = null
    commitEditingDraft()
    isDragSelecting.current = true
    setSelectedCell(anchorOf(col, row))
    setRangeEnd(null)
  }

  const handleCellMouseEnter = (col: string, row: number) => {
    if (isFilling.current) { setFillTo({ col, row }); return }
    if (isDragSelecting.current) {
      setRangeEnd({ col, row })
    }
  }

  // Démarre l'édition d'une cellule en initialisant le brouillon contrôlé.
  // `initial` fourni = saisie directe d'un caractère (remplace le contenu).
  const startEditCell = (col: string, row: number, initial?: string) => {
    if (guardProtected()) return
    const c = sheetData.cells[cellKey(col, row)]
    setCellDraft(initial !== undefined ? initial : (c?.f ?? cellDisplay(c)))
    setEditingCell({ col, row })
    lastPointSpanRef.current = null // nouvelle édition → pas de référence pointée héritée
  }

  const handleCellDoubleClick = (col: string, row: number) => {
    const a = anchorOf(col, row)
    setSelectedCell(a)
    setRangeEnd(null)
    startEditCell(a.col, a.row)
  }

  const handleEditCommit = (col: string, row: number, val: string) => {
    updateCell(col, row, val)
    setEditingCell(null)
    closeAssist() // ferme toute aide d'argument / autocomplétion restée ouverte
    // Sync formula bar
    if (!fbActiveRef.current) {
      const isFormula = val.startsWith('=')
      setFbDraft(isFormula ? val : val)
    }
  }

  const handleEditAbort = () => {
    setEditingCell(null)
    closeAssist()
  }

  // Recalcule l'assistance (autocomplétion de nom OU helper d'argument) selon le
  // texte + position du caret de l'input actif (barre ou cellule).
  const refreshAssist = (text: string, caret: number, el: HTMLInputElement | null, setter: (v: string) => void) => {
    activeInputRef.current = el
    activeSetterRef.current = setter
    if (el) { const r = el.getBoundingClientRect(); setAssistPos({ left: r.left, top: r.bottom }) }
    const token = nameTokenAt(text, caret)
    if (token) {
      // Plages NOMMÉES (en tête, plus spécifiques) + catalogue COMPLET classé flou.
      const named: Suggestion[] = Object.keys(definedNames)
        .filter(n => n.toUpperCase().startsWith(token))
        .slice(0, 6)
        .map(n => ({ name: n, cat: 'other', syntax: definedNames[n], isName: true }))
      const fnMatches = rankFunctions(token, SUGGESTIONS, 14)
      const recent = recentFnsRef.current
      const recentMatches = recent.map(n => fnMatches.find(f => f.name === n)).filter((f): f is Suggestion => !!f)
      const rest = fnMatches.filter(f => !recent.includes(f.name))
      const matches = [...named, ...recentMatches, ...rest].slice(0, 16)
      setAcSuggestions(matches); setAcIdx(0); setAcOpen(matches.length > 0); setArgInfo(null); setDymHint(null)
    } else {
      setAcOpen(false)
      const ctx = argContextAt(text, caret)
      if (ctx && ALL_FN_NAMES.has(ctx.name)) { setArgInfo(ctx); setDymHint(null) }
      else if (ctx && ctx.name) { setArgInfo(null); const s = didYouMean(ctx.name, ALL_FN_LIST); setDymHint(s ? { typed: ctx.name, suggest: s } : null) }
      else { setArgInfo(null); setDymHint(null) }
    }
  }

  // Touches spéciales d'édition de formule, partagées barre + cellule :
  // F4 = bascule absolu/relatif ($) ; ( " ) = auto-fermeture / saut par-dessus.
  // Renvoie true si la touche a été consommée.
  const formulaKeyHandler = (e: React.KeyboardEvent<HTMLInputElement>, el: HTMLInputElement, setter: (v: string) => void): boolean => {
    if (!el.value.startsWith('=')) return false
    const caret = el.selectionStart ?? el.value.length
    const hasSel = (el.selectionStart ?? 0) !== (el.selectionEnd ?? 0)
    const apply = (r: { text: string; caret: number }) => {
      e.preventDefault(); setter(r.text)
      requestAnimationFrame(() => { try { el.setSelectionRange(r.caret, r.caret) } catch { /* ignore */ } refreshAssist(r.text, r.caret, el, setter) })
    }
    if (e.key === 'F4') { const r = applyF4(el.value, caret); if (r) { apply(r); return true } return false }
    if (!hasSel && (e.key === '(' || e.key === '"' || e.key === ')')) {
      const r = autoPair(el.value, caret, e.key); if (r) { apply(r); return true }
    }
    // F9 : évalue la SÉLECTION (sous-expression → valeur) ou, sans sélection, la
    // formule entière → valeur (comme Excel).
    if (e.key === 'F9') {
      e.preventDefault()
      const a = el.selectionStart ?? 0, b = el.selectionEnd ?? 0
      try {
        if (b > a) {
          const sub = el.value.slice(a, b)
          const v = formatValue(evaluate(sub.startsWith('=') ? sub : '=' + sub, sheetData, new Set(), spill))
          apply({ text: el.value.slice(0, a) + v + el.value.slice(b), caret: a + v.length })
        } else {
          const v = formatValue(evaluate(autoBalance(el.value), sheetData, new Set(), spill))
          apply({ text: v, caret: v.length })
        }
      } catch { /* ignore */ }
      return true
    }
    return false
  }

  const closeAssist = () => { setAcOpen(false); setArgInfo(null); setDymHint(null) }

  const applyAcSuggestion = (fn: Suggestion) => {
    const el = activeInputRef.current
    const text = el ? el.value : fbDraft
    const caret = el?.selectionStart ?? text.length
    const token = nameTokenAt(text, caret)
    const insertAt = caret - token.length
    // Plage nommée → insère le nom seul ; fonction → ajoute « ( ».
    const ins = fn.isName ? fn.name : fn.name + '('
    if (!fn.isName) recentFnsRef.current = [fn.name, ...recentFnsRef.current.filter(n => n !== fn.name)].slice(0, 8)
    const newVal = text.slice(0, insertAt) + ins + text.slice(caret)
    const newCaret = insertAt + ins.length
    activeSetterRef.current(newVal)
    setAcOpen(false)
    setTimeout(() => {
      el?.focus()
      el?.setSelectionRange(newCaret, newCaret)
      refreshAssist(newVal, newCaret, el, activeSetterRef.current)
    }, 0)
  }

  // Insertion depuis le navigateur de fonctions (bouton fx) : dans la formule en
  // cours si l'éditeur a le focus, sinon démarre une formule dans la cellule active.
  // `text` is either a bare "NAME(" (pick only) or a whole body like "SUM(A1:A10)"
  // when the wizard's argument fields were filled in.
  const insertFunctionFromBrowser = (text: string) => {
    setFnBrowserOpen(false)
    const name = text
    const el = activeInputRef.current
    if (el && document.activeElement === el && el.value.startsWith('=')) {
      const caret = el.selectionStart ?? el.value.length
      const nv = el.value.slice(0, caret) + name + el.value.slice(caret)
      activeSetterRef.current(nv)
      requestAnimationFrame(() => { el.focus(); const c = caret + name.length; try { el.setSelectionRange(c, c) } catch { /* ignore */ } refreshAssist(nv, c, el, activeSetterRef.current) })
    } else if (selectedCell) {
      startEditCell(selectedCell.col, selectedCell.row, `=${name}`)
    }
  }

  // Navigation/validation clavier de l'autocomplétion ; renvoie true si consommé.
  const assistKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): boolean => {
    // Échap ferme d'abord TOUTE assistance ouverte (autocomplétion, aide d'argument,
    // « vouliez-vous dire ») - un 2ᵉ Échap annule alors l'édition.
    if (e.key === 'Escape' && (acOpen || argInfo || dymHint)) { closeAssist(); e.preventDefault(); return true }
    if (!acOpen || acSuggestions.length === 0) return false
    if (e.key === 'ArrowDown') { setAcIdx(i => Math.min(i + 1, acSuggestions.length - 1)); e.preventDefault(); return true }
    if (e.key === 'ArrowUp')   { setAcIdx(i => Math.max(i - 1, 0)); e.preventDefault(); return true }
    if (e.key === 'Tab' || e.key === 'Enter') { applyAcSuggestion(acSuggestions[acIdx]); e.preventDefault(); return true }
    if (e.key === 'Escape')    { setAcOpen(false); e.preventDefault(); return true }
    return false
  }

  const moveSelection = useCallback((dir: 'up' | 'down' | 'left' | 'right') => {
    setSelectedCell(prev => {
      if (!prev) return prev
      // Treat a merged cell as one unit: step out from its far edge in the direction.
      const ci = COLS.indexOf(prev.col)
      const cur = mergeRectAt(prev.col, prev.row) ?? { c1: ci, r1: prev.row, c2: ci, r2: prev.row }
      let nc = cur.c1, nr = cur.r1
      if (dir === 'right') nc = Math.min(cur.c2 + 1, MAX_COLS - 1)
      if (dir === 'left')  nc = Math.max(cur.c1 - 1, 0)
      if (dir === 'down') { let r = cur.r2; do { r++ } while (r <= MAX_ROWS && hiddenRows.has(r)); if (r <= MAX_ROWS) nr = r }
      if (dir === 'up')   { let r = cur.r1; do { r-- } while (r >= 1 && hiddenRows.has(r)); if (r >= 1) nr = r }
      return anchorOf(COLS[nc], nr) // snap onto the merge anchor if we land in one
    })
    setRangeEnd(null)
  }, [hiddenRows]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleTab = useCallback((shift: boolean) => {
    if (shift) moveSelection('left')
    else moveSelection('right')
  }, [moveSelection])

  // Ctrl+Arrow: jump to the edge of the contiguous data block (Excel behaviour). `extend`
  // moves the range end (Ctrl+Shift+Arrow) instead of the active cell.
  const jumpToEdge = useCallback((dir: 'up' | 'down' | 'left' | 'right', extend: boolean) => {
    const cells = sheetDataRef.current.cells
    const has = (c: number, r: number) => { const v = cells[`${COLS[c]}${r}`]; return !!v && ((v.v != null && v.v !== '') || !!v.f) }
    const dc = dir === 'left' ? -1 : dir === 'right' ? 1 : 0
    const dr = dir === 'up' ? -1 : dir === 'down' ? 1 : 0
    setSelectedCell(sel => {
      if (!sel) return sel
      const from = extend && rangeEndRef.current ? rangeEndRef.current : sel
      let c = COLS.indexOf(from.col), r = from.row
      const inR = (cc: number, rr: number) => cc >= 0 && cc < MAX_COLS && rr >= 1 && rr <= MAX_ROWS
      let nc = c + dc, nr = r + dr
      if (inR(nc, nr)) {
        if (has(nc, nr)) { while (inR(nc + dc, nr + dr) && has(nc + dc, nr + dr)) { nc += dc; nr += dr } }
        else { while (inR(nc + dc, nr + dr) && !has(nc + dc, nr + dr)) { nc += dc; nr += dr } if (inR(nc + dc, nr + dr)) { nc += dc; nr += dr } }
        c = nc; r = nr
      }
      if (extend) { setRangeEnd({ col: COLS[c], row: r }); return sel }
      setRangeEnd(null); return { col: COLS[c], row: r }
    })
  }, [rangeEnd]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Copier / coller / recopie (plages) ──────────────────────────────────────
  // ── Impression ──────────────────────────────────────────────────────────────
  const [printOpen, setPrintOpen] = useState(false)
  const [printOpts, setPrintOpts] = useState<PrintOptions>(DEFAULT_PRINT_OPTIONS)

  /** Build a printable grid for the selection or the used range of the sheet. */
  const buildPrintGrid = useCallback((areaMode: 'selection' | 'used'): PrintGrid | null => {
    let b: { c1: number; r1: number; c2: number; r2: number } | null = null
    if (areaMode === 'selection' && selectedCell) {
      const e = rangeEnd ?? selectedCell
      const c1 = Math.min(COLS.indexOf(selectedCell.col), COLS.indexOf(e.col))
      const c2 = Math.max(COLS.indexOf(selectedCell.col), COLS.indexOf(e.col))
      const r1 = Math.min(selectedCell.row, e.row), r2 = Math.max(selectedCell.row, e.row)
      if (c2 > c1 || r2 > r1) b = { c1, r1, c2, r2 }
    }
    if (!b) b = { c1: 0, r1: 1, c2: Math.max(0, usedBounds.maxCol), r2: Math.max(1, usedBounds.maxRow) }
    // Visible columns/rows only (skip hidden), capped to a sane print size.
    const colList: { letter: string; width: number }[] = []
    const colIdx: number[] = []
    for (let c = b.c1; c <= b.c2 && colList.length < 256; c++) {
      if (hiddenCols.has(c)) continue
      colList.push({ letter: COLS[c], width: Math.round(getColWidth(COLS[c])) }); colIdx.push(c)
    }
    const rowList: { index: number; height: number }[] = []
    const rowIdx: number[] = []
    for (let r = b.r1; r <= b.r2 && rowList.length < 5000; r++) {
      if (hiddenRows.has(r)) continue
      rowList.push({ index: r, height: Math.round(getRowHeight(r)) }); rowIdx.push(r)
    }
    if (!colList.length || !rowList.length) return null
    const posOfCol = new Map(colIdx.map((c, i) => [c, i]))
    const posOfRow = new Map(rowIdx.map((r, i) => [r, i]))
    const cells: (PrintCell | null)[][] = rowList.map(() => colList.map(() => null as PrintCell | null))
    const { anchors, covered } = mergeInfo
    for (let ri = 0; ri < rowIdx.length; ri++) {
      const r = rowIdx[ri]
      for (let ci = 0; ci < colIdx.length; ci++) {
        const c = colIdx[ci]
        const key = cellKey(COLS[c], r)
        if (covered.has(key) && anchors.has(covered.get(key)!)) continue // rendered by its anchor
        const cell = sheetData.cells[key]
        const n = numericValue(cell, sheetData, key, spill)
        const text = n != null ? resolveValue(cell, sheetData, key, spill) : resolveValue(cell, sheetData, key, spill)
        const style = { ...(cell?.s ?? {}), ...(cfOverrides[key] ?? {}) }
        let cs = 1, rs = 1
        const anc = anchors.get(key)
        if (anc) {
          // Clamp the span to the printed window.
          const lastC = colIdx[colIdx.length - 1], lastR = rowIdx[rowIdx.length - 1]
          const c2 = Math.min(anc.c2, lastC), r2 = Math.min(anc.r2, lastR)
          cs = Math.max(1, (posOfCol.get(c2) ?? ci) - ci + 1)
          rs = Math.max(1, (posOfRow.get(r2) ?? ri) - ri + 1)
        }
        if (text === '' && !cell?.s && !cfOverrides[key] && cs === 1 && rs === 1) { cells[ri][ci] = { text: '' }; continue }
        cells[ri][ci] = { text, style: Object.keys(style).length ? style : undefined, num: n != null, cs, rs }
      }
    }
    // Floating charts: reuse the live overlay SVGs (each chart renders at its
    // real pixel size with a matching viewBox, so rescaling back to zoom 1 is
    // just a width/height attribute change) and position them relative to the
    // printed window's origin.
    const objects: PrintObject[] = []
    const originX = geom.colLeft[b.c1] ?? ROW_HEADER_WIDTH, originY = geom.rowTop[b.r1] ?? COL_HEADER_HEIGHT
    const tableW = colList.reduce((a, c) => a + c.width, 0)
    const tableH = rowList.reduce((a, r) => a + r.height, 0)
    for (const chart of localCharts) {
      if (!chart.id) continue
      const svgEl = document.querySelector(`[data-chart-id="${CSS.escape(chart.id)}"] svg`)
      if (!svgEl) continue
      const r = chartRect(chart)
      const x = (r.x - originX + 7) / zoom, y = (r.y - originY + 7) / zoom
      const w = (Number(svgEl.getAttribute('width')) || r.w) / zoom
      const h = (Number(svgEl.getAttribute('height')) || r.h) / zoom
      if (w <= 0 || h <= 0 || x + w <= 0 || y + h <= 0 || x >= tableW || y >= tableH) continue
      const clone = svgEl.cloneNode(true) as SVGElement
      clone.setAttribute('width', String(w)); clone.setAttribute('height', String(h))
      objects.push({ x, y, w, h, svg: new XMLSerializer().serializeToString(clone) })
    }
    // Floating shapes. Their glyph is already an SVG, but their caption is a sibling
    // HTML layer (real wrapping, shared with the inline editor), which a serialized
    // <svg> cannot carry: the printed copy re-emits the geometry AND the caption as
    // SVG <text>/<tspan> lines. Explicit line breaks are honoured, automatic wrapping
    // is not - a caption that wraps on screen prints on one line. Rotation is dropped,
    // exactly as it already is for charts (PrintObject has no transform).
    const xmlEsc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    for (const s of localShapes) {
      const r = shapeRect(s)
      const x = (r.x - originX) / zoom, y = (r.y - originY) / zoom
      const w = r.w / zoom, h = r.h / zoom
      if (w <= 0 || h <= 0 || x + w <= 0 || y + h <= 0 || x >= tableW || y >= tableH) continue
      // Paint resolution mirrors ShapeView's own (a 'none' outline on an OPEN geometry
      // would print nothing at all, so it falls back) - kept local rather than reaching
      // into the view's internals.
      const open = !shapeGeometry(asNative(s.kind), w, h, 0).closed
      const sw = open
        ? Math.max(1, s.borderWidth ?? 1)
        : (s.border === 'none' ? 0 : Math.max(0, s.borderWidth ?? 1))
      const fill = open || s.fill === 'none' ? 'none' : (s.fill ?? '#dbe7ff')
      const stroke = s.border === 'none' ? (open ? (s.fill ?? '#1a73e8') : 'none') : (s.border ?? '#1a73e8')
      const g = shapeGeometry(asNative(s.kind), w, h, sw / 2)
      const lines = (s.text ?? '').split('\n')
      const fs = (s.textStyle?.size ?? 11) * (4 / 3)
      const anchor = s.textStyle?.align === 'left' ? 'start' : s.textStyle?.align === 'right' ? 'end' : 'middle'
      const tx = anchor === 'start' ? g.text.x : anchor === 'end' ? g.text.x + g.text.w : g.text.x + g.text.w / 2
      const ty = g.text.y + g.text.h / 2 - (lines.length - 1) * fs * 0.625 + fs * 0.35
      const caption = s.text
        ? `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="${fs}" fill="${s.textStyle?.color ?? '#202124'}"`
          + `${s.textStyle?.bold ? ' font-weight="700"' : ''}${s.textStyle?.italic ? ' font-style="italic"' : ''}>`
          + lines.map((l, i) => `<tspan x="${tx}"${i ? ` dy="${fs * 1.25}"` : ''}>${xmlEsc(l)}</tspan>`).join('')
          + '</text>'
        : ''
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`
        + `<path d="${g.d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`
        + caption + '</svg>'
      objects.push({ x, y, w, h, svg })
    }
    return { cols: colList, rows: rowList, cells, ...(objects.length ? { objects } : {}) }
  }, [selectedCell, rangeEnd, usedBounds, hiddenCols, hiddenRows, sheetData, spill, cfOverrides, mergeInfo, localCharts, localShapes, geom, zoom]) // eslint-disable-line react-hooks/exhaustive-deps

  const openPrint = () => {
    setPrintOpts(o => ({ ...o, title: document.title || 'Feuille' }))
    setPrintOpen(true)
  }

  const saveProtection = (prot: SheetProtection | null) => {
    // Optimistic cache write: saveDimensionsMut's onSuccess re-merges `...old.data` LAST
    // (to keep in-flight cell edits), and getSheet maps protection to `null` - so without
    // seeding it here the fresh value is clobbered until a reload. Update the cache first.
    qc.setQueryData(['spreadsheet-sheet', ssId, activeSheetId], (old: SpreadsheetSheet | undefined) =>
      old ? { ...old, data: { ...old.data, protection: prot } } : old)
    saveDimensionsMut.mutate({ protection: prot })
  }
  const applyProtect = async (password: string): Promise<boolean> => {
    const prot = await createSheetProtection(password)
    saveProtection(prot)
    return true
  }
  const applyUnlock = async (password: string): Promise<boolean> => {
    if (!sheetProtection) return true
    const ok = await verifySheetPassword(password, sheetProtection)
    if (ok) saveProtection(null)
    return ok
  }

  // ── Chiffrement du classeur : orchestration multi-feuilles ──────────────────
  const [encDialog, setEncDialog] = useState<null | 'encrypt' | 'decrypt' | 'unlock'>(null)

  /** Encrypt EVERY sheet's cells with a fresh password-derived key. */
  const encryptWorkbook = async (password: string): Promise<boolean> => {
    await beginEncryption(ssId, password)          // mints + remembers the session key
    flushSave()                                    // commit any pending edits to the active sheet first
    for (const m of sheetMetas) {
      // Active sheet: use the in-memory (freshest) cells; others: fetch clear cells.
      const data = m.id === activeSheetId ? sheetData : (await spreadsheetsApi.getSheet(ssId, m.id)).data
      await spreadsheetsApi.updateSheet(ssId, m.id, { data }, { collabEpoch: collabEpochRef.current }) // updateSheet encrypts (unlocked)
    }
    // Wipe the local plaintext replica: the Yjs IndexedDB store held clear cells until now.
    try { ydoc.transact(() => cellsMap.clear(), 'local') } catch { /* noop */ }
    try { indexedDB.deleteDatabase(`office-spreadsheet:${ssId}`) } catch { /* noop */ }
    setWbEncrypted(true)
    setUnlockTick(t => t + 1)
    await qc.invalidateQueries({ queryKey: ['spreadsheet-sheet', ssId] })
    return true
  }

  /** Unlock an encrypted workbook for this session (wrong password → false). */
  const unlockWorkbookNow = async (password: string): Promise<boolean> => {
    if (!wbEnc) return true
    try { await unlockWorkbook(ssId, wbEnc.key, password) }
    catch { return false }
    setUnlockTick(t => t + 1)
    await qc.invalidateQueries({ queryKey: ['spreadsheet-sheet', ssId] })
    return true
  }

  /** Remove encryption: decrypt every sheet and store its cells in clear again. */
  const decryptWorkbook = async (password: string): Promise<boolean> => {
    if (wbEnc && !wbIsUnlocked(ssId)) {
      try { await unlockWorkbook(ssId, wbEnc.key, password) }
      catch { return false }
    }
    for (const m of sheetMetas) {
      const s = await spreadsheetsApi.getSheet(ssId, m.id)   // decrypts (unlocked)
      await spreadsheetsApi.updateSheet(ssId, m.id, { data: s.data }, { plaintext: true, collabEpoch: collabEpochRef.current })
    }
    forgetWorkbookKey(ssId)
    setWbEncrypted(false)
    setUnlockTick(t => t + 1)
    await qc.invalidateQueries({ queryKey: ['spreadsheet-sheet', ssId] })
    return true
  }

  const bounds = () => {
    if (!selectedCell) return null
    const end = rangeEnd ?? selectedCell
    return {
      c1: Math.min(COLS.indexOf(selectedCell.col), COLS.indexOf(end.col)),
      c2: Math.max(COLS.indexOf(selectedCell.col), COLS.indexOf(end.col)),
      r1: Math.min(selectedCell.row, end.row),
      r2: Math.max(selectedCell.row, end.row),
    }
  }
  // Écriture groupée (une seule reconstruction + une seule sauvegarde).
  const writeCells = (entries: { col: string; row: number; cell: CellData | null }[]) => {
    if (guardProtected()) return
    const cells = { ...sheetData.cells }
    for (const { col, row, cell } of entries) {
      const k = cellKey(col, row)
      if (!cell || (cell.v == null && !cell.f && !cell.s && !cell.c)) delete cells[k]
      else cells[k] = cell
    }
    const newData: SheetData = { ...sheetData, cells }
    commitData(newData)
  }

  // ── Commentaires de cellule ────────────────────────────────────────────────
  const setCellComment = (col: string, row: number, text: string | null) => {
    const prev = sheetData.cells[cellKey(col, row)]
    const cell: CellData = { ...(prev ?? {}) }
    if (text && text.trim()) cell.c = text.trim()
    else delete cell.c
    writeCells([{ col, row, cell: cell.v == null && !cell.f && !cell.s && !cell.c ? null : cell }])
  }
  const openCommentEditor = () => {
    if (!selectedCell) return
    const note = sheetData.cells[cellKey(selectedCell.col, selectedCell.row)]?.c ?? ''
    setCommentHover(null)
    setCommentEdit({ col: selectedCell.col, row: selectedCell.row, text: note })
  }
  const saveCommentEdit = () => {
    if (!commentEdit) return
    setCellComment(commentEdit.col, commentEdit.row, commentEdit.text)
    setCommentEdit(null)
  }

  // ── Valeur cible (Goal Seek) : résout « cellule cible = valeur » en ajustant
  // une cellule d'entrée. Sécante d'abord, repli en dichotomie sur un bracket
  // trouvé par élargissement géométrique.
  const runGoalSeek = () => {
    const tgt = gsTarget.trim().toUpperCase()
    const chg = gsChanging.trim().toUpperCase()
    const target = Number(gsValue.replace(/\s/g, '').replace(',', '.'))
    const fCell = sheetData.cells[tgt]
    if (!fCell?.f || !isFinite(target) || !/^[A-Z]{1,3}[0-9]+$/.test(chg) || tgt === chg) {
      setGsResult({ ok: false, x: NaN, achieved: NaN })
      return
    }
    const formula = fCell.f
    const evalAt = (x: number): number => {
      const cells = { ...sheetData.cells, [chg]: { v: x } }
      const v = evaluate(formula, { ...sheetData, cells }, undefined, spill)
      return typeof v === 'number' && isFinite(v) ? v : NaN
    }
    const tol = 1e-7 * Math.max(1, Math.abs(target))
    let x0 = Number(sheetData.cells[chg]?.v ?? 0)
    if (!isFinite(x0)) x0 = 0
    let x1 = x0 === 0 ? 1 : x0 * 1.1 + 0.1
    let f0 = evalAt(x0) - target
    let f1 = evalAt(x1) - target
    let ok = false
    for (let i = 0; i < 100; i++) {
      if (isNaN(f1)) break
      if (Math.abs(f1) <= tol) { ok = true; break }
      const d = f1 - f0
      if (!isFinite(d) || d === 0) break
      const x2 = x1 - f1 * (x1 - x0) / d
      if (!isFinite(x2)) break
      x0 = x1; f0 = f1
      x1 = x2; f1 = evalAt(x1) - target
    }
    if (!ok) {
      // Bracket par élargissement puis dichotomie.
      let lo = x0, hi = x0, flo = evalAt(lo) - target
      let bracket = false
      for (let step = 1; step <= 1e9 && !bracket; step *= 4) {
        for (const cand of [x0 - step, x0 + step]) {
          const fc = evalAt(cand) - target
          if (!isNaN(fc) && !isNaN(flo) && fc * flo <= 0) { hi = cand; bracket = true; break }
        }
      }
      if (bracket) {
        for (let i = 0; i < 200; i++) {
          const mid = (lo + hi) / 2
          const fm = evalAt(mid) - target
          if (isNaN(fm)) break
          if (Math.abs(fm) <= tol) { x1 = mid; f1 = fm; ok = true; break }
          if (fm * flo <= 0) hi = mid
          else { lo = mid; flo = fm }
          x1 = mid; f1 = fm
        }
      }
    }
    if (ok) {
      // Racine « propre » : si une valeur arrondie voisine atteint aussi la cible
      // (à tolérance égale), on la préfère - 7 plutôt que 6,9999999958.
      for (const digits of [0, 2, 4, 6]) {
        const xr = Number(x1.toFixed(digits))
        if (Math.abs(evalAt(xr) - target) <= tol) { x1 = xr; f1 = evalAt(xr) - target; break }
      }
    }
    setGsResult({ ok, x: x1, achieved: f1 + target })
  }
  const applyGoalSeek = () => {
    if (!gsResult || !isFinite(gsResult.x)) return
    const m = gsChanging.trim().toUpperCase().match(/^([A-Z]{1,3})([0-9]+)$/)
    if (!m) return
    const prev = sheetData.cells[gsChanging.trim().toUpperCase()]
    writeCells([{ col: m[1], row: Number(m[2]), cell: { ...(prev ?? {}), v: gsResult.x, f: null } }])
    setGsOpen(false)
    setGsResult(null)
  }

  const copySelection = (cut: boolean) => {
    const b = bounds(); if (!b) return
    // Cap a whole-column/row copy to the used extent - cloning a million empty cells
    // (and holding them on the clipboard) would freeze the sheet.
    const r2 = Math.min(b.r2, Math.max(usedBounds.maxRow, b.r1)), c2 = Math.min(b.c2, Math.max(usedBounds.maxCol, b.c1))
    const cells: (CellData | undefined)[][] = []
    for (let r = b.r1; r <= r2; r++) {
      const row: (CellData | undefined)[] = []
      for (let c = b.c1; c <= c2; c++) { const cd = sheetData.cells[cellKey(COLS[c], r)]; row.push(cd ? structuredClone(cd) : undefined) }
      cells.push(row)
    }
    clipboard.current = { cells, rows: r2 - b.r1 + 1, cols: c2 - b.c1 + 1, cut, originCol: b.c1, originRow: b.r1 }
  }

  const pasteSelection = () => {
    const cb = clipboard.current; if (!cb || !selectedCell) return
    const destC = COLS.indexOf(selectedCell.col), destR = selectedCell.row
    const dCol = destC - cb.originCol, dRow = destR - cb.originRow
    const entries: { col: string; row: number; cell: CellData | null }[] = []
    if (cb.cut) for (let r = 0; r < cb.rows; r++) for (let c = 0; c < cb.cols; c++) entries.push({ col: COLS[cb.originCol + c], row: cb.originRow + r, cell: null })
    for (let r = 0; r < cb.rows; r++) for (let c = 0; c < cb.cols; c++) {
      const tc = destC + c, tr = destR + r
      if (tc >= MAX_COLS || tr > MAX_ROWS) continue
      const src = cb.cells[r][c]
      if (!src) { entries.push({ col: COLS[tc], row: tr, cell: null }); continue }
      const cell = structuredClone(src)
      if (cell.f && cell.f.startsWith('=')) cell.f = translateFormula(cell.f, dCol, dRow)
      entries.push({ col: COLS[tc], row: tr, cell })
    }
    writeCells(entries)
    if (cb.cut) clipboard.current = null
    setSelectedCell({ col: COLS[destC], row: destR })
    setRangeEnd({ col: COLS[Math.min(MAX_COLS - 1, destC + cb.cols - 1)], row: Math.min(MAX_ROWS, destR + cb.rows - 1) })
  }

  const clearSelection = () => {
    const b = bounds(); if (!b) return
    // Cap to the used extent: clearing a whole empty column needn't touch a million cells.
    const r2 = Math.min(b.r2, Math.max(usedBounds.maxRow, b.r1)), c2 = Math.min(b.c2, Math.max(usedBounds.maxCol, b.c1))
    const entries: { col: string; row: number; cell: CellData | null }[] = []
    for (let r = b.r1; r <= r2; r++) for (let c = b.c1; c <= c2; c++) entries.push({ col: COLS[c], row: r, cell: null })
    writeCells(entries)
  }

  // Paste special: only part of the clipboard (values / formats / formulas / transposed /
  // everything-but-borders). Destination formatting is kept where the mode pastes content only.
  const pasteSpecial = (mode: 'values' | 'format' | 'formula' | 'transpose' | 'noborders') => {
    const cb = clipboard.current; if (!cb || !selectedCell) return
    const destC = COLS.indexOf(selectedCell.col), destR = selectedCell.row
    const stripBorders = (s?: CellData['s']) => { if (!s) return s; const n = { ...s } as Record<string, unknown>; for (const kk of ['bt', 'bb', 'bl', 'br', 'btw', 'bbw', 'blw', 'brw']) delete n[kk]; return n as CellData['s'] }
    const entries: { col: string; row: number; cell: CellData | null }[] = []
    for (let r = 0; r < cb.rows; r++) for (let c = 0; c < cb.cols; c++) {
      const src = cb.cells[r][c]
      const tc = mode === 'transpose' ? destC + r : destC + c
      const tr = mode === 'transpose' ? destR + c : destR + r
      if (tc < 0 || tc >= MAX_COLS || tr < 1 || tr > MAX_ROWS) continue
      const existing = sheetData.cells[cellKey(COLS[tc], tr)]
      if (!src) { if (mode !== 'format') entries.push({ col: COLS[tc], row: tr, cell: existing?.s ? { s: existing.s } : null }); continue }
      const dCol = tc - (cb.originCol + c), dRow = tr - (cb.originRow + r)
      const tf = (f?: string | null) => (f && f.startsWith('=')) ? translateFormula(f, dCol, dRow) : (f ?? undefined)
      let cell: CellData
      if (mode === 'format') cell = { ...(existing ?? {}), s: src.s ? structuredClone(src.s) : undefined }
      else if (mode === 'values') cell = { ...(existing ?? {}), v: src.v ?? null, f: undefined }
      else if (mode === 'formula') cell = { ...(existing ?? {}), v: src.f ? undefined : (src.v ?? null), f: tf(src.f) }
      else { cell = structuredClone(src); cell.f = tf(src.f); if (mode === 'noborders') cell.s = stripBorders(cell.s) }
      entries.push({ col: COLS[tc], row: tr, cell })
    }
    writeCells(entries)
  }

  // Insert blank cells, shifting the affected band of populated cells right / down.
  const insertCellsShift = (dir: 'right' | 'down') => {
    const b = bounds(); if (!b) return
    const cnt = dir === 'down' ? b.r2 - b.r1 + 1 : b.c2 - b.c1 + 1
    const out: Record<string, CellData> = {}
    for (const key in sheetData.cells) {
      const m = /^([A-Z]+)(\d+)$/.exec(key); if (!m) continue
      const c = colToIndex(m[1]), r = +m[2]
      const inBand = dir === 'down' ? (c >= b.c1 && c <= b.c2 && r >= b.r1) : (r >= b.r1 && r <= b.r2 && c >= b.c1)
      if (!inBand) { out[key] = sheetData.cells[key]; continue }
      const nc = dir === 'right' ? c + cnt : c, nr = dir === 'down' ? r + cnt : r
      if (nc < MAX_COLS && nr <= MAX_ROWS) out[`${indexToCol(nc)}${nr}`] = sheetData.cells[key]
    }
    commitData({ ...sheetData, cells: out })
  }

  // Delete the selected cells, shifting the band of cells below / to the right back up / left.
  const deleteCellsShift = (dir: 'left' | 'up') => {
    const b = bounds(); if (!b) return
    const cnt = dir === 'up' ? b.r2 - b.r1 + 1 : b.c2 - b.c1 + 1
    const out: Record<string, CellData> = {}
    for (const key in sheetData.cells) {
      const m = /^([A-Z]+)(\d+)$/.exec(key); if (!m) continue
      const c = colToIndex(m[1]), r = +m[2]
      if (dir === 'up') {
        if (c < b.c1 || c > b.c2) { out[key] = sheetData.cells[key]; continue }
        if (r >= b.r1 && r <= b.r2) continue
        if (r > b.r2) out[`${indexToCol(c)}${r - cnt}`] = sheetData.cells[key]; else out[key] = sheetData.cells[key]
      } else {
        if (r < b.r1 || r > b.r2) { out[key] = sheetData.cells[key]; continue }
        if (c >= b.c1 && c <= b.c2) continue
        if (c > b.c2) out[`${indexToCol(c - cnt)}${r}`] = sheetData.cells[key]; else out[key] = sheetData.cells[key]
      }
    }
    commitData({ ...sheetData, cells: out })
  }

  // Move a block of columns [lo..hi] so it lands BEFORE column `before` (drag-reorder by
  // header). Relocates cell content+formatting, column styles, widths and merges; the cells in
  // between shift to fill the gap. Formula refs are NOT re-pointed (known limitation).
  const moveColumns = (lo: number, hi: number, before: number) => {
    if (before >= lo && before <= hi + 1) return // dropped in place
    const w = hi - lo + 1
    const map = new Map<number, number>()
    if (before > hi + 1) { for (let c = lo; c <= hi; c++) map.set(c, before - w + (c - lo)); for (let c = hi + 1; c <= before - 1; c++) map.set(c, c - w) }
    else { for (let c = lo; c <= hi; c++) map.set(c, before + (c - lo)); for (let c = before; c <= lo - 1; c++) map.set(c, c + w) }
    const mc = (c: number) => map.get(c) ?? c
    const cells: Record<string, CellData> = {}
    for (const key in sheetData.cells) { const m = /^([A-Z]+)(\d+)$/.exec(key); if (!m) { cells[key] = sheetData.cells[key]; continue } cells[`${indexToCol(mc(colToIndex(m[1])))}${m[2]}`] = sheetData.cells[key] }
    let colStyles = sheetData.colStyles
    if (colStyles) { const cs: Record<string, NonNullable<CellData['s']>> = {}; for (const k in colStyles) cs[indexToCol(mc(colToIndex(k)))] = colStyles[k]; colStyles = cs }
    const merges = (localMerges ?? []).map(ref => { const b = parseRangeAddr(ref); if (!b) return ref; const a = mc(b.c1), z = mc(b.c2); return `${indexToCol(Math.min(a, z))}${b.r1}:${indexToCol(Math.max(a, z))}${b.r2}` })
    const cw: Record<string, number> = {}; for (const k in localColWidths) cw[indexToCol(mc(colToIndex(k)))] = localColWidths[k]
    setLocalColWidths(cw); setLocalMerges(merges)
    commitData({ ...sheetData, cells, colStyles })
    saveDimensionsMut.mutate({ merges, col_widths: cw })
    const nl = mc(lo); setSelectedCell({ col: COLS[nl], row: 1 }); setRangeEnd({ col: COLS[nl + w - 1], row: MAX_ROWS })
  }

  // Move a block of rows [lo..hi] so it lands BEFORE row `before` (drag-reorder by header).
  const moveRows = (lo: number, hi: number, before: number) => {
    if (before >= lo && before <= hi + 1) return
    const w = hi - lo + 1
    const map = new Map<number, number>()
    if (before > hi + 1) { for (let r = lo; r <= hi; r++) map.set(r, before - w + (r - lo)); for (let r = hi + 1; r <= before - 1; r++) map.set(r, r - w) }
    else { for (let r = lo; r <= hi; r++) map.set(r, before + (r - lo)); for (let r = before; r <= lo - 1; r++) map.set(r, r + w) }
    const mr = (r: number) => map.get(r) ?? r
    const cells: Record<string, CellData> = {}
    for (const key in sheetData.cells) { const m = /^([A-Z]+)(\d+)$/.exec(key); if (!m) { cells[key] = sheetData.cells[key]; continue } cells[`${m[1]}${mr(+m[2])}`] = sheetData.cells[key] }
    let rowStyles = sheetData.rowStyles
    if (rowStyles) { const rs: Record<string, NonNullable<CellData['s']>> = {}; for (const k in rowStyles) rs[String(mr(+k))] = rowStyles[k]; rowStyles = rs }
    const merges = (localMerges ?? []).map(ref => { const b = parseRangeAddr(ref); if (!b) return ref; const a = mr(b.r1), z = mr(b.r2); return `${indexToCol(b.c1)}${Math.min(a, z)}:${indexToCol(b.c2)}${Math.max(a, z)}` })
    const rh: Record<string, number> = {}; for (const k in localRowHeights) rh[String(mr(+k))] = localRowHeights[k]
    setLocalRowHeights(rh); setLocalMerges(merges)
    commitData({ ...sheetData, cells, rowStyles })
    saveDimensionsMut.mutate({ merges, row_heights: rh })
    const nl = mr(lo); setSelectedCell({ col: COLS[0], row: nl }); setRangeEnd({ col: COLS[MAX_COLS - 1], row: nl + w - 1 })
  }

  // Commit the in-progress header move on mouse-up.
  const performHeaderMove = () => {
    const hm = headerMove.current, before = headerMoveTarget.current
    if (hm && hm.moved && before != null) { if (hm.axis === 'col') moveColumns(hm.lo, hm.hi, before); else moveRows(hm.lo, hm.hi, before) }
  }
  performHeaderMoveRef.current = performHeaderMove

  // Copy a textual deep-link to the active cell to the clipboard.
  const copyCellLink = () => {
    if (!selectedCell) return
    const link = `${location.origin}${location.pathname}#${activeSheetName ? `${activeSheetName}!` : ''}${selectedCell.col}${selectedCell.row}`
    navigator.clipboard?.writeText(link).then(() => void appAlert(t('sheet_link_copied', { defaultValue: 'Lien de la cellule copié.' }))).catch(() => {})
  }

  // Recopie : remplit la zone étendue depuis le bloc source (séries numériques
  // si ≥2 nombres sur l'axe, sinon recopie tuilée avec décalage des formules).
  const performFill = () => {
    const src = fillStart.current; const to = fillTo
    if (!src || !to) return
    const toC = COLS.indexOf(to.col), toR = to.row
    const srcH = src.r2 - src.r1 + 1, srcW = src.c2 - src.c1 + 1
    const entries: { col: string; row: number; cell: CellData | null }[] = []
    const at = (c: number, r: number) => sheetData.cells[cellKey(COLS[c], r)]
    const tileCell = (srcCell: CellData | undefined, dCol: number, dRow: number): CellData | null => {
      if (!srcCell) return null
      const cell = structuredClone(srcCell)
      if (cell.f && cell.f.startsWith('=')) cell.f = translateFormula(cell.f, dCol, dRow)
      return cell
    }

    const lang = i18n.language
    const fb = fillBounds(src, to)
    if (fb.axis === 'none') return
    if (fb.axis === 'v') {                                    // ── vertical ──
      const down = toR > src.r2
      const targetRows = down ? rangeAsc(src.r2 + 1, toR) : rangeDesc(src.r1 - 1, toR)
      for (let c = src.c1; c <= src.c2; c++) {
        const srcCells = Array.from({ length: srcH }, (_, i) => at(c, src.r1 + i))
        const hasFormula = srcCells.some(cd => cd?.f?.startsWith('='))
        const series = hasFormula ? null : fillSeries(srcCells.map(cd => (cd?.v ?? '') as string | number), targetRows.length, down, lang)
        const sty = (down ? at(c, src.r2) : at(c, src.r1))?.s
        targetRows.forEach((r, i) => {
          if (series) entries.push({ col: COLS[c], row: r, cell: { v: series[i] as string | number, ...(sty ? { s: sty } : {}) } })
          else { const tileIdx = (((r - src.r1) % srcH) + srcH) % srcH; entries.push({ col: COLS[c], row: r, cell: tileCell(at(c, src.r1 + tileIdx), 0, r - (src.r1 + tileIdx)) }) }
        })
      }
    } else if (fb.axis === 'h') {                             // ── horizontal ──
      const right = toC > src.c2
      const targetCols = right ? rangeAsc(src.c2 + 1, toC) : rangeDesc(src.c1 - 1, toC)
      for (let r = src.r1; r <= src.r2; r++) {
        const srcCells = Array.from({ length: srcW }, (_, i) => at(src.c1 + i, r))
        const hasFormula = srcCells.some(cd => cd?.f?.startsWith('='))
        const series = hasFormula ? null : fillSeries(srcCells.map(cd => (cd?.v ?? '') as string | number), targetCols.length, right, lang)
        const sty = (right ? at(src.c2, r) : at(src.c1, r))?.s
        targetCols.forEach((c, i) => {
          if (series) entries.push({ col: COLS[c], row: r, cell: { v: series[i] as string | number, ...(sty ? { s: sty } : {}) } })
          else { const tileIdx = (((c - src.c1) % srcW) + srcW) % srcW; entries.push({ col: COLS[c], row: r, cell: tileCell(at(src.c1 + tileIdx, r), c - (src.c1 + tileIdx), 0) }) }
        })
      }
    }
    writeCells(entries)
    // The new selection is exactly the fill box; snap (no slide) so it seamlessly
    // takes over from the grey fill rectangle that was already drawn there.
    suppressSelAnim.current = true
    setSelectedCell({ col: COLS[fb.c1], row: fb.r1 })
    setRangeEnd({ col: COLS[fb.c2], row: fb.r2 })
  }
  performFillRef.current = performFill

  const startFill = () => {
    const b = bounds(); if (!b) return
    fillStart.current = b
    isFilling.current = true
    setFillTo({ col: COLS[b.c2], row: b.r2 })
  }

  // Global mouse-up to end drag selection
  useEffect(() => {
    const up = () => {
      isDragSelecting.current = false
      headerSelect.current = null
      if (isFilling.current) { performFillRef.current(); isFilling.current = false; fillStart.current = null; setFillTo(null) }
      if (headerMove.current) { performHeaderMoveRef.current(); headerMove.current = null; headerMoveTarget.current = null; drawSelRef.current() }
      if (autoScrollRaf.current) { cancelAnimationFrame(autoScrollRaf.current); autoScrollRaf.current = null }
      dragPointer.current = null
      // Format painter: stamp the captured style onto the just-finished selection, then clear.
      if (painterRef.current !== null) painterApplyRef.current()
    }
    window.addEventListener('mouseup', up)
    return () => window.removeEventListener('mouseup', up)
  }, [])

  // Global key handler (only when grid has logical focus, not form elements)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Don't intercept when the keystroke targets ANOTHER editable surface : champ,
      // contenteditable, éditeur Monaco (input = DIV `native-edit-context`, PAS une
      // textarea → instanceof ne suffit pas), ou toute fenêtre flottante marquée
      // `data-kubuno-floating` (ex. IDE de macros). Sinon Espace/Entrée y ouvrent une
      // édition de cellule qui vole le focus.
      const tgt = e.target as HTMLElement | null
      if (tgt && (tgt instanceof HTMLInputElement || tgt instanceof HTMLTextAreaElement
        || tgt.isContentEditable || tgt.closest('.monaco-editor') || tgt.closest('[data-kubuno-floating]'))) return
      // Ctrl+X / Ctrl+C / Ctrl+V of the SELECTED OBJECT (chart / picture / shape).
      // Declines - and the CELL clipboard keeps the keystroke - as soon as no object
      // is selected, so the sheet's own copy/paste is untouched.
      if (objKeyRef.current(e)) { e.preventDefault(); return }
      // A MULTI-selection takes Delete/Escape as a whole, before the per-kind
      // handlers below (which only know about the active object).
      if (objSelRef.current.length > 1 && !editingCell) {
        if (e.key === 'Delete' || e.key === 'Backspace') { removeSelection(); e.preventDefault(); return }
        if (e.key === 'Escape') { selectObj(null); e.preventDefault(); return }
      }
      // A selected equation takes Delete/Backspace and Escape.
      if (selectedEqRef.current && !editingEq) {
        if (e.key === 'Delete' || e.key === 'Backspace') { deleteEquation(selectedEqRef.current); e.preventDefault(); return }
        if (e.key === 'Escape') { setSelectedEq(null); e.preventDefault(); return }
      }
      // A selected shape takes Delete/Backspace and Escape - but not while its caption
      // is being typed: ShapeTextEditor is a contentEditable, so the guard above has
      // already bailed out, and its own capture listener owns Escape (which commits).
      if (selectedShapeRef.current) {
        if (e.key === 'Delete' || e.key === 'Backspace') { deleteShape(selectedShapeRef.current); e.preventDefault(); return }
        if (e.key === 'Escape') { setSelectedShape(null); setEditingShape(null); e.preventDefault(); return }
      }
      // A selected chart takes Delete/Backspace and Escape.
      // Escape drops an armed shape tool before anything else.
      if (armedShapeRef.current && e.key === 'Escape') {
        setArmedShape(null); setDrawBand(null); e.preventDefault(); return
      }
      if (selectedChartRef.current) {
        if (e.key === 'Delete' || e.key === 'Backspace') { deleteChart(selectedChartRef.current); e.preventDefault(); return }
        if (e.key === 'Escape') { setSelectedChart(null); e.preventDefault(); return }
      }
      // Escape leaves crop mode first (applies the current crop).
      if (cropModeRef.current !== null && e.key === 'Escape') { setCropMode(null); e.preventDefault(); return }
      // A selected picture takes Delete/Backspace (and Escape to deselect).
      if (selectedImageRef.current !== null && !editingCell && cropModeRef.current === null) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          const idx = selectedImageRef.current
          setLocalImages(prev => { const next = prev.filter((_, i) => i !== idx); saveImagesMut.mutate(next); return next })
          setSelectedImage(null); e.preventDefault(); return
        }
        if (e.key === 'Escape') { setSelectedImage(null); e.preventDefault(); return }
      }
      // Undo / redo work without a cell selection (but not while editing a cell - let the
      // browser handle text undo there).
      if ((e.ctrlKey || e.metaKey) && !editingCell) {
        const z = e.key.toLowerCase()
        if (z === 'z' && !e.shiftKey) { undo(); e.preventDefault(); return }
        if (z === 'y' || (z === 'z' && e.shiftKey)) { redo(); e.preventDefault(); return }
        if (z === 'f') { setFrOpen('find'); e.preventDefault(); return }
        if (z === 'h') { setFrOpen('replace'); e.preventDefault(); return }
      }
      // Escape cancels the format painter.
      if (e.key === 'Escape' && painterRef.current !== null) { setPainterStyle(null); e.preventDefault(); return }
      if (!selectedCell || editingCell) return

      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase()
        if (k === 'p') { openPrint(); e.preventDefault(); return }
        if (k === 'c') { copySelection(false); e.preventDefault(); return }
        if (k === 'x') { copySelection(true);  e.preventDefault(); return }
        if (k === 'v') { pasteSelection();      e.preventDefault(); return }
        if (k === 'a') { setSelectedCell({ col: COLS[0], row: 1 }); setRangeEnd({ col: COLS[Math.max(usedBounds.maxCol, 0)], row: Math.max(usedBounds.maxRow, 1) }); e.preventDefault(); return }
        if (e.key === 'Home') { setSelectedCell({ col: COLS[0], row: 1 }); setRangeEnd(null); e.preventDefault(); return }
        if (e.key === 'ArrowUp')    { jumpToEdge('up',    e.shiftKey); e.preventDefault(); return }
        if (e.key === 'ArrowDown')  { jumpToEdge('down',  e.shiftKey); e.preventDefault(); return }
        if (e.key === 'ArrowLeft')  { jumpToEdge('left',  e.shiftKey); e.preventDefault(); return }
        if (e.key === 'ArrowRight') { jumpToEdge('right', e.shiftKey); e.preventDefault(); return }
        return
      }
      if (e.key === 'ArrowUp')    { moveSelection('up');    e.preventDefault() }
      if (e.key === 'ArrowDown')  { moveSelection('down');  e.preventDefault() }
      if (e.key === 'ArrowLeft')  { moveSelection('left');  e.preventDefault() }
      if (e.key === 'ArrowRight') { moveSelection('right'); e.preventDefault() }
      if (e.key === 'Enter')      { startEditCell(selectedCell.col, selectedCell.row); e.preventDefault() }
      if (e.key === 'Tab')        { moveSelection(e.shiftKey ? 'left' : 'right'); e.preventDefault() }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (rangeEnd && (rangeEnd.col !== selectedCell.col || rangeEnd.row !== selectedCell.row)) clearSelection()
        else updateCell(selectedCell.col, selectedCell.row, '')
        e.preventDefault()
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        startEditCell(selectedCell.col, selectedCell.row, e.key)
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedCell, rangeEnd, sheetData, editingCell, moveSelection, updateCell, undo, redo, jumpToEdge, usedBounds]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Resize handlers ─────────────────────────────────────────────────────────

  function startColResize(col: string, e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    resizingCol.current = { col, startX: e.clientX, startW: getColWidth(col) }
  }

  function startRowResize(row: number, e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    resizingRow.current = { row, startY: e.clientY, startH: getRowHeight(row) }
  }

  function onGridMouseMove(e: React.MouseEvent) {
    if (resizingCol.current) {
      const { col, startX, startW } = resizingCol.current
      // The drag delta is in (zoomed) screen px; stored width is unscaled → ÷ zoom.
      const newW = Math.max(20, startW + (e.clientX - startX) / zoom)
      setLocalColWidths(prev => ({ ...prev, [col]: newW }))
    }
    if (resizingRow.current) {
      const { row, startY, startH } = resizingRow.current
      const newH = Math.max(14, startH + (e.clientY - startY) / zoom)
      setLocalRowHeights(prev => ({ ...prev, [String(row)]: newH }))
    }
  }

  function onGridMouseUp() {
    if (resizingCol.current) {
      saveDimensionsMut.mutate({
        col_widths: { ...(sheet?.col_widths ?? {}), ...localColWidths },
      })
      resizingCol.current = null
    }
    if (resizingRow.current) {
      saveDimensionsMut.mutate({
        row_heights: { ...(sheet?.row_heights ?? {}), ...localRowHeights },
      })
      resizingRow.current = null
    }
  }

  // ── Style actions ───────────────────────────────────────────────────────────

  // Toggle a boolean style over the WHOLE selection (a single active cell uses its own
  // value; a range/whole-column toggles off the current EFFECTIVE state). Routed through
  // applyToSelection so whole-column/row selections are stored at the col/row level.
  const toggleStyle = (prop: keyof NonNullable<CellData['s']>) => {
    if (!selectedCell) return
    applyToSelection({ [prop]: !selectedCellStyle[prop as keyof typeof selectedCellStyle] })
  }

  const setAlign = (align: 'left' | 'center' | 'right') => applyToSelection({ align })

  // Applique un patch de style à toute la sélection (plage incluse).
  // Merge a style patch into a base record; keys set to `undefined` are removed
  // (a toggle-off must not leave a dead key that defeats inheritance).
  const mergeStyle = (base: CellData['s'], patch: Partial<NonNullable<CellData['s']>>): NonNullable<CellData['s']> => {
    const s = { ...(base ?? {}) } as Record<string, unknown>
    for (const k in patch) { const v = (patch as Record<string, unknown>)[k]; if (v === undefined) delete s[k]; else s[k] = v }
    return s as NonNullable<CellData['s']>
  }

  const applyToSelection = (patch: Partial<NonNullable<CellData['s']>>) => {
    if (!selectedCell) return
    const end = rangeEnd ?? selectedCell
    const sc = COLS.indexOf(selectedCell.col), ec = COLS.indexOf(end.col)
    const c1 = Math.min(sc, ec), c2raw = Math.max(sc, ec)
    const r1 = Math.min(selectedCell.row, end.row), r2raw = Math.max(selectedCell.row, end.row)
    // A header click selects the FULL column (rows 1..MAX) or FULL row (cols 0..MAX).
    // Such "select everything" formatting is stored once at the column/row level
    // instead of being materialised onto every cell - O(1), and it also applies to
    // cells typed later. Excel-faithful precedence: cell > row > column (see styleAt).
    const wholeCols = r1 === 1 && r2raw >= MAX_ROWS
    const wholeRows = c1 === 0 && c2raw >= MAX_COLS - 1
    if (wholeCols || wholeRows) {
      const newData: SheetData = { ...sheetData }
      if (wholeCols) {
        const cs = { ...(sheetData.colStyles ?? {}) }
        for (let ci = c1; ci <= c2raw; ci++) cs[COLS[ci]] = mergeStyle(cs[COLS[ci]], patch)
        newData.colStyles = cs
      }
      if (wholeRows) {
        const rs = { ...(sheetData.rowStyles ?? {}) }
        for (let ri = r1; ri <= r2raw; ri++) rs[String(ri)] = mergeStyle(rs[String(ri)], patch)
        newData.rowStyles = rs
      }
      // Strip the patched keys from any per-cell override inside the band, so the new
      // column/row default actually shows (an existing cell style would otherwise win).
      // Iterates only POPULATED cells, so it stays cheap even on a whole-column apply.
      const cells = { ...sheetData.cells }
      let changed = false
      for (const key in cells) {
        const km = /^([A-Z]+)(\d+)$/.exec(key); if (!km) continue
        const ci = COLS.indexOf(km[1]), ri = +km[2]
        const inBand = (wholeCols && ci >= c1 && ci <= c2raw) || (wholeRows && ri >= r1 && ri <= r2raw)
        if (!inBand) continue
        const s = cells[key].s; if (!s) continue
        let touched = false; const ns = { ...s } as Record<string, unknown>
        for (const k in patch) { if (k in ns) { delete ns[k]; touched = true } }
        if (touched) { cells[key] = { ...cells[key], s: ns as NonNullable<CellData['s']> }; changed = true }
      }
      if (changed) newData.cells = cells
      commitData(newData)
      return
    }
    // Bounded rectangle: per-cell. No cap - a manual drag selection is whatever the
    // user dragged (at most the visible area); whole-column/row went through the
    // col/row branch above, so this can never explode to MAX_ROWS×MAX_COLS.
    const cells = { ...sheetData.cells }
    for (let ci = c1; ci <= c2raw; ci++) {
      for (let ri = r1; ri <= r2raw; ri++) {
        const k = cellKey(COLS[ci], ri)
        const cell = cells[k] ?? {}
        cells[k] = { ...cell, s: mergeStyle(cell.s, patch) }
      }
    }
    commitData({ ...sheetData, cells })
  }

  // Format painter: stamp a captured style over the current selection (replacing each cell's
  // formatting), capped to the used extent for whole-column/row selections.
  const applyPainter = (style: CellData['s']) => {
    const b = bounds(); if (!b) return
    const c2 = Math.min(b.c2, Math.max(usedBounds.maxCol, b.c1)), r2 = Math.min(b.r2, Math.max(usedBounds.maxRow, b.r1))
    const cells = { ...sheetData.cells }
    for (let ci = b.c1; ci <= c2; ci++) for (let ri = b.r1; ri <= r2; ri++) {
      const k = cellKey(COLS[ci], ri); const cell = cells[k]
      if (style && Object.keys(style).length) cells[k] = { ...(cell ?? {}), s: { ...style } }
      else if (cell?.s) cells[k] = { ...cell, s: undefined }
    }
    commitData({ ...sheetData, cells })
  }
  painterApplyRef.current = () => { const ps = painterRef.current; if (ps !== null) { applyPainter(ps); setPainterStyle(null) } }

  // Remove duplicate rows within the selection (keep the first occurrence; rows below shift up).
  const removeDuplicates = () => {
    const b = bounds(); if (!b) return
    const r2 = Math.min(b.r2, Math.max(usedBounds.maxRow, b.r1))
    const rowKey = (r: number) => { const parts: string[] = []; for (let c = b.c1; c <= b.c2; c++) parts.push(cellText(COLS[c], r)); return parts.join('') }
    const seen = new Set<string>(); const keepRows: number[] = []
    for (let r = b.r1; r <= r2; r++) { const k = rowKey(r); if (seen.has(k)) continue; seen.add(k); keepRows.push(r) }
    const removed = (r2 - b.r1 + 1) - keepRows.length
    if (removed === 0) { void appAlert(t('sheet_dup_none', { defaultValue: 'Aucun doublon trouvé.' })); return }
    const cells = { ...sheetData.cells }
    // Clear the selection band then re-lay the kept rows compactly from the top.
    for (let r = b.r1; r <= r2; r++) for (let c = b.c1; c <= b.c2; c++) delete cells[cellKey(COLS[c], r)]
    keepRows.forEach((srcR, i) => { for (let c = b.c1; c <= b.c2; c++) { const src = sheetData.cells[cellKey(COLS[c], srcR)]; if (src) cells[cellKey(COLS[c], b.r1 + i)] = src } })
    commitData({ ...sheetData, cells })
    void appAlert(t('sheet_dup_removed', { defaultValue: '{{n}} ligne(s) en double supprimée(s).', n: removed }))
  }

  // ── Find & Replace ────────────────────────────────────────────────────────────
  const frMatches = () => {
    const q = frCase ? frFind : frFind.toLowerCase(); if (!q) return [] as { c: number; r: number }[]
    const out: { c: number; r: number }[] = []
    for (const key in sheetData.cells) {
      const m = /^([A-Z]+)(\d+)$/.exec(key); if (!m) continue
      const txt = cellText(m[1], +m[2])
      if ((frCase ? txt : txt.toLowerCase()).includes(q)) out.push({ c: colToIndex(m[1]), r: +m[2] })
    }
    return out.sort((a, b) => a.r - b.r || a.c - b.c)
  }
  const frFindNext = (back = false) => {
    const ms = frMatches(); if (!ms.length) { void appAlert(t('sheet_fr_none', { defaultValue: 'Aucun résultat.' })); return }
    const cur = selectedCell ? { c: colToIndex(selectedCell.col), r: selectedCell.row } : { c: -1, r: 1 }
    let idx: number
    if (back) { for (idx = ms.length - 1; idx >= 0; idx--) if (ms[idx].r < cur.r || (ms[idx].r === cur.r && ms[idx].c < cur.c)) break; if (idx < 0) idx = ms.length - 1 }
    else { idx = ms.findIndex(m => m.r > cur.r || (m.r === cur.r && m.c > cur.c)); if (idx === -1) idx = 0 }
    const tgt = ms[idx]; setSelectedCell({ col: COLS[tgt.c], row: tgt.r }); setRangeEnd(null)
  }
  const frReplaceAll = () => {
    const q = frCase ? frFind : frFind.toLowerCase(); if (!q) return
    const re = new RegExp(frFind.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), frCase ? 'g' : 'gi')
    const cells = { ...sheetData.cells }; let n = 0
    for (const key in cells) {
      const cell = cells[key]
      const isF = cell.f != null
      const val = isF ? cell.f! : (cell.v != null ? String(cell.v) : '')
      if (typeof val !== 'string' || !(frCase ? val : val.toLowerCase()).includes(q)) continue
      const nv = val.replace(re, frReplace)
      if (nv !== val) { n++; cells[key] = isF ? { ...cell, f: nv } : { ...cell, v: nv } }
    }
    if (n) commitData({ ...sheetData, cells })
    void appAlert(t('sheet_fr_replaced', { defaultValue: '{{n}} remplacement(s) effectué(s).', n }))
  }
  const frReplaceOne = () => {
    if (!selectedCell || !frFind) { frFindNext(); return }
    const key = cellKey(selectedCell.col, selectedCell.row); const cell = sheetData.cells[key]
    const isF = !!cell?.f; const val = isF ? cell!.f! : (cell?.v != null ? String(cell!.v) : '')
    const re = new RegExp(frFind.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), frCase ? '' : 'i')
    if ((frCase ? val : val.toLowerCase()).includes(frCase ? frFind : frFind.toLowerCase())) {
      const nv = val.replace(re, frReplace)
      commitData({ ...sheetData, cells: { ...sheetData.cells, [key]: isF ? { ...cell!, f: nv } : { ...cell, v: nv } } })
    }
    frFindNext()
  }

  // Format numérique : bascule devise/pourcentage, ajuste les décimales.
  const setNumFmt = (fmt: NonNullable<CellData['s']>['numFmt']) =>
    applyToSelection({ numFmt: selectedCellStyle.numFmt === fmt ? undefined : fmt })
  const adjustDecimals = (delta: number) => {
    const fmt = selectedCellStyle.numFmt
    const base = selectedCellStyle.decimals ?? (fmt === 'currency' || fmt === 'percent' ? 2 : 0)
    applyToSelection({ decimals: Math.max(0, Math.min(10, base + delta)) })
  }

  // ── Bordures (selon la position dans la plage : contour vs intérieur) ─────────
  type BorderKind = 'all' | 'outer' | 'inner' | 'top' | 'bottom' | 'left' | 'right' | 'none'
  const applyBorders = (kind: BorderKind, color = '#5f6368') => {
    const b = bounds(); if (!b) return
    // Only a whole-column/row selection is capped to the used extent (else
    // MAX_ROWS×MAX_COLS cells). A bounded manual selection is applied in full.
    const wholeCols = b.r1 === 1 && b.r2 >= MAX_ROWS
    const wholeRows = b.c1 === 0 && b.c2 >= MAX_COLS - 1
    const c2 = wholeRows ? Math.min(b.c2, Math.max(usedBounds.maxCol, b.c1)) : b.c2
    const r2 = wholeCols ? Math.min(b.r2, Math.max(usedBounds.maxRow, b.r1)) : b.r2
    const cells = { ...sheetData.cells }
    for (let ci = b.c1; ci <= c2; ci++) {
      for (let ri = b.r1; ri <= r2; ri++) {
        const k = cellKey(COLS[ci], ri)
        const cell = cells[k] ?? {}
        const s = { ...(cell.s ?? {}) }
        const isTop = ri === b.r1, isBottom = ri === r2
        const isLeft = ci === b.c1, isRight = ci === c2
        const set = (edge: 'bt' | 'br' | 'bb' | 'bl', on: boolean) => {
          if (on) s[edge] = color; else delete s[edge]
        }
        switch (kind) {
          case 'none':
            delete s.bt; delete s.br; delete s.bb; delete s.bl; break
          case 'all':
            s.bt = color; s.br = color; s.bb = color; s.bl = color; break
          case 'outer':
            set('bt', isTop); set('bb', isBottom); set('bl', isLeft); set('br', isRight); break
          case 'inner':
            set('bt', !isTop); set('bb', !isBottom); set('bl', !isLeft); set('br', !isRight); break
          case 'top':    if (isTop)    s.bt = color; break
          case 'bottom': if (isBottom) s.bb = color; break
          case 'left':   if (isLeft)   s.bl = color; break
          case 'right':  if (isRight)  s.br = color; break
        }
        cells[k] = { ...cell, s }
      }
    }
    const newData: SheetData = { ...sheetData, cells }
    commitData(newData)
    setBordersOpen(false)
  }

  // ── Sheet tab management ────────────────────────────────────────────────────

  const createSheetMut = useMutation({
    mutationFn: () => spreadsheetsApi.createSheet(ssId),
    onSuccess: (sheet) => {
      const newMetas = [...sheetMetas, sheet]
      onSheetMetasChange(newMetas)
      setActiveSheetId(sheet.id)
    },
  })

  const deleteSheetMut = useMutation({
    mutationFn: (sheetId: string) => spreadsheetsApi.deleteSheet(ssId, sheetId),
    onSuccess: (_, sheetId) => {
      const newMetas = sheetMetas.filter(s => s.id !== sheetId)
      onSheetMetasChange(newMetas)
      if (activeSheetId === sheetId) setActiveSheetId(newMetas[0]?.id ?? '')
    },
  })

  const renameSheetMut = useMutation({
    mutationFn: ({ sheetId, name }: { sheetId: string; name: string }) =>
      spreadsheetsApi.updateSheet(ssId, sheetId, { name }),
    onSuccess: (updated) => {
      onSheetMetasChange(sheetMetas.map(s => s.id === updated.id ? { ...s, name: updated.name } : s))
      setEditingSheetName(null)
    },
  })

  const selectedCellStyle = selectedCell
    ? styleAt(selectedCell.col, selectedCell.row, sheetData.cells[cellKey(selectedCell.col, selectedCell.row)]?.s)
    : {}

  // A selected floating object owns the Name Box (Excel shows "Chart N" / "Image N",
  // no cell reference).
  // Name Box: the address of the selection, the name of the selected object, or -
  // for a multi-selection - how many objects it holds (Excel shows the anchor's
  // name; saying "3 objets" is clearer and matches the group menu's own heading).
  const cellAddressLabel = objSel.length > 1
    ? t('sheet_obj_selected_count', { defaultValue: '{{count}} objets', count: objSel.length })
    : selectedEq != null
    ? t('sheet_eq_label', { defaultValue: 'Équation {{n}}', n: Math.max(1, localEquations.findIndex(e => e.id === selectedEq) + 1) })
    : selectedShape != null
    ? t('sheet_shape_label', { defaultValue: 'Forme {{n}}', n: Math.max(1, localShapes.findIndex(s => s.id === selectedShape) + 1) })
    : selectedChart != null
    ? t('sheet_chart_label', { defaultValue: 'Graphique {{n}}', n: Math.max(1, localCharts.findIndex(c => c.id === selectedChart) + 1) })
    : selectedImage != null
    ? t('sheet_image_label', { defaultValue: 'Image {{n}}', n: selectedImage + 1 })
    : selectedCell
    ? (rangeEnd && (rangeEnd.col !== selectedCell.col || rangeEnd.row !== selectedCell.row)
        ? `${selectedCell.col}${selectedCell.row}:${rangeEnd.col}${rangeEnd.row}`
        : `${selectedCell.col}${selectedCell.row}`)
    : ''

  // Reflète l'adresse courante dans la Name Box tant qu'on n'y tape pas.
  useEffect(() => { if (!nameBoxFocused.current) setNameBox(cellAddressLabel) }, [cellAddressLabel])

  // Animated bounding rect of a MULTI-cell selection (content-space, scroll offset applied
  // at draw via fx/fy). The outer selection border is drawn at this rect so it grows/slides
  // to its new bounds instead of jumping. Single-cell selections show only the active-cell
  // box (drawn separately); `multi` gates whether the border is animated/shown.
  const animRangeRef = useRef<{ x: number; y: number; w: number; h: number; fx: boolean; fy: boolean; multi: boolean } | null>(null)
  const rangeAnimRaf = useRef<number | null>(null)
  const lastRangeKey = useRef<string | null>(null)
  const selRangeTarget = useCallback(() => {
    if (!selectedCell) return null
    const end = rangeEnd ?? selectedCell
    const sc = COLS.indexOf(selectedCell.col), ec = COLS.indexOf(end.col)
    const c1 = Math.min(sc, ec)
    let c2 = Math.max(sc, ec)
    const r1 = Math.min(selectedCell.row, end.row)
    let r2 = Math.max(selectedCell.row, end.row)
    if (c1 < 0 || r1 < 1 || r2 > MAX_ROWS) return null
    // Extend the bottom-right corner over a merged cell - same as the fill handle
    // (fillCorner) so the border, fill and handle all sit on the same corner.
    const mi = mergeInfoRef.current, k = `${COLS[c2]}${r2}`
    const aKey = mi.anchors.has(k) ? k : mi.covered.get(k)
    const mr = aKey ? mi.anchors.get(aKey) : undefined
    if (mr) { c2 = Math.max(c2, mr.c2); r2 = Math.max(r2, mr.r2) }
    const { colLeft, rowTop } = geom
    if (rowTop[r2 + 1] <= rowTop[r1]) return null
    const fc = Math.min(frozenCols, MAX_COLS), fr = Math.min(frozenRows, MAX_ROWS)
    return { x: colLeft[c1], y: rowTop[r1], w: colLeft[c2 + 1] - colLeft[c1], h: rowTop[r2 + 1] - rowTop[r1], fx: c1 < fc, fy: r1 <= fr, multi: c1 !== c2 || r1 !== r2 }
  }, [selectedCell, rangeEnd, geom, frozenCols, frozenRows])
  // Read the latest target via a ref so the tween effect can depend on selection only -
  // selecting cells grows the dynamic extent (→ new geom → new selRangeTarget); depending on
  // it directly would re-fire the effect and snap-cancel the slide mid-flight.
  const selRangeTargetRef = useRef(selRangeTarget); selRangeTargetRef.current = selRangeTarget
  // Pixel rect of the fill-preview box (single axis), mirroring selRangeTarget so the grey
  // fill rectangle and the blue selection share the exact same geometry/frozen-pane handling.
  const fillRangeTarget = useCallback(() => {
    const fs = fillStart.current
    if (!fs || !fillTo) return null
    const fb = fillBounds(fs, fillTo)
    const { colLeft, rowTop } = geom
    if (rowTop[fb.r2 + 1] <= rowTop[fb.r1]) return null
    const fc = Math.min(frozenCols, MAX_COLS), fr = Math.min(frozenRows, MAX_ROWS)
    return { x: colLeft[fb.c1], y: rowTop[fb.r1], w: colLeft[fb.c2 + 1] - colLeft[fb.c1], h: rowTop[fb.r2 + 1] - rowTop[fb.r1], fx: fb.c1 < fc, fy: fb.r1 <= fr }
  }, [fillTo, geom, frozenCols, frozenRows])
  const fillRangeTargetRef = useRef(fillRangeTarget); fillRangeTargetRef.current = fillRangeTarget

  // ── Canvas grid renderer ──────────────────────────────────────────────────────
  // Paints the visible viewport only: backgrounds, gridlines, custom borders, text,
  // selection highlight + outline, then the sticky row/column headers and corner.
  const drawGrid = useCallback(() => {
    const canvas = canvasRef.current, gridEl = gridRef.current
    if (!canvas || !gridEl) return
    const vw = gridEl.clientWidth, vh = gridEl.clientHeight
    if (vw === 0 || vh === 0) return
    const dpr = window.devicePixelRatio || 1
    if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
      canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr)
      canvas.style.width = `${vw}px`; canvas.style.height = `${vh}px`
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, vw, vh)

    const sl = gridEl.scrollLeft, st = gridEl.scrollTop
    const { colLeft, rowTop } = geom
    const lang = i18n.language
    const data = sheetData
    const cells = data.cells

    // Draw one cell's text (formula resolved + number format) within a rect. Shared
    // by the normal grid loop and the merged-cell pass (which passes a span rect).
    // Valeurs autorisées d'une règle « liste depuis une plage », mémorisées le temps
    // d'un rendu (évite de re-résoudre la plage source pour chaque cellule validée).
    const dvAllowedCache = new Map<DataValidation, string[]>()
    const dvAllowed = (rule: DataValidation): string[] => {
      let v = dvAllowedCache.get(rule); if (v) return v
      v = dvListValues(rule); dvAllowedCache.set(rule, v); return v
    }

    const drawCellContent = (key: string, cell: CellData | undefined, x: number, y: number, w: number, h: number, c?: number, r?: number) => {
      const km = c == null || r == null ? /^([A-Z]+)(\d+)$/.exec(key) : null
      const style = styleAt(km ? km[1] : COLS[c!], km ? +km[2] : r!, cell?.s)
      const num = numericValue(cell, data, key, spill)
      const display = (num != null && style.numFmtCode) ? formatCode(num, style.numFmtCode)
        : (num != null && (style.numFmt || style.decimals != null || style.thousands)) ? formatNumber(num, style, lang)
        : resolveValue(cell, data, key, spill)
      // ── Widgets de validation de données (case à cocher / flèche déroulante) ──
      const dvRule = (c != null && r != null) ? dvAt(c, r) : null
      if (dvRule && isCheckbox(dvRule)) {
        const checked = cell?.v === true || display === 'TRUE' || display === '1'
        const sz = Math.max(8, Math.min(14 * zoom, h - 4, w - 4))
        const bx = Math.round(x + (w - sz) / 2), by = Math.round(y + (h - sz) / 2)
        if (checked) {
          ctx.fillStyle = '#1a73e8'; ctx.fillRect(bx, by, sz, sz)
          ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, sz / 8); ctx.lineJoin = 'round'
          ctx.beginPath(); ctx.moveTo(bx + sz * 0.22, by + sz * 0.52); ctx.lineTo(bx + sz * 0.42, by + sz * 0.72); ctx.lineTo(bx + sz * 0.78, by + sz * 0.26); ctx.stroke()
        } else {
          ctx.strokeStyle = '#9aa0a6'; ctx.lineWidth = 1.2; ctx.strokeRect(bx + 0.5, by + 0.5, sz, sz)
        }
        return // la valeur est représentée par la case, pas par du texte
      }
      if (dvRule && hasDropdown(dvRule)) {
        const aw = 16 * zoom, ax = x + w - aw, ay = y + h / 2
        ctx.fillStyle = '#5f6368'
        ctx.beginPath(); ctx.moveTo(ax + 3, ay - 2); ctx.lineTo(ax + aw - 5, ay - 2); ctx.lineTo(ax + (aw - 2) / 2, ay + 3.5); ctx.closePath(); ctx.fill()
      }
      // Marqueur « donnée non valide » (coin rouge en haut à gauche) - façon Excel.
      if (dvRule && !isCheckbox(dvRule)) {
        const valForCheck = num != null ? String(num) : String(cell?.v ?? (cell?.f ? display : ''))
        if (valForCheck.trim() !== '') {
          const allowed = dvRule.crit.kind === 'listRange' ? dvAllowed(dvRule) : undefined
          if (!validateValue(dvRule.crit, valForCheck, allowed)) {
            const s = 7
            ctx.fillStyle = '#d93025'
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.closePath(); ctx.fill()
          }
        }
      }
      // Marqueur de commentaire (triangle rouge en haut à droite) - façon Excel.
      if (cell?.c) {
        const sC = 7
        ctx.fillStyle = '#d93025'
        ctx.beginPath(); ctx.moveTo(x + w - sC, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + sC); ctx.closePath(); ctx.fill()
      }
      // ── Superpositions de mise en forme conditionnelle : barre de données +
      // icône (dessinées même quand la valeur est masquée par la règle) ──
      const cfo = cfOverrides[key]
      let iconInset = 0
      if (cfo?.bar && cfo.bar.frac > 0) {
        const bh = Math.max(2, h - 5)
        const bw = Math.max(1, (w - 3) * Math.min(1, cfo.bar.frac))
        const bx = x + 1.5, by = y + (h - bh) / 2
        const g = ctx.createLinearGradient(bx, 0, bx + bw, 0)
        g.addColorStop(0, cfo.bar.color)
        g.addColorStop(1, `${cfo.bar.color}55`) // Excel-style fade-out to the right
        ctx.fillStyle = g
        ctx.fillRect(bx, by, bw, bh)
        ctx.strokeStyle = cfo.bar.color
        ctx.lineWidth = 1
        ctx.strokeRect(bx + 0.5, by + 0.5, Math.max(1, bw - 1), bh - 1)
      }
      if (cfo?.icon) iconInset = drawCfIcon(ctx, cfo.icon, x, y, h, zoom)
      if (display === '' || cfo?.hideValue) return
      const align = style.align ?? (num != null ? 'right' : 'left')
      const fs = (style.fontSize ?? 13) * zoom
      // Hyperlinked cells read as links (blue + underline) unless explicitly styled.
      const isLink = !!cell?.link
      ctx.font = `${(cfo?.italic ?? style.italic) ? 'italic ' : ''}${(cfo?.bold ?? style.bold) ? 'bold ' : ''}${fs}px ${style.fontFamily || 'Arial'}, sans-serif`
      ctx.fillStyle = cfo?.color ?? style.color ?? (isLink ? '#1155cc' : '#202124')
      const padX = 4
      let tx: number
      if (align === 'right') { ctx.textAlign = 'right'; tx = x + w - padX }
      else if (align === 'center') { ctx.textAlign = 'center'; tx = x + w / 2 }
      else { ctx.textAlign = 'left'; tx = x + padX + iconInset } // shifted past a CF icon
      // Vertical anchor (centre line of the text block) honouring valign.
      const valign = style.valign ?? 'center'
      const vmid = (blockH: number) => valign === 'top' ? y + blockH / 2 + 2 : valign === 'bottom' ? y + h - blockH / 2 - 2 : y + h / 2
      // Text overflow: an unwrapped text cell whose content is wider than its column
      // spills over the neighbouring EMPTY cells (Excel behaviour). Extend the clip.
      let clipX = x, clipW = w
      if (c != null && r != null && num == null && !style.wrap) {
        const textW = ctx.measureText(String(display)).width + padX * 2
        if (textW > w) {
          const free = (cc: number): boolean => {
            if (cc < 0 || cc >= MAX_COLS) return false
            const k = `${COLS[cc]}${r}`
            if (mergeInfo.covered.has(k) || mergeInfo.anchors.has(k)) return false
            if (spill.values[k] !== undefined) return false
            const nc = cells[k]
            return !(nc && ((nc.v != null && nc.v !== '') || nc.f))
          }
          if (align !== 'right') { let cc = c + 1; while (clipW < textW && free(cc)) { clipW += colLeft[cc + 1] - colLeft[cc]; cc++ } }
          if (align !== 'left')  { let cc = c - 1; while (clipW < textW && free(cc)) { const cw = colLeft[cc + 1] - colLeft[cc]; clipX -= cw; clipW += cw; cc-- } }
        }
      }
      // Vertical clip: unwrapped text taller than its row overflows up/down (Excel keeps
      // an oversized title fully visible across short rows instead of clipping it).
      const vover = style.wrap ? 0 : Math.max(0, (fs * 1.2 - h) / 2)
      ctx.save(); ctx.beginPath(); ctx.rect(clipX, y - vover, clipW, h + 2 * vover); ctx.clip()
      if (style.wrap) {
        const lh = fs * 1.25, lines = wrapText(ctx, String(display), w - padX * 2)
        let ty = vmid(lines.length * lh) - (lines.length - 1) * lh / 2 + 1
        for (const ln of lines) { ctx.fillText(ln, tx, ty); ty += lh }
      } else {
        const s = String(display), ty = vmid(fs) + 1
        ctx.fillText(s, tx, ty)
        if (style.underline || isLink || style.strike) {
          const tw = Math.min(ctx.measureText(s).width, w - padX * 2)
          const lx = align === 'right' ? tx - tw : align === 'center' ? tx - tw / 2 : tx
          ctx.strokeStyle = ctx.fillStyle as string; ctx.lineWidth = 1
          if (style.underline || isLink) { const uy = Math.round(ty + fs * 0.42) + 0.5; ctx.beginPath(); ctx.moveTo(lx, uy); ctx.lineTo(lx + tw, uy); ctx.stroke() }
          if (style.strike)    { const my = Math.round(ty) + 0.5;             ctx.beginPath(); ctx.moveTo(lx, my); ctx.lineTo(lx + tw, my); ctx.stroke() }
        }
      }
      ctx.restore()
    }

    // Crisp line helpers drawn in DEVICE pixels: the stored width (1 thin / 2 medium /
    // 3 thick) maps to that many PHYSICAL pixels, so the different edge weights Excel
    // uses stay distinct. Doing this in device space also avoids a naive 1px-logical
    // stroke becoming 2 physical px on a HiDPI/retina screen (dpr=2) and reading as too
    // thick. lineWidth is expressed in logical units (ww/dpr → ww device px); the centre
    // is snapped to a device half-pixel (odd ww) or pixel (even ww) so the stroke fills
    // whole physical pixels.
    const hlineAt = (color: string, ww: number, x1: number, x2: number, y0: number) => { ctx.strokeStyle = color; ctx.lineWidth = ww / dpr; const yy = (Math.round(y0 * dpr) + (ww % 2 ? 0.5 : 0)) / dpr; ctx.beginPath(); ctx.moveTo(x1, yy); ctx.lineTo(x2, yy); ctx.stroke() }
    const vlineAt = (color: string, ww: number, y1: number, y2: number, x0: number) => { ctx.strokeStyle = color; ctx.lineWidth = ww / dpr; const xx = (Math.round(x0 * dpr) + (ww % 2 ? 0.5 : 0)) / dpr; ctx.beginPath(); ctx.moveTo(xx, y1); ctx.lineTo(xx, y2); ctx.stroke() }
    // Of two borders meeting on a shared edge, the heavier (wider) one wins; a plain
    // colour defaults to 1px. Returns null when neither edge defines a border.
    const pickEdge = (c1?: string, w1?: number, c2?: string, w2?: number): { color: string; w: number } | null => {
      const a = c1 ? { color: c1, w: w1 ?? 1 } : null
      const b = c2 ? { color: c2, w: w2 ?? 1 } : null
      if (!a) return b
      if (!b) return a
      return a.w >= b.w ? a : b
    }
    // The merge anchor key covering a cell (the cell itself if it is an anchor),
    // or null when the cell is not merged. Used to skip only INTERIOR merge edges
    // (both sides in the same merge) while keeping boundary borders (e.g. a cell's
    // border against a neighbouring merged region).
    const originOf = (c: number, r: number): string | null => { const k = `${COLS[c]}${r}`; return mergeInfo.anchors.has(k) ? k : (mergeInfo.covered.get(k) ?? null) }
    // Draw a single cell's borders (used by the merged-cell pass, whose rectangle has no neighbours to share with).
    const drawBorders = (st: NonNullable<CellData['s']>, x: number, y: number, w: number, h: number) => {
      if (st.bt) hlineAt(st.bt, st.btw ?? 1, x, x + w, y)
      if (st.bb) hlineAt(st.bb, st.bbw ?? 1, x, x + w, y + h)
      if (st.bl) vlineAt(st.bl, st.blw ?? 1, y, y + h, x)
      if (st.br) vlineAt(st.br, st.brw ?? 1, y, y + h, x + w)
      ctx.lineWidth = 1
    }

    // Freeze boundaries in content coords (= screen coords for the pinned bands).
    const fCols = Math.min(frozenCols, MAX_COLS)
    const fRows = Math.min(frozenRows, MAX_ROWS)
    const freezeX = colLeft[fCols]
    const freezeY = rowTop[fRows + 1]

    // Paint a cell block [c0..cN]×[r0..rN], mapped to screen via (offX,offY) and
    // clipped to the rect [cx0,cy0,cx1,cy1]. Used once per freeze quadrant.
    const paint = (c0: number, cN: number, r0: number, rN: number, offX: number, offY: number, cx0: number, cy0: number, cx1: number, cy1: number) => {
      if (c0 > cN || r0 > rN || cx1 <= cx0 || cy1 <= cy0) return
      const sx = (cx: number) => cx - offX, sy = (cy: number) => cy - offY
      ctx.save()
      ctx.beginPath(); ctx.rect(cx0, cy0, cx1 - cx0, cy1 - cy0); ctx.clip()

      // Backgrounds (selection highlight wins, then gradient, then solid bg).
      for (let c = c0; c <= cN; c++) {
        const col = COLS[c], x = sx(colLeft[c]), w = colLeft[c + 1] - colLeft[c]
        for (let r = r0; r <= rN; r++) {
          const h = rowTop[r + 1] - rowTop[r]; if (h === 0) continue
          const y = sy(rowTop[r])
          // The selection tint is painted on the TOP overlay canvas (above images/objects),
          // not here - cells render their own background only.
          const bgKey = `${col}${r}`
          if (mergeInfo.covered.has(bgKey) || mergeInfo.anchors.has(bgKey)) continue
          const style = styleAt(col, r, cells[bgKey]?.s)
          if (style?.bgGradient) { ctx.fillStyle = makeCanvasGradient(ctx, style.bgGradient, x, y, w, h); ctx.fillRect(x, y, w, h) }
          else { const bg = cfOverrides[bgKey]?.bg ?? style?.bg; if (bg) { ctx.fillStyle = bg; ctx.fillRect(x, y, w, h) } } // CF fill overrides the base
        }
      }

      // Default gridlines (each cell's right + bottom edge) - hidden when the sheet
      // has gridlines turned off (only explicit borders show).
      if (showGridlines) {
        // Snap to a device half-pixel so a 1-device-px line stays crisp on any DPI
        // (a plain +0.5 logical offset renders 2 physical px on a retina screen).
        const dsnap = (v: number) => (Math.round(v * dpr) + 0.5) / dpr
        ctx.strokeStyle = '#e2e4e6'; ctx.lineWidth = 1 / dpr; ctx.beginPath()
        for (let c = c0; c <= cN; c++) { const xr = dsnap(sx(colLeft[c + 1])); ctx.moveTo(xr, sy(rowTop[r0])); ctx.lineTo(xr, sy(rowTop[rN + 1])) }
        for (let r = r0; r <= rN; r++) { if (rowTop[r + 1] === rowTop[r]) continue; const yb = dsnap(sy(rowTop[r + 1])); ctx.moveTo(sx(colLeft[c0]), yb); ctx.lineTo(sx(colLeft[cN + 1]), yb) }
        ctx.stroke()
      }

      // Explicit borders - drawn ONCE per shared edge (two adjacent cells share a
      // single line; the heavier border wins). Merged cells are handled separately.
      const sOf = (c: number, r: number) => (c >= 0 && c < MAX_COLS && r >= 1 && r <= MAX_ROWS) ? styleAt(COLS[c], r, cells[`${COLS[c]}${r}`]?.s) : undefined
      const colVisible = (c: number) => c >= 0 && c < MAX_COLS && colLeft[c + 1] > colLeft[c] // width > 0 (not hidden)
      // Vertical edges (between column c and c+1). Hidden (0-width) columns must not
      // paint their borders, otherwise they stack at the collapsed x as a stray line.
      for (let c = c0 - 1; c <= cN; c++) {
        for (let r = r0; r <= rN; r++) {
          if (rowTop[r + 1] === rowTop[r]) continue
          const oa = originOf(c, r), ob = originOf(c + 1, r); if (oa && oa === ob) continue // interior merge edge
          const lc = colVisible(c) ? sOf(c, r) : undefined, rc = colVisible(c + 1) ? sOf(c + 1, r) : undefined
          if (!lc?.br && !rc?.bl) continue
          const e = pickEdge(lc?.br, lc?.brw, rc?.bl, rc?.blw); if (!e) continue
          vlineAt(e.color, e.w, sy(rowTop[r]), sy(rowTop[r + 1]), sx(colLeft[c + 1]))
        }
      }
      // Horizontal edges (between row r and r+1).
      for (let r = r0 - 1; r <= rN; r++) {
        if (rowTop[r + 1] === rowTop[r]) continue
        for (let c = c0; c <= cN; c++) {
          const oa = originOf(c, r), ob = originOf(c, r + 1); if (oa && oa === ob) continue // interior merge edge
          const tc = sOf(c, r), bc = sOf(c, r + 1)
          if (!tc?.bb && !bc?.bt) continue
          const e = pickEdge(tc?.bb, tc?.bbw, bc?.bt, bc?.btw); if (!e) continue
          hlineAt(e.color, e.w, sx(colLeft[c]), sx(colLeft[c + 1]), sy(rowTop[r + 1]))
        }
      }
      ctx.lineWidth = 1

      // Text.
      ctx.textBaseline = 'middle'
      // Left-overflow pass: a cell whose ORIGIN column is left of the viewport but whose
      // unwrapped text overflows rightward INTO it must still be drawn (Excel keeps a long
      // title visible while you scroll past its origin column). For each row, the only
      // candidate is the first non-empty cell scanning left from c0-1 (any cells between it
      // and c0 are empty, else they would block the overflow). drawCellContent's own clip +
      // the quadrant clip reveal just the visible tail; a non-overflowing cell paints
      // off-screen and is clipped away. Scan is bounded so a far-left empty stretch is cheap.
      if (c0 > 0) {
        const SCAN_BACK = 256
        for (let r = r0; r <= rN; r++) {
          const h = rowTop[r + 1] - rowTop[r]; if (h === 0) continue
          const lo = Math.max(0, c0 - SCAN_BACK)
          for (let cc = c0 - 1; cc >= lo; cc--) {
            const k = `${COLS[cc]}${r}`
            if (mergeInfo.covered.has(k) || mergeInfo.anchors.has(k) || spill.values[k] !== undefined) break
            const cell = cells[k]
            if (cell && ((cell.v != null && cell.v !== '') || cell.f)) {
              drawCellContent(k, cell, sx(colLeft[cc]), sy(rowTop[r]), colLeft[cc + 1] - colLeft[cc], h, cc, r)
              break
            }
          }
        }
      }
      for (let c = c0; c <= cN; c++) {
        const x = sx(colLeft[c]), w = colLeft[c + 1] - colLeft[c]
        for (let r = r0; r <= rN; r++) {
          const h = rowTop[r + 1] - rowTop[r]; if (h === 0) continue
          const key = `${COLS[c]}${r}`
          const cell = cells[key]
          // Render real cells AND empty cells that receive a spilled value.
          if (!cell && spill.values[key] === undefined) continue
          if (mergeInfo.covered.has(key) || mergeInfo.anchors.has(key)) continue // merges drawn below
          drawCellContent(key, cell, x, sy(rowTop[r]), w, h, c, r)
        }
      }

      // Merged cells in TWO passes: fill every region first, THEN draw borders +
      // content. Otherwise an adjacent merge's fill would cover the previous merge's
      // shared border (e.g. the per-row separators of stacked M:N merges vanished).
      const visMerges: { b: { c1: number; r1: number; c2: number; r2: number }; aKey: string; x: number; y: number; w: number; hh: number }[] = []
      for (const [aKey, b] of mergeInfo.anchors) {
        if (b.c2 < c0 || b.c1 > cN || b.r2 < r0 || b.r1 > rN) continue
        const x = sx(colLeft[b.c1]), y = sy(rowTop[b.r1])
        const w = colLeft[b.c2 + 1] - colLeft[b.c1], hh = rowTop[b.r2 + 1] - rowTop[b.r1]
        if (w <= 0 || hh <= 0) continue
        visMerges.push({ b, aKey, x, y, w, hh })
      }
      for (const { aKey, b, x, y, w, hh } of visMerges) {
        const st = styleAt(COLS[b.c1], b.r1, cells[aKey]?.s)
        // Selection tint handled on the overlay canvas; merged cell shows its own fill.
        ctx.fillStyle = cfOverrides[aKey]?.bg ?? st?.bg ?? '#ffffff'
        ctx.fillRect(x, y, w, hh)
      }
      for (const { aKey, b, x, y, w, hh } of visMerges) {
        const st = cells[aKey]?.s
        // Outer borders from the PERIMETER cells (not just the anchor): left from the
        // left column, right from the right column, bottom from the bottom row - so a
        // table's right edge stored on the merge's last column still shows.
        const sL = cells[`${COLS[b.c1]}${b.r1}`]?.s, sR = cells[`${COLS[b.c2]}${b.r1}`]?.s, sB = cells[`${COLS[b.c1]}${b.r2}`]?.s
        const mb = { bt: st?.bt, btw: st?.btw, bb: sB?.bb, bbw: sB?.bbw, bl: sL?.bl, blw: sL?.blw, br: sR?.br, brw: sR?.brw }
        if (mb.bt || mb.br || mb.bb || mb.bl) drawBorders(mb, x, y, w, hh)
        drawCellContent(aKey, cells[aKey], x, y, w, hh)
      }
      ctx.restore()
    }

    // Visible scrollable ranges (the part beyond the frozen bands).
    let sc0 = colAtX(sl + freezeX); if (sc0 < 0) sc0 = fCols; sc0 = Math.max(sc0, fCols)
    let scN = colAtX(sl + vw - 1); if (scN < 0) scN = MAX_COLS - 1
    let sr0 = rowAtY(st + freezeY); if (sr0 < 0) sr0 = fRows + 1; sr0 = Math.max(sr0, fRows + 1)
    let srN = rowAtY(st + vh - 1); if (srN < 0) srN = MAX_ROWS

    // Four quadrants: body (scrolls both), frozen-top, frozen-left, corner.
    paint(sc0, scN, sr0, srN, sl, st, freezeX, freezeY, vw, vh)
    if (fRows > 0) paint(sc0, scN, 1, fRows, sl, 0, freezeX, COL_HEADER_HEIGHT, vw, freezeY)
    if (fCols > 0) paint(0, fCols - 1, sr0, srN, 0, st, ROW_HEADER_WIDTH, freezeY, freezeX, vh)
    if (fCols > 0 && fRows > 0) paint(0, fCols - 1, 1, fRows, 0, 0, ROW_HEADER_WIDTH, COL_HEADER_HEIGHT, freezeX, freezeY)

    // Embedded pictures (xlsx drawings). Anchored to cells in grid coordinates with
    // EMU offsets (1 px = 9525 EMU). Drawn in the scrollable body, clipped to the grid
    // (frozen panes are not special-cased - uncommon for imported picture sheets).
    if (sheetImages.length) {
      ctx.save()
      ctx.beginPath(); ctx.rect(ROW_HEADER_WIDTH, COL_HEADER_HEIGHT, vw - ROW_HEADER_WIDTH, vh - COL_HEADER_HEIGHT); ctx.clip()
      sheetImages.forEach((im, idx) => {
        const el = imageCache.current.get(im.src)
        if (!el || !el.complete || !el.naturalWidth) return
        const r = imageRect(im)
        const left = r.x - sl, top = r.y - st, w = r.w, h = r.h
        if (w <= 0 || h <= 0) return
        const cx = left + w / 2, cy = top + h / 2
        // Crop mode: show the whole image dimmed, the kept region bright, plus a crop frame.
        if (cropMode === idx) {
          const cl = im.cropL ?? 0, ct = im.cropT ?? 0, cr = im.cropR ?? 0, cb = im.cropB ?? 0
          const kw = Math.max(0.02, 1 - cl - cr), kh = Math.max(0.02, 1 - ct - cb)
          const fw = w / kw, fh = h / kh, fxl = left - cl * fw, fyt = top - ct * fh
          ctx.save()
          ctx.globalAlpha = 0.35; ctx.drawImage(el, fxl, fyt, fw, fh); ctx.globalAlpha = 1
          ctx.save(); ctx.beginPath(); ctx.rect(left, top, w, h); ctx.clip(); ctx.drawImage(el, fxl, fyt, fw, fh); ctx.restore()
          ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(fxl, fyt, fw, fh)
          ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 2; ctx.strokeRect(left, top, w, h)
          // Corner brackets as crop handles.
          ctx.fillStyle = '#1a73e8'
          const corners: [number, number][] = [[left, top], [cx, top], [left + w, top], [left, cy], [left + w, cy], [left, top + h], [cx, top + h], [left + w, top + h]]
          for (const [hx, hy] of corners) ctx.fillRect(hx - 4, hy - 4, 8, 8)
          ctx.restore()
          return
        }
        ctx.save()
        if (r.rot) { ctx.translate(cx, cy); ctx.rotate(r.rot * Math.PI / 180); ctx.translate(-cx, -cy) }
        // Frame of the picture (see sheet-object/imageFrame.ts): the drop shadow is cast
        // BEFORE the bitmap, the outline stroked AFTER it, both inside the rotated
        // context so they turn with the picture (Excel's rotWithShape).
        const frameRect = { x: left, y: top, w, h }
        if (im.shadow) drawImageShadow(ctx, frameRect, { zoom })
        // Honour crop insets (a:srcRect): draw only the kept source sub-rectangle.
        const cl = im.cropL ?? 0, ct = im.cropT ?? 0, cr = im.cropR ?? 0, cb = im.cropB ?? 0
        if (cl || ct || cr || cb) {
          const nw = el.naturalWidth, nh = el.naturalHeight
          ctx.drawImage(el, cl * nw, ct * nh, Math.max(1, (1 - cl - cr) * nw), Math.max(1, (1 - ct - cb) * nh), left, top, w, h)
        } else {
          ctx.drawImage(el, left, top, w, h)
        }
        // Picture outline (xlsx pic spPr a:ln) - the mini bar's Style presets and the
        // format pane's « Contour » write it.
        drawImageBorder(ctx, frameRect, im.border, im.borderWidth ?? 1, zoom)
        // Selection chrome - the SHARED painter, so a picture, a chart and a shape
        // are framed identically (and identically to the presentations editor).
        // The context is already rotated here, hence rot: 0 and no scroll offset.
        if (inSelection(objSel, imageRef(idx))) {
          drawObjectChrome(ctx, { x: left, y: top, w, h, rot: 0 })
        }
        ctx.restore()
      })
      ctx.restore()
    }

    // Selection chrome (transparent fill + active-cell box + range border + spill outline)
    // is painted on a SEPARATE top overlay canvas (drawSelection) so it sits ABOVE images and
    // DOM objects while staying transparent - not here.

    // Freeze divider lines.
    if (fCols > 0 || fRows > 0) {
      ctx.strokeStyle = '#9aa0a6'; ctx.lineWidth = 1; ctx.beginPath()
      if (fCols > 0) { const x = Math.round(freezeX) - 0.5; ctx.moveTo(x, COL_HEADER_HEIGHT); ctx.lineTo(x, vh) }
      if (fRows > 0) { const y = Math.round(freezeY) - 0.5; ctx.moveTo(ROW_HEADER_WIDTH, y); ctx.lineTo(vw, y) }
      ctx.stroke()
    }

    // ── Column headers (frozen cols pinned, scrollable cols scroll) ──
    const drawColHeaders = (c0: number, cN: number, offX: number, hx0: number, hx1: number) => {
      if (c0 > cN || hx1 <= hx0) return
      const sx = (cx: number) => cx - offX
      ctx.save(); ctx.beginPath(); ctx.rect(hx0, 0, hx1 - hx0, COL_HEADER_HEIGHT); ctx.clip()
      ctx.textBaseline = 'middle'
      for (let c = c0; c <= cN; c++) {
        const col = COLS[c], x = sx(colLeft[c]), w = colLeft[c + 1] - colLeft[c]
        ctx.fillStyle = isColHighlighted(col) ? '#d3e3fd' : '#f8f9fa'
        ctx.fillRect(x, 0, w, COL_HEADER_HEIGHT)
        ctx.fillStyle = '#444'; ctx.font = '500 12px Arial, sans-serif'; ctx.textAlign = 'center'
        ctx.fillText(col, x + w / 2, COL_HEADER_HEIGHT / 2 + 1)
        if (filterMode || colFilters[c]) drawFunnel(ctx, x + w - 13, COL_HEADER_HEIGHT / 2, !!colFilters[c])
        const cg = colGroups.find(gg => gg.start === c)
        if (cg) drawOutlineToggle(ctx, x + 2, 2, cg.collapsed)
      }
      ctx.strokeStyle = '#c1c7cd'; ctx.lineWidth = 1; ctx.beginPath()
      for (let c = c0; c <= cN; c++) { const xr = Math.round(sx(colLeft[c + 1])) + 0.5; ctx.moveTo(xr, 0); ctx.lineTo(xr, COL_HEADER_HEIGHT) }
      ctx.stroke()
      // Hidden-column indicator: a thick dark tick where columns are collapsed (width 0).
      ctx.strokeStyle = '#5f6368'; ctx.lineWidth = 2; ctx.beginPath()
      for (let c = Math.max(c0, 1); c <= cN; c++) {
        if (colLeft[c + 1] > colLeft[c] && colLeft[c] === colLeft[c - 1]) { const xm = Math.round(sx(colLeft[c])); ctx.moveTo(xm, 3); ctx.lineTo(xm, COL_HEADER_HEIGHT - 3) }
      }
      ctx.stroke(); ctx.lineWidth = 1; ctx.restore()
    }
    drawColHeaders(sc0, scN, sl, freezeX, vw)
    if (fCols > 0) drawColHeaders(0, fCols - 1, 0, ROW_HEADER_WIDTH, freezeX)
    ctx.strokeStyle = '#c1c7cd'; ctx.lineWidth = 1; ctx.beginPath()
    const colHb = Math.round(COL_HEADER_HEIGHT) - 0.5; ctx.moveTo(ROW_HEADER_WIDTH, colHb); ctx.lineTo(vw, colHb); ctx.stroke()

    // ── Row headers ──
    const drawRowHeaders = (r0: number, rN: number, offY: number, hy0: number, hy1: number) => {
      if (r0 > rN || hy1 <= hy0) return
      const sy = (cy: number) => cy - offY
      ctx.save(); ctx.beginPath(); ctx.rect(0, hy0, ROW_HEADER_WIDTH, hy1 - hy0); ctx.clip()
      ctx.font = '12px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      for (let r = r0; r <= rN; r++) {
        const h = rowTop[r + 1] - rowTop[r]; if (h === 0) continue
        const y = sy(rowTop[r])
        ctx.fillStyle = isRowHighlighted(r) ? '#d3e3fd' : '#f8f9fa'
        ctx.fillRect(0, y, ROW_HEADER_WIDTH, h)
        ctx.fillStyle = '#444'; ctx.fillText(String(r), ROW_HEADER_WIDTH / 2, y + h / 2 + 1)
        // Bouton de groupe (outline) sur la 1ʳᵉ ligne du groupe : [−] ouvert / [+] réduit.
        const g = rowGroups.find(gg => gg.start === r)
        if (g) drawOutlineToggle(ctx, 2, y + (h - 11) / 2, g.collapsed)
      }
      ctx.strokeStyle = '#e2e4e6'; ctx.lineWidth = 1; ctx.beginPath()
      for (let r = r0; r <= rN; r++) { if (rowTop[r + 1] === rowTop[r]) continue; const yb = Math.round(sy(rowTop[r + 1])) + 0.5; ctx.moveTo(0, yb); ctx.lineTo(ROW_HEADER_WIDTH, yb) }
      ctx.stroke()
      // Hidden-row indicator: a thick dark tick where rows are collapsed (height 0).
      ctx.strokeStyle = '#5f6368'; ctx.lineWidth = 2; ctx.beginPath()
      for (let r = Math.max(r0, 2); r <= rN; r++) {
        if (rowTop[r + 1] > rowTop[r] && rowTop[r] === rowTop[r - 1]) { const ym = Math.round(sy(rowTop[r])); ctx.moveTo(3, ym); ctx.lineTo(ROW_HEADER_WIDTH - 3, ym) }
      }
      ctx.stroke(); ctx.lineWidth = 1; ctx.restore()
    }
    drawRowHeaders(sr0, srN, st, freezeY, vh)
    if (fRows > 0) drawRowHeaders(1, fRows, 0, COL_HEADER_HEIGHT, freezeY)
    ctx.strokeStyle = '#c1c7cd'; ctx.lineWidth = 1; ctx.beginPath()
    const rowVb = Math.round(ROW_HEADER_WIDTH) - 0.5; ctx.moveTo(rowVb, COL_HEADER_HEIGHT); ctx.lineTo(rowVb, vh); ctx.stroke()

    // ── Corner ── "Select All" button: clicking it selects the whole grid. The
    // small triangle is the affordance (as in Sheets); it fills in while the whole
    // sheet is selected.
    const allSelected = !!selectedCell && selectedCell.col === COLS[0] && selectedCell.row === 1
      && rangeEnd?.col === COLS[MAX_COLS - 1] && rangeEnd?.row === MAX_ROWS
    ctx.fillStyle = allSelected ? '#e8f0fe' : '#f8f9fa'
    ctx.fillRect(0, 0, ROW_HEADER_WIDTH, COL_HEADER_HEIGHT)
    ctx.fillStyle = allSelected ? '#1a73e8' : '#9aa0a6'
    ctx.beginPath()
    ctx.moveTo(ROW_HEADER_WIDTH - 3, COL_HEADER_HEIGHT - 3)
    ctx.lineTo(ROW_HEADER_WIDTH - 3, COL_HEADER_HEIGHT - 11)
    ctx.lineTo(ROW_HEADER_WIDTH - 11, COL_HEADER_HEIGHT - 3)
    ctx.closePath(); ctx.fill()
    ctx.strokeStyle = '#c1c7cd'; ctx.lineWidth = 1; ctx.beginPath()
    ctx.moveTo(Math.round(ROW_HEADER_WIDTH) - 0.5, 0); ctx.lineTo(Math.round(ROW_HEADER_WIDTH) - 0.5, COL_HEADER_HEIGHT)
    ctx.moveTo(0, Math.round(COL_HEADER_HEIGHT) - 0.5); ctx.lineTo(ROW_HEADER_WIDTH, Math.round(COL_HEADER_HEIGHT) - 0.5)
    ctx.stroke()
  }, [geom, sheetData, spill, mergeInfo, cfOverrides, dvAt, dvListValues, rowGroups, colGroups, showGridlines, zoom, selectedCell, rangeEnd, fillTo, i18n.language, frozenRows, frozenCols, filterMode, colFilters, sheetImages, imagesTick, selectedImage, objSel, cropMode, imageRect]) // eslint-disable-line react-hooks/exhaustive-deps

  // Paint the selection chrome on the transparent TOP overlay canvas: a translucent range tint
  // (so any object underneath stays visible), a slightly stronger anchor-cell tint, the 2px
  // active-cell box, the animated multi-cell range border, and the spill outline. Clipped to the
  // grid body so it never covers the sticky headers.
  const drawSelection = useCallback(() => {
    const canvas = selCanvasRef.current, gridEl = gridRef.current
    if (!canvas || !gridEl) return
    const vw = gridEl.clientWidth, vh = gridEl.clientHeight
    if (vw === 0 || vh === 0) return
    const dpr = window.devicePixelRatio || 1
    if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
      canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr)
      canvas.style.width = `${vw}px`; canvas.style.height = `${vh}px`
    }
    const ctx = canvas.getContext('2d'); if (!ctx) return
    const sl = gridEl.scrollLeft, st = gridEl.scrollTop
    // Absolute (not sticky): keep it pinned to the viewport top-left via a transform.
    canvas.style.transform = `translate(${sl}px, ${st}px)`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, vw, vh)
    // Selection chrome of the active chart - painted on THIS overlay (not the grid
    // canvas) so it sits above the chart's DOM node. Charts live in the scrolling
    // content, hence the plain scroll offset; clipped to the data area so the
    // handles never spill onto the headers.
    // Live preview of the shape being drawn: the REAL geometry, not a plain band,
    // so the user sees what they are about to get - the same gesture as every other
    // office sub-editor (shapes/draw). Kinds with no area (lines, connectors) fall
    // back to a dashed band inside `paintShapeGhost`.
    if (drawBand && drawBand.w > 0 && drawBand.h > 0) {
      paintShapeGhost(ctx, armedShape ?? 'rect', {
        x: drawBand.x - sl, y: drawBand.y - st, w: drawBand.w, h: drawBand.h,
      })
    }
    // Chrome of EVERY selected chart and shape (pictures are framed by the grid
    // painter, which owns their rotated context). Each one gets the identical
    // frame + handles, as Excel does for a multi-selection.
    const selCharts = objSel.filter(r => r.kind === 'chart')
      .map(r => localCharts.find(c => c.id === r.id)).filter(Boolean) as SheetChart[]
    const selShapes = objSel.filter(r => r.kind === 'shape')
      .map(r => localShapes.find(s => s.id === r.id)).filter(Boolean) as SheetShape[]
    const selEqs = objSel.filter(r => r.kind === 'equation')
      .map(r => localEquations.find(e => e.id === r.id)).filter(Boolean) as SheetEquation[]
    if (selCharts.length || selShapes.length || selEqs.length) {
      ctx.save()
      ctx.beginPath(); ctx.rect(ROW_HEADER_WIDTH, COL_HEADER_HEIGHT, vw, vh); ctx.clip()
      for (const ch of selCharts) drawObjectChrome(ctx, chartRectRef.current(ch), sl, st, '#1a73e8', COL_HEADER_HEIGHT)
      for (const eq of selEqs) drawObjectChrome(ctx, equationRectRef.current(eq), sl, st, '#1a73e8', COL_HEADER_HEIGHT)
      for (const sh of selShapes) {
        const sr = shapeRectRef.current(sh)
        // Lines and curves get their ENDPOINTS, not a rectangle (LibreOffice's
        // SdrPathObj handles) - and no adjustment knobs either.
        if (isLineShape(sh.kind)) { drawLineChrome(ctx, sh.kind, sr, sl, st, '#1a73e8'); continue }
        drawObjectChrome(ctx, sr, sl, st, '#1a73e8', COL_HEADER_HEIGHT)
        // Adjustment knobs, in Office's yellow: they reshape the geometry rather
        // than the box, so they are deliberately a different colour and shape
        // from the blue resize handles. Only the ACTIVE shape shows them - they
        // are hit-tested for that shape alone, and eight yellow knobs on every
        // member of a group would drown the selection.
        if (sh.id !== selectedShape) continue
        ctx.save()
        // Turn with the shape: the knobs are geometry, not screen furniture.
        if (sr.rot) {
          const kcx = sr.x + sr.w / 2 - sl, kcy = sr.y + sr.h / 2 - st
          ctx.translate(kcx, kcy); ctx.rotate(sr.rot * Math.PI / 180); ctx.translate(-kcx, -kcy)
        }
        for (const k of adjustHandles(sh.kind, sr, sh.adj)) {
          ctx.beginPath(); ctx.arc(k.x - sl, k.y - st, 4.5, 0, Math.PI * 2)
          ctx.fillStyle = '#ffd400'; ctx.fill()
          ctx.strokeStyle = '#8a6d00'; ctx.lineWidth = 1; ctx.stroke()
        }
        ctx.restore()
      }
      ctx.restore()
    }
    if (!selectedCell) return
    const ac = COLS.indexOf(selectedCell.col), ar = selectedCell.row
    if (ac < 0 || ar < 1 || ar > MAX_ROWS) return
    const { colLeft, rowTop } = geom
    const fCols = Math.min(frozenCols, MAX_COLS), fRows = Math.min(frozenRows, MAX_ROWS)
    // Snap a logical coordinate so a stroke of logical width `lw` lands on WHOLE physical
    // pixels → crisp selection outlines without the blurry antialiased look (dpr-aware).
    const snap = (v: number, lw: number) => (Math.round(v * dpr) + (Math.round(lw * dpr) % 2 ? 0.5 : 0)) / dpr
    const crispRect = (x0: number, y0: number, x1: number, y1: number, lw: number) => {
      const l = snap(x0, lw), tp = snap(y0, lw), r = snap(x1, lw), b = snap(y1, lw)
      ctx.lineWidth = lw; ctx.strokeRect(l, tp, r - l, b - tp)
    }
    // Bounds shared by the range fill AND border so they always move together: the ANIMATED
    // rect while a tween is in flight, else the live target (recomputed from the current geom,
    // so they stay glued together through a zoom too).
    const arect = (rangeAnimRaf.current != null ? animRangeRef.current : null) ?? selRangeTargetRef.current()
    // Fill-handle preview rect (grey, eased like the selection by the fill tween).
    const frect = fillTo ? ((fillAnimRaf.current != null ? animFillRef.current : null) ?? fillRangeTargetRef.current()) : null
    const mr = mergeInfo.anchors.get(`${selectedCell.col}${ar}`)
    const ac2 = mr ? mr.c2 : ac, ar2 = mr ? mr.r2 : ar
    const isRange = !!(arect && rangeEnd && (rangeEnd.col !== selectedCell.col || rangeEnd.row !== selectedCell.row))
    const anchorKey = spill.origin[`${selectedCell.col}${ar}`]
    const sa = anchorKey ? spill.anchors[anchorKey] : undefined
    const sm = anchorKey ? /^([A-Z]+)([0-9]+)$/.exec(anchorKey) : null
    const spillBox = (sa && !sa.blocked && sm && sa.rows * sa.cols > 1)
      ? (() => { const sc = colToIndex(sm[1]), srr = +sm[2]; return { sc, srr, cc2: Math.min(sc + sa.cols - 1, MAX_COLS - 1), rr2: Math.min(srr + sa.rows - 1, MAX_ROWS) } })()
      : null
    const dropMove = (headerMove.current?.moved && headerMoveTarget.current != null) ? { axis: headerMove.current.axis, before: headerMoveTarget.current } : null

    // Draw every selection element with a SINGLE scroll offset (offX, offY). Called once per
    // frozen pane quadrant under that quadrant's clip - so the scroll panes never bleed UNDER
    // the frozen rows/columns (and a selection straddling the freeze line renders correctly in
    // both: its frozen part at offset 0, its scrolling part at offset sl/st).
    const body = (offX: number, offY: number) => {
      if (arect) { ctx.fillStyle = 'rgba(26,115,232,0.12)'; ctx.fillRect(arect.x - offX, arect.y - offY, arect.w, arect.h) }
      // Active cell: a touch more tint + the 2px box (merge-aware).
      if (rowTop[ar2 + 1] > rowTop[ar]) {
        const x = colLeft[ac] - offX, y = rowTop[ar] - offY
        const w = colLeft[ac2 + 1] - colLeft[ac], h = rowTop[ar2 + 1] - rowTop[ar]
        ctx.fillStyle = 'rgba(26,115,232,0.10)'; ctx.fillRect(x, y, w, h)
        ctx.strokeStyle = '#1a73e8'; crispRect(x + 1, y + 1, x + w - 1, y + h - 1, 2)
      }
      // Animated outer border of a multi-cell selection - THINNER (1px) than the active-cell box.
      if (isRange && arect) { const x = arect.x - offX, y = arect.y - offY; ctx.strokeStyle = '#1a73e8'; crispRect(x, y, x + arect.w, y + arect.h, 1) }
      // Fill handle at the selection's bottom-right corner.
      if (arect && !editingCell && !isFilling.current) {
        const hx = Math.round(arect.x + arect.w - offX), hy = Math.round(arect.y + arect.h - offY)
        ctx.fillStyle = '#fff'; ctx.fillRect(hx - 4, hy - 4, 8, 8)
        ctx.fillStyle = '#1a73e8'; ctx.fillRect(hx - 3, hy - 3, 6, 6)
      }
      // Fill-handle preview (grey, same look as the selection).
      if (frect) {
        const x = frect.x - offX, y = frect.y - offY
        ctx.fillStyle = 'rgba(95,99,104,0.12)'; ctx.fillRect(x, y, frect.w, frect.h)
        ctx.strokeStyle = '#5f6368'; crispRect(x, y, x + frect.w, y + frect.h, 1)
      }
      // Spilled-range outline (dashed) when the active cell is inside a dynamic-array spill.
      if (spillBox) {
        const { sc, srr, cc2, rr2 } = spillBox
        ctx.strokeStyle = '#1a73e8'; ctx.setLineDash([3, 2])
        crispRect(colLeft[sc] - offX, rowTop[srr] - offY, colLeft[cc2 + 1] - offX, rowTop[rr2 + 1] - offY, 1)
        ctx.setLineDash([])
      }
      // Drop indicator for a column/row drag-move: a thick line at the insertion boundary.
      if (dropMove) {
        ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 3; ctx.beginPath()
        if (dropMove.axis === 'col') { const x = snap(colLeft[Math.min(dropMove.before, MAX_COLS)] - offX, 3); ctx.moveTo(x, COL_HEADER_HEIGHT); ctx.lineTo(x, vh) }
        else { const y = snap(rowTop[Math.min(dropMove.before, MAX_ROWS)] - offY, 3); ctx.moveTo(ROW_HEADER_WIDTH, y); ctx.lineTo(vw, y) }
        ctx.stroke()
      }
    }

    // Pane quadrants: [clipX0, clipY0, clipX1, clipY1, offX, offY]. With no freeze this is the
    // single full-content pane at offset (sl, st) - identical to the previous behaviour.
    // Snap the freeze split to a WHOLE device pixel so the clip edge isn't antialiased: a
    // sub-pixel clip would feather the (semi-transparent) selection fill at the freeze line and
    // shimmer as the selection slides under it during a move. Matches drawGrid's border line.
    const pxr = (v: number) => Math.round(v * dpr) / dpr
    const freezeX = pxr(colLeft[fCols]), freezeY = pxr(rowTop[fRows + 1])
    const panes: [number, number, number, number, number, number][] = [[freezeX, freezeY, vw, vh, sl, st]]
    if (fCols > 0) panes.push([ROW_HEADER_WIDTH, freezeY, freezeX, vh, 0, st])               // frozen cols × scroll rows
    if (fRows > 0) panes.push([freezeX, COL_HEADER_HEIGHT, vw, freezeY, sl, 0])              // scroll cols × frozen rows
    if (fCols > 0 && fRows > 0) panes.push([ROW_HEADER_WIDTH, COL_HEADER_HEIGHT, freezeX, freezeY, 0, 0]) // both frozen
    for (const [cx0, cy0, cx1, cy1, offX, offY] of panes) {
      if (cx1 <= cx0 || cy1 <= cy0) continue
      ctx.save(); ctx.beginPath(); ctx.rect(cx0, cy0, cx1 - cx0, cy1 - cy0); ctx.clip(); body(offX, offY); ctx.restore()
    }
  }, [geom, selectedCell, rangeEnd, mergeInfo, spill, frozenCols, frozenRows, editingCell, fillTo, objSel, selectedChart, localCharts, selectedShape, localShapes, localEquations, zoom, drawBand, armedShape])
  const drawSelRef = useRef(drawSelection); drawSelRef.current = drawSelection
  // LAYOUT effect, not a plain one: a chart/shape is a DOM overlay while its
  // selection chrome (outline, handles, yellow knobs) is painted on this canvas.
  // With a passive effect the browser painted the moved/resized DOM node first and
  // the canvas caught up one frame later - the frame the user sees as the box
  // lagging behind the object while dragging. Running before paint puts both in
  // the same frame.
  useLayoutEffect(() => { drawSelection() }, [drawSelection])
  // Keep the presence-overlay clip aligned with the current scroll/header geometry on every
  // render (initial mount, sheet load, resize) - scroll itself is handled in onScroll.
  useEffect(() => { updatePresenceClip() })

  // Grow / shrink the MULTI-cell selection border to its new bounds PROGRESSIVELY - every
  // bound change eases over ~110ms (easeOutCubic), including a live drag-select (each mousemove
  // restarts the tween from the current animated bounds, so the border elastically follows the
  // cursor) and reductions. Snap only on first show, a single-cell selection (no border), or no
  // real change.
  useEffect(() => {
    const t = selRangeTargetRef.current()
    const key = t ? `${Math.round(t.x)},${Math.round(t.y)},${Math.round(t.w)},${Math.round(t.h)}` : null
    // Re-run guard: a click fires mousedown AND click (same bounds) and a geom change does not
    // re-fire this effect; NOT cancelling on a no-op lets an in-flight slide finish.
    if (key === lastRangeKey.current) return
    lastRangeKey.current = key
    if (!t) { animRangeRef.current = null; if (rangeAnimRaf.current) { cancelAnimationFrame(rangeAnimRaf.current); rangeAnimRaf.current = null } return }
    // Just finished a fill: the grey fill rectangle is already at these bounds - snap the
    // selection onto it instead of sliding in from the source range.
    if (suppressSelAnim.current) {
      suppressSelAnim.current = false
      animRangeRef.current = t
      if (rangeAnimRaf.current) { cancelAnimationFrame(rangeAnimRaf.current); rangeAnimRaf.current = null }
      drawSelRef.current(); return
    }
    const from = animRangeRef.current
    if (!from || !t.multi || (from.x === t.x && from.y === t.y && from.w === t.w && from.h === t.h)) {
      animRangeRef.current = t; return
    }
    if (rangeAnimRaf.current) cancelAnimationFrame(rangeAnimRaf.current)
    const f = from, start = performance.now(), dur = 110
    const ease = (x: number) => 1 - Math.pow(1 - x, 3)
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur), e = ease(p)
      animRangeRef.current = { x: f.x + (t.x - f.x) * e, y: f.y + (t.y - f.y) * e, w: f.w + (t.w - f.w) * e, h: f.h + (t.h - f.h) * e, fx: t.fx, fy: t.fy, multi: t.multi }
      drawSelRef.current()
      if (p < 1) rangeAnimRaf.current = requestAnimationFrame(step)
      else { animRangeRef.current = t; rangeAnimRaf.current = null; drawSelRef.current() }
    }
    rangeAnimRaf.current = requestAnimationFrame(step)
  }, [selectedCell, rangeEnd])
  useEffect(() => () => { if (rangeAnimRaf.current) cancelAnimationFrame(rangeAnimRaf.current) }, [])

  // Ease the grey fill-preview rectangle to its new bounds on each fill-drag step - same
  // easeOutCubic tween as the selection border, so the recopy rect feels identical (just grey).
  useEffect(() => {
    const t = fillRangeTargetRef.current()
    const key = t ? `${Math.round(t.x)},${Math.round(t.y)},${Math.round(t.w)},${Math.round(t.h)}` : null
    if (key === lastFillKey.current) return
    lastFillKey.current = key
    if (!t) { animFillRef.current = null; if (fillAnimRaf.current) { cancelAnimationFrame(fillAnimRaf.current); fillAnimRaf.current = null } drawSelRef.current(); return }
    const from = animFillRef.current
    if (!from) { animFillRef.current = t; drawSelRef.current(); return }   // first show → snap
    if (fillAnimRaf.current) cancelAnimationFrame(fillAnimRaf.current)
    const f = from, start = performance.now(), dur = 110
    const ease = (x: number) => 1 - Math.pow(1 - x, 3)
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur), e = ease(p)
      animFillRef.current = { x: f.x + (t.x - f.x) * e, y: f.y + (t.y - f.y) * e, w: f.w + (t.w - f.w) * e, h: f.h + (t.h - f.h) * e, fx: t.fx, fy: t.fy }
      drawSelRef.current()
      if (p < 1) fillAnimRaf.current = requestAnimationFrame(step)
      else { animFillRef.current = t; fillAnimRaf.current = null; drawSelRef.current() }
    }
    fillAnimRaf.current = requestAnimationFrame(step)
  }, [fillTo])
  useEffect(() => () => { if (fillAnimRaf.current) cancelAnimationFrame(fillAnimRaf.current) }, [])

  // Redraw on every dependency change, after layout (fonts loading included).
  // Same reason: pictures live on this canvas and their chrome on the overlay.
  useLayoutEffect(() => { drawGrid() }, [drawGrid])
  useEffect(() => {
    if (!document.fonts) return
    document.fonts.ready.then(() => drawGrid()).catch(() => {})
  }, [drawGrid])
  // Redraw when the viewport itself resizes.
  useEffect(() => {
    const el = gridRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => { drawGrid(); drawSelection() })
    ro.observe(el)
    return () => ro.disconnect()
  }, [drawGrid, drawSelection])

  // ── Canvas pointer hit-testing ────────────────────────────────────────────────
  const RESIZE_GRAB = 4
  // The canvas grid receives mousedown AND mouseup on the same element, so the
  // browser fires a trailing `click` after a drag - which would collapse a range
  // selection (or a fill) back to a single cell. `didDrag` suppresses that click.
  const didDrag = useRef(false)
  // Pointer position in both screen (viewport) and content (scrolled) coordinates.
  // Frozen rows/cols are not scrolled, so a pointer inside a frozen band maps to
  // content coords without the scroll offset.
  // True when the pointer is over the container's native scrollbar gutter (right /
  // bottom). clientWidth/clientHeight EXCLUDE the scrollbar, so a position past them
  // sits on the scrollbar - a click there must NOT fall through to a cell underneath.
  const isOnScrollbar = (e: React.MouseEvent) => {
    const el = gridRef.current; if (!el) return false
    const rect = el.getBoundingClientRect()
    return (e.clientX - rect.left) >= el.clientWidth || (e.clientY - rect.top) >= el.clientHeight
  }
  const pointerPos = (e: React.MouseEvent) => {
    const el = gridRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    const screenX = e.clientX - rect.left, screenY = e.clientY - rect.top
    const freezeX = geom.colLeft[Math.min(frozenCols, MAX_COLS)]
    const freezeY = geom.rowTop[Math.min(frozenRows, MAX_ROWS) + 1]
    return {
      screenX, screenY,
      contentX: screenX < freezeX ? screenX : screenX + el.scrollLeft,
      contentY: screenY < freezeY ? screenY : screenY + el.scrollTop,
    }
  }
  // Column whose right edge is within grab distance of content-x (resize), else -1.
  // Localisé autour de la colonne sous le curseur (pas de balayage des 16 384 colonnes).
  const colEdgeAt = (x: number) => {
    const { colLeft } = geom
    const c0 = colAtX(x)
    if (c0 < 0) return -1
    for (const c of [c0 - 1, c0, c0 + 1]) if (c >= 0 && c < MAX_COLS && Math.abs(colLeft[c + 1] - x) <= RESIZE_GRAB) return c
    return -1
  }
  // Localisé autour de la ligne sous le curseur (pas de balayage des 1 048 576 lignes).
  const rowEdgeAt = (y: number) => {
    const r0 = rowAtY(y)
    if (r0 < 0) return -1
    for (const r of [r0 - 1, r0, r0 + 1]) if (r >= 1 && r <= MAX_ROWS && Math.abs(geom.rowTop[r + 1] - y) <= RESIZE_GRAB) return r
    return -1
  }
  // Column whose header funnel button is under content-x (when visible), else -1.
  const funnelAt = (x: number) => {
    const c = colAtX(x)
    if (c < 0 || !(filterMode || colFilters[c])) return -1
    return Math.abs(x - (geom.colLeft[c + 1] - 13)) <= 8 ? c : -1
  }
  const openFilterPopup = (col: number, e: React.MouseEvent) => {
    const rect = gridRef.current?.getBoundingClientRect()
    setFilterPopup({ col, x: e.clientX, y: (rect?.top ?? 0) + COL_HEADER_HEIGHT })
  }

  // ── Embedded picture manipulation (select / move / resize / rotate) ───────────
  const selectedImageRef = useRef<number | null>(null); selectedImageRef.current = selectedImage
  const imgDragRef = useRef<{ idx: number; handle: string; sx: number; sy: number; box: { bx: number; by: number; bw: number; bh: number }; rot: number; z: number } | null>(null)
  // Set when a mousedown selects/drags a picture, so the trailing `click` event does
  // not also select the cell underneath (pictures float above the grid).
  const imgClickGuard = useRef(false)
  // Map a native event's client coords to grid content coords (scroll-aware).
  const contentFromClient = (clientX: number, clientY: number) => {
    const el = gridRef.current; if (!el) return null
    const rect = el.getBoundingClientRect()
    const sx = clientX - rect.left, sy = clientY - rect.top
    const fX = geom.colLeft[Math.min(frozenCols, MAX_COLS)], fY = geom.rowTop[Math.min(frozenRows, MAX_ROWS) + 1]
    return { x: sx < fX ? sx : sx + el.scrollLeft, y: sy < fY ? sy : sy + el.scrollTop }
  }
  // Topmost picture (+ which handle) under a content-space point. Resize/rotate
  // handles are only live for the currently-selected picture; others hit only body.
  const imageHitTest = (px: number, py: number): { idx: number; handle: string } | null => {
    const imgs = localImagesRef.current
    for (let idx = imgs.length - 1; idx >= 0; idx--) {
      const r = imageRectRef.current(imgs[idx])
      if (r.w <= 0 || r.h <= 0) continue
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2
      const a = -(r.rot || 0) * Math.PI / 180
      const ddx = px - cx, ddy = py - cy
      const lx = cx + ddx * Math.cos(a) - ddy * Math.sin(a)
      const ly = cy + ddx * Math.sin(a) + ddy * Math.cos(a)
      const T = 7
      if (inSelection(objSelRef.current, imageRef(idx))) {
        if (Math.abs(lx - cx) <= T && Math.abs(ly - (r.y - 22)) <= T) return { idx, handle: 'rotate' }
        const handles: [string, number, number][] = [
          ['nw', r.x, r.y], ['n', cx, r.y], ['ne', r.x + r.w, r.y],
          ['w', r.x, cy], ['e', r.x + r.w, cy],
          ['sw', r.x, r.y + r.h], ['s', cx, r.y + r.h], ['se', r.x + r.w, r.y + r.h],
        ]
        for (const [hn, hx, hy] of handles) if (Math.abs(lx - hx) <= T && Math.abs(ly - hy) <= T) return { idx, handle: hn }
      }
      if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) return { idx, handle: 'move' }
    }
    return null
  }
  const patchImage = (idx: number, patch: Partial<SheetImage>) =>
    setLocalImages(prev => prev.map((im, i) => i === idx ? { ...im, ...patch } : im))
  const startImageDrag = (hit: { idx: number; handle: string }, e: React.MouseEvent) => {
    if (e.button !== 0) return // left button only: a right-click opens the menu
    e.preventDefault()
    imgClickGuard.current = true
    // Selecting a picture clears any cell selection/edit so no cell stays lit underneath.
    const additive = e.shiftKey || e.ctrlKey || e.metaKey
    selectObj(imageRef(hit.idx), additive)
    if (additive) { didDrag.current = true; return }
    if (hit.handle === 'move' && objSelRef.current.length > 1) { startGroupMove(e); return }
    const im = localImagesRef.current[hit.idx]
    const r = imageRectRef.current(im)
    const box = (im.bx != null && im.by != null && im.bw != null && im.bh != null)
      ? { bx: im.bx, by: im.by, bw: im.bw, bh: im.bh }
      : rectToBox(r)
    // Bake the full box (+ rotation) so anchor-based pictures become box-based for the
    // whole drag; subsequent partial patches then always keep every field populated.
    patchImage(hit.idx, { ...box, rot: r.rot })
    const p = contentFromClient(e.clientX, e.clientY); if (!p) return
    imgDragRef.current = { idx: hit.idx, handle: hit.handle, sx: p.x, sy: p.y, box, rot: r.rot, z: zoom }
    const onMove = (ev: MouseEvent) => {
      const d = imgDragRef.current; if (!d) return
      const cp = contentFromClient(ev.clientX, ev.clientY); if (!cp) return
      const z = d.z, MIN = 8
      const wdx = cp.x - d.sx, wdy = cp.y - d.sy
      if (d.handle === 'rotate') {
        const cx = ROW_HEADER_WIDTH + (d.box.bx + d.box.bw / 2) * z
        const cy = COL_HEADER_HEIGHT + (d.box.by + d.box.bh / 2) * z
        patchImage(d.idx, { rot: Math.round(Math.atan2(cp.y - cy, cp.x - cx) * 180 / Math.PI + 90) })
        return
      }
      if (d.handle === 'move') { patchImage(d.idx, { bx: d.box.bx + wdx / z, by: d.box.by + wdy / z, bw: d.box.bw, bh: d.box.bh }); return }
      // Resize: operate along the picture's local axes (exact for unrotated).
      const a = -(d.rot || 0) * Math.PI / 180
      const ldx = wdx * Math.cos(a) - wdy * Math.sin(a), ldy = wdx * Math.sin(a) + wdy * Math.cos(a)
      let { bx, by, bw, bh } = d.box
      if (d.handle.includes('e')) bw = Math.max(MIN, d.box.bw + ldx / z)
      if (d.handle.includes('s')) bh = Math.max(MIN, d.box.bh + ldy / z)
      if (d.handle.includes('w')) { const n = Math.max(MIN, d.box.bw - ldx / z); bx = d.box.bx + (d.box.bw - n); bw = n }
      if (d.handle.includes('n')) { const n = Math.max(MIN, d.box.bh - ldy / z); by = d.box.by + (d.box.bh - n); bh = n }
      patchImage(d.idx, { bx, by, bw, bh })
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      imgDragRef.current = null
      saveImagesMut.mutate(localImagesRef.current)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  // ── Interactive cropping (a:srcRect) - full image shown, drag a crop frame ─────
  const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
  // The full (uncropped) image extent in content coords, given the kept-region rect.
  const cropFullExtent = (im: SheetImage, r: { x: number; y: number; w: number; h: number }) => {
    const cl = im.cropL ?? 0, ct = im.cropT ?? 0, cr = im.cropR ?? 0, cb = im.cropB ?? 0
    const kw = Math.max(0.02, 1 - cl - cr), kh = Math.max(0.02, 1 - ct - cb)
    const fw = r.w / kw, fh = r.h / kh
    return { x: r.x - cl * fw, y: r.y - ct * fh, w: fw, h: fh }
  }
  // Which crop-frame handle (or 'move') is under a content point, while cropping.
  const cropHitTest = (px: number, py: number): string | null => {
    const idx = cropModeRef.current; if (idx == null) return null
    const im = localImagesRef.current[idx]; if (!im) return null
    const r = imageRectRef.current(im)
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, T = 9
    const handles: [string, number, number][] = [
      ['nw', r.x, r.y], ['n', cx, r.y], ['ne', r.x + r.w, r.y], ['w', r.x, cy], ['e', r.x + r.w, cy],
      ['sw', r.x, r.y + r.h], ['s', cx, r.y + r.h], ['se', r.x + r.w, r.y + r.h],
    ]
    for (const [hn, hx, hy] of handles) if (Math.abs(px - hx) <= T && Math.abs(py - hy) <= T) return hn
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return 'move'
    return null
  }
  const startCropDrag = (handle: string, e: React.MouseEvent) => {
    if (e.button !== 0) return // left button only: a right-click opens the menu
    e.preventDefault()
    imgClickGuard.current = true
    const idx = cropModeRef.current; if (idx == null) return
    const im = localImagesRef.current[idx]
    const r0 = imageRectRef.current(im)
    const full = cropFullExtent(im, r0)
    const frame0 = { x: r0.x, y: r0.y, w: r0.w, h: r0.h }
    const p = contentFromClient(e.clientX, e.clientY); if (!p) return
    const onMove = (ev: MouseEvent) => {
      const cp = contentFromClient(ev.clientX, ev.clientY); if (!cp) return
      const dx = cp.x - p.x, dy = cp.y - p.y, MIN = 10
      let { x, y, w, h } = frame0
      if (handle === 'move') {
        x = clampN(frame0.x + dx, full.x, full.x + full.w - w)
        y = clampN(frame0.y + dy, full.y, full.y + full.h - h)
      } else {
        if (handle.includes('e')) w = clampN(frame0.w + dx, MIN, full.x + full.w - x)
        if (handle.includes('s')) h = clampN(frame0.h + dy, MIN, full.y + full.h - y)
        if (handle.includes('w')) { const nx = clampN(frame0.x + dx, full.x, frame0.x + frame0.w - MIN); w = frame0.w + (frame0.x - nx); x = nx }
        if (handle.includes('n')) { const ny = clampN(frame0.y + dy, full.y, frame0.y + frame0.h - MIN); h = frame0.h + (frame0.y - ny); y = ny }
      }
      const cl = (x - full.x) / full.w, ct = (y - full.y) / full.h
      const cr = (full.x + full.w - (x + w)) / full.w, cb = (full.y + full.h - (y + h)) / full.h
      patchImage(idx, { ...rectToBox({ x, y, w, h }), cropL: cl, cropT: ct, cropR: cr, cropB: cb })
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp)
      saveImagesMut.mutate(localImagesRef.current)
    }
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp)
  }

  // ── Picture actions (ribbon) ──────────────────────────────────────────────────
  // Apply a transform to the selected picture, baking the anchor into an explicit box
  // first (so rotation/order stay stable), then persist.
  const mutateSelectedImage = (fn: (im: SheetImage) => SheetImage) => {
    const idx = selectedImage; if (idx == null) return
    setLocalImages(prev => {
      const next = prev.map((im, i) => {
        if (i !== idx) return im
        const base = im.bx != null ? im : { ...im, ...rectToBox(imageRect(im)), rot: im.rot ?? 0 }
        return fn(base)
      })
      saveImagesMut.mutate(next)
      return next
    })
  }
  const rotateSelectedImage = (deg: number) => mutateSelectedImage(im => ({ ...im, rot: Math.round(((im.rot ?? 0) + deg) % 360) }))
  // Drop every manipulation override → back to the original imported cell anchor.
  const resetSelectedImage = () => {
    const idx = selectedImage; if (idx == null) return
    setLocalImages(prev => {
      const next = prev.map((im, i) => {
        if (i !== idx) return im
        const { bx, by, bw, bh, rot, cropL, cropT, cropR, cropB, ...rest } = im // eslint-disable-line @typescript-eslint/no-unused-vars
        return rest
      })
      saveImagesMut.mutate(next); return next
    })
    setCropMode(null)
  }
  // Z-order: pictures paint in array order, so moving an item to the end brings it to
  // front; to the start sends it to back. Keep `selectedImage` pointing at it.
  const reorderSelectedImage = (toFront: boolean) => {
    const idx = selectedImage; if (idx == null) return
    setLocalImages(prev => {
      if (idx < 0 || idx >= prev.length) return prev
      const next = prev.slice(); const [im] = next.splice(idx, 1)
      if (toFront) next.push(im); else next.unshift(im)
      saveImagesMut.mutate(next); return next
    })
    setSelectedImage(toFront ? localImagesRef.current.length - 1 : 0)
  }
  const deleteSelectedImage = () => {
    const idx = selectedImage; if (idx == null) return
    setLocalImages(prev => { const next = prev.filter((_, i) => i !== idx); saveImagesMut.mutate(next); return next })
    setSelectedImage(null); setCropMode(null)
  }

  const handleGridMouseDown = (e: React.MouseEvent) => {
    if (isOnScrollbar(e)) return // click on the native scrollbar, not a cell
    // A shape tool is armed: this gesture DRAWS it, nothing else.
    if (armedShapeRef.current && e.button === 0) {
      const p0 = pointerPos(e); if (!p0) return
      e.preventDefault()
      const start = e.ctrlKey || e.metaKey
        ? snapToGrid(p0.contentX, p0.contentY)
        : { x: p0.contentX, y: p0.contentY }
      let last = { ...start }
      const onMove = (ev: MouseEvent) => {
        const cp = contentFromClient(ev.clientX, ev.clientY); if (!cp) return
        last = ev.ctrlKey || ev.metaKey ? snapToGrid(cp.x, cp.y) : { x: cp.x, y: cp.y }
        setDrawBand(bandBetween(start, last, ev.shiftKey, ev.altKey))
      }
      const onUp = (ev: MouseEvent) => {
        window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp)
        didDrag.current = true
        createShapeAt(bandBetween(start, last, ev.shiftKey, ev.altKey))
      }
      window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp)
      return
    }
    // ONLY the left button starts something here. A right button must just open the
    // context menu (onGridContextMenu selects whatever sits under the pointer): it
    // used to also grab the object or start a range selection, so moving the mouse
    // with the menu open dragged the picture/chart/shape underneath it.
    if (e.button !== 0) return
    const p = pointerPos(e); if (!p) return
    const inColHdr = p.screenY < COL_HEADER_HEIGHT, inRowHdr = p.screenX < ROW_HEADER_WIDTH
    if (inColHdr && !inRowHdr) {
      // Bouton de plan (+/−) en haut de l'en-tête de colonne d'un groupe.
      if (p.contentY <= OUTLINE_BTN + 4) {
        const g = colGroups.find(gg => gg.start === colAtX(p.contentX))
        if (g) { e.preventDefault(); const next = colGroups.map(x => x === g ? { ...x, collapsed: !x.collapsed } : x); setColGroups(next); saveDimensionsMut.mutate({ col_groups: next }); return }
      }
      const f = funnelAt(p.contentX); if (f >= 0) { e.preventDefault(); openFilterPopup(f, e); return }
      const c = colEdgeAt(p.contentX); if (c >= 0) { startColResize(COLS[c], e); return }
      // Click on a column header → select the entire column (drag extends across columns).
      const cc = colAtX(p.contentX)
      if (cc >= 0) {
        e.preventDefault()
        setEditingCell(null)
        // If it is already part of a full-column selection → start a drag-to-MOVE (a plain
        // click without movement still falls back to re-selecting this single column).
        const fullCol = selectedCell?.row === 1 && rangeEnd?.row === MAX_ROWS
        const lo = Math.min(colToIndex(selectedCell?.col ?? 'A'), colToIndex(rangeEnd?.col ?? 'A'))
        const hi = Math.max(colToIndex(selectedCell?.col ?? 'A'), colToIndex(rangeEnd?.col ?? 'A'))
        if (fullCol && cc >= lo && cc <= hi) {
          headerMove.current = { axis: 'col', lo, hi, moved: false }
          headerMoveTarget.current = null
        } else {
          setSelectedCell({ col: COLS[cc], row: 1 }); setRangeEnd({ col: COLS[cc], row: MAX_ROWS })
          headerSelect.current = { kind: 'col', anchor: cc }
          isDragSelecting.current = true
        }
      }
      return
    }
    if (inRowHdr && !inColHdr) {
      // Bouton de plan (+/−) à gauche de l'en-tête de ligne d'un groupe.
      if (p.contentX <= OUTLINE_BTN + 4) {
        const g = rowGroups.find(gg => gg.start === rowAtY(p.contentY))
        if (g) { e.preventDefault(); const next = rowGroups.map(x => x === g ? { ...x, collapsed: !x.collapsed } : x); setRowGroups(next); saveDimensionsMut.mutate({ row_groups: next }); return }
      }
      const r = rowEdgeAt(p.contentY); if (r >= 1) { startRowResize(r, e); return }
      // Click on a row header → select the entire row (drag extends across rows).
      const rr = rowAtY(p.contentY)
      if (rr >= 1) {
        e.preventDefault()
        setEditingCell(null)
        const fullRow = selectedCell?.col === COLS[0] && rangeEnd?.col === COLS[MAX_COLS - 1]
        const lo = Math.min(selectedCell?.row ?? 1, rangeEnd?.row ?? 1)
        const hi = Math.max(selectedCell?.row ?? 1, rangeEnd?.row ?? 1)
        if (fullRow && rr >= lo && rr <= hi) {
          headerMove.current = { axis: 'row', lo, hi, moved: false }
          headerMoveTarget.current = null
        } else {
          setSelectedCell({ col: COLS[0], row: rr }); setRangeEnd({ col: COLS[MAX_COLS - 1], row: rr })
          headerSelect.current = { kind: 'row', anchor: rr }
          isDragSelecting.current = true
        }
      }
      return
    }
    // Top-left corner (both headers): Excel's "Select All" - the whole sheet grid.
    // Range-wide operations already cap themselves to the used extent (see
    // copySelection / clearSelection), so selecting every cell stays cheap.
    if (inColHdr || inRowHdr) {
      e.preventDefault()
      headerSelect.current = null
      setEditingCell(null)
      setSelectedImage(null); setSelectedChart(null); setSelectedShape(null); setSelectedEq(null)
      setSelectedCell({ col: COLS[0], row: 1 })
      setRangeEnd({ col: COLS[MAX_COLS - 1], row: MAX_ROWS })
      return
    }
    // Crop mode: drag the crop frame/handles; a click outside applies & exits.
    if (cropModeRef.current !== null) {
      const ch = cropHitTest(p.contentX, p.contentY)
      if (ch) { startCropDrag(ch, e); return }
      setCropMode(null)
    }
    // Fill handle: a mousedown within a few px of the selection's bottom-right corner
    // starts a fill drag (the handle is canvas-drawn, so we hit-test it here).
    if (!editingCell && selectedCell && e.button === 0) {
      const tg = selRangeTarget()
      if (tg && Math.abs(p.contentX - (tg.x + tg.w)) <= 6 && Math.abs(p.contentY - (tg.y + tg.h)) <= 6) {
        e.preventDefault(); didDrag.current = false; startFill(); return
      }
    }
    // Floating objects, hit-tested in PAINT ORDER, topmost first - the order the user
    // sees: shapes are DOM overlays in the highest band (z 9), charts are DOM overlays
    // below them (z 7), and pictures are painted on the grid canvas itself (z 1), so
    // they always come last. Grabbing one starts a move/resize/rotate drag; the cell
    // underneath is never selected.
    const shHit = shapeHitTest(p.contentX, p.contentY)
    if (shHit) { startShapeDrag(shHit, e); return }
    const eqHit = eqHitTest(p.contentX, p.contentY)
    if (eqHit) { startEqDrag(eqHit, e); return }
    const chHit = chartHitTest(p.contentX, p.contentY)
    if (chHit) { startChartDrag(chHit, e); return }
    const imgHit = imageHitTest(p.contentX, p.contentY)
    if (imgHit) { startImageDrag(imgHit, e); return }
    if (objSelRef.current.length) selectObj(null)
    setSelectedEq(null); setEditingShape(null)
    const c = colAtX(p.contentX), r = rowAtY(p.contentY)
    if (c >= 0 && r >= 1) {
      // Validation de données : la case à cocher bascule ; la flèche ouvre le menu déroulant.
      const dvRule = dvAt(c, r)
      if (dvRule && isCheckbox(dvRule)) {
        e.preventDefault(); didDrag.current = true
        setSelectedCell({ col: COLS[c], row: r }); setRangeEnd(null)
        toggleCheckbox(COLS[c], r); return
      }
      if (dvRule && hasDropdown(dvRule) && p.contentX >= geom.colLeft[c + 1] - 16 * zoom) {
        e.preventDefault(); didDrag.current = true
        setSelectedCell({ col: COLS[c], row: r }); setRangeEnd(null)
        setDvDropdown({ col: COLS[c], row: r, x: e.clientX, y: e.clientY, values: dvListValues(dvRule) })
        return
      }
      didDrag.current = false; handleCellMouseDown(COLS[c], r, e)
    }
  }

  // Extend the in-progress drag (header / cell range / fill) to a content-space point.
  // Shared by the live mousemove and the edge auto-scroll loop.
  const extendDragTo = (contentX: number, contentY: number) => {
    // Drag-to-move a column/row block: track the insertion boundary + mark "moved" once the
    // pointer leaves the original block.
    if (headerMove.current) {
      const hm = headerMove.current
      if (hm.axis === 'col') {
        const c = colAtX(Math.max(contentX, ROW_HEADER_WIDTH + 1)); if (c < 0) return
        const before = contentX > (geom.colLeft[c] + geom.colLeft[c + 1]) / 2 ? c + 1 : c
        if (before < hm.lo || before > hm.hi + 1) hm.moved = true
        headerMoveTarget.current = before
      } else {
        const r = rowAtY(Math.max(contentY, COL_HEADER_HEIGHT + 1)); if (r < 1) return
        const before = contentY > (geom.rowTop[r] + geom.rowTop[r + 1]) / 2 ? r + 1 : r
        if (before < hm.lo || before > hm.hi + 1) hm.moved = true
        headerMoveTarget.current = before
      }
      didDrag.current = true
      drawSelRef.current()
      return
    }
    if (headerSelect.current) {
      const hs = headerSelect.current
      if (hs.kind === 'col') { const c = colAtX(Math.max(contentX, ROW_HEADER_WIDTH + 1)); if (c >= 0) { didDrag.current = true; setRangeEnd({ col: COLS[c], row: MAX_ROWS }) } }
      else { const r = rowAtY(Math.max(contentY, COL_HEADER_HEIGHT + 1)); if (r >= 1) { didDrag.current = true; setRangeEnd({ col: COLS[MAX_COLS - 1], row: r }) } }
      return
    }
    if (isDragSelecting.current || isFilling.current) {
      const c = colAtX(contentX), r = rowAtY(contentY)
      if (c >= 0 && r >= 1) {
        if (selectedCell && (COLS[c] !== selectedCell.col || r !== selectedCell.row)) didDrag.current = true
        if (isFilling.current) didDrag.current = true
        handleCellMouseEnter(COLS[c], r)
      }
    }
  }

  // Edge auto-scroll while drag-selecting: when the cursor passes a body edge, scroll the
  // grid and keep extending the selection to the clamped edge cell, so the selection can grow
  // (or shrink) past the visible area. Driven by rAF + a window-level pointer tracker (the
  // grid's own mousemove stops firing once the cursor leaves it).
  const dragPointer = useRef<{ x: number; y: number } | null>(null)
  const autoScrollRaf = useRef<number | null>(null)
  const autoScrollFrame = () => {
    const el = gridRef.current, p = dragPointer.current
    const dragging = isDragSelecting.current || isFilling.current || !!headerSelect.current
    if (!el || !p || !dragging) { autoScrollRaf.current = null; return }
    const rect = el.getBoundingClientRect()
    const bodyL = rect.left + ROW_HEADER_WIDTH, bodyT = rect.top + COL_HEADER_HEIGHT
    const bodyR = rect.left + el.clientWidth, bodyB = rect.top + el.clientHeight
    const v = (over: number) => Math.sign(over) * Math.min(40, 6 + Math.abs(over) * 0.35)
    let vx = 0, vy = 0
    if (p.x > bodyR) vx = v(p.x - bodyR); else if (p.x < bodyL) vx = v(p.x - bodyL)
    if (p.y > bodyB) vy = v(p.y - bodyB); else if (p.y < bodyT) vy = v(p.y - bodyT)
    if (vx || vy) {
      el.scrollLeft += vx; el.scrollTop += vy
      const cx = Math.max(bodyL + 1, Math.min(p.x, bodyR - 1)), cy = Math.max(bodyT + 1, Math.min(p.y, bodyB - 1))
      const cf = contentFromClient(cx, cy)
      if (cf) extendDragTo(cf.x, cf.y)
      trackViewEnd(el); drawGrid(); drawSelection()
    }
    autoScrollRaf.current = requestAnimationFrame(autoScrollFrameRef.current)
  }
  const autoScrollFrameRef = useRef(autoScrollFrame); autoScrollFrameRef.current = autoScrollFrame
  useEffect(() => {
    const onMove = (ev: MouseEvent) => {
      if (!(isDragSelecting.current || isFilling.current || headerSelect.current)) return
      dragPointer.current = { x: ev.clientX, y: ev.clientY }
      if (autoScrollRaf.current == null) autoScrollRaf.current = requestAnimationFrame(autoScrollFrameRef.current)
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  const handleGridMouseMove = (e: React.MouseEvent) => {
    onGridCursor(e) // presence cursor
    const p = pointerPos(e); if (!p) return
    // Resize cursor affordance over header edges.
    let edge: 'col' | 'row' | null = null
    if (p.screenY < COL_HEADER_HEIGHT && p.screenX >= ROW_HEADER_WIDTH && colEdgeAt(p.contentX) >= 0) edge = 'col'
    else if (p.screenX < ROW_HEADER_WIDTH && p.screenY >= COL_HEADER_HEIGHT && rowEdgeAt(p.contentY) >= 1) edge = 'row'
    if (edge !== hoverEdge) setHoverEdge(edge)
    if (headerMove.current || headerSelect.current) { extendDragTo(p.contentX, p.contentY); return }
    if (isDragSelecting.current || isFilling.current) { extendDragTo(p.contentX, p.contentY); return }
    // Object affordance: move cursor over the body, the matching resize cursor over a
    // handle (turned with the object) and a grab hand over the rotation knob. Same
    // topmost-first order as the mousedown hit tests, so the cursor always describes
    // the object a click would actually grab. Pictures have no cursor affordance
    // (pre-existing: `imageHitTest` is a separate, older code path).
    const shHover = shapeHitTest(p.contentX, p.contentY)
    const hoveredShape = shHover ? localShapesRef.current.find(s => s.id === shHover.id) : undefined
    const chHover = shHover ? null : chartHitTest(p.contentX, p.contentY)
    const hovered = chHover ? localChartsRef.current.find(c => c.id === chHover.id) : undefined
    const chCursor = shHover && hoveredShape ? cursorFor(shHover.handle, hoveredShape.rot ?? 0)
      : chHover && hovered ? cursorFor(chHover.handle, hovered.rot ?? 0)
      : null
    if (chCursor !== objCursor) setObjCursor(chCursor)
    // Info-bulle de commentaire au survol d'une cellule annotée.
    let hov: { left: number; top: number; text: string } | null = null
    if (p.screenX >= ROW_HEADER_WIDTH && p.screenY >= COL_HEADER_HEIGHT) {
      const c = colAtX(p.contentX), r = rowAtY(p.contentY)
      if (c >= 0 && r >= 1) {
        const note = sheetData.cells[cellKey(COLS[c], r)]?.c
        if (note) hov = { left: geom.colLeft[Math.min(c + 1, MAX_COLS)] + 6, top: geom.rowTop[r], text: note }
      }
    }
    setCommentHover(prev =>
      prev === hov || (prev && hov && prev.text === hov.text && prev.left === hov.left && prev.top === hov.top) ? prev : hov)
  }

  const handleGridClick = (e: React.MouseEvent) => {
    if (shapeClickGuard.current) { shapeClickGuard.current = false; return } // click consumed by a shape
    if (chartClickGuard.current) { chartClickGuard.current = false; return } // click consumed by a chart
    if (imgClickGuard.current) { imgClickGuard.current = false; return } // click consumed by a picture
    if (eqClickGuard.current) { eqClickGuard.current = false; return } // click consumed by an equation
    if (didDrag.current) { didDrag.current = false; return } // trailing click after a drag
    if (isOnScrollbar(e)) return
    const p = pointerPos(e); if (!p) return
    if (p.screenX < ROW_HEADER_WIDTH || p.screenY < COL_HEADER_HEIGHT) return
    const c = colAtX(p.contentX), r = rowAtY(p.contentY)
    if (c >= 0 && r >= 1) handleCellClick(COLS[c], r, e)
  }

  const handleGridDoubleClick = (e: React.MouseEvent) => {
    if (isOnScrollbar(e)) return
    const p = pointerPos(e); if (!p) return
    // Double-click a column-header right edge → autofit that column to its content.
    if (p.screenY < COL_HEADER_HEIGHT && p.screenX >= ROW_HEADER_WIDTH) {
      const ce = colEdgeAt(p.contentX); if (ce >= 0) { autofitColumns(ce, ce); e.preventDefault(); return }
    }
    if (p.screenX < ROW_HEADER_WIDTH || p.screenY < COL_HEADER_HEIGHT) return
    // Double-clicking a shape edits its caption in place (Excel behaviour).
    const shHit = shapeHitTest(p.contentX, p.contentY)
    if (shHit) {
      setSelectedShape(shHit.id); setSelectedChart(null); setSelectedImage(null); setSelectedCell(null)
      setEditingShape(shHit.id); return
    }
    // Double-clicking an equation opens its LaTeX editor.
    const eqHit = eqHitTest(p.contentX, p.contentY)
    if (eqHit) {
      const eq = localEquationsRef.current.find(x => x.id === eqHit.id)
      selectObj({ kind: 'equation', id: eqHit.id })
      if (eq) setEditingEq({ id: eq.id, latex: eq.latex })
      return
    }
    // Double-clicking a chart reopens the wizard on it (Calc behaviour).
    const chHit = chartHitTest(p.contentX, p.contentY)
    if (chHit) { setSelectedChart(chHit.id); openChartWizardEdit(chHit.id); return }
    // Double-clicking a picture enters interactive crop mode.
    const imgHit = imageHitTest(p.contentX, p.contentY)
    if (imgHit) { setSelectedImage(imgHit.idx); setCropMode(imgHit.idx); return }
    const c = colAtX(p.contentX), r = rowAtY(p.contentY)
    if (c >= 0 && r >= 1) handleCellDoubleClick(COLS[c], r)
  }

  // ── Menu contextuel des cellules (clic droit) ────────────────────────────────
  // `stopPropagation` court-circuite le ContextMenuProvider du core (qui sinon
  // supprime le menu natif puis affiche un menu vide car le drive est actif).
  const [cellMenu, setCellMenu] = useState<{ x: number; y: number; kind: 'cell' | 'col' | 'row' } | null>(null)
  const onGridContextMenu = (e: React.MouseEvent) => {
    if (isOnScrollbar(e)) return // let the browser handle a right-click on the scrollbar
    e.preventDefault(); e.stopPropagation()
    const p = pointerPos(e)
    if (!p) { setCellMenu({ x: e.clientX, y: e.clientY, kind: 'cell' }); return }
    // Same topmost-first order as the mousedown hit tests: shape → chart → picture.
    // Right-click on a shape → its own object menu (two blocks, Excel-style).
    // A right-click INSIDE an existing multi-selection keeps it whole and opens the
    // group menu (Excel's behaviour); anywhere else it selects the object first.
    const menuFor = (ref: ObjRef) => {
      if (!inSelection(objSelRef.current, ref)) selectObj(ref)
      openObjMenu(ref, e.clientX, e.clientY)
    }
    const shHit = shapeHitTest(p.contentX, p.contentY)
    if (shHit) { menuFor({ kind: 'shape', id: shHit.id }); return }
    const eqHit = eqHitTest(p.contentX, p.contentY)
    if (eqHit) {
      const ref: ObjRef = { kind: 'equation', id: eqHit.id }
      if (objSelRef.current.length > 1 && inSelection(objSelRef.current, ref)) { openObjMenu(ref, e.clientX, e.clientY); return }
      // Alone, an equation keeps its own dedicated menu (edit LaTeX, delete…).
      selectObj(ref)
      setEqMenu({ x: e.clientX, y: e.clientY, id: eqHit.id }); return
    }
    // Right-click on a chart → its own object menu (edit / type / duplicate / delete).
    const chHit = chartHitTest(p.contentX, p.contentY)
    if (chHit) { menuFor({ kind: 'chart', id: chHit.id }); return }
    // Right-click on a picture → object menu (crop / rotate / order / delete).
    const imgHit = imageHitTest(p.contentX, p.contentY)
    if (imgHit) { menuFor(imageRef(imgHit.idx)); return }
    // Nothing under the pointer: drop any object selection. mousedown no longer
    // does it (the right button is menu-only), so it has to happen here.
    if (objSelRef.current.length) selectObj(null)
    setSelectedEq(null)
    const inColHdr = p.screenY < COL_HEADER_HEIGHT, inRowHdr = p.screenX < ROW_HEADER_WIDTH
    if (inColHdr && !inRowHdr) {
      const c = colAtX(p.contentX)
      if (c >= 0 && !isInSelection(COLS[c], 1)) { setSelectedCell({ col: COLS[c], row: 1 }); setRangeEnd({ col: COLS[c], row: MAX_ROWS }) }
      setCellMenu({ x: e.clientX, y: e.clientY, kind: 'col' }); return
    }
    if (inRowHdr && !inColHdr) {
      const r = rowAtY(p.contentY)
      if (r >= 1 && !isInSelection(COLS[0], r)) { setSelectedCell({ col: COLS[0], row: r }); setRangeEnd({ col: COLS[MAX_COLS - 1], row: r }) }
      setCellMenu({ x: e.clientX, y: e.clientY, kind: 'row' }); return
    }
    if (inColHdr || inRowHdr) return // corner
    const c = colAtX(p.contentX), r = rowAtY(p.contentY)
    if (c >= 0 && r >= 1 && !isInSelection(COLS[c], r)) { setSelectedCell({ col: COLS[c], row: r }); setRangeEnd(null) }
    setCellMenu({ x: e.clientX, y: e.clientY, kind: 'cell' })
  }
  const menuSoon = () => void appAlert(t('sheet_coming_soon', { defaultValue: 'Fonctionnalité bientôt disponible.' }))
  // Submenus shared by the cell / column / row context menus.
  const pasteSpecialItems: MenuItem[] = [
    { type: 'action', label: t('sheet_paste_values', { defaultValue: 'Valeurs uniquement' }), shortcut: 'Ctrl+Maj+V', onClick: () => pasteSpecial('values') },
    { type: 'action', label: t('sheet_paste_format', { defaultValue: 'Format uniquement' }), shortcut: 'Ctrl+Alt+V', onClick: () => pasteSpecial('format') },
    { type: 'action', label: t('sheet_paste_formula', { defaultValue: 'Formule uniquement' }), onClick: () => pasteSpecial('formula') },
    { type: 'action', label: t('sheet_paste_cf', { defaultValue: 'Mise en forme conditionnelle uniquement' }), onClick: menuSoon },
    { type: 'action', label: t('sheet_paste_validation', { defaultValue: 'Validation des données uniquement' }), onClick: menuSoon },
    { type: 'separator' },
    { type: 'action', label: t('sheet_paste_transpose', { defaultValue: 'Transposé' }), onClick: () => pasteSpecial('transpose') },
    { type: 'separator' },
    { type: 'action', label: t('sheet_paste_colwidth', { defaultValue: 'Largeur de colonne uniquement' }), onClick: menuSoon },
    { type: 'action', label: t('sheet_paste_noborders', { defaultValue: 'Tout sauf les bordures' }), onClick: () => pasteSpecial('noborders') },
  ]
  const smartChipsItems: MenuItem[] = [
    { type: 'action', label: t('sheet_chip_contacts', { defaultValue: 'Contacts' }), onClick: menuSoon },
    { type: 'action', label: t('sheet_chip_file', { defaultValue: 'Fichier' }), onClick: menuSoon },
    { type: 'action', label: t('sheet_chip_event', { defaultValue: 'Événements du calendrier' }), onClick: menuSoon },
    { type: 'action', label: t('sheet_chip_place', { defaultValue: 'Carte' }), onClick: menuSoon },
    { type: 'action', label: t('sheet_chip_finance', { defaultValue: 'Finance' }), onClick: menuSoon },
  ]
  const selColIdx = colToIndex(selectedCell?.col ?? 'A')
  // ── Tableaux croisés dynamiques persistants ─────────────────────────────────
  const pivots: PivotDef[] = localPivots
  const pivotSigs = useRef(new Map<string, string>())
  const savePivots = (next: PivotDef[]) => {
    setLocalPivots(next)
    saveDimensionsMut.mutate({ pivots: next })
  }

  const parseRangeRect = (range: string): { c1: number; r1: number; c2: number; r2: number } | null => {
    const m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(range.trim().toUpperCase())
    if (!m) return null
    const c1 = colToIndex(m[1]), r1 = +m[2], c2 = colToIndex(m[3]), r2 = +m[4]
    return { c1: Math.min(c1, c2), r1: Math.min(r1, r2), c2: Math.max(c1, c2), r2: Math.max(r1, r2) }
  }

  // Lignes sources (hors en-tête) : valeur numérique si possible, sinon texte affiché.
  const readSrcRows = (b: { c1: number; r1: number; c2: number; r2: number }): unknown[][] => {
    const out: unknown[][] = []
    for (let r = b.r1 + 1; r <= b.r2; r++) {
      const rc: unknown[] = []
      for (let c = b.c1; c <= b.c2; c++) {
        const cell = sheetData.cells[cellKey(COLS[c], r)]
        const n = numericValue(cell, sheetData, undefined, spill)
        rc.push(n != null ? n : resolveValue(cell, sheetData, undefined, spill))
      }
      out.push(rc)
    }
    return out
  }

  const srcHeaders = (b: { c1: number; r1: number; c2: number; r2: number }): string[] => {
    const out: string[] = []
    for (let c = b.c1; c <= b.c2; c++) out.push(String(resolveValue(sheetData.cells[cellKey(COLS[c], b.r1)], sheetData, undefined, spill) ?? ''))
    return out
  }

  /** Grille + entrées d'écriture d'un TCD (efface l'étendue précédente si plus grande). */
  const computePivotEntries = (def: PivotDef, clearPrev?: PivotDef) => {
    const b = parseRangeRect(def.src); if (!b) return null
    const tm = /^([A-Z]+)(\d+)$/.exec(def.dest); if (!tm) return null
    const tc = colToIndex(tm[1]), tr = +tm[2]
    const grid = buildPivot(readSrcRows(b), {
      rowFields: def.rowFields.map(f => f - b.c1).filter(f => f >= 0),
      colField:  def.colField != null ? def.colField - b.c1 : null,
      values:    def.values.map(v => ({ ...v, field: v.field - b.c1 })),
      filters:   def.filters.map(f => ({ ...f, field: f.field - b.c1 })),
      headers:   srcHeaders(b),
    })
    const nR = grid.length, nC = grid.reduce((w, r) => Math.max(w, r.length), 0)
    const entries: { col: string; row: number; cell: CellData | null }[] = []
    const maxR = Math.max(nR, def.lastRows ?? 0), maxC = Math.max(nC, def.lastCols ?? 0)
    for (let i = 0; i < maxR; i++) for (let j = 0; j < maxC; j++) {
      const col = COLS[Math.min(tc + j, MAX_COLS - 1)], row = tr + i
      const val = grid[i]?.[j] ?? ''
      if (val === '') { entries.push({ col, row, cell: null }); continue }
      const n = !isNaN(Number(val)) ? Number(val) : null
      const bold = i === 0 || i === nR - 1
      entries.push({ col, row, cell: { v: n != null ? n : val, s: bold ? { bold: true, bg: i === 0 ? '#e8f0fe' : '#f1f3f4' } : undefined } })
    }
    if (clearPrev && clearPrev.dest !== def.dest) {
      const pm = /^([A-Z]+)(\d+)$/.exec(clearPrev.dest)
      if (pm) {
        const pc = colToIndex(pm[1]), pr = +pm[2]
        for (let i = 0; i < (clearPrev.lastRows ?? 1); i++) for (let j = 0; j < (clearPrev.lastCols ?? 1); j++)
          entries.push({ col: COLS[Math.min(pc + j, MAX_COLS - 1)], row: pr + i, cell: null })
      }
    }
    return { entries, nR, nC }
  }

  /** N'écrit que les cellules réellement différentes (pas d'historique parasite). */
  const writePivotEntries = (entries: { col: string; row: number; cell: CellData | null }[]) => {
    const changed = entries.filter(e => {
      const cur = sheetData.cells[cellKey(e.col, e.row)]
      if (!e.cell) return cur !== undefined && !(cur.v == null && !cur.f && !cur.s && !cur.c)
      return JSON.stringify({ v: cur?.v, s: cur?.s }) !== JSON.stringify({ v: e.cell.v, s: e.cell.s })
    })
    if (changed.length) writeCells(changed)
    return changed.length
  }

  const refreshPivot = (def: PivotDef) => {
    const r = computePivotEntries(def); if (!r) return
    writePivotEntries(r.entries)
    if (r.nR !== def.lastRows || r.nC !== def.lastCols)
      savePivots(pivots.map(p => p.id === def.id ? { ...p, lastRows: r.nR, lastCols: r.nC } : p))
  }
  const refreshAllPivots = () => { for (const def of pivots) refreshPivot(def) }

  const deletePivot = (def: PivotDef) => {
    const pm = /^([A-Z]+)(\d+)$/.exec(def.dest)
    if (pm) {
      const pc = colToIndex(pm[1]), pr = +pm[2]
      const entries: { col: string; row: number; cell: CellData | null }[] = []
      for (let i = 0; i < (def.lastRows ?? 1); i++) for (let j = 0; j < (def.lastCols ?? 1); j++)
        entries.push({ col: COLS[Math.min(pc + j, MAX_COLS - 1)], row: pr + i, cell: null })
      writePivotEntries(entries)
    }
    pivotSigs.current.delete(def.id)
    savePivots(pivots.filter(p => p.id !== def.id))
  }

  /** TCD dont la zone de sortie contient la cellule sélectionnée. */
  const pivotAtSel: PivotDef | undefined = selectedCell ? pivots.find(p => {
    const pm = /^([A-Z]+)(\d+)$/.exec(p.dest); if (!pm) return false
    const pc = colToIndex(pm[1]), pr = +pm[2]
    const c = COLS.indexOf(selectedCell.col)
    return c >= pc && c < pc + (p.lastCols ?? 1) && selectedCell.row >= pr && selectedCell.row < pr + (p.lastRows ?? 1)
  }) : undefined

  // Recalcul automatique : signature de la plage source → refresh quand elle change.
  useEffect(() => {
    if (!pivots.length) return
    const tmr = setTimeout(() => {
      for (const def of pivots) {
        const b = parseRangeRect(def.src); if (!b) continue
        const parts: unknown[] = []
        for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) {
          const cell = sheetData.cells[cellKey(COLS[c], r)]
          if (cell) parts.push(c, r, cell.v ?? null, cell.f ?? null)
        }
        const sig = JSON.stringify(parts)
        if (pivotSigs.current.get(def.id) !== sig) {
          pivotSigs.current.set(def.id, sig)
          refreshPivot(def)
        }
      }
    }, 350)
    return () => clearTimeout(tmr)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetData.cells, pivots])

  const openPivotDialog = () => {
    const sb = bounds(); if (!sb) return
    const single = !rangeEnd || (rangeEnd.col === selectedCell?.col && rangeEnd.row === selectedCell?.row)
    const b = single
      ? { c1: 0, r1: 1, c2: Math.max(0, usedBounds.maxCol), r2: Math.max(1, usedBounds.maxRow) }
      : { c1: sb.c1, r1: sb.r1, c2: Math.min(sb.c2, Math.max(usedBounds.maxCol, sb.c1)), r2: Math.min(sb.r2, Math.max(usedBounds.maxRow, sb.r1)) }
    if (b.r2 <= b.r1) return
    const columns: PivotColumn[] = []
    for (let c = b.c1; c <= b.c2; c++) {
      const hcell = sheetData.cells[cellKey(COLS[c], b.r1)]
      columns.push({ idx: c, letter: COLS[c], header: String(resolveValue(hcell, sheetData, undefined, spill) ?? '') })
    }
    const target = `${COLS[Math.min(b.c2 + 2, MAX_COLS - 1)]}${b.r1}` // 2 colonnes à droite par défaut
    setPivotDialog({ b, columns, label: `${COLS[b.c1]}${b.r1}:${COLS[b.c2]}${b.r2}`, target, rows: readSrcRows(b) })
  }

  const openPivotEditor = (def: PivotDef) => {
    const b = parseRangeRect(def.src); if (!b) return
    const columns: PivotColumn[] = []
    for (let c = b.c1; c <= b.c2; c++) {
      const hcell = sheetData.cells[cellKey(COLS[c], b.r1)]
      columns.push({ idx: c, letter: COLS[c], header: String(resolveValue(hcell, sheetData, undefined, spill) ?? '') })
    }
    setPivotDialog({
      b, columns, label: def.src, target: def.dest, rows: readSrcRows(b), editId: def.id,
      initial: { rowFields: def.rowFields, colField: def.colField, values: def.values, filters: def.filters, target: def.dest },
    })
  }

  /** Crée ou met à jour le TCD depuis le dialogue, écrit la sortie, persiste. */
  const applyPivotResult = (res: PivotResult) => {
    if (!pivotDialog) return
    const { b, editId } = pivotDialog
    const tm = /^([A-Z]+)(\d+)$/.exec(res.target); if (!tm) return
    let tc = colToIndex(tm[1]); const tr = +tm[2]
    // Destination dans la source → décalée juste à droite de la source.
    if (tc >= b.c1 && tc <= b.c2 && tr >= b.r1 && tr <= b.r2) tc = Math.min(b.c2 + 2, MAX_COLS - 1)
    const dest = `${COLS[tc]}${tr}`
    const prev = editId ? pivots.find(p => p.id === editId) : undefined
    const def: PivotDef = {
      id: editId ?? `pv_${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`,
      src: `${COLS[b.c1]}${b.r1}:${COLS[b.c2]}${b.r2}`,
      dest,
      rowFields: res.rowFields, colField: res.colField, values: res.values, filters: res.filters,
      lastRows: prev?.lastRows, lastCols: prev?.lastCols,
    }
    const r = computePivotEntries(def, prev)
    if (!r) return
    writePivotEntries(r.entries)
    const withExtent = { ...def, lastRows: r.nR, lastCols: r.nC }
    savePivots(editId ? pivots.map(p => p.id === editId ? withExtent : p) : [...pivots, withExtent])
    setSelectedCell({ col: COLS[tc], row: tr }); setRangeEnd(null)
  }

  const selNote = selectedCell ? sheetData.cells[cellKey(selectedCell.col, selectedCell.row)]?.c : undefined
  // Pictures no longer land here: their right-click goes through the shared two-block
  // object menu (`objMenu` → imageObjMenu / imageObjMini).
  const cellMenuItems: MenuItem[] = cellMenu?.kind === 'col' ? [
    { type: 'action', icon: <CutIcon size={15} />, label: t('common_cut', { defaultValue: 'Couper' }), shortcut: 'Ctrl+X', onClick: () => copySelection(true) },
    { type: 'action', icon: <CopyIcon size={15} />, label: t('common_copy', { defaultValue: 'Copier' }), shortcut: 'Ctrl+C', onClick: () => copySelection(false) },
    { type: 'action', icon: <PasteIcon size={15} />, label: t('common_paste', { defaultValue: 'Coller' }), shortcut: 'Ctrl+V', onClick: () => pasteSelection() },
    { type: 'submenu', icon: <PasteSpecialIcon size={15} />, label: t('sheet_paste_special', { defaultValue: 'Effectuer un collage spécial' }), items: pasteSpecialItems },
    { type: 'separator' },
    { type: 'action', icon: <ColumnInsertLeftIcon size={15} />, label: t('sheet_insert_col_left', { defaultValue: 'Insérer une colonne à gauche' }), onClick: () => insertColsAction() },
    { type: 'action', icon: <ColumnInsertRightIcon size={15} />, label: t('sheet_insert_col_right', { defaultValue: 'Insérer une colonne à droite' }), onClick: () => { const b = bounds(); if (b) structuralEdit('col', b.c2 + 1, b.c2 - b.c1 + 1) } },
    { type: 'action', icon: <ColumnDeleteIcon size={15} />, label: t('sheet_delete_col', { defaultValue: 'Supprimer la colonne' }), onClick: () => deleteColsAction() },
    { type: 'action', icon: <CloseIcon size={15} />, label: t('sheet_clear_col', { defaultValue: 'Effacer la colonne' }), onClick: () => clearSelection() },
    { type: 'action', icon: <ImageOffIcon size={15} />, label: t('sheet_hide_col', { defaultValue: 'Masquer la colonne' }), onClick: () => hideCols() },
    { type: 'action', icon: <ColumnWidthIcon size={15} />, label: t('sheet_resize_col', { defaultValue: 'Redimensionner la colonne' }), onClick: () => promptColWidth() },
    { type: 'separator' },
    { type: 'action', icon: <FilterIcon size={15} />, label: t('sheet_create_filter', { defaultValue: 'Créer un filtre' }), onClick: () => setFilterMode(true) },
    { type: 'separator' },
    { type: 'action', icon: <SortDescendingIcon size={15} />, label: t('sheet_sort_sheet_az', { defaultValue: 'Trier la feuille de A à Z' }), onClick: () => sortRange(true) },
    { type: 'action', icon: <SortAscendingIcon size={15} />, label: t('sheet_sort_sheet_za', { defaultValue: 'Trier la feuille de Z à A' }), onClick: () => sortRange(false) },
    { type: 'action', icon: <ArrowsVerticalIcon size={15} />, label: t('sheet_sort_custom', { defaultValue: 'Tri personnalisé' }), onClick: () => openSortDialog() },
    { type: 'separator' },
    { type: 'action', icon: <PaletteIcon size={15} />, label: t('sheet_cond_format', { defaultValue: 'Mise en forme conditionnelle' }), onClick: () => setCfDialogOpen(true) },
    { type: 'action', icon: <ListChecksIcon size={15} />, label: t('sheet_data_validation', { defaultValue: 'Validation des données' }), onClick: () => setDvDialogOpen(true) },
    { type: 'action', label: t('sheet_col_stats', { defaultValue: 'Statistiques de colonne' }), onClick: menuSoon },
    { type: 'action', icon: <ChevronDownIcon size={15} />, label: t('sheet_dropdown', { defaultValue: 'Menu déroulant' }), onClick: () => setDvDialogOpen(true) },
    { type: 'submenu', icon: <ChipIcon size={15} />, label: t('sheet_smart_chips', { defaultValue: 'Chips intelligents' }), items: smartChipsItems },
    { type: 'separator' },
    { type: 'submenu', icon: <MoreVerticalIcon size={15} />, label: t('sheet_more_actions_cols', { defaultValue: 'Afficher plus d’actions sur les colonnes' }), items: [
      { type: 'action', label: t('sheet_freeze_to_col', { defaultValue: 'Figer jusqu’à la colonne {{c}}', c: COLS[selColIdx] }), onClick: () => applyFreeze(frozenRows, selColIdx + 1) },
      { type: 'action', icon: <GroupColumnsIcon size={15} className="rotate-90" />, label: t('sheet_group_cols', { defaultValue: 'Grouper les colonnes' }), onClick: () => groupCols() },
      ...(selInColGroup ? [
        { type: 'action' as const, label: t('sheet_collapse_group', { defaultValue: 'Réduire le groupe' }), onClick: () => toggleColGroup(true) },
        { type: 'action' as const, label: t('sheet_expand_group', { defaultValue: 'Développer le groupe' }), onClick: () => toggleColGroup(false) },
        { type: 'action' as const, label: t('sheet_ungroup_cols', { defaultValue: 'Dissocier les colonnes' }), onClick: () => ungroupCols() },
      ] : []),
      { type: 'separator' },
      { type: 'action', label: t('sheet_get_range_link', { defaultValue: 'Obtenir le lien vers cette plage' }), onClick: () => copyCellLink() },
      { type: 'action', label: t('sheet_random_range', { defaultValue: 'Plage aléatoire' }), onClick: menuSoon },
      { type: 'action', label: t('names_define_sel', { defaultValue: 'Définir une plage nommée' }), onClick: () => setNameManagerOpen(true) },
      { type: 'action', label: t('sheet_protect_range', { defaultValue: 'Protéger la plage' }), onClick: menuSoon },
    ] },
  ] : cellMenu?.kind === 'row' ? [
    { type: 'action', label: t('common_cut', { defaultValue: 'Couper' }), shortcut: 'Ctrl+X', onClick: () => copySelection(true) },
    { type: 'action', label: t('common_copy', { defaultValue: 'Copier' }), shortcut: 'Ctrl+C', onClick: () => copySelection(false) },
    { type: 'action', label: t('common_paste', { defaultValue: 'Coller' }), shortcut: 'Ctrl+V', onClick: () => pasteSelection() },
    { type: 'separator' },
    { type: 'action', label: t('sheet_insert_rows', { defaultValue: 'Insérer des lignes' }), onClick: () => insertRowsAction() },
    { type: 'action', label: t('sheet_delete_rows', { defaultValue: 'Supprimer des lignes' }), onClick: () => deleteRowsAction() },
    { type: 'separator' },
    { type: 'action', label: t('sheet_set_row_height_menu', { defaultValue: 'Hauteur de ligne…' }), onClick: () => promptRowHeight() },
    { type: 'action', label: t('sheet_hide_rows', { defaultValue: 'Masquer les lignes' }), onClick: () => hideRows() },
    { type: 'action', label: t('sheet_unhide_rows', { defaultValue: 'Afficher les lignes' }), onClick: () => unhideRows() },
    { type: 'separator' },
    { type: 'action', icon: <SnowflakeIcon size={15} />, label: t('sheet_freeze_to_row', { defaultValue: 'Figer jusqu’à la ligne {{n}}', n: selectedCell?.row ?? 1 }), onClick: () => applyFreeze(selectedCell?.row ?? 1, frozenCols) },
    ...(frozenRows > 0 ? [{ type: 'action' as const, label: t('sheet_freeze_unrows', { defaultValue: 'Libérer les lignes' }), onClick: () => applyFreeze(0, frozenCols) }] : []),
    { type: 'separator' },
    { type: 'action', icon: <GroupRowsIcon size={15} />, label: t('sheet_group_rows', { defaultValue: 'Grouper les lignes' }), onClick: () => groupRows() },
    ...(selInRowGroup ? [
      { type: 'action' as const, label: t('sheet_collapse_group', { defaultValue: 'Réduire le groupe' }), onClick: () => toggleRowGroup(true) },
      { type: 'action' as const, label: t('sheet_expand_group', { defaultValue: 'Développer le groupe' }), onClick: () => toggleRowGroup(false) },
      { type: 'action' as const, label: t('sheet_ungroup_rows', { defaultValue: 'Dissocier les lignes' }), onClick: () => ungroupRows() },
    ] : []),
  ] : [
    { type: 'action', icon: <CutIcon size={15} />, label: t('common_cut', { defaultValue: 'Couper' }), shortcut: 'Ctrl+X', onClick: () => copySelection(true) },
    { type: 'action', icon: <CopyIcon size={15} />, label: t('common_copy', { defaultValue: 'Copier' }), shortcut: 'Ctrl+C', onClick: () => copySelection(false) },
    { type: 'action', icon: <PasteIcon size={15} />, label: t('common_paste', { defaultValue: 'Coller' }), shortcut: 'Ctrl+V', onClick: () => pasteSelection() },
    { type: 'submenu', icon: <PasteSpecialIcon size={15} />, label: t('sheet_paste_special', { defaultValue: 'Effectuer un collage spécial' }), items: pasteSpecialItems },
    { type: 'separator' },
    { type: 'action', icon: <RowInsertAboveIcon size={15} />, label: t('sheet_insert_row_above', { defaultValue: 'Insérer une ligne au-dessus' }), onClick: () => insertRowsAction() },
    { type: 'action', icon: <ColumnInsertLeftIcon size={15} />, label: t('sheet_insert_col_left', { defaultValue: 'Insérer une colonne à gauche' }), onClick: () => insertColsAction() },
    { type: 'submenu', icon: <CellsInsertIcon size={15} />, label: t('sheet_insert_cells', { defaultValue: 'Insérer des cellules' }), items: [
      { type: 'action', label: t('sheet_insert_cells_right', { defaultValue: 'Insérer des cellules et décaler vers la droite' }), onClick: () => insertCellsShift('right') },
      { type: 'action', label: t('sheet_insert_cells_down', { defaultValue: 'Insérer des cellules et décaler vers le bas' }), onClick: () => insertCellsShift('down') },
    ] },
    { type: 'separator' },
    { type: 'action', icon: <RowDeleteIcon size={15} />, label: t('sheet_delete_row', { defaultValue: 'Supprimer la ligne' }), onClick: () => deleteRowsAction() },
    { type: 'action', icon: <ColumnDeleteIcon size={15} />, label: t('sheet_delete_col', { defaultValue: 'Supprimer la colonne' }), onClick: () => deleteColsAction() },
    { type: 'submenu', icon: <CellsDeleteIcon size={15} />, label: t('sheet_delete_cells', { defaultValue: 'Supprimer des cellules' }), items: [
      { type: 'action', label: t('sheet_delete_cells_left', { defaultValue: 'Supprimer des cellules et décaler vers la gauche' }), onClick: () => deleteCellsShift('left') },
      { type: 'action', label: t('sheet_delete_cells_up', { defaultValue: 'Supprimer des cellules et décaler vers le haut' }), onClick: () => deleteCellsShift('up') },
    ] },
    { type: 'separator' },
    // Delete/Backspace on a cell selection does exactly this (Excel behaviour):
    // the row/column deletions above keep no shortcut, the key never triggers them.
    { type: 'action', icon: <EraserIcon size={15} />, label: t('sheet_clear_contents', { defaultValue: 'Effacer le contenu' }), shortcut: 'Suppr', onClick: () => clearSelection() },
    { type: 'action', icon: <FilterIcon size={15} />, label: t('sheet_create_filter', { defaultValue: 'Créer un filtre' }), onClick: () => setFilterMode(true) },
    { type: 'separator' },
    selectionHasMerge
      ? { type: 'action', icon: <SplitCellsIcon size={15} />, label: t('sheet_unmerge', { defaultValue: 'Dissocier les cellules' }), onClick: () => unmergeSelection() }
      : { type: 'action', icon: <MergeCellsIcon size={15} />, label: t('sheet_merge', { defaultValue: 'Fusionner les cellules' }), onClick: () => mergeSelection() },
    { type: 'action', icon: <LinkIcon size={15} />, label: t('sheet_insert_link', { defaultValue: 'Insérer un lien' }), onClick: menuSoon },
    { type: 'action', icon: <CommentRemoveIcon size={15} />, label: selNote ? t('sheet_comment_edit', { defaultValue: 'Modifier le commentaire' }) : t('sheet_comment_add', { defaultValue: 'Insérer un commentaire' }), onClick: () => openCommentEditor() },
    ...(selNote ? [{ type: 'action', icon: <CommentRemoveIcon size={15} />, label: t('sheet_comment_delete', { defaultValue: 'Effacer le commentaire' }), onClick: () => { if (selectedCell) setCellComment(selectedCell.col, selectedCell.row, null) } } as MenuItem] : []),
    ...(pivotAtSel ? [
      { type: 'separator' },
      { type: 'action', icon: <PivotIcon size={15} />, label: t('pv_edit', { defaultValue: 'Modifier le tableau croisé…' }), onClick: () => openPivotEditor(pivotAtSel) },
      { type: 'action', icon: <RefreshIcon size={15} />, label: t('pv_refresh', { defaultValue: 'Actualiser le tableau croisé' }), onClick: () => refreshPivot(pivotAtSel) },
      { type: 'action', icon: <DeleteIcon size={15} />, label: t('pv_delete', { defaultValue: 'Supprimer le tableau croisé' }), danger: true, onClick: () => deletePivot(pivotAtSel) },
    ] as MenuItem[] : []),
    { type: 'submenu', icon: <ChipIcon size={15} />, label: t('sheet_smart_chips', { defaultValue: 'Chips intelligents' }), items: smartChipsItems },
    { type: 'separator' },
    { type: 'submenu', icon: <MoreVerticalIcon size={15} />, label: t('sheet_more_actions', { defaultValue: 'Afficher plus d’actions sur les cellules' }), items: [
      { type: 'action', icon: <PaletteIcon size={15} />, label: t('sheet_cond_format', { defaultValue: 'Mise en forme conditionnelle' }), onClick: () => setCfDialogOpen(true) },
      { type: 'action', icon: <ListChecksIcon size={15} />, label: t('sheet_data_validation', { defaultValue: 'Validation des données' }), onClick: () => setDvDialogOpen(true) },
      { type: 'separator' },
      { type: 'action', label: t('sheet_get_cell_link', { defaultValue: 'Obtenir le lien vers cette cellule' }), onClick: () => copyCellLink() },
      { type: 'action', label: t('names_define_sel', { defaultValue: 'Définir une plage nommée' }), onClick: () => setNameManagerOpen(true) },
      { type: 'action', label: t('sheet_protect_range', { defaultValue: 'Protéger la plage' }), onClick: menuSoon },
    ] },
  ]

  // ── API de macro (Kubuno.Sheet) - agit sur la feuille ACTIVE et vivante ──────────
  // Construite à la demande (clic « Exécuter »). Les écritures vont dans une copie de
  // travail `work` (lecture-après-écriture correcte au sein d'une macro) puis sont
  // committées en lot via microtask (un seul commit/save par salve d'écritures).
  const makeSheetApi = () => {
    const work: Record<string, CellData> = { ...sheetDataRef.current.cells }
    // Commit synchrone à chaque écriture : la lecture-après-écriture reste correcte
    // (via `work`) et l'état/affichage se met à jour immédiatement.
    const flush = () => { commitData({ ...sheetDataRef.current, cells: { ...work } }) }
    const keyOf = (c: number, r: number) => `${indexToCol(c)}${r}`
    const computed = (key: string): string | number | boolean | null => {
      const cell = work[key]; if (!cell) return null
      if (cell.f && cell.f.startsWith('=')) { const v = evaluate(cell.f, { cells: work }); const s = Array.isArray(v) ? v[0]?.[0] : v; return (typeof s === 'number' || typeof s === 'string' || typeof s === 'boolean') ? s : null }
      return cell.v ?? null
    }
    const setRaw = (c: number, r: number, value: unknown) => {
      const key = keyOf(c, r)
      if (value == null || value === '') { delete work[key]; flush(); return }
      const str = String(value)
      const isF = str.startsWith('=')
      const num = !isF && str.trim() !== '' && !isNaN(Number(str)) ? Number(str) : undefined
      work[key] = { ...work[key], v: isF ? undefined : (num ?? str), f: isF ? str : undefined }
      flush()
    }
    const mergeStyle = (c1: number, r1: number, c2: number, r2: number, patch: Partial<NonNullable<CellData['s']>>) => {
      for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
        const key = keyOf(c, r); const cur = work[key] ?? {}
        work[key] = { ...cur, s: { ...cur.s, ...patch } }
      }
      flush()
    }
    // ── Helpers internes ────────────────────────────────────────────────────────
    const readRange = (range: string): (string | number | boolean | null)[][] => {
      const b = parseRangeAddr(range); if (!b) return []
      const out: (string | number | boolean | null)[][] = []
      for (let r = b.r1; r <= b.r2; r++) { const row: (string | number | boolean | null)[] = []; for (let c = b.c1; c <= b.c2; c++) row.push(computed(keyOf(c, r))); out.push(row) }
      return out
    }
    const numbersIn = (range: string): number[] => readRange(range).flat()
      .map(v => typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v)) ? Number(v) : null))
      .filter((v): v is number => v != null)
    const targetB = (range?: string) => range ? parseRangeAddr(range) : bounds()
    const style = (range: string | undefined, patch: Partial<NonNullable<CellData['s']>>) => { const b = targetB(range); if (b) mergeStyle(b.c1, b.r1, b.c2, b.r2, patch) }
    // Plage utilisée calculée sur la COPIE DE TRAVAIL `work` (l'état React usedBounds
    // est figé pendant l'exécution de la macro → ne pas l'utiliser ici).
    const usedFromWork = () => {
      let maxRow = 1, maxCol = 0
      for (const k of Object.keys(work)) { const cell = work[k]; if (cell.v == null && !cell.f) continue; const m = /^([A-Za-z]+)([0-9]+)$/.exec(k); if (!m) continue; const r = +m[2]; if (r > maxRow) maxRow = r; const c = colToIndex(m[1]); if (c > maxCol) maxCol = c }
      return { maxRow: Math.min(maxRow, MAX_ROWS), maxCol: Math.min(maxCol, MAX_COLS - 1) }
    }
    const usedRangeA1 = () => { const u = usedFromWork(); return `A1:${indexToCol(u.maxCol)}${u.maxRow}` }

    const Sheet = {
      // ── Sélection / navigation ──────────────────────────────────────────────
      /** Adresse de la cellule active, ex. "B3" (ou null). */
      getActiveCell: () => (selectedCell ? `${selectedCell.col}${selectedCell.row}` : null),
      /** Plage sélectionnée { from, to } en notation A1. */
      getSelection: () => { const b = bounds(); return b ? { from: `${indexToCol(b.c1)}${b.r1}`, to: `${indexToCol(b.c2)}${b.r2}` } : null },
      /** Sélectionne une cellule ou une plage (ex. "B2" ou "A1:C5"). */
      select: (range: string) => { const b = parseRangeAddr(range); if (!b) return; setSelectedCell({ col: indexToCol(b.c1), row: b.r1 }); setRangeEnd((b.c1 !== b.c2 || b.r1 !== b.r2) ? { col: indexToCol(b.c2), row: b.r2 } : null) },

      // ── Lecture ─────────────────────────────────────────────────────────────
      /** Valeur calculée d'une cellule (formule évaluée). */
      getValue: (ref: string) => { const a = parseRefAddr(ref); return a ? computed(keyOf(a.c, a.r)) : null },
      /** Formule brute d'une cellule (ex. "=A1+1"), sinon null. */
      getFormula: (ref: string) => { const a = parseRefAddr(ref); return a ? (work[keyOf(a.c, a.r)]?.f ?? null) : null },
      /** Détail d'une cellule : { value, formula, bold, italic, color, background, align, numberFormat }. */
      getCell: (ref: string) => { const a = parseRefAddr(ref); if (!a) return null; const cell = work[keyOf(a.c, a.r)]; const s = cell?.s ?? {}; return { value: computed(keyOf(a.c, a.r)), formula: cell?.f ?? null, bold: !!s.bold, italic: !!s.italic, color: s.color ?? null, background: s.bg ?? null, align: s.align ?? null, numberFormat: s.numFmt ?? null } },
      /** Matrice des valeurs calculées d'une plage (lignes × colonnes). */
      getRangeValues: (range: string) => readRange(range),
      /** Valeurs de toute la plage utilisée. */
      getValues: () => readRange(usedRangeA1()),
      /** Valeurs d'une ligne (1-based) sur la largeur utilisée. */
      getRow: (row: number) => readRange(`A${row}:${indexToCol(usedFromWork().maxCol)}${row}`)[0] ?? [],
      /** Valeurs d'une colonne (lettre "B" ou index 1-based) sur la hauteur utilisée. */
      getColumn: (col: string | number) => { const ci = typeof col === 'number' ? col - 1 : colToIndex(String(col).toUpperCase()); const L = indexToCol(Math.max(0, ci)); return readRange(`${L}1:${L}${usedFromWork().maxRow}`).map(r => r[0]) },
      /** Cherche un texte (insensible à la casse) ; renvoie la 1ʳᵉ référence ou null. */
      find: (text: string) => { const needle = String(text).toLowerCase(); const u = usedFromWork(); for (let r = 1; r <= u.maxRow; r++) for (let c = 0; c <= u.maxCol; c++) { const v = computed(keyOf(c, r)); if (v != null && String(v).toLowerCase().includes(needle)) return `${indexToCol(c)}${r}` } return null },
      /** Dernière ligne/colonne contenant des données. */
      getUsedRange: () => { const u = usedFromWork(); return { rows: u.maxRow, cols: u.maxCol + 1 } },
      getLastRow: () => usedFromWork().maxRow,
      getLastColumn: () => usedFromWork().maxCol + 1,

      // ── Écriture ────────────────────────────────────────────────────────────
      /** Écrit une valeur OU une formule (chaîne commençant par "="). */
      setValue: (ref: string, value: unknown) => { const a = parseRefAddr(ref); if (a) setRaw(a.c, a.r, value) },
      /** Écrit une formule (ajoute "=" si absent). */
      setFormula: (ref: string, formula: string) => { const a = parseRefAddr(ref); if (a) setRaw(a.c, a.r, formula.startsWith('=') ? formula : '=' + formula) },
      /** Écrit une matrice de valeurs à partir du coin haut-gauche de la plage/cellule. */
      setRangeValues: (range: string, values: unknown[][]) => { const b = parseRangeAddr(range); if (!b || !Array.isArray(values)) return; for (let i = 0; i < values.length; i++) for (let j = 0; j < (values[i]?.length ?? 0); j++) { const c = b.c1 + j, r = b.r1 + i; if (c < MAX_COLS && r <= MAX_ROWS) setRaw(c, r, values[i][j]) } },
      /** Ajoute une ligne de valeurs juste après la dernière ligne utilisée. */
      appendRow: (values: unknown[]) => { const r = usedFromWork().maxRow + 1; for (let j = 0; j < values.length; j++) setRaw(j, r, values[j]) },
      /** Vide le contenu d'une cellule/plage. */
      clear: (range: string) => { const b = parseRangeAddr(range); if (!b) return; for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) delete work[keyOf(c, r)]; flush() },

      // ── Mise en forme (range optionnel = sélection courante) ─────────────────
      setBold: (range?: string, on = true) => style(range, { bold: on }),
      setItalic: (range?: string, on = true) => style(range, { italic: on }),
      setUnderline: (range?: string, on = true) => style(range, { underline: on }),
      setStrikethrough: (range?: string, on = true) => style(range, { strike: on }),
      setFontSize: (size: number, range?: string) => style(range, { fontSize: size }),
      setFontFamily: (family: string, range?: string) => style(range, { fontFamily: family }),
      setColor: (color: string, range?: string) => style(range, { color }),
      setBackground: (color: string, range?: string) => style(range, { bg: color }),
      /** Alignement horizontal : 'left' | 'center' | 'right'. */
      setAlign: (align: 'left' | 'center' | 'right', range?: string) => style(range, { align }),
      /** Format numérique : 'number' | 'currency' | 'percent' | 'scientific' (+ décimales). */
      setNumberFormat: (fmt: 'number' | 'currency' | 'percent' | 'scientific', decimals?: number, range?: string) => style(range, { numFmt: fmt, ...(decimals != null ? { decimals } : {}) }),
      /** Applique un style arbitraire ({ bold, bg, color, align, … }). */
      setStyle: (range: string, patch: Partial<NonNullable<CellData['s']>>) => style(range, patch),
      /** Retire toute la mise en forme d'une plage. */
      clearFormat: (range: string) => { const b = parseRangeAddr(range); if (!b) return; for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) { const k = keyOf(c, r); if (work[k]) work[k] = { ...work[k], s: undefined } } flush() },

      // ── Agrégats (sur une plage) ─────────────────────────────────────────────
      sum: (range: string) => numbersIn(range).reduce((a, b) => a + b, 0),
      average: (range: string) => { const n = numbersIn(range); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0 },
      min: (range: string) => { const n = numbersIn(range); return n.length ? Math.min(...n) : 0 },
      max: (range: string) => { const n = numbersIn(range); return n.length ? Math.max(...n) : 0 },
      count: (range: string) => numbersIn(range).length,
      countA: (range: string) => readRange(range).flat().filter(v => v != null && v !== '').length,

      // ── Feuilles ─────────────────────────────────────────────────────────────
      getSheetName: () => sheetMetas.find(m => m.id === activeSheetId)?.name ?? '',
      getSheetNames: () => sheetMetas.map(m => m.name),
      getSheetCount: () => sheetMetas.length,
    }

    const Utils = {
      uuid: () => crypto.randomUUID(),
      /** Formate un nombre selon la locale (décimales optionnelles). */
      formatNumber: (n: number, decimals?: number) => Number(n).toLocaleString(i18n.language, decimals != null ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals } : {}),
      /** Formate une date avec des jetons yyyy/MM/dd/HH/mm/ss. */
      formatDate: (date: Date | string | number, fmt = 'yyyy-MM-dd') => { const d = date instanceof Date ? date : new Date(date); const p = (x: number, n = 2) => String(x).padStart(n, '0'); return fmt.replace(/yyyy/g, String(d.getFullYear())).replace(/MM/g, p(d.getMonth() + 1)).replace(/dd/g, p(d.getDate())).replace(/HH/g, p(d.getHours())).replace(/mm/g, p(d.getMinutes())).replace(/ss/g, p(d.getSeconds())) },
      today: () => new Date(),
      now: () => new Date(),
      /** Lettre de colonne depuis un index 1-based (1→"A"). */
      columnLetter: (n: number) => indexToCol(Math.max(0, n - 1)),
      /** Index 1-based depuis une lettre de colonne ("A"→1). */
      columnNumber: (letter: string) => colToIndex(String(letter).toUpperCase()) + 1,
    }

    const App = {
      getType: () => 'spreadsheet',
      getId: () => ssId,
      toast: (msg: unknown) => { try { window.dispatchEvent(new CustomEvent('kubuno-toast', { detail: String(msg) })) } catch { /* noop */ } console.log(String(msg)) },
      log: (...args: unknown[]) => console.log(...args.map(a => typeof a === 'string' ? a : JSON.stringify(a))),
      /** Boîte d'alerte (modale). À `await`. */
      alert: (msg: unknown) => appAlert(msg),
      /** Confirmation (OK/Annuler) → booléen. À `await`. */
      confirm: (msg: unknown) => appConfirm(msg),
      /** Saisie (champ + OK/Annuler) → chaîne ou null. À `await`. */
      prompt: (msg: unknown, def?: unknown) => appPrompt(msg, def),
      /** Pause de `ms` millisecondes. À `await`. */
      sleep: (ms: number) => new Promise<void>(res => setTimeout(res, Math.max(0, ms))),
    }
    return { Sheet, Utils, App }
  }

  // ── Ruban (façon MS Office) - construit ici (actions + style sélectionné), remonté
  // au parent qui le rend dans OfficeShell. Remplace l'ancienne toolbar. ───────────
  const st = selectedCellStyle
  const textColorRender = (
    <div key="tc">
      <button ref={textColorBtnRef} onClick={() => setTextColorOpen(o => !o)} className="w-8 h-[52px] flex flex-col items-center justify-center rounded hover:bg-[#e8eaed] gap-0.5" title={t('sheet_text_color')}>
        <FontIcon size={16} />
        <div className="w-5 h-1 rounded-sm" style={{ background: st.color ?? '#000' }} />
      </button>
      <AnchoredPopover anchorRef={textColorBtnRef} open={textColorOpen} onClose={() => setTextColorOpen(false)}>
        <ColorSwatchPicker color={st.color ?? '#000000'} t={t} onChange={hex => applyToSelection({ color: hex })} onClose={() => setTextColorOpen(false)} customLabel={t('sheet_text_color')} />
      </AnchoredPopover>
    </div>
  )
  const fillRender = (
    <div key="fill">
      <button ref={fillBtnRef} onClick={() => setFillOpen(o => !o)} className="w-8 h-[52px] flex flex-col items-center justify-center rounded hover:bg-[#e8eaed] gap-0.5" title={t('sheet_fill_color')}>
        <FillColorIcon size={16} />
        <div className="w-5 h-1 rounded-sm" style={{ background: st.bgGradient ? gradientToCss(st.bgGradient) : (st.bg ?? 'transparent'), border: '1px solid #dadce0' }} />
      </button>
      <AnchoredPopover anchorRef={fillBtnRef} open={fillOpen} onClose={() => setFillOpen(false)}>
        <div className="bg-white border border-[#dadce0] rounded-lg shadow-lg p-2 flex flex-col gap-2" style={{ width: 200 }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-text-secondary">{t('sheet_fill_solid')}</span>
            <div className="flex items-center gap-1">
              <ColorField width={26} height={20} color={st.bg ?? '#ffffff'} onChange={hex => applyToSelection({ bg: hex, bgGradient: undefined })} />
              <button onClick={() => applyToSelection({ bg: undefined, bgGradient: undefined })} className="px-1.5 h-5 text-[10px] rounded border border-[#dadce0] hover:bg-[#f1f3f4]">{t('sheet_fill_none')}</button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-text-secondary">{t('sheet_fill_gradient')}</span>
            <GradientField width={40} height={20} value={st.bgGradient ?? DEFAULT_GRADIENT} onChange={g => applyToSelection({ bgGradient: g, bg: undefined })} />
          </div>
        </div>
      </AnchoredPopover>
    </div>
  )
  const bordersRender = (
    <div key="borders">
      <button ref={bordersBtnRef} onClick={() => setBordersOpen(o => !o)} title={t('sheet_borders')} className={`h-[52px] px-2 flex flex-col items-center justify-center gap-1 rounded hover:bg-[#e8eaed] ${bordersOpen ? 'bg-[#e8f0fe] text-primary' : ''}`}>
        <BordersIcon size={16} /><span className="text-[10px] flex items-center">{t('sheet_borders')} <ChevronDownIcon size={9} /></span>
      </button>
      <AnchoredPopover anchorRef={bordersBtnRef} open={bordersOpen} onClose={() => setBordersOpen(false)}>
        <div className="bg-white border border-[#dadce0] rounded-lg shadow-lg p-1.5" style={{ width: 168 }}>
          <div className="grid grid-cols-4 gap-0.5">
            {([['all', t('sheet_border_all'), BorderIcon.all], ['inner', t('sheet_border_inner'), BorderIcon.inner], ['outer', t('sheet_border_outer'), BorderIcon.outer], ['none', t('sheet_border_none'), BorderIcon.none], ['top', t('sheet_border_top'), BorderIcon.top], ['bottom', t('sheet_border_bottom'), BorderIcon.bottom], ['left', t('sheet_border_left'), BorderIcon.left], ['right', t('sheet_border_right'), BorderIcon.right]] as const).map(([kind, label, glyph]) => (
              <button key={kind} title={label} onClick={() => applyBorders(kind)} className="w-9 h-9 flex items-center justify-center rounded hover:bg-[#e8eaed] text-text-secondary">{glyph}</button>
            ))}
          </div>
        </div>
      </AnchoredPopover>
    </div>
  )
  const freezeRender = (
    <div key="freeze">
      <button ref={freezeBtnRef} onClick={() => setFreezeOpen(o => !o)} title={t('sheet_freeze', 'Figer')} className={`h-[52px] px-2 flex flex-col items-center justify-center gap-1 rounded hover:bg-[#e8eaed] ${(frozenRows > 0 || frozenCols > 0) ? 'bg-[#e8f0fe] text-primary' : ''}`}>
        <SnowflakeIcon size={16} /><span className="text-[10px] flex items-center">{t('sheet_freeze', 'Figer')} <ChevronDownIcon size={9} /></span>
      </button>
      <AnchoredPopover anchorRef={freezeBtnRef} open={freezeOpen} onClose={() => setFreezeOpen(false)}>
        <div className="bg-white border border-[#dadce0] rounded-lg shadow-lg py-1 text-xs" style={{ width: 230 }}>
          {([[t('sheet_freeze_none', 'Aucune ligne/colonne figée'), () => applyFreeze(0, 0)], [t('sheet_freeze_1row', 'Figer 1 ligne'), () => applyFreeze(1, frozenCols)], [t('sheet_freeze_2rows', 'Figer 2 lignes'), () => applyFreeze(2, frozenCols)], ...(selectedCell ? [[t('sheet_freeze_uptorow', 'Figer jusqu’à la ligne {{n}}').replace('{{n}}', String(selectedCell.row)), () => applyFreeze(selectedCell.row, frozenCols)] as [string, () => void]] : []), ['---', null], [t('sheet_freeze_1col', 'Figer 1 colonne'), () => applyFreeze(frozenRows, 1)], [t('sheet_freeze_2cols', 'Figer 2 colonnes'), () => applyFreeze(frozenRows, 2)], ...(selectedCell ? [[t('sheet_freeze_uptocol', 'Figer jusqu’à la colonne {{c}}').replace('{{c}}', selectedCell.col), () => applyFreeze(frozenRows, COLS.indexOf(selectedCell.col) + 1)] as [string, () => void]] : [])] as [string, (() => void) | null][]).map(([label, fn], i) =>
            label === '---' ? <div key={i} className="my-1 border-t border-[#eee]" /> : <button key={i} onClick={() => { fn?.(); setFreezeOpen(false) }} className="w-full text-left px-3 py-1.5 hover:bg-[#f1f3f4]">{label}</button>)}
        </div>
      </AnchoredPopover>
    </div>
  )
  const macrosRender =<div key="macros" className="self-center"><MacrosMenu docType="spreadsheet" docId={ssId} buildApi={makeSheetApi} /></div>

  // ── Ribbon actions (Insertion / Formules / Révision) ─────────────────────────
  // Clear only the formatting of the selection (keep values/formulas).
  const clearFormats = () => {
    const b = bounds(); if (!b) return
    const newData: SheetData = { ...sheetData }
    const wholeCols = b.r1 === 1 && b.r2 >= MAX_ROWS
    const wholeRows = b.c1 === 0 && b.c2 >= MAX_COLS - 1
    if (wholeCols && sheetData.colStyles) {
      const cs = { ...sheetData.colStyles }; for (let ci = b.c1; ci <= b.c2; ci++) delete cs[COLS[ci]]; newData.colStyles = cs
    }
    if (wholeRows && sheetData.rowStyles) {
      const rs = { ...sheetData.rowStyles }; for (let ri = b.r1; ri <= b.r2; ri++) delete rs[String(ri)]; newData.rowStyles = rs
    }
    // Only a whole-column/row selection is capped (avoid MAX_ROWS×MAX_COLS iteration);
    // a bounded manual selection is cleared in full.
    const c2 = wholeRows ? Math.min(b.c2, Math.max(usedBounds.maxCol, b.c1)) : b.c2
    const r2 = wholeCols ? Math.min(b.r2, Math.max(usedBounds.maxRow, b.r1)) : b.r2
    const cells = { ...sheetData.cells }
    for (let ci = b.c1; ci <= c2; ci++) for (let ri = b.r1; ri <= r2; ri++) {
      const k = cellKey(COLS[ci], ri); const cell = cells[k]; if (cell?.s) cells[k] = { ...cell, s: undefined }
    }
    newData.cells = cells
    commitData(newData)
  }
  // Start editing the active cell with a leading '=' (insert a function).
  const insertFunction = () => { if (selectedCell) startEditCell(selectedCell.col, selectedCell.row, '=') }
  // AutoSum: write =SUM() over the contiguous numeric run above (else to the left).
  const autoSum = () => {
    if (!selectedCell) return
    const c = COLS.indexOf(selectedCell.col), r = selectedCell.row
    const numAt = (cc: number, rr: number) => numericValue(sheetData.cells[cellKey(COLS[cc], rr)], sheetData, cellKey(COLS[cc], rr), spill) != null
    let top = r - 1; while (top >= 1 && numAt(c, top)) top--
    if (top + 1 <= r - 1) { updateCell(selectedCell.col, r, `=SUM(${selectedCell.col}${top + 1}:${selectedCell.col}${r - 1})`); return }
    let left = c - 1; while (left >= 0 && numAt(left, r)) left--
    if (left + 1 <= c - 1) updateCell(selectedCell.col, r, `=SUM(${COLS[left + 1]}${r}:${COLS[c - 1]}${r})`)
    else startEditCell(selectedCell.col, r, '=SUM(')
  }
  // Insert a picture through the core picker (embedded as a data URL, like imports).
  const insertImageFromFile = () => {
    void pickImageSrc(t('sheet_insert_image', { defaultValue: 'Insérer une image' })).then(src => {
      if (!src) return
      const col = selectedCell ? COLS.indexOf(selectedCell.col) : 0
      const row = selectedCell ? selectedCell.row : 1
      const bx = (geom.colLeft[col] - ROW_HEADER_WIDTH) / zoom, by = (geom.rowTop[row] - COL_HEADER_HEIGHT) / zoom
      const probe = new Image()
      probe.onload = () => {
        const scale = probe.naturalWidth > 240 ? 240 / probe.naturalWidth : 1
        const idx = localImagesRef.current.length
        setLocalImages(prev => {
          const next = [...prev, { fromCol: col, fromRow: row - 1, bx, by, bw: probe.naturalWidth * scale, bh: probe.naturalHeight * scale, src }]
          saveImagesMut.mutate(next); return next
        })
        setSelectedImage(idx)
      }
      void signedUrl(src).then(u => { probe.src = u }, () => { probe.src = src })
    }).catch(() => {})
  }

  // ── Insert / delete rows & columns (structural) ──────────────────────────────
  // Shift cell references in a formula when a band is inserted/deleted on an axis.
  // `at`: row axis = 1-based row; col axis = 0-based col index. delta = +n insert / -n delete.
  const shiftRefs = (f: string, axis: 'row' | 'col', at: number, delta: number): string =>
    f.replace(/(\$?)([A-Za-z]{1,3})(\$?)(\d+)/g, (_m, ad: string, col: string, ar: string, row: string) => {
      let c = colToIndex(col.toUpperCase()); let r = parseInt(row)
      if (axis === 'col') {
        if (delta < 0 && c >= at && c < at - delta) return '#REF!'
        if (c >= at) c += delta
      } else {
        if (delta < 0 && r >= at && r < at - delta) return '#REF!'
        if (r >= at) r += delta
      }
      if (c < 0 || r < 1) return '#REF!'
      return `${ad}${indexToCol(c)}${ar}${r}`
    })
  // Insert (count>0) or delete (count<0) `|count|` bands at `at` on the given axis,
  // rebuilding the cell map (shifted keys + adjusted formulas), merges and sizes.
  const structuralEdit = (axis: 'row' | 'col', at: number, count: number) => {
    if (count === 0) return
    const cells: Record<string, CellData> = {}
    for (const [key, cell] of Object.entries(sheetData.cells)) {
      const m = /^([A-Z]+)(\d+)$/.exec(key); if (!m) continue
      let c = colToIndex(m[1]); let r = parseInt(m[2])
      const pos = axis === 'col' ? c : r
      if (count < 0 && pos >= at && pos < at - count) continue // inside deleted band → drop
      if (pos >= at) { if (axis === 'col') c += count; else r += count }
      const nc: CellData = { ...cell }
      if (nc.f) nc.f = shiftRefs(nc.f, axis, at, count)
      cells[`${indexToCol(c)}${r}`] = nc
    }
    // Coordinate shift on the edited axis (null = the band/value is removed).
    const shift = (v: number, isStart: boolean): number | null => {
      if (count >= 0) return v >= at ? v + count : v
      const delEnd = at - count
      if (v < at) return v
      if (v >= delEnd) return v + count
      return isStart ? at : at - 1 // clamp a corner that fell inside the deleted band
    }
    // Shift the column/row default styles along the edited axis (keyed by letter/number).
    const nextData: SheetData = { ...sheetData, cells }
    if (axis === 'col' && sheetData.colStyles) {
      const cs: Record<string, NonNullable<CellData['s']>> = {}
      for (const [k, v] of Object.entries(sheetData.colStyles)) { const nci = count < 0 && colToIndex(k) >= at && colToIndex(k) < at - count ? null : shift(colToIndex(k), true); if (nci != null) cs[indexToCol(nci)] = v }
      nextData.colStyles = cs
    }
    if (axis === 'row' && sheetData.rowStyles) {
      const rs: Record<string, NonNullable<CellData['s']>> = {}
      for (const [k, v] of Object.entries(sheetData.rowStyles)) { const nr = count < 0 && +k >= at && +k < at - count ? null : shift(+k, true); if (nr != null) rs[String(nr)] = v }
      nextData.rowStyles = rs
    }
    commitData(nextData)
    // Merges
    const newMerges = (localMerges ?? []).map(ref => {
      const b = parseRangeAddr(ref); if (!b) return null
      let { c1, c2, r1, r2 } = b
      if (axis === 'col') { const a = shift(c1, true), z = shift(c2, false); if (a == null || z == null || a > z) return null; c1 = a; c2 = z }
      else { const a = shift(r1, true), z = shift(r2, false); if (a == null || z == null || a > z) return null; r1 = a; r2 = z }
      if (c1 === c2 && r1 === r2) return null
      return `${indexToCol(c1)}${r1}:${indexToCol(c2)}${r2}`
    }).filter((x): x is string => !!x)
    setLocalMerges(newMerges)
    // Sizes (row_heights keyed by row number; col_widths keyed by letter)
    let newWidths = localColWidths, newHeights = localRowHeights
    if (axis === 'row') {
      newHeights = {}
      for (const [k, v] of Object.entries(localRowHeights)) { const nr = shift(parseInt(k), true); if (nr != null) newHeights[String(nr)] = v }
      setLocalRowHeights(newHeights)
    } else {
      newWidths = {}
      for (const [k, v] of Object.entries(localColWidths)) { const nc = shift(colToIndex(k), true); if (nc != null) newWidths[indexToCol(nc)] = v }
      setLocalColWidths(newWidths)
    }
    saveDimensionsMut.mutate({ merges: newMerges, col_widths: newWidths, row_heights: newHeights })
  }
  const insertRowsAction = () => { const b = bounds(); if (b) structuralEdit('row', b.r1, b.r2 - b.r1 + 1) }
  const deleteRowsAction = () => { const b = bounds(); if (b) structuralEdit('row', b.r1, -(b.r2 - b.r1 + 1)) }
  const insertColsAction = () => { const b = bounds(); if (b) structuralEdit('col', b.c1, b.c2 - b.c1 + 1) }
  const deleteColsAction = () => { const b = bounds(); if (b) structuralEdit('col', b.c1, -(b.c2 - b.c1 + 1)) }

  // ── Sort the selected range by its key column ─────────────────────────────────
  const sortRange = (asc: boolean) => {
    const b = bounds(); if (!b || b.r2 <= b.r1) return
    // A whole-column sort only needs the populated rows; cap so we never sort a
    // million empty cells. A whole-row sort caps the column extent likewise.
    const r2 = Math.min(b.r2, Math.max(usedBounds.maxRow, b.r1)), c2 = Math.min(b.c2, Math.max(usedBounds.maxCol, b.c1))
    if (r2 <= b.r1) return
    const keyIdx = (selectedCell ? COLS.indexOf(selectedCell.col) : b.c1) - b.c1
    const rows: (CellData | undefined)[][] = []
    for (let r = b.r1; r <= r2; r++) {
      const rc: (CellData | undefined)[] = []
      for (let c = b.c1; c <= c2; c++) rc.push(sheetData.cells[cellKey(COLS[c], r)])
      rows.push(rc)
    }
    const keyOf = (rc: (CellData | undefined)[]) => {
      const cell = rc[keyIdx]
      const n = numericValue(cell, sheetData, undefined, spill)
      return n != null ? { n, s: '' } : { n: null as number | null, s: resolveValue(cell, sheetData, undefined, spill).toLowerCase() }
    }
    rows.sort((ra, rb) => {
      const ka = keyOf(ra), kb = keyOf(rb)
      if (ka.n != null && kb.n != null) return ka.n - kb.n
      if (ka.n != null) return -1
      if (kb.n != null) return 1
      return ka.s < kb.s ? -1 : ka.s > kb.s ? 1 : 0
    })
    if (!asc) rows.reverse()
    const cells = { ...sheetData.cells }
    for (let i = 0; i < rows.length; i++) for (let c = b.c1; c <= c2; c++) {
      const k = cellKey(COLS[c], b.r1 + i); const cell = rows[i][c - b.c1]
      if (cell) cells[k] = cell; else delete cells[k]
    }
    commitData({ ...sheetData, cells })
  }

  // ── Tri multi-colonnes (façon Excel : N niveaux, en-tête, asc/desc) ──────────
  const sortRangeMulti = (b: { c1: number; r1: number; c2: number; r2: number }, headers: boolean, levels: SortLevel[]) => {
    const c2 = Math.min(b.c2, Math.max(usedBounds.maxCol, b.c1))
    const r2 = Math.min(b.r2, Math.max(usedBounds.maxRow, b.r1))
    const startR = headers ? b.r1 + 1 : b.r1
    if (r2 <= startR || !levels.length) return
    const rows: (CellData | undefined)[][] = []
    for (let r = startR; r <= r2; r++) {
      const rc: (CellData | undefined)[] = []
      for (let c = b.c1; c <= c2; c++) rc.push(sheetData.cells[cellKey(COLS[c], r)])
      rows.push(rc)
    }
    const keyOf = (cell: CellData | undefined) => {
      const n = numericValue(cell, sheetData, undefined, spill)
      if (n != null) return { n, s: '', empty: false }
      const s = resolveValue(cell, sheetData, undefined, spill)
      return { n: null as number | null, s: s.toLowerCase(), empty: s === '' }
    }
    rows.sort((ra, rb) => {
      for (const lv of levels) {
        const ci = lv.col - b.c1
        if (ci < 0 || ci > c2 - b.c1) continue
        const ka = keyOf(ra[ci]), kb = keyOf(rb[ci])
        if (ka.empty && kb.empty) continue
        if (ka.empty) return 1   // les vides toujours en bas (comme Excel)
        if (kb.empty) return -1
        let d: number
        if (ka.n != null && kb.n != null) d = ka.n - kb.n
        else if (ka.n != null) d = -1
        else if (kb.n != null) d = 1
        else d = ka.s < kb.s ? -1 : ka.s > kb.s ? 1 : 0
        if (d !== 0) return lv.asc ? d : -d
      }
      return 0
    })
    const cells = { ...sheetData.cells }
    for (let i = 0; i < rows.length; i++) for (let c = b.c1; c <= c2; c++) {
      const k = cellKey(COLS[c], startR + i); const cell = rows[i][c - b.c1]
      if (cell) cells[k] = cell; else delete cells[k]
    }
    commitData({ ...sheetData, cells })
  }

  // Prépare et ouvre la boîte de dialogue de tri pour la sélection (ou la zone utilisée).
  const openSortDialog = () => {
    const sb = bounds(); if (!sb) return
    const single = !rangeEnd || (rangeEnd.col === selectedCell?.col && rangeEnd.row === selectedCell?.row)
    const b = single
      ? { c1: 0, r1: 1, c2: Math.max(0, usedBounds.maxCol), r2: Math.max(1, usedBounds.maxRow) }
      : { c1: sb.c1, r1: sb.r1, c2: Math.min(sb.c2, Math.max(usedBounds.maxCol, sb.c1)), r2: Math.min(sb.r2, Math.max(usedBounds.maxRow, sb.r1)) }
    if (b.r2 <= b.r1) return
    // Heuristique en-tête : 1re ligne en texte + au moins une 2e ligne numérique.
    let textHdr = false, numBelow = false
    for (let c = b.c1; c <= b.c2; c++) {
      const h = sheetData.cells[cellKey(COLS[c], b.r1)]
      if (h && h.v != null && h.v !== '' && numericValue(h, sheetData, undefined, spill) == null) textHdr = true
      if (numericValue(sheetData.cells[cellKey(COLS[c], b.r1 + 1)], sheetData, undefined, spill) != null) numBelow = true
    }
    const columns: SortColumn[] = []
    for (let c = b.c1; c <= b.c2; c++) {
      const hcell = sheetData.cells[cellKey(COLS[c], b.r1)]
      columns.push({ idx: c, letter: COLS[c], header: String(resolveValue(hcell, sheetData, undefined, spill) ?? '') })
    }
    setSortDialog({ b, columns, headers: textHdr && numBelow, label: `${COLS[b.c1]}${b.r1}:${COLS[b.c2]}${b.r2}` })
  }

  // ── Tableau croisé dynamique ─────────────────────────────────────────────────
  const insertCellsRender = (
    <div key="insertcells">
      <button ref={insertBtnRef} onClick={() => setInsertCellsOpen(o => !o)} title={t('sheet_insert', { defaultValue: 'Insérer' })} className={`h-[52px] px-2 flex flex-col items-center justify-center gap-1 rounded hover:bg-[#e8eaed] ${insertCellsOpen ? 'bg-[#e8f0fe] text-primary' : ''}`}>
        <PlusIcon size={16} /><span className="text-[10px] flex items-center">{t('sheet_insert', { defaultValue: 'Insérer' })} <ChevronDownIcon size={9} /></span>
      </button>
      <AnchoredPopover anchorRef={insertBtnRef} open={insertCellsOpen} onClose={() => setInsertCellsOpen(false)}>
        <div className="bg-white border border-[#dadce0] rounded-lg shadow-lg py-1 text-xs" style={{ width: 220 }}>
          <button onClick={() => { insertRowsAction(); setInsertCellsOpen(false) }} className="w-full text-left px-3 py-1.5 hover:bg-[#f1f3f4] flex items-center gap-2"><RowInsertBelowIcon size={14} /> {t('sheet_insert_rows', { defaultValue: 'Insérer des lignes' })}</button>
          <button onClick={() => { insertColsAction(); setInsertCellsOpen(false) }} className="w-full text-left px-3 py-1.5 hover:bg-[#f1f3f4] flex items-center gap-2"><ColumnInsertRightIcon size={14} /> {t('sheet_insert_cols', { defaultValue: 'Insérer des colonnes' })}</button>
        </div>
      </AnchoredPopover>
    </div>
  )
  const deleteCellsRender = (
    <div key="deletecells">
      <button ref={deleteBtnRef} onClick={() => setDeleteCellsOpen(o => !o)} title={t('sheet_delete', { defaultValue: 'Supprimer' })} className={`h-[52px] px-2 flex flex-col items-center justify-center gap-1 rounded hover:bg-[#e8eaed] ${deleteCellsOpen ? 'bg-[#e8f0fe] text-primary' : ''}`}>
        <DeleteIcon size={16} /><span className="text-[10px] flex items-center">{t('sheet_delete', { defaultValue: 'Supprimer' })} <ChevronDownIcon size={9} /></span>
      </button>
      <AnchoredPopover anchorRef={deleteBtnRef} open={deleteCellsOpen} onClose={() => setDeleteCellsOpen(false)}>
        <div className="bg-white border border-[#dadce0] rounded-lg shadow-lg py-1 text-xs" style={{ width: 220 }}>
          <button onClick={() => { deleteRowsAction(); setDeleteCellsOpen(false) }} className="w-full text-left px-3 py-1.5 hover:bg-[#f1f3f4] flex items-center gap-2"><RowDeleteIcon size={14} /> {t('sheet_delete_rows', { defaultValue: 'Supprimer des lignes' })}</button>
          <button onClick={() => { deleteColsAction(); setDeleteCellsOpen(false) }} className="w-full text-left px-3 py-1.5 hover:bg-[#f1f3f4] flex items-center gap-2"><ColumnDeleteIcon size={14} /> {t('sheet_delete_cols', { defaultValue: 'Supprimer des colonnes' })}</button>
        </div>
      </AnchoredPopover>
    </div>
  )

  // Insert a special character into the active cell (Insertion › Symboles › Symbole).
  const SYMBOLS = ['±', '×', '÷', '≠', '≤', '≥', '≈', '√', '∑', '∏', '∞', 'π', 'µ', 'Ω', '°', '€', '£', '¢', '©', '®', '™', '→', '←', '↑', '↓', '•', '½', '¼', '¾', '²', '³', '‰']
  const insertSymbol = (sym: string) => {
    if (!selectedCell) return
    const k = cellKey(selectedCell.col, selectedCell.row); const cell = sheetData.cells[k]
    const cur = cell?.f ?? (cell?.v != null ? String(cell.v) : '')
    updateCell(selectedCell.col, selectedCell.row, cur + sym)
    setSymbolsOpen(false)
  }
  const symbolsRender = (
    <div key="symbols">
      <button ref={symbolsBtnRef} onClick={() => setSymbolsOpen(o => !o)} title={t('sheet_symbol', { defaultValue: 'Symbole' })} className={`h-[52px] px-2 flex flex-col items-center justify-center gap-1 rounded hover:bg-[#e8eaed] ${symbolsOpen ? 'bg-[#e8f0fe] text-primary' : ''}`}>
        <span className="text-base">Ω</span><span className="text-[10px] flex items-center">{t('sheet_symbol', { defaultValue: 'Symbole' })} <ChevronDownIcon size={9} /></span>
      </button>
      <AnchoredPopover anchorRef={symbolsBtnRef} open={symbolsOpen} onClose={() => setSymbolsOpen(false)}>
        <div className="bg-white border border-[#dadce0] rounded-lg shadow-lg p-2" style={{ width: 248 }}>
          <div className="grid grid-cols-8 gap-0.5">
            {SYMBOLS.map(s => <button key={s} onClick={() => insertSymbol(s)} className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#e8eaed] text-sm">{s}</button>)}
          </div>
        </div>
      </AnchoredPopover>
    </div>
  )
  // Predefined equation gallery (Insertion › Équation), like Excel.
  const PREDEFINED_EQUATIONS: { key: string; name: string; latex: string }[] = [
    { key: 'circle', name: t('sheet_eq_circle', { defaultValue: 'Surface du cercle' }), latex: 'A = \\pi r^2' },
    { key: 'binomial', name: t('sheet_eq_binomial', { defaultValue: 'Formule du binôme' }), latex: '(x+a)^n = \\sum_{k=0}^{n} \\binom{n}{k} x^k a^{n-k}' },
    { key: 'expansion', name: t('sheet_eq_expansion', { defaultValue: 'Élévation d’une somme' }), latex: '(1+x)^n = 1 + \\frac{nx}{1!} + \\frac{n(n-1)x^2}{2!} + \\cdots' },
    { key: 'fourier', name: t('sheet_eq_fourier', { defaultValue: 'Série de Fourier' }), latex: 'f(x) = a_0 + \\sum_{n=1}^{\\infty} \\left( a_n \\cos \\frac{n\\pi x}{L} + b_n \\sin \\frac{n\\pi x}{L} \\right)' },
    { key: 'pythagore', name: t('sheet_eq_pythagore', { defaultValue: 'Théorème de Pythagore' }), latex: 'a^2 + b^2 = c^2' },
    { key: 'quadratic', name: t('sheet_eq_quadratic', { defaultValue: 'Formule quadratique' }), latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
    { key: 'taylor', name: t('sheet_eq_taylor', { defaultValue: 'Développement de Taylor' }), latex: 'e^x = 1 + \\frac{x}{1!} + \\frac{x^2}{2!} + \\frac{x^3}{3!} + \\cdots, \\quad -\\infty < x < \\infty' },
    { key: 'trig1', name: t('sheet_eq_trig1', { defaultValue: 'Identité trigonométrique 1' }), latex: '\\sin\\alpha \\pm \\sin\\beta = 2 \\sin\\tfrac{1}{2}(\\alpha \\pm \\beta) \\cos\\tfrac{1}{2}(\\alpha \\mp \\beta)' },
    { key: 'trig2', name: t('sheet_eq_trig2', { defaultValue: 'Identité trigonométrique 2' }), latex: '\\cos\\alpha + \\cos\\beta = 2 \\cos\\tfrac{1}{2}(\\alpha + \\beta) \\cos\\tfrac{1}{2}(\\alpha - \\beta)' },
  ]
  const equationRender = (
    <div key="equation">
      <button ref={equationBtnRef} onClick={() => setEquationOpen(o => !o)} title={t('sheet_equation', { defaultValue: 'Équation' })} className={`h-[52px] px-2 flex flex-col items-center justify-center gap-0.5 rounded hover:bg-[#e8eaed] ${equationOpen ? 'bg-[#e8f0fe] text-primary' : ''}`}>
        <span className="text-lg font-serif italic leading-none" style={{ color: '#1a73e8' }}>π</span>
        <span className="text-[10px] flex items-center">{t('sheet_equation', { defaultValue: 'Équation' })} <ChevronDownIcon size={9} /></span>
      </button>
      <AnchoredPopover anchorRef={equationBtnRef} open={equationOpen} onClose={() => setEquationOpen(false)}>
        <div className="bg-white border border-[#dadce0] rounded-lg shadow-xl py-1" style={{ width: 360, maxHeight: 520, overflowY: 'auto' }}>
          {PREDEFINED_EQUATIONS.map(eq => (
            <button key={eq.key} onClick={() => { insertEquation(eq.latex); setEquationOpen(false) }} className="w-full text-left hover:bg-[#e8f0fe] focus:bg-[#e8f0fe] outline-none">
              <div className="px-3 pt-2 text-[11px] font-semibold text-text-secondary bg-[#f1f3f4]">{eq.name}</div>
              <div className="px-3 py-3 flex items-center justify-center" style={{ fontSize: 15 }} dangerouslySetInnerHTML={{ __html: renderKatex(eq.latex) }} />
            </button>
          ))}
          <div className="border-t border-[#e2e4e6] mt-1 pt-1">
            <button onClick={() => { insertEquation('', true); setEquationOpen(false) }} className="w-full text-left px-3 py-2 hover:bg-[#f1f3f4] flex items-center gap-3 text-sm"><span className="text-base font-serif italic" style={{ color: '#1a73e8' }}>π</span> {t('sheet_eq_new', { defaultValue: 'Insérer une nouvelle équation' })}</button>
            <button onClick={() => { setEquationOpen(false); soon() }} className="w-full text-left px-3 py-2 hover:bg-[#f1f3f4] flex items-center gap-3 text-sm text-text-secondary"><span className="text-base">✎</span> {t('sheet_eq_handwritten', { defaultValue: 'Équation manuscrite' })}</button>
          </div>
        </div>
      </AnchoredPopover>
    </div>
  )
  // Ribbon chart gallery (Insertion › Graphiques): Calc-ordered types with
  // subtype thumbnails; clicking a thumbnail inserts directly with smart
  // defaults, the footer opens the full 4-step wizard.
  const chartsGalleryRender = (
    <div key="chartgallery">
      <button ref={chartGalleryBtnRef} onClick={() => setChartGalleryOpen(o => !o)} title={t('sheet_chart_gallery', { defaultValue: 'Graphique' })} className={`h-[52px] px-2 flex flex-col items-center justify-center gap-1 rounded hover:bg-[#e8eaed] ${chartGalleryOpen ? 'bg-[#e8f0fe] text-primary' : ''}`}>
        <ChartColumnIcon size={16} /><span className="text-[10px] flex items-center">{t('sheet_chart_gallery', { defaultValue: 'Graphique' })} <ChevronDownIcon size={9} /></span>
      </button>
      <AnchoredPopover anchorRef={chartGalleryBtnRef} open={chartGalleryOpen} onClose={() => setChartGalleryOpen(false)}>
        <div className="bg-white border border-[#dadce0] rounded-lg shadow-xl p-2" style={{ width: 296, maxHeight: 480, overflowY: 'auto' }}>
          {CHART_CATALOG.map(d => (
            <div key={d.id} className="mb-1.5">
              <div className="px-1 pb-0.5 text-[10px] uppercase tracking-wide text-text-tertiary">{t(d.labelKey, { defaultValue: d.labelDefault })}</div>
              <div className="flex flex-wrap gap-1">
                {d.subtypes.map(s => (
                  <button key={s.id} title={`${t(d.labelKey, { defaultValue: d.labelDefault })} - ${t(s.labelKey, { defaultValue: s.labelDefault })}`}
                    onClick={() => { insertChartObj(applySubtype({ type: 'bar', range: chartAutoRange() }, s)); setChartGalleryOpen(false) }}
                    className="p-1 rounded border border-transparent hover:border-primary hover:bg-[#e8f0fe]">
                    <ChartThumb typeId={d.id} subtypeId={s.id} width={56} height={38} />
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="border-t border-[#e2e4e6] mt-1 pt-1">
            <button onClick={() => { setChartGalleryOpen(false); openChartWizard() }} className="w-full text-left px-2 py-1.5 hover:bg-[#f1f3f4] flex items-center gap-2 text-xs">
              <ChartColumnIcon size={14} /> {t('sheet_chart_wizard_title', { defaultValue: 'Assistant de diagramme' })}…
            </button>
          </div>
        </div>
      </AnchoredPopover>
    </div>
  )
  // Honest placeholder for Insertion features still being built (pivot, charts, …).
  const soon = () => { void appAlert(t('sheet_coming_soon', { defaultValue: 'Fonctionnalité bientôt disponible.' })) }

  const fontGroup = { id: 'font', label: t('sheet_grp_font', { defaultValue: 'Police' }), items: [
    { id: 'fontsize', kind: 'custom' as const, render: <FontSizeField
        font={st.fontFamily ?? 'Arial'} onFontChange={(v: string) => applyToSelection({ fontFamily: v })} fonts={fontFamilies}
        size={String(st.fontSize ?? 11)} onSizeChange={(v: string) => applyToSelection({ fontSize: Number(v) })}
        sizes={SHEET_FONT_SIZES} height={28} fontWidth={130} sizeWidth={56} fontSize={11} /> },
    { id: 'bold', kind: 'toggle' as const, icon: <BoldIcon size={15} />, active: !!st.bold, onClick: () => toggleStyle('bold'), tooltip: t('sheet_bold') },
    { id: 'italic', kind: 'toggle' as const, icon: <ItalicIcon size={15} />, active: !!st.italic, onClick: () => toggleStyle('italic'), tooltip: t('sheet_italic') },
    { id: 'underline', kind: 'toggle' as const, icon: <UnderlineIcon size={15} />, active: !!st.underline, onClick: () => toggleStyle('underline'), tooltip: t('sheet_underline') },
    { id: 'strike', kind: 'toggle' as const, icon: <span className="text-sm font-bold line-through">S</span>, active: !!st.strike, onClick: () => toggleStyle('strike'), tooltip: t('sheet_strikethrough') },
    { id: 'textColor', kind: 'custom' as const, render: textColorRender },
    { id: 'fill', kind: 'custom' as const, render: fillRender },
  ] }
  const alignGroup = { id: 'align', label: t('sheet_grp_align', { defaultValue: 'Alignement' }), items: [
    { id: 'al', kind: 'toggle' as const, icon: <AlignLeftIcon size={15} />, active: st.align === 'left' || !st.align, onClick: () => setAlign('left'), tooltip: t('sheet_align_left') },
    { id: 'ac', kind: 'toggle' as const, icon: <AlignCenterIcon size={15} />, active: st.align === 'center', onClick: () => setAlign('center'), tooltip: t('sheet_align_center') },
    { id: 'ar', kind: 'toggle' as const, icon: <AlignRightIcon size={15} />, active: st.align === 'right', onClick: () => setAlign('right'), tooltip: t('sheet_align_right') },
    { id: 'wrap', kind: 'toggle' as const, icon: <WrapTextIcon size={15} />, active: !!st.wrap, onClick: () => toggleStyle('wrap'), tooltip: t('sheet_wrap_text') },
    { id: 'merge', kind: 'toggle' as const, icon: <MergeCellsIcon size={15} />, active: selectionHasMerge, onClick: toggleMerge, tooltip: t('sheet_merge_cells', { defaultValue: 'Fusionner / dissocier' }) },
  ] }
  const numberGroup = { id: 'number', label: t('sheet_grp_number', { defaultValue: 'Nombre' }), items: [
    { id: 'cur', kind: 'toggle' as const, icon: <EuroIcon size={15} />, active: st.numFmt === 'currency', onClick: () => setNumFmt('currency'), tooltip: t('sheet_format_currency') },
    { id: 'pct', kind: 'toggle' as const, icon: <PercentIcon size={15} />, active: st.numFmt === 'percent', onClick: () => setNumFmt('percent'), tooltip: t('sheet_format_percent') },
    { id: 'num', kind: 'toggle' as const, icon: <HashIcon size={15} />, active: st.numFmt === 'number', onClick: () => setNumFmt('number'), tooltip: t('sheet_number_format') },
    { id: 'decless', kind: 'button' as const, icon: <span className="text-[11px] font-mono">.0&lt;</span>, onClick: () => adjustDecimals(-1), tooltip: t('sheet_format_dec_less') },
    { id: 'decmore', kind: 'button' as const, icon: <span className="text-[11px] font-mono">.00&gt;</span>, onClick: () => adjustDecimals(1), tooltip: t('sheet_format_dec_more') },
  ] }
  const namesGroup = { id: 'names', label: t('names_grp', { defaultValue: 'Noms définis' }), items: [
    { id: 'namemgr', kind: 'button' as const, icon: <TagIcon size={15} />, label: t('names_button', { defaultValue: 'Gestionnaire' }), size: 'large' as const, onClick: () => setNameManagerOpen(true) },
  ] }
  const ribbon: RibbonTab[] = [
    {
      id: 'home', label: t('doc_tab_home', { defaultValue: 'Accueil' }),
      groups: [
        // Clipboard ALWAYS comes first on the Home tab (shared helper). Undo/Redo
        // are NOT here: they live in the tab strip action block, above the ribbon.
        clipboardGroup({
          t,
          onPaste: () => pasteSelection(),
          onCut: () => copySelection(true),
          onCopy: () => copySelection(false),
          onHistory: () => void openClipboardHistory(),
          extraItems: [
            { id: 'painter', kind: 'toggle', icon: <FormatPainterIcon size={15} />, active: painterStyle !== null, label: t('sheet_format_painter', { defaultValue: 'Reproduire la mise en forme' }), tooltip: t('sheet_format_painter', { defaultValue: 'Reproduire la mise en forme' }), onClick: () => setPainterStyle(p => p !== null ? null : { ...selectedCellStyle }) },
          ],
        }),
        // New/Duplicate (once in a « Fichier » group) - moved here; file operations
        // now live in the backstage (Fichier tab).
        { id: 'workbook', label: t('sheet_grp_workbook', { defaultValue: 'Classeur' }), items: [
          { id: 'new', kind: 'button', icon: <PlusIcon size={15} />, label: t('doc_new', { defaultValue: 'Nouveau' }), onClick: onNew },
          { id: 'dup', kind: 'button', icon: <DuplicateIcon size={15} />, label: t('doc_duplicate', { defaultValue: 'Dupliquer' }), onClick: onDuplicate },
        ] },
        fontGroup, alignGroup, numberGroup,
        { id: 'styles', label: t('sheet_grp_styles', { defaultValue: 'Styles' }), items: [
          { id: 'condfmt', kind: 'button', icon: <PaletteIcon size={18} />, label: t('sheet_cond_format', { defaultValue: 'Mise en forme conditionnelle' }), size: 'large', onClick: () => setCfDialogOpen(true) },
        ] },
        { id: 'cells', label: t('sheet_grp_cells', { defaultValue: 'Cellules' }), items: [
          { id: 'insertcells', kind: 'custom', render: insertCellsRender },
          { id: 'deletecells', kind: 'custom', render: deleteCellsRender },
          { id: 'borders', kind: 'custom', render: bordersRender },
        ] },
        { id: 'editing', label: t('sheet_grp_editing', { defaultValue: 'Édition' }), items: [
          { id: 'sum', kind: 'button', icon: <SigmaIcon size={15} />, label: t('sheet_autosum', { defaultValue: 'Somme' }), onClick: autoSum },
          { id: 'clearfmt', kind: 'button', icon: <EraserIcon size={15} />, label: t('sheet_clear_formats', { defaultValue: 'Effacer format' }), onClick: clearFormats },
          { id: 'filter', kind: 'toggle', icon: <FilterIcon size={15} />, label: t('sheet_filter', 'Filtrer'), active: filterMode || Object.keys(colFilters).length > 0, onClick: () => setFilterMode(m => !m) },
          { id: 'find', kind: 'button', icon: <FindIcon size={15} />, label: t('sheet_find_replace', { defaultValue: 'Rechercher' }), onClick: () => setFrOpen('find') },
        ] },
      ],
    },
    {
      id: 'insert', label: t('sheet_tab_insert', { defaultValue: 'Insertion' }),
      groups: [
        { id: 'tables', label: t('sheet_grp_tables', { defaultValue: 'Tableaux' }), items: [
          { id: 'pivot', kind: 'button', icon: <PivotIcon size={18} />, label: t('sheet_pivot', { defaultValue: 'Tableau croisé dynamique' }), size: 'large', onClick: openPivotDialog },
          { id: 'table', kind: 'button', icon: <Grid2Icon size={18} />, label: t('sheet_table', { defaultValue: 'Tableau' }), size: 'large', onClick: soon },
        ] },
        // « Illustrations » : groupe PARTAGÉ (shapes/) pour le bouton Formes ; le
        // tableur y ajoute ses entrées propres (Images / Icônes / SmartArt).
        shapesIllustrationGroup({
          t, current: armedShape ?? undefined, onPick: armShape as (k: ShapeKind) => void,
          leadingItems: [
            { id: 'image', kind: 'button', icon: <ImageAddIcon size={18} />, label: t('sheet_insert_image', { defaultValue: 'Images' }), size: 'large', onClick: insertImageFromFile },
          ],
          trailingItems: [
            { id: 'icons', kind: 'button', icon: <SmileIcon size={15} />, label: t('sheet_icons', { defaultValue: 'Icônes' }), onClick: soon },
            { id: 'smartart', kind: 'button', icon: <WorkflowIcon size={15} />, label: t('sheet_smartart', { defaultValue: 'SmartArt' }), onClick: soon },
          ],
        }),
        { id: 'charts', label: t('sheet_grp_charts', { defaultValue: 'Graphiques' }), items: [
          { id: 'chartwizard', kind: 'button', icon: <ChartColumnIcon size={18} />, label: t('sheet_chart_wizard_title', { defaultValue: 'Assistant de diagramme' }), size: 'large', onClick: openChartWizard },
          { id: 'chartgallery', kind: 'custom', render: chartsGalleryRender },
        ] },
        { id: 'sparkline', label: t('sheet_grp_sparkline', { defaultValue: 'Graphiques sparkline' }), items: [
          { id: 'spline', kind: 'button', icon: <PulseIcon size={15} />, label: t('sheet_spark_line', { defaultValue: 'Courbe' }), onClick: soon },
          { id: 'spcol', kind: 'button', icon: <ChartColumnIcon size={15} />, label: t('sheet_spark_col', { defaultValue: 'Histogramme' }), onClick: soon },
        ] },
        { id: 'links', label: t('sheet_grp_links', { defaultValue: 'Liens' }), items: [
          { id: 'link', kind: 'button', icon: <LinkIcon size={18} />, label: t('sheet_link', { defaultValue: 'Lien' }), size: 'large', onClick: soon },
        ] },
        { id: 'text', label: t('sheet_grp_text', { defaultValue: 'Texte' }), items: [
          { id: 'textbox', kind: 'button', icon: <FontIcon size={15} />, label: t('sheet_textbox', { defaultValue: 'Zone de texte' }), onClick: soon },
          { id: 'wordart', kind: 'button', icon: <span className="text-base font-bold italic" style={{ color: '#1a73e8' }}>A</span>, label: t('sheet_wordart', { defaultValue: 'WordArt' }), onClick: soon },
        ] },
        { id: 'symbols', label: t('sheet_grp_symbols', { defaultValue: 'Symboles' }), items: [
          { id: 'equation', kind: 'custom', render: equationRender },
          { id: 'symbol', kind: 'custom', render: symbolsRender },
        ] },
      ],
    },
    {
      id: 'layout', label: t('sheet_tab_layout', { defaultValue: 'Mise en page' }),
      groups: [
        { id: 'pagegrp', label: t('sheet_grp_page', { defaultValue: 'Page' }), items: [
          { id: 'print_l', kind: 'button', icon: <PrintIcon size={18} />, size: 'large', label: t('sheet_print', { defaultValue: 'Imprimer' }), tooltip: t('sheet_print_tip', { defaultValue: 'Aperçu et impression (Ctrl+P)' }), onClick: openPrint },
        ] },
        { id: 'sheetopt', label: t('sheet_grp_sheet_options', { defaultValue: 'Options de la feuille' }), items: [
          { id: 'gridlines_l', kind: 'toggle', icon: <Grid3Icon size={15} />, label: t('sheet_gridlines_short', { defaultValue: 'Quadrillage' }), size: 'large', active: showGridlines, onClick: toggleGridlines },
          { id: 'freeze_l', kind: 'custom', render: freezeRender },
        ] },
      ],
    },
    {
      id: 'formulas', label: t('sheet_tab_formulas', { defaultValue: 'Formules' }),
      groups: [
        { id: 'fnlib', label: t('sheet_grp_fn_lib', { defaultValue: 'Bibliothèque de fonctions' }), items: [
          { id: 'sum3', kind: 'button', icon: <SigmaIcon size={18} />, label: t('sheet_autosum', { defaultValue: 'Somme auto' }), size: 'large', onClick: autoSum },
          { id: 'fx2', kind: 'button', icon: <span className="text-xs italic font-serif">fx</span>, label: t('sheet_insert_function', { defaultValue: 'Fonction' }), size: 'large', onClick: insertFunction },
        ] },
        namesGroup,
      ],
    },
    {
      id: 'data', label: t('sheet_tab_data', { defaultValue: 'Données' }),
      groups: [
        { id: 'sortfilter', label: t('sheet_grp_sort_filter', { defaultValue: 'Trier et filtrer' }), items: [
          { id: 'sortasc', kind: 'button', icon: <SortDescendingIcon size={18} />, label: t('sheet_sort_asc', { defaultValue: 'Croissant' }), size: 'large', tooltip: t('sheet_sort_asc', { defaultValue: 'Croissant' }), onClick: () => sortRange(true) },
          { id: 'sortdesc', kind: 'button', icon: <SortAscendingIcon size={18} />, label: t('sheet_sort_desc', { defaultValue: 'Décroissant' }), size: 'large', tooltip: t('sheet_sort_desc', { defaultValue: 'Décroissant' }), onClick: () => sortRange(false) },
          { id: 'sortcustom', kind: 'button', icon: <ArrowsVerticalIcon size={15} />, label: t('sheet_sort_custom', { defaultValue: 'Tri personnalisé' }), tooltip: t('sheet_sort_custom_tip', { defaultValue: 'Trier sur une ou plusieurs colonnes…' }), onClick: openSortDialog },
          { id: 'filter2', kind: 'toggle', icon: <FilterIcon size={15} />, label: t('sheet_filter', 'Filtrer'), active: filterMode || Object.keys(colFilters).length > 0, onClick: () => setFilterMode(m => !m) },
        ] },
        { id: 'dvgrp', label: t('sheet_grp_tools', { defaultValue: 'Outils' }), items: [
          { id: 'datavalidation', kind: 'button', icon: <ListChecksIcon size={18} />, label: t('sheet_data_validation', { defaultValue: 'Validation des données' }), size: 'large', onClick: () => setDvDialogOpen(true) },
        ] },
        { id: 'outline', label: t('sheet_grp_outline', { defaultValue: 'Plan' }), items: [
          { id: 'grouprows', kind: 'button', icon: <GroupRowsIcon size={15} />, label: t('sheet_group_rows', { defaultValue: 'Grouper les lignes' }), onClick: () => groupRows() },
          { id: 'groupcols', kind: 'button', icon: <GroupColumnsIcon size={15} />, label: t('sheet_group_cols', { defaultValue: 'Grouper les colonnes' }), onClick: () => groupCols() },
          { id: 'collapse', kind: 'button', icon: <GroupCollapseIcon size={15} />, label: t('sheet_collapse_group', { defaultValue: 'Réduire le groupe' }), onClick: () => { toggleRowGroup(true); toggleColGroup(true) } },
          { id: 'expand', kind: 'button', icon: <GroupExpandIcon size={15} />, label: t('sheet_expand_group', { defaultValue: 'Développer le groupe' }), onClick: () => { toggleRowGroup(false); toggleColGroup(false) } },
        ] },
        { id: 'datatools', label: t('sheet_grp_data_tools', { defaultValue: 'Outils de données' }), items: [
          { id: 'dedup', kind: 'button', icon: <CopyRemoveIcon size={18} />, size: 'large', label: t('sheet_remove_dup', { defaultValue: 'Supprimer les doublons' }), onClick: removeDuplicates },
          { id: 'goalseek', kind: 'button', icon: <TargetIcon size={18} />, size: 'large', label: t('sheet_goal_seek', { defaultValue: 'Valeur cible' }), tooltip: t('sheet_goal_seek_tip', { defaultValue: 'Trouver la valeur d’entrée qui produit le résultat voulu' }), onClick: () => { setGsTarget(selectedCell ? selectedCell.col + selectedCell.row : ''); setGsValue(''); setGsChanging(''); setGsResult(null); setGsOpen(true) } },
          { id: 'refreshpivots', kind: 'button', icon: <RefreshIcon size={15} />, label: t('pv_refresh_all', { defaultValue: 'Actualiser tout' }), tooltip: t('pv_refresh_all_tip', { defaultValue: 'Recalculer tous les tableaux croisés dynamiques' }), onClick: refreshAllPivots },
        ] },
        namesGroup,
      ],
    },
    {
      id: 'review', label: t('sheet_tab_review', { defaultValue: 'Révision' }),
      groups: [
        { id: 'protectgrp', label: t('sheet_grp_protect', { defaultValue: 'Protéger' }), items: [
          isProtected
            ? { id: 'unprotect', kind: 'button', icon: <UnlockIcon size={18} />, size: 'large', label: t('sheet_unprotect', { defaultValue: 'Ôter la protection' }), tooltip: t('sheet_unprotect_tip', { defaultValue: 'Retirer la protection par mot de passe (mot de passe requis)' }), onClick: () => setProtectDialog('unlock') }
            : { id: 'protect', kind: 'button', icon: <LockIcon size={18} />, size: 'large', label: t('sheet_protect', { defaultValue: 'Protéger la feuille' }), tooltip: t('sheet_protect_tip', { defaultValue: 'Verrouiller la feuille par mot de passe' }), onClick: () => setProtectDialog('protect') },
        ] },
        { id: 'encryptgrp', label: t('sheet_grp_encrypt', { defaultValue: 'Chiffrement' }), items: [
          isWbEncrypted
            ? { id: 'decryptwb', kind: 'button', icon: <ShieldOffIcon size={18} />, size: 'large', label: t('sheet_decrypt_wb', { defaultValue: 'Déchiffrer le classeur' }), tooltip: t('sheet_decrypt_wb_tip', { defaultValue: 'Retirer le chiffrement par mot de passe du classeur' }), onClick: () => setEncDialog('decrypt') }
            : { id: 'encryptwb', kind: 'button', icon: <ShieldCheckIcon size={18} />, size: 'large', label: t('sheet_encrypt_wb', { defaultValue: 'Chiffrer le classeur' }), tooltip: t('sheet_encrypt_wb_tip', { defaultValue: 'Chiffrer le contenu du classeur (AES-256 façon Excel)' }), onClick: () => setEncDialog('encrypt') },
        ] },
        { id: 'changes', label: t('sheet_grp_changes', { defaultValue: 'Modifications' }), items: [
          { id: 'clearfmt2', kind: 'button', icon: <EraserIcon size={15} />, label: t('sheet_clear_formats', { defaultValue: 'Effacer format' }), onClick: clearFormats },
          { id: 'clearall', kind: 'button', icon: <EraserIcon size={15} />, label: t('sheet_clear_contents', { defaultValue: 'Effacer contenu' }), onClick: clearSelection },
        ] },
      ],
    },
    {
      id: 'view', label: t('sheet_tab_view', { defaultValue: 'Affichage' }),
      groups: [
        { id: 'show', label: t('sheet_grp_show', { defaultValue: 'Afficher' }), items: [
          { id: 'gridlines', kind: 'toggle', icon: <Grid3Icon size={15} />, label: t('sheet_gridlines_short', { defaultValue: 'Quadrillage' }), size: 'large', active: showGridlines, onClick: toggleGridlines },
          { id: 'freeze', kind: 'custom', render: freezeRender },
        ] },
        { id: 'macrosg', label: t('sheet_grp_macros', { defaultValue: 'Macros' }), items: [
          { id: 'macros', kind: 'custom', render: macrosRender },
        ] },
      ],
    },
    // ── Contextual object tabs ────────────────────────────────────────────────
    // Built by sheet-object/ribbonTabs.tsx from the MULTI-SELECTION: one tab per
    // nature while the selection is homogeneous, and a single generic « Format »
    // tab as soon as the natures differ (see that file for the rule).
    ...objectRibbonTabs({
      t,
      count: objSel.length,
      kinds: selectionKinds(objSel),
      soleKind: soleKind(objSel),
      // The group commands degrade gracefully to a single object (a one-element
      // selection reorders / rotates / deletes exactly like it used to).
      align: alignSelection,
      order: orderSelection,
      rotate: rotateSelection,
      remove: removeSelection,
      openFormat: () => { const a = activeRef(objSel); if (a) openObjFormat(a) },
      openSizeProps: () => { const a = activeRef(objSel); if (a) setObjSizeProps(a) },
      // Picture-only
      onCrop: selectedImage != null ? () => setCropMode(cropMode === selectedImage ? null : selectedImage) : undefined,
      cropping: cropMode != null && cropMode === selectedImage,
      onResetImage: selectedImage != null ? resetSelectedImage : undefined,
      // Shape-only
      onEditShapeText: selectedShape ? () => setEditingShape(selectedShape) : undefined,
      style: activeRef(objSel) ? objBinding(activeRef(objSel) as ObjRef)?.style : undefined,
      setStyle: soleKind(objSel) ? styleSelection : undefined,
      // Chart-only
      onEditChartData: selectedChart ? () => openChartWizardEdit(selectedChart, 'range') : undefined,
      onEditChartType: selectedChart ? () => openChartWizardEdit(selectedChart, 'type') : undefined,
      // Equation-only
      onEditEquation: selectedEq ? () => {
        const eq = localEquationsRef.current.find(e => e.id === selectedEq)
        if (eq) setEditingEq({ id: eq.id, latex: eq.latex })
      } : undefined,
    }),
  ]
  // Le ruban est reconstruit à chaque rendu (closures fraîches), mais on ne le REMONTE
  // que quand son contenu VISIBLE change - sinon boucle de rendu infinie avec le parent.
  const ribbonSig = JSON.stringify([st.bold, st.italic, st.underline, st.strike, st.align, st.numFmt, st.fontFamily, st.fontSize, st.wrap, st.color, st.bg, !!st.bgGradient, textColorOpen, fillOpen, bordersOpen, freezeOpen, insertCellsOpen, deleteCellsOpen, symbolsOpen, equationOpen, chartGalleryOpen, selectedShape, shapeStylePref.style.fill, shapeStylePref.style.border, frozenRows, frozenCols, filterMode, Object.keys(colFilters).length, Object.keys(definedNames).length, selectionHasMerge, showGridlines, selectedCell?.col, selectedCell?.row, rangeEnd?.col, rangeEnd?.row, sheetMetas.length, selectedImage, selectedEq, selectionSig(objSel), cropMode, canUndo, canRedo, painterStyle !== null])
  const lastRibbonSig = useRef('')
  useEffect(() => {
    if (ribbonSig !== lastRibbonSig.current) { lastRibbonSig.current = ribbonSig; onRibbonChange?.(ribbon) }
  })

  return (
    <div
      className="flex flex-col h-full bg-white select-none"
      style={{ cursor: resizeCursor }}
      onMouseMove={onGridMouseMove}
      onMouseUp={onGridMouseUp}
      // Empêche le ContextMenuProvider du core de capturer (et casser) le clic droit
      // du tableur ; la grille montre son propre menu, le reste garde le menu natif.
      onContextMenu={e => e.stopPropagation()}
    >
      {cellMenu && <MenuDropdown items={cellMenuItems} pos={{ top: cellMenu.y, left: cellMenu.x }} onClose={() => setCellMenu(null)} />}

      {/* Formula bar - Excel layout: [Name Box][grip][x ✓ fx][field][chevron],
          plus a draggable bottom edge. The field swaps to a multi-line editor
          while expanded (an <input> cannot wrap). */}
      <div className="relative flex-shrink-0">
        {/* Only the formula field grows when the bar is expanded: the Name Box, the
            grip, the action buttons and the chevron keep one row's height and stay
            aligned on the top edge - Excel's layout. */}
        <div className="flex items-start border-b border-[#e2e4e6] bg-white" style={{ height: barHeight }}>
          <div className="flex items-stretch flex-shrink-0" style={{ height: BAR_ROW_HEIGHT }}>
          <NameBox
            inputRef={nameBoxRef}
            value={nameBox}
            width={nameBoxWidth}
            entries={nameBoxEntries}
            t={t}
            onChange={setNameBox}
            onSubmit={ref => jumpToRef(ref)}
            onRevert={() => { nameBoxFocused.current = false; setNameBox(cellAddressLabel) }}
          />
          <BarGrip
            title={t('sheet_fb_grip', { defaultValue: 'Redimensionner la zone Nom' })}
            onDrag={dx => setNameBoxWidth(dragNameBox(nameBoxWidthStart.current, dx, gridRef.current?.clientWidth))}
            onDragEnd={() => { nameBoxWidthStart.current = nameBoxWidth; void savePrefs({ fbNameWidth: nameBoxWidth }) }}
          />
          <EditActions
            editing={barFocused || !!editingCell}
            t={t}
            onCancel={cancelBarEdit}
            onConfirm={confirmBarEdit}
            onFx={() => setFnBrowserOpen(true)}
          />
          </div>
          {isExpanded(barHeight) ? (
            <FormulaArea
              areaRef={formulaAreaRef}
              knownFunctions={ALL_FN_NAMES}
              names={definedNamesUpper}
              containerStyle={{ flex: 1, height: barHeight }}
              value={editingCell ? cellDraft : fbDraft}
              onChange={e => {
                const v = e.target.value
                const setter = editingCell ? setCellDraft : setFbDraft
                setter(v)
                refreshAssist(v, e.target.selectionStart ?? v.length, e.target as unknown as HTMLInputElement, setter)
              }}
              onSelect={e => {
                const el = e.currentTarget
                refreshAssist(el.value, el.selectionStart ?? el.value.length, el as unknown as HTMLInputElement, editingCell ? setCellDraft : setFbDraft)
              }}
              onFocus={() => { fbActiveRef.current = true; setBarFocused(true); lastPointSpanRef.current = null }}
              onBlur={commitBarOnBlur}
              onKeyDown={e => {
                // Multi-line: Enter validates (Excel), Alt+Enter inserts a line break.
                if (e.altKey && e.key === 'Enter') return
                barKeyDown(e as unknown as React.KeyboardEvent<HTMLInputElement>)
              }}
              placeholder={t('sheet_formula_placeholder')}
            />
          ) : (
            <FormulaInput
              inputRef={formulaBarRef}
              knownFunctions={ALL_FN_NAMES}
              names={definedNamesUpper}
              containerStyle={{ flex: 1, height: '100%' }}
              inputStyle={{ width: '100%', height: '100%', padding: '0 8px', fontSize: 14, border: 'none', outline: 'none', boxSizing: 'border-box' }}
              value={editingCell ? cellDraft : fbDraft}
              onChange={e => {
                const v = e.target.value
                const setter = editingCell ? setCellDraft : setFbDraft
                setter(v)
                refreshAssist(v, e.target.selectionStart ?? v.length, e.target, setter)
              }}
              onSelect={e => {
                const el = e.currentTarget
                refreshAssist(el.value, el.selectionStart ?? el.value.length, el, editingCell ? setCellDraft : setFbDraft)
              }}
              onFocus={() => { fbActiveRef.current = true; setBarFocused(true); lastPointSpanRef.current = null }}
              onBlur={commitBarOnBlur}
              onKeyDown={barKeyDown}
              placeholder={t('sheet_formula_placeholder')}
            />
          )}
          <div className="flex items-stretch flex-shrink-0" style={{ height: BAR_ROW_HEIGHT }}>
          <ExpandToggle
            expanded={isExpanded(barHeight)}
            t={t}
            onToggle={() => {
              const next = toggleHeight(barHeight, lastExpandedHeight.current)
              if (isExpanded(barHeight)) lastExpandedHeight.current = barHeight
              setBarHeight(next); void savePrefs({ fbHeight: next })
            }}
          />
          </div>
        </div>
        <BarResizeEdge
          title={t('sheet_fb_resize', { defaultValue: 'Redimensionner la barre de formule' })}
          onDrag={dy => setBarHeight(dragBarHeight(barHeightStart.current, dy))}
          onDragEnd={() => {
            barHeightStart.current = barHeight
            if (isExpanded(barHeight)) lastExpandedHeight.current = barHeight
            void savePrefs({ fbHeight: barHeight })
          }}
        />

        {/* Autocomplete dropdown - style Google Sheets : nom coloré par catégorie,
            l'item actif révèle sa description + syntaxe, pied d'aide clavier. */}
        {acOpen && acSuggestions.length > 0 && assistPos && (
          <div
            style={{
              position: 'fixed',
              top: assistPos.top,
              left: assistPos.left,
              width: 420,
              maxWidth: 'calc(100vw - 24px)',
              zIndex: 1000,
              background: 'white',
              border: '1px solid #dadce0',
              borderRadius: 6,
              boxShadow: '0 6px 22px rgba(0,0,0,.20)',
              overflow: 'hidden',
            }}
          >
            {/* Bouton fermer */}
            <button
              onMouseDown={e => { e.preventDefault(); setAcOpen(false) }}
              title={t('common_close')}
              style={{
                position: 'absolute', top: 6, right: 6, zIndex: 1,
                width: 22, height: 22, borderRadius: '50%', border: 'none',
                background: '#f1f3f4', color: '#5f6368', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <CloseIcon size={13} />
            </button>

            <div style={{ maxHeight: 300, overflowY: 'auto', padding: '4px 0' }}>
              {acSuggestions.map((fn, i) => {
                const active = i === acIdx
                const color = FN_CAT_COLOR[fn.cat]
                return (
                  <div
                    key={fn.name}
                    onMouseDown={e => { e.preventDefault(); applyAcSuggestion(fn) }}
                    onMouseEnter={() => setAcIdx(i)}
                    style={{
                      padding: active ? '8px 14px 10px' : '5px 14px',
                      background: active ? `${color}1f` : 'white',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: 13, color, fontFamily: 'monospace' }}>
                      {fn.name}
                    </span>
                    {active && (
                      <>
                        <div style={{ fontSize: 12, color: '#3c4043', marginTop: 3, lineHeight: 1.35 }}>
                          {fn.descKey ? t(fn.descKey) : FN_CAT_LABEL[fn.cat]}
                        </div>
                        <div style={{ fontSize: 11, color: '#80868b', marginTop: 3, fontFamily: 'monospace' }}>
                          {fn.syntax}
                        </div>
                      </>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Pied : aide clavier */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '6px 12px', borderTop: '1px solid #e8eaed',
              fontSize: 11, color: '#5f6368', background: '#fafafa',
            }}>
              <kbd style={{
                fontFamily: 'inherit', fontSize: 10, padding: '1px 6px',
                border: '1px solid #dadce0', borderRadius: 4, background: 'white', color: '#3c4043',
              }}>{t('sheet_ac_tab', 'Tabulation')}</kbd>
              <span>{t('sheet_ac_accept', 'pour accepter.')}</span>
              <span style={{ marginLeft: 4, color: '#80868b' }}>↑↓</span>
              <span>{t('sheet_ac_navigate', 'pour naviguer')}</span>
            </div>
          </div>
        )}

        {/* Helper d'argument - signature avec l'argument courant surligné + description */}
        {!acOpen && argInfo && assistPos && (() => {
          const meta = SUGGESTIONS.find(f => f.name === argInfo.name)
          if (!meta) return null
          const args = parseSyntaxArgs(meta.syntax)
          const color = FN_CAT_COLOR[meta.cat]
          let cur = argInfo.argIndex
          const lastRepeat = args.length > 0 && args[args.length - 1].repeat
          if (cur >= args.length) cur = lastRepeat ? args.length - 1 : -1
          return (
            <div
              style={{
                position: 'fixed', top: assistPos.top, left: assistPos.left,
                width: 380, maxWidth: 'calc(100vw - 24px)', zIndex: 1000,
                background: 'white', border: '1px solid #dadce0', borderRadius: 6,
                boxShadow: '0 6px 22px rgba(0,0,0,.20)', overflow: 'hidden',
              }}
            >
              <div style={{ padding: '10px 14px', borderBottom: '1px solid #f1f3f4', position: 'relative' }}>
                <button
                  onMouseDown={e => { e.preventDefault(); setArgInfo(null) }}
                  title={t('common_close')}
                  style={{
                    position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: '50%',
                    border: 'none', background: '#f1f3f4', color: '#5f6368', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                ><CloseIcon size={13} /></button>
                {/* Signature */}
                <div style={{ fontFamily: 'monospace', fontSize: 13, paddingRight: 24 }}>
                  <span style={{ fontWeight: 700, color }}>{meta.name}</span>
                  <span style={{ color: '#3c4043' }}>(</span>
                  {args.map((a, k) => {
                    const isCur = k === cur
                    const label = (a.optional ? '[' : '') + a.name + (a.optional ? ']' : '')
                    return (
                      <span key={k}>
                        {k > 0 && <span style={{ color: '#3c4043' }}>; </span>}
                        <span style={{
                          fontWeight: isCur ? 700 : 400,
                          color: isCur ? '#188038' : '#5f6368',
                          background: isCur ? '#e6f4ea' : 'transparent',
                          borderRadius: 3, padding: isCur ? '0 3px' : 0,
                        }}>{label}</span>
                        {a.repeat && k === args.length - 1 && <span style={{ color: '#80868b' }}>; …</span>}
                      </span>
                    )
                  })}
                  <span style={{ color: '#3c4043' }}>)</span>
                </div>
              </div>
              {/* À propos */}
              <div style={{ padding: '10px 14px' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#80868b', letterSpacing: '.5px', marginBottom: 3 }}>
                  {t('sheet_arg_about', 'À PROPOS')}
                </div>
                <div style={{ fontSize: 12, color: '#3c4043', lineHeight: 1.4 }}>{meta.descKey ? t(meta.descKey) : FN_CAT_LABEL[meta.cat]}</div>
                {cur >= 0 && (
                  <div style={{ marginTop: 8, fontSize: 12 }}>
                    <span style={{ fontWeight: 700, color: '#188038', fontFamily: 'monospace' }}>{args[cur].name}</span>
                    {args[cur].optional && <span style={{ color: '#80868b' }}> - {t('sheet_arg_optional', 'facultatif')}</span>}
                    {args[cur].repeat && <span style={{ color: '#80868b' }}> - {t('sheet_arg_repeatable', 'répétable')}</span>}
                  </div>
                )}
              </div>
            </div>
          )
        })()}

        {/* « Vouliez-vous dire ? » - fonction probablement mal orthographiée */}
        {!acOpen && !argInfo && dymHint && assistPos && (
          <div style={{
            position: 'fixed', top: assistPos.top, left: assistPos.left, zIndex: 1000,
            background: '#fef7e0', border: '1px solid #f9d77a', borderRadius: 6,
            boxShadow: '0 4px 16px rgba(0,0,0,.18)', padding: '8px 12px', fontSize: 12, color: '#7c5a00',
          }}>
            {t('sheet_dym', 'Vouliez-vous dire')}{' '}
            <span
              onMouseDown={e => {
                e.preventDefault()
                const el = activeInputRef.current, setter = activeSetterRef.current
                if (!el) return
                const nv = el.value.replace(new RegExp(`\\b${dymHint.typed}\\b`), dymHint.suggest)
                setter(nv); setDymHint(null)
                requestAnimationFrame(() => { el.focus(); refreshAssist(nv, el.selectionStart ?? nv.length, el, setter) })
              }}
              style={{ fontWeight: 700, fontFamily: 'monospace', cursor: 'pointer', textDecoration: 'underline' }}
            >{dymHint.suggest}</span> ?
          </div>
        )}

        {/* Aperçu du résultat en direct (façon Excel) */}
        {fxPreview != null && !acOpen && !argInfo && !dymHint && assistPos && (
          <div style={{
            position: 'fixed', top: assistPos.top, left: assistPos.left, zIndex: 1000,
            background: '#202124', color: '#e8eaed', borderRadius: 6, padding: '4px 10px',
            fontSize: 12, fontFamily: 'monospace', boxShadow: '0 4px 16px rgba(0,0,0,.25)', whiteSpace: 'nowrap',
          }}>
            = {fxPreview}
          </div>
        )}
      </div>

      {/* Grid (canvas-rendered) */}
      <div
        ref={gridRef}
        className="flex-1 overflow-auto relative"
        style={{ fontFamily: 'Arial, sans-serif', fontSize: 13, cursor: resizeCursor }}
        onScroll={e => { trackViewEnd(e.currentTarget); drawGrid(); drawSelection(); updatePresenceClip() }}
        onMouseMove={handleGridMouseMove}
        onMouseDown={handleGridMouseDown}
        onClick={handleGridClick}
        onDoubleClick={handleGridDoubleClick}
        onContextMenu={onGridContextMenu}
        onMouseLeave={() => { publishCursor(null); if (hoverEdge) setHoverEdge(null); setCommentHover(null) }}
      >
        {sheetQuery.isLoading ? (
          <div className="flex items-center justify-center h-full text-text-tertiary text-sm">{t('common_loading')}</div>
        ) : (
          // The sized spacer drives the native scrollbars; the canvas is `sticky` so
          // it stays pinned to the viewport while overlays scroll in content coords.
          // Taille = étendue DYNAMIQUE (plage utilisée + marge, croît au défilement) →
          // barre de défilement utilisable façon Excel, pas un thumb microscopique.
          <div style={{ position: 'relative', width: geom.colLeft[extentCols], height: geom.rowYof(extentRows + 1) }}>
            <canvas
              ref={canvasRef}
              style={{ position: 'sticky', top: 0, left: 0, zIndex: 1, pointerEvents: 'none' }}
            />
            {/* Selection overlay - transparent, stacked above floating objects (z > equations/
                charts) so the selection shows over them; still below the fill handle (z22). Kept
                in the viewport via a transform updated on scroll (two stacked `sticky` canvases
                would offset each other in flow). */}
            <canvas
              ref={selCanvasRef}
              style={{ position: 'absolute', top: 0, left: 0, zIndex: 20, pointerEvents: 'none' }}
            />

            {/* Inline editor - only the edited cell needs a real DOM input */}
            {editingCell && (() => {
              const c = COLS.indexOf(editingCell.col)
              if (c < 0) return null
              return (
                <CellEditor
                  col={editingCell.col}
                  row={editingCell.row}
                  left={geom.colLeft[c]}
                  top={geom.rowTop[editingCell.row]}
                  width={geom.colLeft[c + 1] - geom.colLeft[c]}
                  height={geom.rowTop[editingCell.row + 1] - geom.rowTop[editingCell.row]}
                  fontSize={(styleAt(editingCell.col, editingCell.row, sheetData.cells[cellKey(editingCell.col, editingCell.row)]?.s).fontSize ?? 13) * zoom}
                  value={cellDraft}
                  onChange={(v, el) => { setCellDraft(v); refreshAssist(v, el.selectionStart ?? v.length, el, setCellDraft) }}
                  onSelect={el => refreshAssist(el.value, el.selectionStart ?? el.value.length, el, setCellDraft)}
                  onCommit={handleEditCommit}
                  onAbort={handleEditAbort}
                  assistKeyDown={assistKeyDown}
                  formulaKey={(e, el) => formulaKeyHandler(e, el, setCellDraft)}
                  names={definedNamesUpper}
                  onArrow={moveSelection}
                  onTab={handleTab}
                />
              )
            })()}

            {/* La poignée de recopie est dessinée sur le canvas overlay (drawSelection) pour
                rester collée au remplissage/bordure animés ; son clic est géré par hit-test. */}

            {/* Objets équation (LaTeX → KaTeX) flottant au-dessus de la grille. */}
            {/* Info-bulle de commentaire (survol) */}
            {commentHover && !commentEdit && (
              <div style={{
                position: 'absolute', left: commentHover.left, top: commentHover.top, zIndex: 30, maxWidth: 260,
                background: '#fffbe6', border: '1px solid #f1c232', borderRadius: 4, padding: '6px 8px',
                fontSize: 12, color: '#3c4043', whiteSpace: 'pre-wrap', boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                pointerEvents: 'none',
              }}>
                {commentHover.text}
              </div>
            )}
            {/* Éditeur de commentaire ancré à la cellule */}
            {commentEdit && (() => {
              const cIdx = COLS.indexOf(commentEdit.col)
              const left = geom.colLeft[Math.min(cIdx + 1, MAX_COLS)] + 6
              const top = geom.rowTop[commentEdit.row]
              return (
                <div style={{
                  position: 'absolute', left, top, zIndex: 31, width: 250,
                  background: '#fffbe6', border: '1px solid #f1c232', borderRadius: 4, padding: 6,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                }}>
                  <textarea
                    autoFocus
                    value={commentEdit.text}
                    onChange={e => setCommentEdit({ ...commentEdit, text: e.target.value })}
                    onKeyDown={e => {
                      e.stopPropagation()
                      if (e.key === 'Escape') setCommentEdit(null)
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) saveCommentEdit()
                    }}
                    placeholder={t('sheet_comment_ph', { defaultValue: 'Commentaire…' })}
                    style={{ width: '100%', minHeight: 64, fontSize: 12, background: 'transparent', outline: 'none', resize: 'vertical', border: 'none', color: '#3c4043' }}
                  />
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', fontSize: 12 }}>
                    <button onClick={() => setCommentEdit(null)} style={{ color: '#5f6368', cursor: 'pointer' }}>
                      {t('common_cancel', { defaultValue: 'Annuler' })}
                    </button>
                    <button onClick={saveCommentEdit} style={{ color: '#1a73e8', fontWeight: 600, cursor: 'pointer' }}>
                      {t('common_ok', { defaultValue: 'OK' })}
                    </button>
                  </div>
                </div>
              )
            })()}
            {/* Objets flottants - clippés à la zone des cellules pour ne jamais
                déborder sur les en-têtes figés (cf. updatePresenceClip). Le conteneur
                ne capte rien : chaque objet garde ses propres événements. */}
            <div
              ref={objectClipRef}
              // zIndex REQUIRED: positioned with z-index auto the container would sit
              // at level 0, i.e. UNDER the grid canvas (z1), and the cells would paint
              // over every object. Above the canvas, below the selection overlay (z20).
              style={{ position: 'absolute', inset: 0, zIndex: 7, pointerEvents: 'none' }}
            >
            {localEquations.map(eq => {
                const left = ROW_HEADER_WIDTH + eq.bx * zoom, top = COL_HEADER_HEIGHT + eq.by * zoom
                const nat = eqNatRef.current[eq.id]
                // A resized equation is SCALED to fill its box; an untouched one keeps
                // its natural KaTeX size (which the inner node reports back below).
                const sx = eq.bw && nat && nat.w > 0 ? (eq.bw / nat.w) : 1
                const sy = eq.bh && nat && nat.h > 0 ? (eq.bh / nat.h) : 1
                return (
                  <div
                    key={eq.id}
                    // NO pointer handler of its own - like charts and shapes, every
                    // gesture goes through the grid's hit tests (eqHitTest), which is
                    // what stops a click from reaching the cell underneath.
                    title={t('sheet_equation_hint', { defaultValue: 'Double-cliquez pour modifier' })}
                    style={{
                      position: 'absolute', left, top, zIndex: 8, cursor: 'move', pointerEvents: 'auto',
                      width: eq.bw ? eq.bw * zoom : undefined,
                      height: eq.bh ? eq.bh * zoom : undefined,
                      transform: eq.rot ? `rotate(${eq.rot}deg)` : undefined,
                      transformOrigin: 'center center',
                      padding: 4, borderRadius: 4, background: 'white',
                      border: '1px solid #e2e4e6',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      // Measured UNSCALED (a CSS transform leaves offsetWidth alone),
                      // so this is the natural size the box falls back to.
                      ref={el => {
                        eqObsRef.current[eq.id]?.disconnect()
                        delete eqObsRef.current[eq.id]
                        if (!el) return
                        const measure = () => {
                          // + padding (2 × 4) + border (2 × 1) = the painted box.
                          const w = el.offsetWidth / zoom + 10, h = el.offsetHeight / zoom + 10
                          const prev = eqNatRef.current[eq.id]
                          if (prev && Math.abs(prev.w - w) <= 0.5 && Math.abs(prev.h - h) <= 0.5) return
                          eqNatRef.current[eq.id] = { w, h }
                          drawSelRef.current()   // the chrome follows the measured box
                        }
                        measure()
                        const ro = new ResizeObserver(measure)
                        ro.observe(el)
                        eqObsRef.current[eq.id] = ro
                      }}
                      style={{
                        fontSize: 18 * zoom, pointerEvents: 'none',
                        transform: sx !== 1 || sy !== 1 ? `scale(${sx}, ${sy})` : undefined,
                        transformOrigin: '0 0',
                      }}
                      dangerouslySetInnerHTML={{ __html: renderKatex(eq.latex) }}
                    />
                  </div>
                )
              })}

              {/* Objets graphique (SVG calculé depuis une plage) flottant sur la grille. */}
              {localCharts.map(chart => {
                const r = chartRect(chart)
                // No pointer handlers of its own: every event bubbles to the grid
                // container, whose hit test (chartHitTest) owns selection, drag,
                // resize, rotation and the context menu - exactly like pictures, and
                // impossible to click through. Pointer events stay ENABLED so the
                // SVG <title> tooltips of the data points keep working.
                // The selection chrome is painted on the top overlay canvas so it can
                // never end up underneath the object.
                const iw = Math.max(24, r.w - 14), ih = Math.max(24, r.h - 14)
                return (
                  <div
                    key={chart.id}
                    data-chart-id={chart.id}
                    style={{
                      position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, zIndex: 7,
                      pointerEvents: 'auto',
                      // Chart-area formatting (xlsx chartSpace spPr) - written by the
                      // object mini toolbar and the format pane; 'none' means transparent /
                      // borderless.
                      background: chart.fill === 'none' ? 'transparent' : (chart.fill ?? 'white'),
                      borderRadius: 4, padding: 6,
                      border: chart.border === 'none' ? 'none' : `${chart.borderWidth ?? 1}px solid ${chart.border ?? '#e2e4e6'}`,
                      // Chart text font (xlsx chartSpace txPr) - written by « Police… ».
                      // ChartView pins the SVG's family to var(--font-family-sans), which
                      // would SHADOW a plain inherited fontFamily; redefining the variable
                      // here is what actually reaches the axis labels and the legend.
                      ...(chart.font ? { '--font-family-sans': chart.font, fontFamily: chart.font } : {}),
                      boxShadow: '0 1px 4px rgba(0,0,0,0.1)', boxSizing: 'border-box',
                      transform: r.rot ? `rotate(${r.rot}deg)` : undefined,
                    } as React.CSSProperties}
                  >
                    <div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>{renderChart(chart, iw, ih)}</div>
                  </div>
                )
              })}

              {/* Formes (géométries SVG) flottant sur la grille. Comme les diagrammes :
                  AUCUN gestionnaire de pointeur propre - tout remonte au conteneur de la
                  grille, dont les hit-tests possèdent sélection, déplacement, poignées,
                  rotation et menu contextuel. Bande de z-index dédiée (9), au-dessus des
                  diagrammes (7) et des équations (8) : c'est exactement l'ordre dans lequel
                  les hit-tests sont enchaînés. L'ordre du tableau est l'ordre de peinture
                  (« Premier plan » / « Arrière-plan » y réordonnent la forme). */}
              {localShapes.map(s => {
                const r = shapeRect(s)
                return (
                  <div
                    key={s.id}
                    data-shape-id={s.id}
                    style={{
                      position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, zIndex: 9,
                      pointerEvents: 'auto',
                      transform: r.rot ? `rotate(${r.rot}deg)` : undefined,
                    }}
                  >
                    <ShapeView
                      kind={s.kind} width={r.w} height={r.h}
                      fill={s.fill} border={s.border} borderWidth={s.borderWidth} strokeScale={zoom}
                      text={s.text} textStyle={s.textStyle} textScale={zoom}
                      flipH={s.flipH} flipV={s.flipV} adj={s.adj}
                      // The caption is drawn exactly once: the inline editor replaces it.
                      hideText={editingShape === s.id}
                      title={s.altText || undefined}
                    />
                    {editingShape === s.id && (
                      <ShapeTextEditor
                        kind={s.kind} width={r.w} height={r.h}
                        borderWidth={s.borderWidth} strokeScale={zoom}
                        value={s.text ?? ''} textStyle={s.textStyle} textScale={zoom}
                        onCommit={text => { setEditingShape(null); persistShapePatch(s.id, { text }) }}
                      />
                    )}
                  </div>
                )
              })}

            </div>

            {/* Encadrés colorés des plages référencées par la formule en édition */}
            {refHighlights.map((h, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute', left: h.left, top: h.top, width: h.width, height: h.height,
                  border: `2px solid ${h.color}`, background: `${h.color}14`,
                  pointerEvents: 'none', zIndex: 5, boxSizing: 'border-box',
                }}
              />
            ))}

            {/* Présence collaborative (sélections + curseurs distants), clippée à la zone des
                cellules pour ne jamais déborder sur les en-têtes figés en haut/à gauche. */}
            <div ref={presenceClipRef} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 6 }}>
              {remoteSelections.map((s, i) => (
                <div
                  key={`sel${i}`}
                  className="kb-collab-indicator"
                  style={{
                    position: 'absolute', left: s.left, top: s.top, width: s.width, height: s.height,
                    border: `2px solid ${s.color}`, pointerEvents: 'none', boxSizing: 'border-box',
                  }}
                >
                  <div style={{
                    position: 'absolute', top: -15, left: -2, background: s.color, color: '#fff',
                    fontSize: 10, lineHeight: '13px', padding: '0 4px', borderRadius: 3,
                    whiteSpace: 'nowrap', fontWeight: 600,
                  }}>{s.name}</div>
                </div>
              ))}
              {/* Curseurs souris distants - repère contenu (scrolle avec la grille) */}
              <RemoteCursors awareness={awareness} selfClientId={awareness.clientID} toScreen={c => ({ left: c.x, top: c.y })} />
            </div>
          </div>
        )}
      </div>

      {/* Sheet tabs */}
      <div
        className="flex items-center border-t border-[#e2e4e6] bg-[#f8f9fa] flex-shrink-0 overflow-x-auto"
        style={{ height: 36 }}
      >
        <button
          onClick={() => createSheetMut.mutate()}
          disabled={createSheetMut.isPending}
          className="w-8 h-8 flex items-center justify-center text-text-secondary hover:bg-[#e8eaed] rounded m-1 flex-shrink-0"
          title={t('sheet_add_sheet')}
        >
          <PlusIcon size={16} />
        </button>

        <div className="flex items-end h-full overflow-x-auto">
          {sheetMetas.map(meta => (
            <div
              key={meta.id}
              className={`flex items-center h-full px-3 gap-1.5 cursor-pointer border-t-2 flex-shrink-0 group ${
                meta.id === activeSheetId
                  ? 'border-primary bg-white text-primary font-medium'
                  : 'border-transparent text-text-secondary hover:bg-[#e8eaed] hover:text-text-primary'
              }`}
              onClick={() => { setActiveSheetId(meta.id); setSelectedCell(null); setRangeEnd(null); setEditingCell(null) }}
              onDoubleClick={() => { setEditingSheetName(meta.id); setSheetNameDraft(meta.name) }}
            >
              {editingSheetName === meta.id ? (
                <input
                  autoFocus
                  value={sheetNameDraft}
                  onChange={e => setSheetNameDraft(e.target.value)}
                  onBlur={() => renameSheetMut.mutate({ sheetId: meta.id, name: sheetNameDraft })}
                  onKeyDown={e => {
                    if (e.key === 'Enter') renameSheetMut.mutate({ sheetId: meta.id, name: sheetNameDraft })
                    if (e.key === 'Escape') setEditingSheetName(null)
                    e.stopPropagation()
                  }}
                  className="text-xs outline-none border-b border-primary bg-transparent w-24"
                  onClick={e => e.stopPropagation()}
                />
              ) : (
                <span className="text-xs">{meta.name}</span>
              )}
              {sheetMetas.length > 1 && meta.id === activeSheetId && (
                <button
                  onClick={e => { e.stopPropagation(); deleteSheetMut.mutate(meta.id) }}
                  className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center rounded hover:bg-danger/10 hover:text-danger"
                  title={t('sheet_delete_sheet')}
                >
                  <DeleteIcon size={10} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── Barre de statut (réf. cellule, agrégats type Excel, feuille active) ── */}
      {(() => {
        const b = bounds()
        const multi = b && (b.c1 !== b.c2 || b.r1 !== b.r2)
        const refLabel = b
          ? (multi ? `${COLS[b.c1]}${b.r1}:${COLS[b.c2]}${b.r2}` : `${COLS[b.c1]}${b.r1}`)
          : '-'
        const agg = selAgg
        const dims = b ? `${b.r2 - b.r1 + 1}L × ${b.c2 - b.c1 + 1}C` : ''
        // Aide sur l'erreur de la cellule active (explication du code #…!).
        const activeVal = selectedCell ? String(resolveValue(sheetData.cells[cellKey(selectedCell.col, selectedCell.row)], sheetData, undefined, spill) ?? '') : ''
        const errHelp = errorHelp(activeVal)
        const sheetIdx = sheetMetas.findIndex(m => m.id === activeSheetId)
        const fmt = (n: number) => n.toLocaleString(i18n.language, { maximumFractionDigits: 2 })
        return (
          <StatusBar>
            <StatusButton title={t('sheet_status_cell', { defaultValue: 'Cellule active' })}>{refLabel}</StatusButton>
            {multi && <><StatusSep /><StatusButton title={t('sheet_status_dims', { defaultValue: 'Dimensions de la sélection' })}>{dims}</StatusButton></>}
            {errHelp && <><StatusSep /><StatusButton title={errHelp}><span style={{ color: '#d93025' }}>⚠ {activeVal}</span></StatusButton></>}
            {agg && agg.num >= 1 && (
              <>
                <StatusSep />
                <StatusButton title={t('sheet_status_avg', { defaultValue: 'Moyenne' })}>{t('sheet_status_avg', { defaultValue: 'Moyenne' })} : {fmt(agg.avg)}</StatusButton>
                <StatusButton title={t('sheet_status_count', { defaultValue: 'Nombre' })}>{t('sheet_status_count', { defaultValue: 'Nombre' })} : {agg.count}</StatusButton>
                <StatusButton title={t('sheet_status_sum', { defaultValue: 'Somme' })}>{t('sheet_status_sum', { defaultValue: 'Somme' })} : {fmt(agg.sum)}</StatusButton>
                {agg.num >= 2 && <>
                  <StatusButton title={t('sheet_status_min', { defaultValue: 'Min' })}>{t('sheet_status_min', { defaultValue: 'Min' })} : {fmt(agg.min)}</StatusButton>
                  <StatusButton title={t('sheet_status_max', { defaultValue: 'Max' })}>{t('sheet_status_max', { defaultValue: 'Max' })} : {fmt(agg.max)}</StatusButton>
                </>}
              </>
            )}
            <StatusSpacer />
            <StatusButton title={t('sheet_status_sheet', { defaultValue: 'Feuille active' })}>
              {t('sheet_status_sheet_n', { current: sheetIdx >= 0 ? sheetIdx + 1 : 1, total: sheetMetas.length, defaultValue: `Feuille ${sheetIdx >= 0 ? sheetIdx + 1 : 1} / ${sheetMetas.length}` })}
            </StatusButton>
            <StatusSep />
            <StatusZoom zoom={zoom} onZoom={setZoom} />
          </StatusBar>
        )
      })()}

      {/* Popup de filtre de colonne */}
      {filterPopup && (() => {
        const seen = new Set<string>(); const vals: string[] = []
        // Borné à la plage utilisée (les lignes vides au-delà n'apportent aucune valeur).
        for (let r = 1; r <= usedBounds.maxRow; r++) { const v = cellText(COLS[filterPopup.col], r); if (!seen.has(v)) { seen.add(v); vals.push(v) } }
        vals.sort((a, b) => a.localeCompare(b, i18n.language, { numeric: true }))
        return (
          <ColumnFilterPopup
            x={filterPopup.x} y={filterPopup.y}
            values={vals}
            initialAllowed={colFilters[filterPopup.col] ?? null}
            t={t}
            onClose={() => setFilterPopup(null)}
            onApply={(allowed) => setColFilters(prev => {
              const next = { ...prev }
              if (allowed === null) delete next[filterPopup.col]
              else next[filterPopup.col] = allowed
              return next
            })}
          />
        )
      })()}

      {nameManagerOpen && (
        <NameManagerDialog
          names={definedNames}
          selectionRef={cellAddressLabel || undefined}
          onSet={setDefinedName}
          onDelete={deleteDefinedName}
          onClose={() => setNameManagerOpen(false)}
        />
      )}

      {cfDialogOpen && (
        <ConditionalFormatDialog
          blocks={sheet?.data?.cf ?? []}
          selectionRef={selectionRefNorm()}
          onApply={persistCf}
          onClose={() => setCfDialogOpen(false)}
        />
      )}

      {dvDialogOpen && (
        <DataValidationDialog
          blocks={validations}
          selectionRef={selectionRefNorm()}
          onApply={blocks => { persistValidations(blocks); }}
          onClose={() => setDvDialogOpen(false)}
        />
      )}

      {sortDialog && (
        <SortDialog
          columns={sortDialog.columns}
          rangeLabel={sortDialog.label}
          initialHeaders={sortDialog.headers}
          onSort={(headers, levels) => sortRangeMulti(sortDialog.b, headers, levels)}
          onClose={() => setSortDialog(null)}
        />
      )}

      {protectDialog && (
        <SheetProtectDialog
          mode={protectDialog}
          onSubmit={protectDialog === 'protect' ? applyProtect : applyUnlock}
          onClose={() => setProtectDialog(null)}
        />
      )}
      {encDialog && (
        <WorkbookEncryptDialog
          mode={encDialog}
          onSubmit={encDialog === 'encrypt' ? encryptWorkbook : encDialog === 'decrypt' ? decryptWorkbook : unlockWorkbookNow}
          onClose={() => setEncDialog(null)}
        />
      )}
      {/* Gate: an encrypted workbook that hasn't been unlocked this session. */}
      {wbLocked && !encDialog && (
        <WorkbookEncryptDialog
          mode="unlock"
          onSubmit={unlockWorkbookNow}
          onClose={() => setUnlockTick(t => t + 1)}
          onCancel={() => editorNavigate("/office/spreadsheets")}
        />
      )}
      {protNotice && (
        <div style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 60 }}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#323639] text-white text-xs shadow-lg">
          <LockIcon tone="mono" size={14} />
          {t('sheet_protected_notice', { defaultValue: 'Feuille protégée. Ôtez la protection (onglet Révision) pour la modifier.' })}
        </div>
      )}

      {printOpen && (
        <PrintDialog
          buildGrid={buildPrintGrid}
          hasSelection={!!(selectedCell && rangeEnd && (rangeEnd.col !== selectedCell.col || rangeEnd.row !== selectedCell.row))}
          initial={printOpts}
          onClose={() => setPrintOpen(false)}
        />
      )}

      {pivotDialog && (
        <PivotDialog
          columns={pivotDialog.columns}
          rangeLabel={pivotDialog.label}
          defaultTarget={pivotDialog.target}
          distinct={f => distinctValues(pivotDialog.rows, f - pivotDialog.b.c1)}
          initial={pivotDialog.initial}
          onBuild={applyPivotResult}
          onClose={() => setPivotDialog(null)}
        />
      )}

      {fnBrowserOpen && (
        <FunctionBrowserDialog
          onInsert={insertFunctionFromBrowser}
          onClose={() => setFnBrowserOpen(false)}
          descriptions={DESC_BY_NAME}
          // Live result: the wizard evaluates against the ACTIVE sheet, so what it
          // shows is what the cell will hold once inserted.
          evaluate={body => {
            try {
              const v = evaluate(`=${body}`, sheetData, new Set(), spill)
              return v == null ? '' : String(formatValue(v))
            } catch { return '' }
          }}
        />
      )}

      {/* Menu déroulant d'une cellule à validation « liste » */}
      {dvDropdown && (
        <>
          <div className="fixed inset-0 z-[60]" onMouseDown={() => setDvDropdown(null)} />
          <div className="fixed z-[61] bg-white border border-[#dadce0] rounded-lg shadow-lg py-1 max-h-64 overflow-auto min-w-[120px]"
               style={{ left: dvDropdown.x, top: dvDropdown.y }} onMouseDown={e => e.stopPropagation()}>
            {dvDropdown.values.length === 0 ? (
              <div className="px-3 py-1.5 text-xs text-text-tertiary">{t('dv_no_values', { defaultValue: 'Aucune valeur' })}</div>
            ) : dvDropdown.values.map((v, i) => (
              <button key={i} className="w-full text-left px-3 py-1.5 text-sm hover:bg-[#f1f3f4]"
                onClick={() => { updateCell(dvDropdown.col, dvDropdown.row, v); setDvDropdown(null) }}>
                {v}
              </button>
            ))}
          </div>
        </>
      )}

      {/* ── Objets flottants : menu contextuel façon Excel, en DEUX BLOCS ──────────
          Bloc 1 = la mini-barre flottante (carte séparée, au-dessus du clic) ;
          bloc 2 = le menu, dont le PREMIER item est la rangée de boutons-icônes.
          Les deux blocs partagent l'état `objMenu` : fermer l'un ferme l'autre. */}
      {/* Bloc 2 - le menu (sa fermeture ne touche PAS la mini-barre). */}
      {objMenu && (() => {
        // Several objects selected → the GROUP menu (only what applies to them
        // all); the per-kind menus stay for a single object.
        const ga = objSel.length > 1 && inSelection(objSel, objMenu.ref) ? groupArgs() : null
        if (ga) return <MenuDropdown items={withJointClose(buildGroupMenu(ga))} pos={{ top: objMenu.y, left: objMenu.x }} onClose={() => setObjMenu(null)} />
        const a = objActionsFor(objMenu.ref)
        if (!a) return null
        const items = objMenu.ref.kind === 'chart' ? chartObjMenu(a)
          : objMenu.ref.kind === 'image' ? imageObjMenu(a)
          : shapeObjMenu(a)
        if (!items.length) return null
        return <MenuDropdown items={withJointClose(items)} pos={{ top: objMenu.y, left: objMenu.x }} onClose={() => setObjMenu(null)} />
      })()}
      {/* Bloc 1 - la mini-barre. Rendue APRÈS le menu : elle se place dans un layout
          effect et doit connaître la position finale du menu pour l'esquiver. */}
      {objMini && (() => {
        const ga = objSel.length > 1 && inSelection(objSel, objMini.ref) ? groupArgs() : null
        if (ga) {
          const gc = groupMiniControls(ga)
          return gc.length ? <MiniToolbar controls={gc} x={objMini.x} y={objMini.y} onClose={() => setObjMini(null)} t={t} /> : null
        }
        const a = objActionsFor(objMini.ref)
        if (!a) return null
        const controls = objMini.ref.kind === 'chart' ? chartObjMini(a)
          : objMini.ref.kind === 'image' ? imageObjMini(a)
          : shapeObjMini(a)
        if (!controls.length) return null
        return <MiniToolbar controls={controls} x={objMini.x} y={objMini.y} onClose={() => setObjMini(null)} t={t} />
      })()}

      {/* ── Dialogs shared by the three object kinds ──────────────────────────────
          Controlled components: they take a value, hand the next one back, and never
          close themselves - the host unmounts them. One instance per object (the React
          key carries the ref), otherwise one object's draft would serve the next. */}
      {objAltText && (() => {
        const b = objBinding(objAltText); if (!b) return null
        return (
          <AltTextDialog
            key={`alt-${objAltText.kind}-${objAltText.id}`}
            value={{ text: b.altText, decorative: false }}
            title={objLabel(objAltText)}
            t={t}
            // The model has a single `altText` string, no decorative flag: « décoratif »
            // is stored as an EMPTY description, which is precisely what a screen reader
            // is meant to skip (see AltTextDialog's header note).
            onSubmit={v => { applyObjPatch(objAltText, { altText: v.decorative ? '' : v.text }); setObjAltText(null) }}
            onCancel={() => setObjAltText(null)}
          />
        )
      })()}
      {objSizeProps && (() => {
        const b = objBinding(objSizeProps); if (!b) return null
        const idx = refIndex(objSizeProps)
        // « Rétablir la taille d'origine » only exists where there IS an intrinsic size:
        // a picture's bitmap. A chart has none, so the button is simply not offered.
        const resetSize = objSizeProps.kind === 'image'
          ? () => resetImageNaturalSize(idx) ?? undefined
          : undefined
        return (
          <SizePropsDialog
            key={`size-${objSizeProps.kind}-${objSizeProps.id}`}
            value={{ bx: b.bx, by: b.by, bw: b.bw, bh: b.bh, rot: b.rot }}
            title={objLabel(objSizeProps)}
            t={t}
            onResetSize={resetSize}
            onSubmit={v => { applyObjPatch(objSizeProps, v); setObjSizeProps(null) }}
            onCancel={() => setObjSizeProps(null)}
          />
        )
      })()}
      {objFormat && (() => {
        const b = objBinding(objFormat); if (!b) return null
        // Sections per type: a chart has a fill and a text font, a picture has neither
        // (its pixels ARE its fill) - hence outline only. A shape has a fill but NO font
        // family in the model (`SheetShapeTextStyle` carries bold/italic/size/colour/
        // align only), so its Texte section is left out rather than offered dead.
        const isImage = objFormat.kind === 'image'
        const isChart = objFormat.kind === 'chart'
        return (
          <FormatObjectDialog
            key={`fmt-${objFormat.kind}-${objFormat.id}`}
            value={{
              fill: b.style.fill,
              // An unset outline means DIFFERENT things per type: a chart still draws its
              // default grey frame, a picture draws none. Spelling the picture's out as
              // 'none' is what makes the pane open on the right radio.
              border: isImage ? (b.style.border ?? 'none') : b.style.border,
              borderWidth: b.style.borderWidth,
              font: isChart ? localChartsRef.current.find(c => c.id === objFormat.id)?.font : undefined,
            }}
            showFill={!isImage}
            fonts={isChart ? fontFamilies : undefined}
            initialTab={objFormatTab}
            title={isImage
              ? t('sheet_obj_img_format', { defaultValue: 'Format de l’objet…' })
              : isChart
                ? t('sheet_obj_chart_format', { defaultValue: 'Format de la zone de graphique…' })
                : t('sheet_obj_shape_format', { defaultValue: 'Format de la forme…' })}
            t={t}
            onSubmit={v => {
              // ONE write per object. `font` is not part of `ObjPatch` (only a chart models
              // one), but chaining `applyObjPatch` and `persistChartPatch` would LOSE the
              // fill: both start from `localChartsRef`, which only catches up on the next
              // render, so the second call would rebuild the list from the pre-dialog one.
              if (isChart) {
                persistChartPatch(objFormat.id, { fill: v.fill, border: v.border, borderWidth: v.borderWidth, font: v.font })
              } else {
                applyObjPatch(objFormat, { fill: v.fill, border: v.border, borderWidth: v.borderWidth })
              }
              setObjFormat(null)
            }}
            onCancel={() => setObjFormat(null)}
          />
        )
      })()}
      {objLink && (() => {
        const b = objBinding(objLink); if (!b) return null
        return (
          <ObjectLinkDialog
            key={`link-${objLink.kind}-${objLink.id}`}
            value={{ link: b.link }}
            title={objLabel(objLink)}
            t={t}
            onSubmit={v => { applyObjPatch(objLink, { link: v.link }); setObjLink(null) }}
            onCancel={() => setObjLink(null)}
          />
        )
      })()}
      {shapeRename && (
        <NameDialog
          value={shapeRename.name}
          title={t('sheet_shape_rename_title', { defaultValue: 'Renommer l’objet' })}
          label={t('sheet_shape_name', { defaultValue: 'Nom' })}
          t={t}
          onCancel={() => setShapeRename(null)}
          onSubmit={name => {
            persistShapes(localShapesRef.current.map(x => x.id === shapeRename.id ? { ...x, name: name.trim() || undefined } : x))
            setShapeRename(null)
          }}
        />
      )}
      {objSaveTemplate && (
        <NameDialog
          key={`tpl-${objSaveTemplate.ref.id}`}
          value={objSaveTemplate.name}
          title={t('sheet_obj_chart_save_template', { defaultValue: 'Enregistrer comme modèle…' })}
          help={t('sheet_obj_chart_template_help', { defaultValue: 'Seule la MISE EN FORME est enregistrée (type, palette, éléments, police) - jamais les données.' })}
          t={t}
          onSubmit={name => {
            const chart = localChartsRef.current.find(c => c.id === objSaveTemplate.ref.id)
            if (chart) void chartTemplates.save(name, chart)
            setObjSaveTemplate(null)
          }}
          onCancel={() => setObjSaveTemplate(null)}
        />
      )}
      {objMove && (
        <MoveObjectDialog
          key={`move-${objMove.kind}-${objMove.id}`}
          sheets={sheetMetas.map(m => ({ id: m.id, name: m.name }))}
          currentSheetId={activeSheetId}
          title={objLabel(objMove)}
          busy={moveChartMut.isPending}
          t={t}
          onSubmit={target => moveChartMut.mutate({ id: objMove.id, targetSheetId: target })}
          onCancel={() => setObjMove(null)}
        />
      )}
      {/* Confirmation de « Définir comme style de forme par défaut » (dialogue à un
          seul bouton - jamais un alert() navigateur). */}
      {shapeStyleSaved && (
        <ConfirmDialog
          title={t('sheet_obj_shape_default_style', { defaultValue: 'Définir comme style de forme par défaut' })}
          message={t('sheet_obj_default_style_saved', { defaultValue: 'Style de forme par défaut enregistré.' })}
          confirmLabel={t('common_ok', { defaultValue: 'OK' })}
          hideCancel
          onConfirm={() => setShapeStyleSaved(false)}
          onCancel={() => setShapeStyleSaved(false)}
        />
      )}
      {/* Notice raised by an object menu (« Depuis le presse-papiers » on an empty
          clipboard…) - one button, never a browser alert(). */}
      {objNotice && (
        <ConfirmDialog
          title={t('sheet_obj_img_change', { defaultValue: 'Changer d’image' })}
          message={objNotice}
          confirmLabel={t('common_ok', { defaultValue: 'OK' })}
          hideCancel
          onConfirm={() => setObjNotice(null)}
          onCancel={() => setObjNotice(null)}
        />
      )}

      {/* Menu contextuel d'une équation */}
      {eqMenu && <MenuDropdown items={[
        { type: 'action', label: t('sheet_eq_edit', { defaultValue: 'Modifier l’équation' }), onClick: () => { const e = localEquationsRef.current.find(x => x.id === eqMenu.id); if (e) setEditingEq({ id: e.id, latex: e.latex }) } },
        { type: 'separator' },
        { type: 'action', label: t('sheet_eq_delete', { defaultValue: 'Supprimer l’équation' }), danger: true, shortcut: 'Suppr', onClick: () => deleteEquation(eqMenu.id) },
      ]} pos={{ top: eqMenu.y, left: eqMenu.x }} onClose={() => setEqMenu(null)} />}

      {/* Éditeur d'équation (LaTeX + aperçu KaTeX) */}
      {editingEq && (
        <FloatingWindow title={<span className="flex items-center gap-2"><span className="font-serif italic">∑</span> {t('sheet_equation', { defaultValue: 'Équation' })}</span>} onClose={() => setEditingEq(null)} defaultWidth={560} backdrop>
          <div className="p-4 space-y-3">
            <div className="border border-border rounded p-4 min-h-[64px] flex items-center justify-center bg-[#fafafa] overflow-auto" dangerouslySetInnerHTML={{ __html: renderKatex(editingEq.latex) }} />
            <LatexEditor value={editingEq.latex} onChange={v => setEditingEq(e => e ? { ...e, latex: v } : e)} />
            <div className="flex justify-end gap-2">
              <Button className={DLG_BTN} onClick={() => { persistEquations(localEquationsRef.current.map(x => x.id === editingEq.id ? { ...x, latex: editingEq.latex } : x)); setEditingEq(null) }}>{t('common_validate', { defaultValue: 'Valider' })}</Button>
              <Button className={DLG_BTN} variant="ghost" onClick={() => setEditingEq(null)}>{t('common_cancel', { defaultValue: 'Annuler' })}</Button>
            </div>
          </div>
        </FloatingWindow>
      )}

      {/* Rechercher & Remplacer */}
      {/* Valeur cible */}
      {gsOpen && (
        <FloatingWindow title={t('sheet_goal_seek', { defaultValue: 'Valeur cible' })} onClose={() => { setGsOpen(false); setGsResult(null) }} defaultWidth={360}>
          <div className="p-4 space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <label className="w-36 text-text-secondary">{t('sheet_gs_target', { defaultValue: 'Cellule à définir' })}</label>
              <input autoFocus value={gsTarget} onChange={e => setGsTarget(e.target.value)} onKeyDown={e => e.stopPropagation()} placeholder="B5" className="flex-1 h-8 px-2 border border-[#dadce0] rounded outline-none focus:border-primary font-mono" />
            </div>
            <div className="flex items-center gap-2">
              <label className="w-36 text-text-secondary">{t('sheet_gs_value', { defaultValue: 'Valeur à atteindre' })}</label>
              <input value={gsValue} onChange={e => setGsValue(e.target.value)} onKeyDown={e => e.stopPropagation()} placeholder="100" className="flex-1 h-8 px-2 border border-[#dadce0] rounded outline-none focus:border-primary" />
            </div>
            <div className="flex items-center gap-2">
              <label className="w-36 text-text-secondary">{t('sheet_gs_changing', { defaultValue: 'Cellule à modifier' })}</label>
              <input value={gsChanging} onChange={e => setGsChanging(e.target.value)} onKeyDown={e => e.stopPropagation()} placeholder="A1" className="flex-1 h-8 px-2 border border-[#dadce0] rounded outline-none focus:border-primary font-mono" />
            </div>
            {gsResult && (
              <div className={`px-3 py-2 rounded text-xs ${gsResult.ok ? 'bg-[#e6f4ea] text-[#1e8e3e]' : 'bg-[#fce8e6] text-[#d93025]'}`}>
                {gsResult.ok
                  ? t('sheet_gs_found', { defaultValue: 'Solution trouvée : {{x}} (résultat : {{y}})', x: Number(gsResult.x.toPrecision(10)), y: Number(gsResult.achieved.toPrecision(8)) })
                  : t('sheet_gs_not_found', { defaultValue: 'Pas de solution trouvée. Vérifiez que la cellule à définir contient une formule dépendant de la cellule à modifier.' })}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => { setGsOpen(false); setGsResult(null) }} className="h-8 px-3 rounded border border-[#dadce0] text-text-secondary hover:bg-surface-1">{t('common_cancel', { defaultValue: 'Annuler' })}</button>
              {gsResult?.ok
                ? <button onClick={applyGoalSeek} className="h-8 px-3 rounded bg-primary text-white hover:opacity-90">{t('sheet_gs_apply', { defaultValue: 'Appliquer' })}</button>
                : <button onClick={runGoalSeek} className="h-8 px-3 rounded bg-primary text-white hover:opacity-90">{t('sheet_gs_solve', { defaultValue: 'Rechercher' })}</button>}
            </div>
          </div>
        </FloatingWindow>
      )}

      {frOpen && (
        <FloatingWindow title={frOpen === 'replace' ? t('sheet_fr_replace_title', { defaultValue: 'Rechercher et remplacer' }) : t('sheet_fr_find_title', { defaultValue: 'Rechercher' })} onClose={() => setFrOpen(false)} defaultWidth={420}>
          <div className="p-4 space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <label className="w-20 text-text-secondary">{t('sheet_fr_find', { defaultValue: 'Rechercher' })}</label>
              <input autoFocus value={frFind} onChange={e => setFrFind(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') frFindNext(); e.stopPropagation() }} className="flex-1 h-8 px-2 border border-[#dadce0] rounded outline-none focus:border-primary" />
            </div>
            {frOpen === 'replace' && (
              <div className="flex items-center gap-2">
                <label className="w-20 text-text-secondary">{t('sheet_fr_with', { defaultValue: 'Remplacer par' })}</label>
                <input value={frReplace} onChange={e => setFrReplace(e.target.value)} onKeyDown={e => e.stopPropagation()} className="flex-1 h-8 px-2 border border-[#dadce0] rounded outline-none focus:border-primary" />
              </div>
            )}
            <label className="flex items-center gap-2 text-text-secondary"><Checkbox checked={frCase} onChange={setFrCase} /> {t('sheet_fr_case', { defaultValue: 'Respecter la casse' })}</label>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => frFindNext(true)}>{t('sheet_fr_prev', { defaultValue: 'Précédent' })}</Button>
              <Button variant="ghost" onClick={() => frFindNext()}>{t('sheet_fr_next', { defaultValue: 'Suivant' })}</Button>
              {frOpen === 'replace' && <Button variant="ghost" onClick={frReplaceOne}>{t('sheet_fr_replace_one', { defaultValue: 'Remplacer' })}</Button>}
              {frOpen === 'replace' && <Button onClick={frReplaceAll}>{t('sheet_fr_replace_all', { defaultValue: 'Tout remplacer' })}</Button>}
            </div>
          </div>
        </FloatingWindow>
      )}

      {/* Assistant de diagramme (création / modification, façon Calc 4 étapes) */}
      {chartWizard && (
        <ChartWizard
          initial={chartWizard.chart}
          getCell={cellRefVal}
          initialStep={chartWizard.step}
          onConfirm={chart => {
            if (chartWizard.editId) {
              persistCharts(localChartsRef.current.map(c => c.id === chartWizard.editId ? { ...c, ...chart } : c))
            } else {
              insertChartObj(chart)
            }
            setChartWizard(null)
          }}
          onCancel={() => setChartWizard(null)}
        />
      )}
    </div>
  )
}

// ── Tabs ──────────────────────────────────────────────────────────────────────


const SPREADSHEET_MIME = 'application/vnd.oasis.opendocument.spreadsheet'


// ── SpreadsheetApp (list + editor) ────────────────────────────────────────────

export default function SpreadsheetApp({ recent, starred, trashed }: {
  recent?: boolean; starred?: boolean; trashed?: boolean
} = {}) {
  const { t, i18n } = useTranslation('office')
  const { id } = useParams<{ id?: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [isOpeningFile, setIsOpeningFile] = useState(false)
  const { showOpenError, openErrorDialog } = useOpenError(t)

  const { data: recentData } = useQuery({
    queryKey: ['spreadsheets', { recent: true }],
    queryFn:  () => spreadsheetsApi.list({ recent: true, limit: 20 }),
    staleTime: 30_000,
    enabled:  !recent && !starred && !trashed,
  })

  const listParams = { recent, starred, trashed }

  const listQuery = useQuery({
    queryKey: ['spreadsheets', listParams],
    queryFn:  () => spreadsheetsApi.list(listParams),
    staleTime: 30_000,
  })

  const ssQuery = useQuery({
    queryKey: ['spreadsheet', id],
    queryFn:  () => spreadsheetsApi.get(id!),
    enabled:  !!id,
    staleTime: 30_000,
  })

  // Spreadsheet replaced from outside its collaboration room (desktop apps,
  // Android…): drop the cached cells and remount the editor on fresh content.
  const [editorMount, setEditorMount] = useState(0)
  const { onReplaced: onSsReplaced, notice: ssReplacedNotice, dismiss: dismissSsReplaced } = useCollabReload(() => {
    qc.removeQueries({ queryKey: ['spreadsheet-sheet', id] })
    qc.removeQueries({ queryKey: ['spreadsheet-allsheets', id] })
    setEditorMount(m => m + 1)
  })

  const [title, setTitle] = useState('')
  const [isSaving, setIsSaving] = useState(false)   // statut d'enregistrement pour la topbar
  // Holds the editor's immediate-save function, surfaced from the child for the shared « Save » button.
  const flushRef = useRef<() => void>(() => {})
  const printRef = useRef<() => void>(() => { window.print() })
  const undoRedoRef = useRef<{ undo: () => void; redo: () => void }>({ undo: () => {}, redo: () => {} })
  const [presence, setPresence] = useState<PresenceUser[]>([])  // avatars de présence (topbar)
  const [shareOpen, setShareOpen] = useState(false)
  const [sheetMetas, setSheetMetas] = useState<SheetMeta[]>([])
  // Ruban construit par l'éditeur (où vivent les actions) et remonté ici pour OfficeShell.
  const [editorRibbon, setEditorRibbon] = useState<RibbonTab[]>([])

  useEffect(() => {
    if (ssQuery.data) {
      setTitle(ssQuery.data.spreadsheet.title)
      setSheetMetas(ssQuery.data.sheets)
    }
  }, [ssQuery.data])

  const createMut = useMutation({
    mutationFn: () => spreadsheetsApi.create({ title: t('common_untitled') }),
    onSuccess: (ss) => {
      qc.invalidateQueries({ queryKey: ['spreadsheets'] })
      navigate(`/office/spreadsheets/${ss.id}`)
    },
  })

  const listTrashMut = useMutation({
    mutationFn: (id: string) => spreadsheetsApi.trash(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['spreadsheets'] }),
  })

  const listRestoreMut = useMutation({
    mutationFn: (id: string) => spreadsheetsApi.restore(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['spreadsheets'] }),
  })

  const listDeleteMut = useMutation({
    mutationFn: (id: string) => spreadsheetsApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['spreadsheets'] }),
  })

  const listStarMut = useMutation({
    mutationFn: ({ id, val }: { id: string; val: boolean }) => spreadsheetsApi.update(id, { is_starred: val }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['spreadsheets'] }),
  })

  const duplicateMut = useMutation({
    mutationFn: (id: string) => spreadsheetsApi.duplicate(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['spreadsheets'] }),
  })

  const updateTitleMut = useMutation({
    mutationFn: (t: string) => spreadsheetsApi.update(id!, { title: t }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['spreadsheets'] }),
  })

  const starMut = useMutation({
    mutationFn: (starred: boolean) => spreadsheetsApi.update(id!, { is_starred: starred }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['spreadsheet', id] })
      qc.invalidateQueries({ queryKey: ['spreadsheets'] })
    },
  })

  const trashMut = useMutation({
    mutationFn: () => spreadsheetsApi.trash(id!),
    onSuccess: () => { navigate('/office/spreadsheets'); qc.invalidateQueries({ queryKey: ['spreadsheets'] }) },
  })

  // ── handleOpenFile (for ModuleFileBrowser) ────────────────────────────────────
  const handleOpenFile = (file: FileItem): boolean => {
    const meta = file.metadata as Record<string, unknown> | undefined
    const ssId = meta?.office_spreadsheet_id as string | undefined
    if (file.mime_type !== SPREADSHEET_MIME && !ssId) return false
    if (isOpeningFile) return true
    setIsOpeningFile(true)
    // Resolve through the file→entity link (authoritative); the metadata id is a
    // fallback only, as it can name an entity that no longer exists.
    spreadsheetsApi.openByFile(file.id)
      .then(ss => navigate(`/office/spreadsheets/${ss.id}`))
      .catch(err => { if (ssId) navigate(`/office/spreadsheets/${ssId}`); else showOpenError(err) })
      .finally(() => setIsOpeningFile(false))
    return true
  }

  // Start content (Récents + Parcourir) - réutilisé par la page d'accueil ET le
  // backstage « Fichier » de l'éditeur ouvert.
  const sheetIcon = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1e8e3e" strokeWidth="1.5">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="3" y1="8" x2="21" y2="8" /><line x1="3" y1="13" x2="21" y2="13" />
      <line x1="3" y1="18" x2="21" y2="18" /><line x1="8" y1="3" x2="8" y2="21" /><line x1="14" y1="3" x2="14" y2="21" />
    </svg>
  )
  const renderStartContent = () => {
    const recentItems: StartPageRecentItem[] = (recentData?.spreadsheets ?? []).map(ss => ({
      id:       ss.id,
      name:     ss.title || t('common_untitled'),
      subtitle: formatDate(new Date(ss.updated_at), { day: 'numeric', month: 'short' }),
      icon:     sheetIcon,
      onClick:  () => navigate(`/office/spreadsheets/${ss.id}`),
      actions: [
        { id: 'open',  label: t('sheet_open_in_editor'), icon: <OpenExternalIcon size={15} />, onClick: () => navigate(`/office/spreadsheets/${ss.id}`) },
        { id: 'dup',   label: t('common_duplicate', { defaultValue: 'Dupliquer' }),         icon: <DuplicateIcon size={15} />,         onClick: () => duplicateMut.mutate(ss.id) },
        { id: 'trash', label: t('common_move_to_trash', { defaultValue: 'Mettre à la corbeille' }), icon: <DeleteIcon size={15} />, danger: true, onClick: () => { spreadsheetsApi.trash(ss.id).then(() => qc.invalidateQueries({ queryKey: ['spreadsheets'] })) } },
      ],
    }))
    const tabs: StartPageTab[] = [{
      id: 'browse', label: t('sheet_tab_browse'),
      content: (
        <ModuleFileBrowser
          folderPathPrefix="Office/Spreadsheets"
          title={t('sheet_list_all')}
          onOpenFile={handleOpenFile}
          fileTypeModuleId="office-spreadsheets"
          toolbarContent={
            <Button size="sm" icon={<PlusIcon size={15} />} onClick={() => createMut.mutate()} loading={createMut.isPending}>
              {t('sheet_new')}
            </Button>
          }
          fileContextActions={[
            {
              id:      'open-editor',
              label:   t('sheet_open_in_editor'),
              icon:    OpenExternalIcon,
              visible: (f) =>
                !!(f.metadata as Record<string, unknown>)?.office_spreadsheet_id ||
                f.mime_type === SPREADSHEET_MIME,
              onClick: handleOpenFile,
            },
          ]}
          emptyState={
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-text-tertiary mb-4 opacity-30">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <line x1="3" y1="8" x2="21" y2="8" /><line x1="3" y1="13" x2="21" y2="13" />
                <line x1="3" y1="18" x2="21" y2="18" /><line x1="8" y1="3" x2="8" y2="21" /><line x1="14" y1="3" x2="14" y2="21" />
              </svg>
              <p className="text-text-secondary font-medium mb-1">{t('sheet_empty')}</p>
              <button onClick={() => createMut.mutate()} className="text-sm text-primary hover:underline mt-2">
                {t('sheet_create_first')}
              </button>
            </div>
          }
        />
      ),
    }]
    return (
      <StartPage
        recentTitle={t('sheet_tab_recent')}
        recentItems={recentItems}
        recentEmpty={
          <div className="flex flex-col items-center gap-2 px-2 text-center">
            <p className="text-text-tertiary text-xs">{t('sheet_no_recent')}</p>
          </div>
        }
        tabs={tabs}
        defaultTab="browse"
      />
    )
  }

  // Export serveur (XLSX/ODS) : téléchargement authentifié via axios, comme les
  // documents (DocumentEditorPage.handleExportServer). Indisponible hors-ligne.
  const handleExportServer = useCallback(async (fmt: 'xlsx' | 'ods') => {
    if (!id) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) return
    try {
      const r = await api.get(`/office/spreadsheets/${id}/export/${fmt}`, { responseType: 'blob' })
      downloadBlob(r.data as Blob, `${title || 'classeur'}.${fmt}`)
    } catch (e) { console.error('export', fmt, e) }
  }, [id, title])

  // Onglet « Fichier » (backstage façon Office) - TOUJOURS en 1ʳᵉ position du ruban de
  // l'éditeur ; il ne disparaît jamais en changeant d'onglet.
  const { fileTab, activeTabId, onTabChange } = useFileTab({
    theme: THEME_SPREADSHEET,
    labels: backstageLabels(t),
    startContent: renderStartContent(),
    defaultTab: 'home',
    openKey: id,
    doc: {
      info: (
        <BackstageInfo
          title={title}
          onTitleChange={setTitle}
          onTitleCommit={() => updateTitleMut.mutate(title)}
          extension=".kbook"
          subtitle={t('spreadsheet_title', { defaultValue: 'Tableur' })}
          general={[
            [t('office_bs_info_type', { defaultValue: 'Type' }), t('spreadsheet_title', { defaultValue: 'Tableur' })],
            ...(ssQuery.data?.spreadsheet.updated_at
              ? [[t('office_bs_info_modified', { defaultValue: 'Modifié le' }), formatDate(new Date(ssQuery.data.spreadsheet.updated_at), 'date')] as [string, string]]
              : []),
          ]}
          stats={[
            [t('sheet_tab_browse', { defaultValue: 'Feuilles' }), sheetMetas.length],
          ]}
        />
      ),
      exports: [
        {
          icon: <FileSpreadsheetIcon size={20} />,
          label: t('sheet_bs_export_xlsx', { defaultValue: 'Microsoft Excel (XLSX)' }),
          sub: t('sheet_bs_export_xlsx_sub', { defaultValue: 'Format Microsoft Excel' }),
          onClick: () => handleExportServer('xlsx'),
        },
        {
          icon: <FileSpreadsheetIcon size={20} />,
          label: t('sheet_bs_export_ods', { defaultValue: 'OpenDocument (ODS)' }),
          sub: t('sheet_bs_export_ods_sub', { defaultValue: 'Format ouvert OpenDocument' }),
          onClick: () => handleExportServer('ods'),
        },
      ],
      onPrint: () => printRef.current(),
      onClose: () => navigate('/office/spreadsheets'),
    },
  })

  // ── Editor view ─────────────────────────────────────────────────────────────
  if (id) {
    const ss = ssQuery.data?.spreadsheet
    // Origin format of an imported workbook: saving writes back into that file.
    const sourceFormat = ss?.source_format ?? null
    const saveToSource = async () => {
      if (!sourceFormat) return
      try { await spreadsheetsApi.saveToSource(id) } catch { /* the native copy is already saved */ }
    }

    // Chrome standard (WorkspaceShell) : masque l'AppHeader global (chromeless →
    // gain vertical) et héberge titre + actions + HeaderActions dans sa topbar.
    return (
      <>
      {openErrorDialog}
      <OfficeShell
        ribbon={[fileTab, ...(editorRibbon.length ? editorRibbon : [{ id: 'home', label: t('doc_tab_home', { defaultValue: 'Accueil' }),
          groups: [{ id: 'workbook', label: t('sheet_grp_workbook', { defaultValue: 'Classeur' }), items: [
            { id: 'new', kind: 'button' as const, icon: <PlusIcon size={15} />, label: t('doc_new', { defaultValue: 'Nouveau' }), onClick: () => createMut.mutate() },
            { id: 'dup', kind: 'button' as const, icon: <DuplicateIcon size={15} />, label: t('doc_duplicate', { defaultValue: 'Dupliquer' }), onClick: () => duplicateMut.mutate(id) },
          ] }] }])]}
        activeTabId={activeTabId}
        onTabChange={onTabChange}
        theme={THEME_SPREADSHEET}
        chromeless
        topbarHeight={64}
        onBack={() => navigate('/office/spreadsheets')}
        titleIcon={<Grid2x2 size={16} className="text-white/90 flex-shrink-0" />}
        topbarActions={
          <div className="flex items-center gap-2">
            <PresenceAvatarList users={presence} />
            <ShareButton onShare={() => setShareOpen(true)} label={t('share_button', 'Partager')} />
          </div>
        }
        title={title}
        onTitleChange={setTitle}
        onTitleCommit={() => updateTitleMut.mutate(title)}
        titlePlaceholder={t('common_untitled')}
        titleActions={(
          <>
            <SaveButton
              onSave={() => { flushRef.current(); void saveToSource() }}
              saving={isSaving}
              // A workbook opened from a .xlsx/.ods saves back INTO that file, in that
              // same format (Excel's behaviour); the label says so.
              label={sourceFormat
                ? t('sheet_save_as_source', { defaultValue: 'Enregistrer ({{fmt}})', fmt: sourceFormat.toUpperCase() })
                : t('doc_save', { defaultValue: 'Enregistrer' })}
            />
            <UndoRedoButtons onUndo={() => undoRedoRef.current.undo()} onRedo={() => undoRedoRef.current.redo()}
              undoLabel={t('doc_undo', { defaultValue: 'Annuler' })} redoLabel={t('doc_redo', { defaultValue: 'Rétablir' })} />
            <button
              onClick={() => starMut.mutate(!(ss?.is_starred))}
              className={`p-1.5 rounded hover:bg-white/10 transition-colors flex-shrink-0 ${ss?.is_starred ? 'text-warning' : 'text-white/90'}`}
              title={ss?.is_starred ? t('sheet_unstar') : t('sheet_star')}
            >
              <StarToggleIcon size={15} on={!!(ss?.is_starred)} tone="mono" />
            </button>
          </>
        )}
        onDelete={() => trashMut.mutate()}
        deleteTitle={t('sheet_move_to_trash')}
        deleteConfirm={{
          title: t('sheet_delete_confirm_title', { defaultValue: 'Supprimer ce tableur ?' }),
          message: t('sheet_delete_confirm_msg', { defaultValue: 'Le tableur sera déplacé dans la corbeille.' }),
          confirmLabel: t('common_delete', { defaultValue: 'Supprimer' }),
          variant: 'danger',
        }}
      >
        {sheetMetas.length > 0 ? (
          <div className="flex-1 min-w-0 flex flex-col">
            <SpreadsheetEditor
              key={`${id}:${editorMount}`}
              ssId={id}
              collabEpoch={ssQuery.data?.spreadsheet.collab_epoch ?? null}
              collabEpochAt={ssQuery.dataUpdatedAt}
              onReplaced={onSsReplaced}
              sheetMetas={sheetMetas}
              onSheetMetasChange={setSheetMetas}
              onSavingChange={setIsSaving}
              onFlushReady={(flush) => { flushRef.current = flush }}
              onPrintReady={(fn) => { printRef.current = fn }}
              onUndoRedoReady={(h) => { undoRedoRef.current = h }}
              onPresenceChange={setPresence}
              onRibbonChange={setEditorRibbon}
              onNew={() => createMut.mutate()}
              onDuplicate={() => duplicateMut.mutate(id)}
            />
          </div>
        ) : ssQuery.isLoading ? (
          <div className="flex-1 flex items-center justify-center text-text-tertiary text-sm">{t('common_loading')}</div>
        ) : null}
        {ssReplacedNotice && <CollabReplacedBanner lostEdits={ssReplacedNotice.lostEdits} onClose={dismissSsReplaced} />}
        {shareOpen && (
          <CollaboratorsDialog
            entityId={id}
            cacheKey="sheet-collab"
            title={t('share_title_sheet', 'Partager le tableur')}
            onClose={() => setShareOpen(false)}
            api={{
              listCollaborators:  spreadsheetsApi.listCollaborators,
              addCollaborator:    spreadsheetsApi.addCollaborator,
              updateCollaborator: spreadsheetsApi.updateCollaborator,
              removeCollaborator: spreadsheetsApi.removeCollaborator,
              searchRecipients:   officeApi.searchRecipients,
            }}
          />
        )}
      </OfficeShell>
      </>
    )
  }

  // ── List view ────────────────────────────────────────────────────────────────
  const spreadsheets = listQuery.data?.spreadsheets ?? []
  const listTitle = trashed ? t('sheet_list_trash') : starred ? t('sheet_list_starred') : recent ? t('sheet_list_recent') : t('sheet_list_all')

  // Default view: show tabs (Récents | Parcourir)
  if (!recent && !starred && !trashed) {
    return (
      <>
        {openErrorDialog}
        <ModuleHome
          theme={THEME_SPREADSHEET}
          title={t('spreadsheet_title', { defaultValue: 'Spreadsheets' })}
          titleIcon={<TableProperties size={16} className="text-white/90 flex-shrink-0" />}
          fileLabel={t('office_bs_file', { defaultValue: 'Fichier' })}
          homeLabel={t('office_bs_home', { defaultValue: 'Accueil' })}
          onBack={() => navigate('/office')}
          startContent={renderStartContent()}
        />
      </>
    )
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-semibold text-text-primary">{listTitle}</h1>
          {!trashed && (
            <Button icon={<PlusIcon size={16} />} onClick={() => createMut.mutate()} loading={createMut.isPending}>
              {t('sheet_new')}
            </Button>
          )}
        </div>

        {listQuery.isLoading ? (
          <div className="text-center py-16 text-text-tertiary text-sm">{t('common_loading')}</div>
        ) : spreadsheets.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-surface-2 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-text-tertiary">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <line x1="3" y1="9" x2="21" y2="9" />
                <line x1="3" y1="15" x2="21" y2="15" />
                <line x1="9" y1="3" x2="9" y2="21" />
                <line x1="15" y1="3" x2="15" y2="21" />
              </svg>
            </div>
            <p className="text-text-secondary text-sm font-medium mb-1">{t('sheet_empty')}</p>
            <p className="text-text-tertiary text-xs mb-4">{t('sheet_empty_hint')}</p>
            <Button onClick={() => createMut.mutate()}>
              {t('sheet_new')}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {spreadsheets.map(ss => (
              <div
                key={ss.id}
                className="group relative border border-border rounded-xl overflow-hidden hover:shadow-md transition-shadow cursor-pointer bg-white"
                onClick={() => navigate(`/office/spreadsheets/${ss.id}`)}
              >
                <div className="h-32 bg-[#e6f4ea] flex items-center justify-center">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#1e8e3e" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <line x1="3" y1="8" x2="21" y2="8" />
                    <line x1="3" y1="13" x2="21" y2="13" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                    <line x1="8" y1="3" x2="8" y2="21" />
                    <line x1="14" y1="3" x2="14" y2="21" />
                  </svg>
                </div>
                <div className="px-3 py-2.5">
                  <p className="text-sm font-medium text-text-primary truncate">{ss.title || t('common_untitled')}</p>
                  <p className="text-xs text-text-tertiary mt-0.5">
                    {formatDate(new Date(ss.updated_at), { day: 'numeric', month: 'short' })}
                  </p>
                </div>
                {ss.is_starred && (
                  <div className="absolute top-2 right-8">
                    <StarIcon size={14} />
                  </div>
                )}
                {/* Dropdown */}
                <div className="absolute top-2 right-2" onClick={e => e.stopPropagation()}>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button className="opacity-0 group-hover:opacity-100 p-1 rounded bg-white/80 hover:bg-white shadow-sm text-text-tertiary">
                        <MoreVerticalIcon size={14} />
                      </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        className="z-50 bg-white border border-[#e8eaed] rounded-xl shadow-lg py-1 min-w-[160px]"
                        align="end"
                      >
                        {ss.is_trashed ? (
                          <>
                            <DropdownMenu.Item
                              className="flex items-center gap-2 px-3 py-2 text-sm text-text-primary hover:bg-surface-1 cursor-pointer outline-none"
                              onSelect={() => listRestoreMut.mutate(ss.id)}
                            >
                              <ArrowLeftIcon size={14} /> {t('sheet_restore')}
                            </DropdownMenu.Item>
                            <DropdownMenu.Item
                              className="flex items-center gap-2 px-3 py-2 text-sm text-danger hover:bg-danger/5 cursor-pointer outline-none"
                              onSelect={() => listDeleteMut.mutate(ss.id)}
                            >
                              <DeleteIcon size={14} /> {t('sheet_delete_permanently')}
                            </DropdownMenu.Item>
                          </>
                        ) : (
                          <>
                            <DropdownMenu.Item
                              className="flex items-center gap-2 px-3 py-2 text-sm text-text-primary hover:bg-surface-1 cursor-pointer outline-none"
                              onSelect={() => listStarMut.mutate({ id: ss.id, val: !ss.is_starred })}
                            >
                              <StarToggleIcon size={14} on={!!(ss.is_starred)} />
                              {ss.is_starred ? t('sheet_unstar') : t('sheet_star')}
                            </DropdownMenu.Item>
                            <DropdownMenu.Item
                              className="flex items-center gap-2 px-3 py-2 text-sm text-text-primary hover:bg-surface-1 cursor-pointer outline-none"
                              onSelect={() => duplicateMut.mutate(ss.id)}
                            >
                              <DuplicateIcon size={14} /> {t('common_duplicate')}
                            </DropdownMenu.Item>
                            <DropdownMenu.Separator className="my-1 h-px bg-border" />
                            <DropdownMenu.Item
                              className="flex items-center gap-2 px-3 py-2 text-sm text-danger hover:bg-danger/5 cursor-pointer outline-none"
                              onSelect={() => listTrashMut.mutate(ss.id)}
                            >
                              <DeleteIcon size={14} /> {t('sheet_move_to_trash')}
                            </DropdownMenu.Item>
                          </>
                        )}
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
