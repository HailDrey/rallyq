import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import POS from './pages/POS';
import Courts from './pages/Courts';
import Refunds from './pages/Refunds';
import Staff from './pages/Staff';

// Read API URL from environment if present, else default to localhost:5000 in development, and /_/backend in production
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '/_/backend');


function App() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    // Check local storage on load
    const savedToken = localStorage.getItem('rallyq_token');
    const savedUser = localStorage.getItem('rallyq_user');

    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    setIsInitializing(false);
  }, []);

  const handleLoginSuccess = (loginData) => {
    setToken(loginData.token);
    setUser({
      _id: loginData._id,
      name: loginData.name,
      username: loginData.username,
      role: loginData.role,
    });
    localStorage.setItem('rallyq_token', loginData.token);
    localStorage.setItem('rallyq_user', JSON.stringify({
      _id: loginData._id,
      name: loginData.name,
      username: loginData.username,
      role: loginData.role,
    }));
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setActiveTab('dashboard');
    localStorage.removeItem('rallyq_token');
    localStorage.removeItem('rallyq_user');
  };

  if (isInitializing) {
    return <div style={{ color: 'var(--text-secondary)', padding: '2rem' }}>Initializing RallyQ...</div>;
  }

  // Render Auth if not logged in
  if (!token) {
    return <Login onLoginSuccess={handleLoginSuccess} apiUrl={API_URL} />;
  }

  return (
    <div className="app-container">
      <Navbar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        user={user} 
        onLogout={handleLogout} 
      />

      <main className="main-content">
        {activeTab === 'dashboard' && <Dashboard apiUrl={API_URL} token={token} />}
        {activeTab === 'pos' && <POS apiUrl={API_URL} token={token} />}
        {activeTab === 'courts' && <Courts apiUrl={API_URL} token={token} />}
        {activeTab === 'refunds' && <Refunds apiUrl={API_URL} token={token} />}
        {activeTab === 'staff' && <Staff apiUrl={API_URL} token={token} currentUser={user} />}
      </main>
    </div>
  );
}

export default App;
