import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuthContext';
import { router } from './router';

function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}

export default App;
