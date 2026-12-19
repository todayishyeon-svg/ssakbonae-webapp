import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import './styles/tokens.css';
import './styles/global.css';
import './styles/components.css';
import './styles/layouts.css';
import { router } from './routes.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { DataProvider } from './data/DataContext.jsx';
import { FeedbackProvider } from './components/Feedback.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <DataProvider>
        <FeedbackProvider>
          <RouterProvider router={router} />
        </FeedbackProvider>
      </DataProvider>
    </AuthProvider>
  </React.StrictMode>,
);
