// Fotografía editorial de la tienda (Unsplash). Para usar fotos propias basta
// con reemplazar las URL de este archivo.
const photo = (id: string, width: number, height: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&h=${height}&fit=crop&q=80&auto=format`;

export const STATIONERY_IMAGE = photo('1455390582262-044cdead277a', 1100, 900);

const CATEGORY_PHOTOS: Record<string, string> = {
  papeleria: '1531346878377-a5be20888e57',
  belleza: '1522335789203-aabd1fc54bc9',
  capilar: '1608248543803-ba4f8c70ae0b',
  facial: '1620916566398-39f1143ab7be',
  libros: '1544947950-fa07a98d237f',
  pinturas: '1513364776144-60967b0f800f',
  hogar: '1583847268964-b28dc8f51f92',
};

export const categoryImage = (slug: string): string | undefined =>
  CATEGORY_PHOTOS[slug] ? photo(CATEGORY_PHOTOS[slug], 700, 875) : undefined;
