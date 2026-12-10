import type { ComponentType, CSSProperties } from 'react'
import {
  BanknoteIcon, BriefcaseIcon, BuildingIcon, DatabaseIcon, InstitutionIcon, KeyIcon, PackageIcon,
  ServerIcon, UserIcon, WrenchIcon,
} from '../../icons'

/** Icon of each resource kind (KIND_META carries only data, not JSX). */
export const KIND_ICON: Record<string, ComponentType<{ size?: number; className?: string; style?: CSSProperties; color?: string }>> = {
  person:         UserIcon,
  contractor:     BriefcaseIcon,
  equipment:      WrenchIcon,
  facility:       BuildingIcon,
  material:       PackageIcon,
  software:       KeyIcon,
  infrastructure: ServerIcon,
  information:    DatabaseIcon,
  financial:      InstitutionIcon,
  cost:           BanknoteIcon,
}
