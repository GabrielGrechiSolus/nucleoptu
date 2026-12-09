'use client';

import withAuth from '../../components/withAuth';
import PaginaRelatorio from '../PaginaRelatorio';

function Pagina() {
  return <PaginaRelatorio visao="metas" />;
}

export default withAuth(Pagina);
