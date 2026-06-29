import React, { useState, useEffect } from 'react';
import { 
  UserPlus, 
  Trash2, 
  Users, 
  ShieldAlert, 
  CheckCircle,
  AlertTriangle
} from 'lucide-react';

const Staff = ({ apiUrl, token, currentUser }) => {
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // New staff form states
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('staff');
  const [formLoading, setFormLoading] = useState(false);

  const fetchStaff = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/auth/staff`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        throw new Error('Failed to fetch staff list');
      }
      const data = await response.json();
      setStaffList(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, [apiUrl]);

  const handleRegisterStaff = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!username || !password || !name) {
      setError('Please fill in all fields');
      return;
    }

    setFormLoading(true);
    try {
      const response = await fetch(`${apiUrl}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username, password, name, role }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed');
      }

      setSuccess(`Account for ${data.name} (${data.username}) created successfully!`);
      setUsername('');
      setPassword('');
      setName('');
      setRole('staff');
      fetchStaff();
    } catch (err) {
      setError(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteStaff = async (id, staffName) => {
    if (id === currentUser?._id) {
      setError('You cannot delete your own account');
      return;
    }

    if (!window.confirm(`Are you sure you want to delete staff account for ${staffName}?`)) {
      return;
    }

    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${apiUrl}/api/auth/staff/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Deletion failed');
      }

      setSuccess(`Account for ${staffName} deleted successfully`);
      fetchStaff();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Staff Administration</h1>
          <p className="page-subtitle">Register new manager/staff accounts, review personnel details, and manage clearances.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckCircle size={18} style={{ color: 'var(--success)' }} />
          <span>{success}</span>
        </div>
      )}

      <div className="pos-layout">
        {/* Create Account Form */}
        <div>
          <div className="card">
            <h2 className="section-title">
              <UserPlus size={20} />
              <span>Create Account</span>
            </h2>

            <form onSubmit={handleRegisterStaff}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Alice Smith"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. alice_smith"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className="form-control"
                  placeholder="Enter secure password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Access Level</label>
                <select
                  className="form-control select-control"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="staff">Staff Member</option>
                  <option value="admin">Administrator / Owner</option>
                </select>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', height: '48px', marginTop: '1rem' }}
                disabled={formLoading}
              >
                {formLoading ? 'Registering...' : 'Register User'}
              </button>
            </form>
          </div>
        </div>

        {/* Personnel List Card */}
        <div>
          <div className="card">
            <h2 className="section-title">
              <Users size={20} />
              <span>Staff Accounts</span>
            </h2>

            {loading ? (
              <div style={{ color: 'var(--text-secondary)', padding: '2rem', textAlign: 'center' }}>Loading personnel list...</div>
            ) : staffList.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', padding: '2rem', textAlign: 'center' }}>No accounts registered.</div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Username</th>
                      <th>Role</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staffList.map((staff) => (
                      <tr key={staff._id}>
                        <td style={{ fontWeight: 600 }}>{staff.name}</td>
                        <td>{staff.username}</td>
                        <td>
                          <span className={`table-badge ${staff.role === 'admin' ? 'completed' : 'secondary'}`}>
                            {staff.role === 'admin' ? 'Admin' : 'Staff'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button
                              className="btn btn-danger btn-icon"
                              disabled={staff._id === currentUser?._id}
                              onClick={() => handleDeleteStaff(staff._id, staff.name)}
                              title={staff._id === currentUser?._id ? "Cannot delete yourself" : "Delete personnel"}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Staff;
