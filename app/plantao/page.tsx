'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PhoneCall } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { podeVerRelatus } from '../chamados/relatusAcesso';
import withAuth from '../components/withAuth';
import Plantao from './Plantao';
import Atendimentos from './Atendimentos';

function PlantaoPage() {
  const router = useRouter();
  const { user } = useAuth();
  const liberado = podeVerRelatus(user?.email);

  useEffect(() => {
    if (!liberado) router.replace('/home');
  }, [liberado, router]);

  if (!liberado || !user) return null;

  return (
    <div className="rel-page mx-auto max-w-[1200px] space-y-4">
      <header className="rel-box">
        <h1 className="rel-title"><PhoneCall className="h-5 w-5" /> Plantão</h1>
        <p className="rel-desc">Escala lida do Cronograma do Relatus e agenda de atualizações da equipe.</p>
      </header>
      <Plantao uid={user.uid} hoje={new Date().toLocaleDateString('sv-SE')} />
      <Atendimentos uid={user.uid} analista={user.displayName || user.email || ''} hoje={new Date().toLocaleDateString('sv-SE')} />
    </div>
  );
}

export default withAuth(PlantaoPage);
