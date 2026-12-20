import { CategoryRecord } from '../types/admin';

export const SEED_CATEGORIES: CategoryRecord[] = [
  {
    id: 'cat-mujer',
    name: 'Mujer',
    subcategories: ['Vestidos', 'Blusas', 'Pantalones', 'Conjuntos', 'Faldas', 'Abrigos'],
  },
  {
    id: 'cat-hombre',
    name: 'Hombre',
    subcategories: ['Camisas', 'Conjuntos', 'Pantalones', 'Polos', 'Chamarras'],
  },
  {
    id: 'cat-zapatos',
    name: 'Zapatos',
    subcategories: ['Zapatos', 'Tacones', 'Tenis', 'Botines', 'Sandalias'],
  },
  {
    id: 'cat-ninos',
    name: 'Niños',
    subcategories: ['Conjuntos', 'Vestidos', 'Pantalones', 'Playeras'],
  },
  {
    id: 'cat-accesorios',
    name: 'Accesorios',
    subcategories: ['Accesorios', 'Bolsos', 'Joyería', 'Lentes', 'Cinturones'],
  },
];
