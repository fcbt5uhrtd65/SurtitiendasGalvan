import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import ProfileForm from '../components/ProfileForm';
import { useStore } from '../context/StoreContext';

export default function Profile() {
  const navigate = useNavigate();
  const { currentUser, authLoading, refreshUser } = useStore();

  useEffect(() => {
    if (!authLoading && !currentUser) navigate('/login');
  }, [authLoading, currentUser, navigate]);

  if (!currentUser) return null;
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-12">
      <Link to="/account" className="text-xs text-stone hover:text-ink">← Mi cuenta</Link>
      <h1 className="mb-8 mt-2 text-3xl text-navy md:text-4xl">Mi perfil</h1>
      <ProfileForm onSaved={refreshUser} />
    </div>
  );
}
