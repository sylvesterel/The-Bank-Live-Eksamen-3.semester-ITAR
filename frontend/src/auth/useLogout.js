import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.js';

export default function useLogout() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      // 401 betyder, at sessionen allerede er væk; alt andet skal brugeren se.
      if (err.status !== 401) return setError(err.message);
    }
    navigate('/login', { replace: true });
  }

  return { logout, error };
}
