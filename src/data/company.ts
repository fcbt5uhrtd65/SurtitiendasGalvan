// Datos del negocio que se imprimen en los documentos PDF. Los campos vacíos no aparecen.
export const BUSINESS = {
  name: 'Surtitiendas Galván S.A.S.',
  nit: '900271306-5',
  address: 'Calle 32 # 42D - 11',
  city: 'Barranquilla, Atlántico',
  phone: '304 637 7598',
  email: '',
  /** IVA ya incluido en los precios. Los libros se discriminan al 0 %. Confírmalo con tu contador. */
  vatRate: 19,
  /** Cuentas para consignar, p. ej. 'Banco X · Ahorros 000-000000-00'. */
  bankAccounts: '',
  /** Enlaces de las redes. Mientras estén vacíos, el icono se muestra sin enlace. */
  socials: { instagram: '', facebook: '', tiktok: '', youtube: '' },
};
