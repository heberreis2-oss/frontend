// This file is kept for compatibility but the app now uses Dashboard as the main page.
// Redirect is handled in App.tsx routing.
import { Navigate } from 'react-router-dom';

export default function Index() {
  return <Navigate to="/" replace />;
}