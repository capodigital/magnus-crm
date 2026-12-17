/*
 * We recommend using the merged theme if you want to override our core theme.
 * This means you can use our core theme and override it with your own customizations.
 * Write your overrides in the userTheme object in this file.
 * The userTheme object is merged with the coreTheme object within this file.
 * Export this file and import it in the `@components/theme/index.tsx` file to use the merged theme.
 */

// MUI Imports
import { deepmerge } from '@mui/utils'
import type { Theme, ThemeOptions } from '@mui/material/styles'

// Type Imports
import type { Settings } from '@core/contexts/settingsContext'
import type { SystemMode } from '@core/types'

// Core Theme Imports
import coreTheme from '@core/theme'

const mergedTheme = (settings: Settings, mode: SystemMode, direction: Theme['direction']) => {
  // Vars
  const userTheme: ThemeOptions = {
    colorSchemes: {
      light: {
        palette: {
          background: { default: '#F4F7FA', paper: '#FFFFFF' },
          text: { primary: '#152D3C', secondary: '#465D70', disabled: '#607181' },
          divider: '#DAE4E9',
          success: { main: '#08644D', dark: '#064D3D' },
          error: { main: '#B3223B', dark: '#90172D' },
          warning: { main: '#834600', dark: '#693700', contrastText: '#FFFFFF' },
          info: { main: '#195B75', dark: '#124860' },
          customColors: { inputBorder: '#788D9A' },
          action: { hover: '#F3F7F9', selected: '#EAF5F3' }
        }
      },
      dark: {
        palette: {
          background: { default: '#10212A', paper: '#173442' },
          text: { primary: '#F3FAFC', secondary: '#C0D4DE', disabled: '#A6BFC9' },
          divider: '#355462',
          success: { main: '#80E4BF', dark: '#59CCA8' },
          error: { main: '#FFAAB2', dark: '#FE8B97', contrastText: '#10212A' },
          warning: { main: '#FFD681', dark: '#F3BF55' },
          info: { main: '#9BDCF5', dark: '#7AC5E2' },
          customColors: { inputBorder: '#85A2B0' }
        }
      }
    },
    typography: {
      h4: { fontWeight: 700, lineHeight: 1.3 },
      h6: { fontWeight: 650, fontSize: '1rem' },
      body2: { fontSize: '0.875rem', lineHeight: 1.5 },
      caption: { letterSpacing: '0.1px' },
      subtitle1: { fontWeight: 600 }
    },
    shape: { borderRadius: 10 },
    components: {
      MuiButtonBase: {
        styleOverrides: {
          root: {
            '&.Mui-focusVisible': { outline: '3px solid var(--mui-palette-primary-main)', outlineOffset: 2 }
          }
        }
      },
      MuiInputBase: {
        styleOverrides: {
          input: {
            '&&::placeholder': { color: 'var(--mui-palette-text-secondary)', opacity: 1 },
            '@media (max-width: 599px)': { fontSize: '1rem' }
          }
        }
      },
      MuiCard: {
        styleOverrides: {
          root: {
            border: '1px solid var(--mui-palette-divider)',
            boxShadow: 'none',
            backgroundImage: 'none'
          }
        }
      },
      MuiButton: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            boxShadow: 'none',
            lineHeight: 1.35,
            minHeight: 40,
            '&&.Mui-disabled': { color: 'var(--mui-palette-text-secondary)', opacity: 1 },
            '&.MuiButton-sizeSmall': { minHeight: 34 },
            '@media (pointer: coarse)': { minHeight: 44, '&.MuiButton-sizeSmall': { minHeight: 40 } }
          },
          contained: { '&:hover': { boxShadow: 'none' } }
        }
      },
      MuiTableCell: {
        styleOverrides: {
          head: { backgroundColor: 'var(--mui-palette-action-hover)', fontSize: '0.75rem', fontWeight: 600 },
          root: { borderColor: 'var(--mui-palette-divider)' }
        }
      }
    }
  }

  return deepmerge(coreTheme(settings, mode, direction), userTheme)
}

export default mergedTheme
