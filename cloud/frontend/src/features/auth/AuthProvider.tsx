import {useState,useEffect,type ReactNode} from 'react';
import type {User} from '../../types';
import {authService} from '../../services/authService';
import {AuthContext} from './AuthContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On mount, check if there's an existing session
  useEffect(() => {
    authService
      .getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const user = await authService.login({ email, password });
    setUser(user);
  }

  async function register(name: string, email: string, password: string) {
    const user = await authService.register({ name, email, password });
    setUser(user);
  }

  async function logout() {
    await authService.logout();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
