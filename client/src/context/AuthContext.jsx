import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('quiz_token'));
  const [loading, setLoading] = useState(true);
  const [availableUsers, setAvailableUsers] = useState([]);

  useEffect(() => {
    loadCurrentUser();
    loadAvailableUsers();
  }, []);

  async function loadCurrentUser() {
    const savedToken = localStorage.getItem('quiz_token');
    const savedUser = localStorage.getItem('quiz_user');
    if (savedToken && savedUser) {
      setUser(JSON.parse(savedUser));
      setToken(savedToken);
    } else {
      // Default auto-login as Student for instant usability
      await quickSwitchTo('student');
    }
    setLoading(false);
  }

  async function loadAvailableUsers() {
    try {
      const data = await api.getUsers();
      if (data.users) {
        setAvailableUsers(data.users);
      }
    } catch (e) {
      console.error('Error fetching users:', e);
    }
  }

  async function login(usernameOrEmail, password) {
    const data = await api.login(usernameOrEmail, password);
    if (data.token && data.user) {
      localStorage.setItem('quiz_token', data.token);
      localStorage.setItem('quiz_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      return { success: true };
    }
    return { success: false, error: data.error };
  }

  async function register(formData) {
    const data = await api.register(formData);
    if (data.token && data.user) {
      localStorage.setItem('quiz_token', data.token);
      localStorage.setItem('quiz_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      await loadAvailableUsers();
      return { success: true, user: data.user };
    }
    return { success: false, error: data.error };
  }

  async function quickSwitchTo(roleName) {
    const credentials = {
      admin: { u: 'admin', p: 'Admin@123' },
      instructor: { u: 'instructor', p: 'Teacher@123' },
      student: { u: 'student', p: 'Student@123' }
    };

    const creds = credentials[roleName] || credentials.student;
    const res = await login(creds.u, creds.p);
    return res;
  }

  function logout() {
    localStorage.removeItem('quiz_token');
    localStorage.removeItem('quiz_user');
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      login,
      register,
      logout,
      quickSwitchTo,
      availableUsers
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
