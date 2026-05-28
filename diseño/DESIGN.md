---
name: Unitek CMS Core
colors:
  surface: '#f8f9fa'
  surface-dim: '#d9dadb'
  surface-bright: '#f8f9fa'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f4f5'
  surface-container: '#edeeef'
  surface-container-high: '#e7e8e9'
  surface-container-highest: '#e1e3e4'
  on-surface: '#191c1d'
  on-surface-variant: '#424751'
  inverse-surface: '#2e3132'
  inverse-on-surface: '#f0f1f2'
  outline: '#727783'
  outline-variant: '#c2c6d3'
  surface-tint: '#1b5eaf'
  primary: '#003b79'
  on-primary: '#ffffff'
  primary-container: '#0052a3'
  on-primary-container: '#abc8ff'
  inverse-primary: '#a9c7ff'
  secondary: '#006879'
  on-secondary: '#ffffff'
  secondary-container: '#54e0fd'
  on-secondary-container: '#006170'
  tertiary: '#004715'
  on-tertiary: '#ffffff'
  tertiary-container: '#006120'
  on-tertiary-container: '#67df75'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d6e3ff'
  primary-fixed-dim: '#a9c7ff'
  on-primary-fixed: '#001b3d'
  on-primary-fixed-variant: '#00468c'
  secondary-fixed: '#a8edff'
  secondary-fixed-dim: '#49d7f4'
  on-secondary-fixed: '#001f26'
  on-secondary-fixed-variant: '#004e5b'
  tertiary-fixed: '#83fc8e'
  tertiary-fixed-dim: '#66df75'
  on-tertiary-fixed: '#002106'
  on-tertiary-fixed-variant: '#00531a'
  background: '#f8f9fa'
  on-background: '#191c1d'
  surface-variant: '#e1e3e4'
  unitek-blue-vibrant: '#0066CC'
  surface-border: '#E9ECEF'
  text-main: '#212529'
  text-muted: '#6C757D'
typography:
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 32px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 4px
  container-margin: 24px
  gutter: 16px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 32px
---

## Brand & Style

The design system is engineered for high-performance digital signage management. The brand personality is **utilitarian, precise, and authoritative**, reflecting the mission-critical nature of content delivery. 

The design style follows a **Modern Corporate** aesthetic with a lean toward **Minimalism**. It prioritizes high-contrast information density and data hierarchy over decorative elements. The interface uses heavy whitespace to isolate complex scheduling controls and device monitoring data, ensuring the user remains focused on task completion without cognitive overload. Visual clarity is achieved through crisp lines, a disciplined color palette, and a focus on "status-at-a-glance" dashboarding.

## Colors

The palette is anchored by **Unitek Blue (#0052A3)**, used for primary navigation and core actions to establish trust and stability. **Vibrant Green (#28A745)** is reserved strictly for "Active," "Online," or "Success" states, providing a high-contrast signal against the neutral background.

- **Primary:** Core branding, primary buttons, and active sidebar states.
- **Secondary:** Functional accents, link text, and secondary data visualizations.
- **Tertiary (Success):** High-visibility status indicators for live signage.
- **Neutral:** A systematic range of grays used for backgrounds, borders, and subtle containment.
- **Color Mode:** The default is a "Light" mode to maintain a clean, professional "white-label" feel that works well in office environments.

## Typography

This design system utilizes **Inter** for all levels to ensure maximum legibility across various screen resolutions. The type scale is strictly hierarchical. 

- **Headlines:** Use Bold (700) and Semi-Bold (600) weights with slight negative letter spacing to create a grounded, professional appearance for page titles and section headers.
- **Body:** The default reading size is 14px (`body-md`) to allow for higher information density in tables and dashboard grids.
- **Labels:** Uppercase labels with increased letter spacing are used for table headers and small captions to differentiate from interactive body text.

## Layout & Spacing

The system employs a **Fixed Grid** model for the main dashboard content (max-width: 1440px) to ensure layout predictability on large monitors, while the sidebar remains fixed at 260px.

- **Rhythm:** A 4px baseline grid governs all spacing. 
- **Dashboards:** Use a 12-column grid with 16px gutters for card-based layouts. 
- **Mobile Adaptivity:** At the 768px breakpoint, margins reduce to 16px, and 2-column card layouts reflow into a single vertical stack. 
- **Density:** While general page padding is generous (24px), internal component spacing (like table rows or sidebar items) is kept compact to minimize scrolling during management tasks.

## Elevation & Depth

Hierarchy is established through **Tonal Layering** and subtle **Ambient Shadows**.

1.  **Canvas (Level 0):** The base background uses the neutral `#F8F9FA`.
2.  **Surface (Level 1):** Cards and primary containers are pure White (`#FFFFFF`). They use a 1px border of `#E9ECEF` and a very soft shadow (0px 2px 4px rgba(0,0,0,0.05)) to distinguish them from the canvas.
3.  **Overlay (Level 2):** Modals and dropdown menus use a more pronounced shadow (0px 8px 24px rgba(0,0,0,0.12)) to indicate temporary interaction layers.

This design system avoids heavy blurs or skeuomorphism, opting for "flat-plus" depth that emphasizes the content rather than the container.

## Shapes

The shape language is **Soft (0.25rem)**, striking a balance between the precision of sharp corners and the friendliness of fully rounded ones.

- **Buttons & Inputs:** Use the standard `rounded` (4px) radius.
- **Cards & Modals:** Use `rounded-lg` (8px) to soften large surface areas.
- **Status Chips:** Use a full "Pill" radius (999px) to clearly distinguish them from clickable buttons or input fields.

## Components

- **Buttons:** 
  - *Primary:* Solid Unitek Blue (#0052A3) with white text.
  - *Secondary:* Ghost style with Unitek Blue border and text.
- **Chips (Status):** Small, pill-shaped indicators. "Online" uses a light green background with dark green text. "Offline" uses a light gray background with dark gray text.
- **Cards:** White surfaces with 8px corner radius and a 1px light gray border. Cards should have a consistent header style with a bottom border separating the title from the content.
- **Inputs:** Clean, 1px bordered boxes that turn Unitek Blue on focus. Labels sit directly above the input in `label-md` typography.
- **Lists/Tables:** High-density rows with subtle hover states (#F8F9FA). Use "Action" columns with icon-only buttons for editing or deleting entries.
- **Navigation:** A vertical sidebar with a dark blue or light gray background, using active indicator bars on the left edge of selected items.