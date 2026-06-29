import React from 'react';
import { 
  LayoutDashboard, 
  CreditCard, 
  Settings, 
  RefreshCcw, 
  Users, 
  LogOut 
} from 'lucide-react';

const Navbar = ({ activeTab, setActiveTab, user, onLogout }) => {
  const navItems = [
    { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard },
    { id: 'pos', name: 'POS & Sales', icon: CreditCard },
    { id: 'courts', name: 'Court Setup', icon: Settings, adminOnly: true },
    { id: 'refunds', name: 'Rain Refunds', icon: RefreshCcw },
    { id: 'staff', name: 'Staff Management', icon: Users, adminOnly: true },
  ];

  return (
    <div className="sidebar">
      <div className="logo-container">
        <div className="logo-icon">Q</div>
        <div className="logo-text">RallyQ</div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => {
          // If item is adminOnly and user is not admin, hide it
          if (item.adminOnly && user?.role !== 'admin') {
            return null;
          }

          const IconComponent = item.icon;
          const isActive = activeTab === item.id;

          return (
            <div
              key={item.id}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <IconComponent />
              <span>{item.name}</span>
            </div>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        {user && (
          <div className="user-profile">
            <div className="avatar">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="user-details">
              <span className="user-name">{user.name}</span>
              <span className="user-role">{user.role}</span>
            </div>
          </div>
        )}
        <button className="logout-btn" onClick={onLogout}>
          <LogOut size={16} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
};

export default Navbar;
