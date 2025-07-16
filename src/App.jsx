import { BrowserRouter, RouterProvider } from 'react-router-dom';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { useMode, ColorModeContext } from './theme'; // If you have dark/light mode
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from './router'; // your defined router (createBrowserRouter)

const queryClient = new QueryClient();

function App() {
  const [theme, colorMode] = useMode();

  return (
    <ColorModeContext.Provider value={colorMode}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export default App;

