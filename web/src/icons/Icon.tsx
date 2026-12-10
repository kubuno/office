// The runtime of the Office icon set: one <svg> wrapper shared by every icon.
//
// The drawings live in common/icons (see its DESIGN.md) and reach the web as
// `generated.tsx`; nothing here knows a particular icon. Colours are the CSS
// variables of `tokens.css`, so an icon follows the theme without re-rendering.
import { createContext, useContext, useId } from 'react'
import type { CSSProperties, ReactElement, ReactNode, SVGAttributes } from 'react'

/**
 * Props of an icon. `fill`, `stroke` and `strokeWidth` are not accepted: the
 * colours and weights of an icon belong to the set, not to its call site.
 */
export interface IconProps extends Omit<SVGAttributes<SVGSVGElement>, 'children' | 'fill' | 'stroke' | 'strokeWidth' | 'viewBox'> {
  /** Rendered width and height, in pixels (24 when omitted; CSS may size the icon instead). */
  size?: number | string
  /**
   * `mono` draws the icon in one tone, the text colour: for an icon placed on
   * an accent or dark surface (title strip, filled button), where its own
   * colours would not read. Paper and marks are cut out of the silhouette.
   */
  tone?: 'color' | 'mono'
  /** Accessible name. Without it the icon is decorative and hidden from assistive technology. */
  title?: string
}

/** An icon of the Office set. */
export type OfficeIcon = (props: IconProps) => ReactElement

/**
 * Forces the palette of the icons rendered below a provider, whatever the
 * colour scheme of the page: a workspace that is dark by design (the Script
 * editor) provides 'dark'. Reaches portalled menus too, unlike a DOM attribute.
 */
export const IconThemeContext = createContext<'light' | 'dark' | undefined>(undefined)

/**
 * The one-tone rendering is a luminance mask: every painted shape is white
 * (kept), paper and marks are black (cut out), in the painting order of the
 * drawing. The silhouette is then filled with the text colour.
 */
const MASK_TOKENS = {
  color: '#fff',
  '--oi-blue': '#fff', '--oi-sky': '#fff', '--oi-amber': '#fff', '--oi-green': '#fff', '--oi-red': '#fff',
  '--oi-purple': '#fff', '--oi-ink': '#fff', '--oi-edge': '#fff', '--oi-text': '#fff', '--oi-rule': '#fff',
  '--oi-paper': '#000', '--oi-mark': '#000',
} as CSSProperties

/**
 * A drawing: its shapes, or a function of the id of its knock-out mask when a
 * badge is cut out of the shapes below it.
 */
export type Drawing = ReactNode | ((cutId: string) => ReactNode)

/** From this rendered size up, an icon that has a large drawing (32 px grid) shows it. */
const LARGE_FROM = 24

/** Builds the component of one icon from its 16 px drawing and, when it has one, its 32 px drawing. */
export function createIcon(name: string, small: Drawing, large?: Drawing): OfficeIcon {
  function Icon({ size = 24, tone, title, ...rest }: IconProps): ReactElement {
    const maskId = useId()
    const theme = useContext(IconThemeContext)
    const useLarge = large !== undefined && typeof size === 'number' && size >= LARGE_FROM
    const GRID = useLarge ? 32 : 16
    const source = useLarge ? large : small
    const drawing = typeof source === 'function' ? source(`${maskId}c`) : source
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox={`0 0 ${GRID} ${GRID}`} fill="none"
        data-icon={name} data-oi-theme={theme} focusable={false}
        {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
        {...rest}
      >
        {tone === 'mono' ? (
          <>
            <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={GRID} height={GRID}>
              <g style={MASK_TOKENS}>{drawing}</g>
            </mask>
            <rect width={GRID} height={GRID} fill="currentColor" mask={`url(#${maskId})`} />
          </>
        ) : drawing}
      </svg>
    )
  }
  Icon.displayName = `Icon(${name})`
  return Icon
}
