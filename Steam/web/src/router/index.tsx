import { createBrowserRouter, Navigate } from 'react-router-dom';
import Login from '../pages/Login';
import Register from '../pages/Register';
import Dashboard from '../pages/Dashboard';
import Genre from '../pages/Genre';
import Favorites from '../pages/Favorites';
import Profile from '../pages/Profile';
import Prediction from '../pages/Prediction';
import Advisor from '../pages/Advisor';
import Reviews from '../pages/Reviews';
import AdminPanel from '../pages/AdminPanel';
import GameSquare from '../pages/GameSquare';
import GameDetail from '../pages/GameDetail';
import CreatePost from '../pages/CreatePost';
import PostDetail from '../pages/PostDetail';

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/login" replace /> },
  { path: '/login', element: <Login /> },
  { path: '/register', element: <Register /> },
  { path: '/dashboard', element: <Dashboard /> },
  { path: '/genre', element: <Genre /> },
  { path: '/favorites', element: <Favorites /> },
  { path: '/prediction', element: <Prediction /> },
  { path: '/advisor', element: <Advisor /> },
  { path: '/reviews', element: <Reviews /> },
  { path: '/profile', element: <Profile /> },
  { path: '/admin', element: <AdminPanel /> },
  { path: '/square', element: <GameSquare /> },
  { path: '/game/:gameId', element: <GameDetail /> },
  { path: '/create-post', element: <CreatePost /> },
  { path: '/post/:postId', element: <PostDetail /> },
]);
