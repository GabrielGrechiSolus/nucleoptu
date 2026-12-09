'use client';

import withAuth from '../../components/withAuth';
import PaginaRelatorio from '../PaginaRelatorio';

function Pagina() {
  return <PaginaRelatorio visao="pessoas" />;
}

export default withAuth(Pagina);
