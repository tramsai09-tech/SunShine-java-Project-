import { createTheme } from '@mui/material/styles';

export const sunshareTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#0754C8',
      dark: '#082C65',
      light: '#38BDF8',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#C9F75D',
      contrastText: '#082C65',
    },
    success: {
      main: '#16A34A',
    },
    background: {
      default: '#F8FAFC',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#101828',
      secondary: '#64748B',
    },
    divider: '#E2E8F0',
  },
  typography: {
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    h1: { fontFamily: "'Manrope', 'Inter', sans-serif", fontWeight: 800, letterSpacing: '-0.03em' },
    h2: { fontFamily: "'Manrope', 'Inter', sans-serif", fontWeight: 700, letterSpacing: '-0.025em' },
    h3: { fontFamily: "'Manrope', 'Inter', sans-serif", fontWeight: 700, letterSpacing: '-0.02em' },
    h4: { fontFamily: "'Manrope', 'Inter', sans-serif", fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  shape: {
    borderRadius: 14,
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          borderColor: '#E2E8F0',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: 'none',
          '&:hover': { boxShadow: 'none' },
        },
      },
    },
  },
});
