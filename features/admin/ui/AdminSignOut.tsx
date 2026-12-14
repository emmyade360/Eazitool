'use client';

import { useState } from 'react';

export function AdminSignOut() {
  const [error, setError] = useState(false);
  async function signOut() {
    try {
      const response = await fetch('/api/admin/session', { method: 'DELETE' });
      if (!response.ok) throw new Error();
      window.location.replace('/admin');
    } catch {
      setError(true);
    }
  }
  return <button type="button" onClick={signOut} className="text-sm underline">{error ? 'Retry sign out' : 'Sign out'}</button>;
}
