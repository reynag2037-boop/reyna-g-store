export interface TaxonomyAttribute {
  key: string;
  label: string;
  options: string[];
}

export interface SubcategoryTaxonomy {
  name: string;
  attributes: TaxonomyAttribute[];
}

/**
 * Generates a deterministic, accent-free attribute key while keeping
 * distinct attributes separate (e.g. "Material" -> "material" vs
 * "Material de la tapa" -> "material_de_la_tapa").
 */
export function toAttributeKey(label: string): string {
  const cleaned = (label || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'atributo';
}

function attr(label: string, options: string[]): TaxonomyAttribute {
  return {
    key: toAttributeKey(label),
    label,
    options,
  };
}

/**
 * Modular taxonomy for "Hogar y cocina" (32 exact subcategories):
 * categorias / Hogar y cocina / subcategorias / [Nombre] / atributos
 */
export const HOGAR_Y_COCINA_SUBCATEGORIES_TAXONOMY: SubcategoryTaxonomy[] = [
  // 1. Decoración del hogar
  {
    name: 'Decoración del hogar',
    attributes: [
      attr('Color', ['Negro', 'Blanco', 'Amarillo', 'Verde', 'Rojo', 'Azul', 'Marrón']),
      attr('Días festivos', ['Acción de gracias', 'Navidad', 'Halloween', 'Víspera de Todos los Santos']),
      attr('Material', ['Madera artificial', 'Madera', 'Acrílico', 'Plástico', 'Poliéster', 'Cloruro de polivinilo', 'PVC']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Funciona con pilas secas', 'Alimentado por USB', 'Enchufe para carga']),
      attr('Características de la batería', ['Sin batería', 'Batería recargable', 'Batería no recargable']),
      attr('Forma', ['Redondo', 'Desigual', 'Irregular', 'Oblongo', 'Cuadrado', 'Rectángulo', 'Óvalo']),
      attr('Temática', ['Fantasía', 'Animales', 'Flores', 'Familia', 'Anime', 'Romántico', 'Espacio', 'Dibujos animados']),
      attr('Ocasión', ['Boda y compromiso', 'Universal', 'Año Nuevo', 'Reunión', 'Aniversario', 'Baile', 'Boda', 'Despedida de soltero']),
      attr('Tipo de habitación', ['Variedad de habitaciones', 'Patio exterior', 'Sala de estar', 'Habitación', 'Sala de oración', 'Baño', 'Cocina']),
      attr('Tipo de montaje', ['Colgar en la pared', 'De mesa', 'Montaje en pared', 'Superficie de la mesa', 'Montaje en el suelo', 'Pared']),
      attr('¿Contiene Plantas Reales?', ['Sí', 'No']),
    ],
  },
  // 2. Ropa de cama
  {
    name: 'Ropa de cama',
    attributes: [
      attr('Tamaño de la cama', ['King', 'Queen', 'Matrimonial/doble', 'Individual', 'Standard', 'Doble/queen']),
      attr('Color', ['Gris', 'Blanco', 'Azul', 'Negro', 'Verde', 'Rosado', 'Púrpura']),
      attr('Material de la tapa', ['Poliéster', 'Algodón', 'Elastano', 'Viscosa', 'Acrílico', 'Polietileno', 'Nailon']),
      attr('Instrucciones de cuidado', ['Lavar a máquina', 'Lavar a mano únicamente', 'Limpia-manchas', 'Sólo limpieza en seco']),
      attr('Tipo de impresión', ['Números', 'Sin estampado', 'Activo', 'Red plana', 'Jet', 'Recubrimiento']),
      attr('Tipo de tejido', ['Terciopelo de leche', 'Terciopelo de cristal', 'Algodón Fino']),
      attr('Tipo de adorno', ['Volante fruncido', 'Encaje', 'Borla', 'Bola bola']),
      attr('Material de relleno', ['Espuma viscoelástica', 'Plumón', 'Pluma', 'Esponja', 'Espuma de poliuretano']),
      attr('Tipo de cierre', ['Cremallera', 'Costura cosida', 'Subir cremallera', 'Sobre', 'Envolvente']),
    ],
  },
  // 3. Utensilios de cocina
  {
    name: 'Utensilios de cocina',
    attributes: [
      attr('Color', ['Negro', 'Verde', 'Blanco', 'Azul', 'Gris', 'Amarillo', 'Rojo']),
      attr('Material', ['Acrílico', 'Plástico', 'Goma', 'Silicona', 'Acero inoxidable', 'Madera artificial', 'Madera']),
      attr('Días festivos', ['Acción de gracias', 'Navidad', 'Víspera de Todos los Santos', 'Pascua']),
      attr('Forma del artículo', ['Óvalo', 'Rectangular', 'Estrella', 'Octagonal', 'Redondo', 'Cuadrado']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Funciona con pilas secas', 'Carga USB (batería incorporada)', 'Alimentado por USB']),
      attr('Puede usarse para contacto con alimentos', ['Sí', 'No']),
      attr('Material de la tapa', ['Poliéster']),
      attr('Forma', ['Oblongo', 'Cuadrado', 'Irregular']),
    ],
  },
  // 4. Organización del hogar
  {
    name: 'Organización del hogar',
    attributes: [
      attr('Color', ['Blanco', 'Negro', 'Gris', 'Amarillo', 'Marrón', 'Verde', 'Azul']),
      attr('Material', ['Plástico', 'Poliéster', 'Madera', 'Acero inoxidable', 'Metálico', 'Hierro', 'Tela']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Funciona con pilas secas', 'Enchufe para carga', 'Carga USB (batería incorporada)']),
      attr('Tipo de montaje', ['Montaje en pared', 'De mesa', 'Montaje en el suelo', 'Muro', 'Independiente']),
      attr('Forma', ['Cilíndrico', 'Rectángulo', 'Cuadrado', 'Óvalo']),
      attr('Tipo de cierre', ['Tapa abatible', 'Sin cierre', 'Con clip', 'Cremallera', 'Magnético', 'Botón a presión']),
      attr('Días festivos', ['Acción de gracias', 'Navidad', 'Halloween', 'Víspera de Todos los Santos', 'Día de San Valentín']),
      attr('Mecanismo de apertura', ['Tapa de apretar', 'Tapa abierta', 'Pisar', 'Tapa de rosca', 'Sensor de movimiento', 'Extraíble', 'Elevación manual']),
    ],
  },
  // 5. Organización de cocina
  {
    name: 'Organización de cocina',
    attributes: [
      attr('Color', ['Negro', 'Azul', 'Verde', 'Blanco', 'Rojo', 'Púrpura', 'Naranja']),
      attr('Días festivos', ['Navidad', 'Acción de gracias', 'Halloween', 'Día de San Valentín', 'Graduación', 'Día del Padre', 'Pascua de Resurrección']),
      attr('Material', ['Acero inoxidable', 'Plástico', 'PP (Polipropileno)', 'Madera', 'Poliéster', 'Metal', 'Tela oxford', 'Silicona']),
      attr('Instrucciones de cuidado', ['Lavar a mano únicamente', 'Apto para lavavajillas', 'Apto para microondas']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Carga USB (batería incorporada)', 'Fuente de alimentación del enchufe del coche', 'Enchufe para carga']),
      attr('Forma', ['Redondo', 'Rectangular', 'Cuadrado', 'Cilíndrico', 'Barra recta', 'Irregular', 'Óvalo']),
      attr('Accesorios incluidos', ['Tapa', 'Aparato', 'Bolso Messenger', 'Bolsa', 'Bolso bandolera', 'Botella']),
      attr('Temática', ['Cumpleaños', 'Invierno', 'Espacio', 'Animales', 'Banderas', 'Anime', 'Fruta', 'Alfabeto', 'Dibujos animados', 'Vacaciones']),
      attr('Características', ['A prueba de fugas', 'Resistente a roturas', 'Correa de hombro fija', 'Cambio de color', 'Antideslizante']),
      attr('Estampado', ['Gráfico', 'Impresión de letras', 'Estampado Animal', 'Lunares']),
    ],
  },
  // 6. Cojines y decoración de sofá
  {
    name: 'Cojines y decoración de sofá',
    attributes: [
      attr('Color', ['Beige', 'Gris', 'Verde', 'Marrón', 'Blanco', 'Negro', 'Azul']),
      attr('Material de la tapa', ['Poliéster', 'Elastano', 'Algodón', 'Lino']),
      attr('Tipo de cierre', ['Banda elástica', 'Cremallera', 'Costura cosida', 'Cordón ajustable']),
      attr('Instrucciones de cuidado', ['Lavar a máquina o lavar a mano', 'Lavar a máquina', 'Lavar a mano únicamente', 'Limpia-manchas']),
      attr('Tipos de sofás compatibles', ['Sofá de tres plazas', 'Sofá de dos plazas', 'Sofá de cuatro plazas', 'Sofá seccional', 'Sillón']),
      attr('Tipo de tejido', ['Tela de fibra de leche', 'Felpa corta', 'Forro polar', 'Pana Shu', 'Chenille', 'Nailon poliéster pana']),
      attr('Tipo de adorno', ['Volante fruncido', 'Encaje', 'Borlas', 'Bola bola']),
      attr('Tipo de impresión', ['Números', 'Sin estampado', 'Activo', 'Red plana', 'Transferencia Térmica']),
    ],
  },
  // 7. Lavandería y accesorios
  {
    name: 'Lavandería y accesorios',
    attributes: [
      attr('Color', ['Negro', 'Blanco', 'Gris', 'Azul', 'Beige', 'Marrón', 'Rosado']),
      attr('Material', ['Polipropileno', 'Hierro forjado', 'Poliéster', 'No tejido', 'Plástico', 'Hierro', 'Acero inoxidable', 'Tela']),
      attr('Tipo de cierre', ['Tapa abatible', 'Cremallera', 'Sin cierre', 'Pestillo']),
      attr('Forma', ['Rectangular', 'Octagonal', 'Redondo', 'Alargado', 'Ocho lados']),
      attr('Tipo de montaje', ['Montaje en pared', 'Independiente', 'Montaje en el suelo', 'Colgar en la pared', 'Colgar']),
      attr('Forma del artículo', ['Rectángulo', 'Óvalo', 'Recto', 'Redondo', 'Esquina']),
      attr('Tipo de habitación', ['Variedad de habitaciones', 'Cuarto de lavado', 'Habitación', 'Baño', 'Sala de estar', 'Cocina']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Carga USB (batería incorporada)']),
    ],
  },
  // 8. Eventos y fiestas
  {
    name: 'Eventos y fiestas',
    attributes: [
      attr('Color', ['Rojo', 'Amarillo', 'Negro', 'Blanco', 'Azul', 'Verde', 'Rosado']),
      attr('Días festivos', ['Navidad', 'Año Nuevo', 'Acción de gracias', 'Universal', 'Halloween', 'Pascua', 'Otoño', 'Invierno']),
      attr('Ocasión', ['Cumpleaños', 'Boda', 'Despedida de soltera', 'Día de San Valentín', 'Baby Shower', 'Aniversario', 'Universal', 'Despedida de soltero', 'Graduación']),
      attr('Material', ['Poliéster', 'Papel', 'Fibra de poliéster', 'Plástico', 'Bambú', 'PP (Polipropileno)', 'Acrílico']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Funciona con pilas secas', 'Alimentado por USB']),
      attr('Grupo de edad aplicable', ['18 Años+', '14 Años+', '3 años+', '8 años+', '0 años+', '12 meses+']),
      attr('Temática', ['Carnavales', 'Princesa', 'Superhéroe', 'Árbol de Navidad', 'Occidental', 'Animales', 'Roca']),
      attr('Material del globo', ['Emulsión', 'Película de aluminio', 'Película de poliéster', 'Caucho', 'Papel de aluminio', 'Polivinilclorurado']),
    ],
  },
  // 9. Decoración de temporada
  {
    name: 'Decoración de temporada',
    attributes: [
      attr('Color', ['Blanco', 'Rojo', 'Amarillo', 'Verde', 'Azul', 'Rosado', 'Negro']),
      attr('Días festivos', ['Navidad', 'Acción de gracias', 'Año Nuevo', 'Víspera de Todos los Santos', 'Día de San Valentín']),
      attr('Material', ['Madera artificial', 'Acrílico', 'Plástico', 'Madera', 'Vidrio', 'Metal', 'Resina', 'Poliéster']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Enchufe para carga', 'Funciona con pilas secas', 'Alimentado por USB']),
      attr('Ocasión', ['Día de San Valentín', 'Boda', 'Compromiso', 'Día de Acción de Gracias', 'Cumpleaños', 'Halloween', 'Universal', 'Año nuevo', 'Boda y compromiso', 'Baile', 'Aniversario']),
      attr('Características de la batería', ['Sin batería', 'Batería no recargable', 'Batería solar', 'Batería recargable']),
      attr('Temática', ['Animales', 'Espacio', 'Flores', 'Anime', 'Romántico', 'Cuento de hadas', 'Vacaciones', 'Religioso', 'Familia']),
      attr('Método para adjuntar', ['Colgante', 'Colgado', 'Acortar']),
      attr('Tipo de montaje', ['Colgar en la pared', 'Superficie de la mesa', 'De mesa', 'Instalación de puerta']),
    ],
  },
  // 10. Baño
  {
    name: 'Baño',
    attributes: [
      attr('Color', ['Negro', 'Blanco', 'Gris', 'Beige', 'Azul', 'Verde', 'Marrón']),
      attr('Material', ['Terciopelo', 'Vinilo', 'Cloruro de polivinilo', 'Plástico', 'Poliéster', 'PVC', 'Vellón de coral']),
      attr('Estampado', ['Cuadriculado', 'Caricaturas', 'Patrones geométricos', 'Impreso', 'Flores', 'Estampado animal', 'Geométrico']),
      attr('Tipo de montaje', ['Autoadhesivo', 'Montaje en pared', 'Encimera', 'Instalación suspendida', 'Soporte de escritorio', 'Para colgar', 'Soporte para tocador']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Carga USB (batería incorporada)', 'Funciona con pilas secas', 'Alimentado por USB']),
      attr('Forma', ['Rectangular', 'Irregular', 'Desigual', 'Cuadrado', 'Oblongo']),
      attr('Superficie recomendada', ['Plástico', 'Cerámica', 'Vidrio']),
      attr('Material de la alfombra de baño', ['Poliéster', 'Arcilla de diatomeas', 'Terciopelo']),
    ],
  },
  // 11. Comedor y entretenimiento
  {
    name: 'Comedor y entretenimiento',
    attributes: [
      attr('Color', ['Negro', 'Amarillo', 'Blanco', 'Rojo', 'Gris', 'Verde', 'Azul']),
      attr('Material', ['Plástico', 'Acero inoxidable', 'Cerámica', 'Madera', 'Metálico', 'PS (poliestireno)', 'PP (Polipropileno)', 'Bambú']),
      attr('Días festivos', ['Acción de gracias', 'Navidad', 'Halloween', 'Pascua de Resurrección']),
      attr('Forma', ['Oblongo', 'Redondo', 'Cuadrado', 'Rectangular', 'Óvalo', 'Forma de L']),
      attr('Temática', ['Novedad', 'Vacaciones', 'Flores', 'Animales', 'Romántico', 'Hortalizas', 'Frutas', 'Plantas']),
      attr('Puede usarse para contacto con alimentos', ['Sí', 'No']),
      attr('Material de la tapa', ['Poliéster', 'Elastano', 'Vinilo', 'Cloruro de polivinilo', 'Poliamida', 'Sintético']),
      attr('Acabado de vajilla', ['Grabado', 'Pulido', 'Recubierto con PVD', 'Barnizado', 'Revestimiento de titanio']),
    ],
  },
  // 12. Toallas y cortinas de ducha
  {
    name: 'Toallas y cortinas de ducha',
    attributes: [
      attr('Color', ['Gris', 'Azul', 'Blanco', 'Verde', 'Marrón', 'Rojo', 'Negro']),
      attr('Material', ['Vellón de coral', 'Microfibra', 'Tejido', 'Mezcla de poliéster', 'Plástico', 'Algodón']),
      attr('Estampado', ['Patrones geométricos', 'Impreso', 'Rayas', 'Cuadriculado', 'Sólido', 'Lunares', 'Emparchado', 'Plaid']),
      attr('Forma', ['Oblongo', 'Cuadrado', 'Redondo']),
      attr('Instrucciones de cuidado', ['Lavar a máquina', 'Lavar a mano únicamente', 'Línea seca', 'Limpieza con toallas']),
      attr('Material de la cortina', ['Poliéster', 'Polietileno']),
      attr('Tipo de tejido', ['Tejido', 'Neutro', 'Jacquard', 'Mechudo']),
      attr('Accesorios incluidos', ['Ojal', 'Gancho', 'Componentes múltiples', 'Sin componentes']),
      attr('Días festivos', ['Navidad', 'Universal', 'Víspera de Todos los Santos', 'Acción de gracias']),
    ],
  },
  // 13. Ventanas y cortinas
  {
    name: 'Ventanas y cortinas',
    attributes: [
      attr('Color', ['Gris', 'Beige', 'Negro', 'Blanco', 'Azul', 'Verde', 'Rojo']),
      attr('Material', ['Poliéster', 'Vinilo', 'Cloruro de polivinilo', 'PVC', 'PET', 'Plástico']),
      attr('Estampado', ['Flores', 'Geométrico', 'Dibujos animados', 'Estampado Animal', 'Gráfico', 'Lámina']),
      attr('Tipo de habitación', ['Variedad de habitaciones', 'Sala de estar', 'Cocina', 'Oficina en casa', 'Balcón']),
      attr('Opacidad', ['Semitransparente', 'Filtrado de luz', 'Blackout', 'Transparente']),
      attr('Tipo de suspensión', ['Bolsillo para barra', 'Ojal superior', 'Gancho y anillo', 'Toque arriba']),
      attr('Instrucciones de cuidado', ['Lavar a máquina', 'Lavar a mano únicamente', 'No usar blanqueador', 'Limpieza con toallas']),
      attr('Tipo de tejido', ['Poliéster', 'Pongee de poliéster', 'Franela', 'Trilón', 'Quan Duoli', 'Alta precisión', 'Chenille']),
    ],
  },
  // 14. Iluminación y accesorios
  {
    name: 'Iluminación y accesorios',
    attributes: [
      attr('Color', ['Blanco', 'Negro', 'Amarillo', 'Azul', 'Verde', 'Púrpura', 'Rojo']),
      attr('Fuente de alimentación', ['Alimentado por USB', 'Uso sin electricidad', 'Alimentado por batería (sin enchufe)', 'Cableado']),
      attr('Características de la batería', ['Sin batería', 'Batería recargable', 'Batería no recargable', 'Batería solar']),
      attr('Material', ['Plástico', 'Acrílico', 'Metálico']),
      attr('Propiedades inalámbricas', ['Con función de sensor de infrarrojos', 'Con función RFID', 'Contiene función de aplicación']),
      attr('¿Se vende con un control remoto?', ['Sí', 'No']),
      attr('Tipo de montaje', ['Autónomo', 'Colgar en la pared', 'Instalación semiempotrada', 'Encimera', 'Broche de presión', 'De fácil instalación']),
      attr('Modo de control', ['Cambiar', 'Presionar el botón', 'Sensor de movimiento', 'Touch', 'Control remoto', 'Alternar']),
      attr('Modo de color', ['Un color (no blanco, el color no cambia)', 'Blanco (el color no cambia)', 'Luz de tres colores que cambia', 'Varios colores (no blanco)']),
      attr('Material de la pantalla', ['Plástico', 'Hierro', 'Silicona', 'Vidrio', 'Cristal', 'Policarbonato', 'Caparazón', 'Lino', 'Tela']),
      attr('Contiene fuente de luz', ['Sí', 'No']),
    ],
  },
  // 15. Tapetes y alfombras
  {
    name: 'Tapetes y alfombras',
    attributes: [
      attr('Color', ['Gris', 'Negro', 'Beige', 'Marrón', 'Blanco', 'Azul', 'Verde']),
      attr('Días festivos', ['Acción de gracias', 'Navidad', 'Víspera de Todos los Santos']),
      attr('Material', ['Poliéster', 'PVC', 'PP (Polipropileno)', 'Plástico', 'Pegamento caliente', 'PC (policarbonato)', 'TPR']),
      attr('Instrucciones de cuidado', ['Lavar a máquina', 'Lavar a mano únicamente', 'Sólo limpieza en seco']),
      attr('Forma', ['Rectangular', 'Desigual', 'Irregular', 'Semicircular', 'Redondo', 'Cuadrado']),
      attr('Estampado', ['Color liso', 'Cuadriculado', 'Flores', 'Rayas', 'A cuadros', 'Plaid', 'Cuadros bicolor', 'Cachemir', 'Lunares']),
      attr('Tipo de tejido', ['Tejido', 'Tejido plano', 'Trenzado', 'No tejido', 'Mechudo', 'Fieltro', 'Enganchado']),
      attr('Tipo de manufactura', ['Hecho a máquina', 'Hecho a mano']),
      attr('Material del respaldo', ['Cloruro de polivinilo', 'PVC', 'Polipropileno', 'Caucho', 'Goma', 'TPR', 'Moldura de puntos']),
    ],
  },
  // 16. Manteles y paños de cocina
  {
    name: 'Manteles y paños de cocina',
    attributes: [
      attr('Color', ['Negro', 'Blanco', 'Verde', 'Rojo', 'Amarillo', 'Azul', 'Beige']),
      attr('Material', ['Poliéster', 'Seda de la leche', 'Lino', 'Papel', 'Madera']),
      attr('Material de la tapa', ['Poliéster', 'Elastano', 'Lino', 'Cloruro de polivinilo', 'Rayón', 'Algodón', 'Viscosa', 'Yute']),
      attr('Forma', ['Rectangular', 'Redondo', 'Oblongo', 'Cuadrado', 'Forma de L', 'Inusual', 'Óvalo']),
      attr('Días festivos', ['Navidad', 'Otoño', 'Víspera de Todos los Santos', 'Acción de gracias', 'Invierno']),
      attr('Tipo de tejido', ['Tela de fibra de leche', 'Tela de poliéster', 'Cáñamo de imitación', 'Pongee de poliéster', 'Tejido']),
      attr('Instrucciones de cuidado', ['Lavar a mano únicamente', 'Lavar a máquina', 'Lavar a mano o limpieza en seco profesional']),
    ],
  },
  // 17. Sartenes y ollas
  {
    name: 'Sartenes y ollas',
    attributes: [
      attr('Color', ['Negro', 'Rojo', 'Gris', 'Verde', 'Blanco', 'Azul', 'Amarillo']),
      attr('Material', ['Antiadherente', 'Acero inoxidable', 'Plástico', 'Hierro fundido', 'Poliéster', 'Vidrio', 'Esmalte', 'Fieltro']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Enchufe para carga']),
      attr('Material del mango', ['Hierro fundido', 'Acero inoxidable', 'Madera']),
      attr('Instrucciones de cuidado', ['Apto para lavavajillas', 'Lavar a mano únicamente', 'Horno seguro', 'Apto para microondas']),
      attr('Características', ['Incluye tapa']),
      attr('¿Tiene capa inferior externa?', ['Sí', 'No']),
      attr('Recubrimiento interior', ['A base de agua (Teflon)', 'Sin recubrimiento', 'A base de agua (piedra pómez)', 'Recubrimiento de panal']),
      attr('Puede usarse para contacto con alimentos', ['Sí', 'No']),
    ],
  },
  // 18. Suministros de limpieza
  {
    name: 'Suministros de limpieza',
    attributes: [
      attr('Color', ['Blanco', 'Azul', 'Negro', 'Gris', 'Verde', 'Rosado', 'Amarillo']),
      attr('Escenario aplicable', ['Cocina', 'Baño', 'Habitación', 'Sala de estar', 'Vidrio', 'Exterior', 'Auto', 'Pared', 'Patio']),
      attr('Material', ['Microfibra', 'Poliéster', 'Plástico', 'Nitrilo', 'PP (Polipropileno)', 'PVC', 'Sintético', 'Acero inoxidable']),
      attr('Forma', ['Oblongo', 'Cuadrado']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Carga USB (batería incorporada)', 'Alimentado por USB']),
      attr('Temática de la toalla', ['Espacio', 'Dibujos animados', 'Flores', 'Caricaturas', 'Personajes', 'Alimento', 'Animales', 'Fantasía']),
      attr('Cantidad de productos', ['1', '>1']),
    ],
  },
  // 19. Cristalería y copas
  {
    name: 'Cristalería y copas',
    attributes: [
      attr('Color', ['Negro', 'Azul', 'Blanco', 'Verde', 'Rojo', 'Rosado', 'Amarillo']),
      attr('Días festivos', ['Navidad', 'Acción de gracias', 'Día del Padre', 'Día de la Madre', 'Víspera de Todos los Santos', 'Graduación']),
      attr('Material', ['Cerámica', 'Acero inoxidable', 'Vidrio', 'Plástico', 'PP (Polipropileno)']),
      attr('Reutilizable', ['Reutilizable', 'Desechable']),
      attr('Uso recomendado', ['Bebida fría', 'Comida', 'Oficina', 'Leer', 'Camping', 'Exterior', 'Relajante', 'Interior', 'Bebida caliente', 'Dormir']),
      attr('Instrucciones de cuidado', ['Lavar a mano únicamente', 'Lavar a máquina', 'Apto para lavavajillas']),
      attr('Estampado de producto', ['Con estampado', 'Sin estampado']),
      attr('Temática', ['Cumpleaños', 'Animales', 'Novedad', 'Flores', 'Vacaciones', 'Boda', 'Invierno', 'Hawaiana', 'Plantas']),
      attr('Estampado', ['Gráfico', 'Estampado Animal', 'Impresión de letras', 'Geométrico', 'Rayas']),
      attr('Forma', ['Redondo', 'Óvalo', 'Forma de U', 'Cónico', 'Cuadrado', 'Hexagonal', 'Reloj de arena']),
    ],
  },
  // 20. Utensilios para hornear
  {
    name: 'Utensilios para hornear',
    attributes: [
      attr('Color', ['Rosado', 'Azul', 'Rojo', 'Blanco', 'Gris', 'Verde', 'Negro']),
      attr('Días festivos', ['Acción de gracias', 'Navidad', 'Víspera de Todos los Santos', 'Pascua']),
      attr('Material', ['Silicona', 'Plástico', 'Papel', 'Acero inoxidable', 'Acero al carbono', 'Antiadherente', 'Metal']),
      attr('Características', ['Horno', 'Manual', 'Guía de instrucciones', 'Resistente al óxido', 'Freidora']),
      attr('Forma del artículo', ['Redondo', 'Rectangular', 'Oblongo', 'Corazón', 'Flores', 'Óvalo', 'Anillo']),
      attr('Ocasión', ['Cumpleaños', 'Año Nuevo', 'Boda', 'Día de San Valentín', 'Día de la Independencia', 'Estreno de casa']),
      attr('Uso específico', ['Galletas para hornear', 'Pastelería', 'Pan de molde', 'Cupcakes', 'Gomitas', 'Fruta']),
      attr('Puede usarse para contacto con alimentos', ['Sí', 'No']),
      attr('Temática', ['Animales', 'Plantas', 'Princesa', 'Boda', 'Invierno']),
    ],
  },
  // 21. Cobijas
  {
    name: 'Cobijas',
    attributes: [
      attr('Color', ['Gris', 'Verde', 'Blanco', 'Azul', 'Beige', 'Rosado', 'Marrón']),
      attr('Material de la tapa', ['Poliéster', 'Algodón', 'Acrílico', 'Elastano']),
      attr('Temporada', ['Todas las temporadas', 'Invierno', 'Verano', 'Otoño']),
      attr('Tipo de tejido', ['Franela', 'Algodón Fino', 'Terciopelo de leche', 'Tafetán', 'Terciopelo tallado', 'Hilo doble/multicapa']),
      attr('Estampado', ['Impreso', 'Patrones geométricos', 'Rayas', 'Cuadriculado', 'Flores', 'Plaid', 'Lunares', 'Sólido']),
      attr('Tipo de adorno', ['Borlas', 'Bola bola', 'Volante fruncido']),
      attr('Tipo de impresión', ['Números', 'Sin estampado', 'Activo', 'Red plana']),
      attr('Temática', ['Película', 'Dibujos animados', 'Ocasión', 'Espacio', 'Flores', 'Anime', 'Animales', 'Fantasía']),
    ],
  },
  // 22. Arte mural
  {
    name: 'Arte mural',
    attributes: [
      attr('Color', ['Negro', 'Amarillo', 'Blanco', 'Verde', 'Multicolor']),
      attr('Habitación recomendada', ['Habitación', 'Restaurantes', 'Sala de estar', 'Cocina', 'Baño', 'Oficina en casa', 'Aula', 'Comedor']),
      attr('Forma de arte mural', ['Póster', 'Impresión de arte', 'Decoración para colgar en la pared', 'Foto', 'Pintura', 'Escultura colgante', 'Cuadro']),
      attr('Temática', ['De moda', 'Paisaje', 'Animales', 'Religioso', 'Espacio', 'Caricaturas', 'Película', 'Gente', 'Música', 'Anime']),
      attr('Tipo de marco', ['Sin marco', 'Lienzo decorativo', 'Enmarcado', 'Lienzo envuelto', 'Marco individual']),
      attr('Temporada', ['Otoño', 'Invierno', 'Primavera', 'Verano']),
      attr('Uso interior / exterior', ['Interior', 'Exterior']),
      attr('Material de superficie artística', ['Lienzo', 'Lona', 'Papel', 'Plástico']),
      attr('Orientación', ['Retrato', 'Horizontal']),
      attr('Medio artístico', ['Tinta', 'Aceite', 'Acuarela', 'Lacado', 'Pintado', 'Acrílico']),
      attr('Días festivos', ['Navidad', 'Universal', 'Halloween', 'Pascua', 'Año Nuevo', 'Víspera de Todos los Santos']),
    ],
  },
  // 23. Climatización
  {
    name: 'Climatización',
    attributes: [
      attr('Color', ['Negro', 'Blanco', 'Verde', 'Azul', 'Gris', 'Rosado', 'Amarillo']),
      attr('Material', ['Poliéster', 'PVC', 'Fieltro', 'ABS', 'PET', 'Plástico']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Carga USB (batería incorporada)', 'Funciona con pilas secas', 'Alimentado por USB']),
      attr('Días festivos', ['Día de San Valentín', 'Año Nuevo', 'Pascua de Resurrección', 'Universal', 'Navidad']),
      attr('Características de la batería', ['Sin batería', 'Batería recargable', 'Batería no recargable']),
      attr('Forma', ['Rectangular', 'Desigual', 'Cuadrado']),
      attr('Estampado', ['Cuadriculado', 'Plaid', 'Flores']),
    ],
  },
  // 24. Cafetería
  {
    name: 'Cafetería',
    attributes: [
      attr('Color', ['Negro', 'Blanco', 'Amarillo', 'Azul', 'Verde', 'Gris', 'Marrón']),
      attr('Material', ['Acero inoxidable', 'Vidrio', 'Cerámica', 'Plástico', 'Tela', 'ABS', 'Madera', 'Hierro']),
      attr('Días festivos', ['Acción de gracias', 'Navidad', 'Pascua de Resurrección', 'Halloween', 'Víspera de Todos los Santos']),
      attr('Acabado de vajilla', ['Grabado', 'Recubierto con PVD', 'Pulido', 'Revestimiento de titanio']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Enchufe para carga', 'Carga USB (batería incorporada)', 'Funciona con pilas secas']),
      attr('Temática', ['Novedad', 'Juego', 'Amor', 'Navidad', 'Animales', 'Vacaciones', 'Ocasión', 'Plantas', 'Alimento']),
      attr('Puede usarse para contacto con alimentos', ['Sí', 'No']),
      attr('Voltaje', ['110 V', '120V', '110V-220V', '≤36 V', '110V-127V']),
      attr('Capacidad', ['<1L', '1-10L', '3 tazas', '9 tazas', '12 tazas']),
    ],
  },
  // 25. Electrodomésticos chicos
  {
    name: 'Electrodomésticos chicos',
    attributes: [
      attr('Color', ['Negro', 'Blanco', 'Gris', 'Azul', 'Verde', 'Rojo', 'Rosado']),
      attr('Material', ['Poliéster', 'Acero inoxidable', 'PET', 'PP (Polipropileno)', 'Plástico']),
      attr('Puede usarse para contacto con alimentos', ['Sí', 'No']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Enchufe para carga', 'Carga USB (batería incorporada)', 'Alimentado por USB']),
      attr('Voltaje', ['110 V', '110V-220V', '≤36 V', '120V', '110 V-240 V']),
      attr('Tipo de clavija', ['Enchufe Tipo A (US Dos clavijas)', 'Enchufe tipo B (Estándar estadounidense de tres clavijas)', 'Enchufe americano']),
      attr('Forma', ['Cuadrado', 'Redondo']),
      attr('Capacidad', ['<1L', '1-10L', '>10L', '1 taza', '2 tazas']),
    ],
  },
  // 26. Termos y vasos portátiles
  {
    name: 'Termos y vasos portátiles',
    attributes: [
      attr('Color', ['Púrpura', 'Azul', 'Verde', 'Negro', 'Rosado', 'Blanco', 'Naranja']),
      attr('Días festivos', ['Acción de gracias', 'Día del Padre', 'Graduación', 'Día de la Madre', 'Navidad', 'Halloween', 'Pascua de Resurrección']),
      attr('Material', ['Plástico', 'PC (policarbonato)', 'Acero Inoxidable 304']),
      attr('Instrucciones de cuidado', ['Lavar a mano únicamente', 'Lavar a máquina', 'Apto para lavavajillas']),
      attr('Características', ['A prueba de fugas', 'Peso ligero', 'Popote', 'Sellado', 'Botón', 'Congelable', 'Aislante']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Carga USB (batería incorporada)', 'Alimentado por USB']),
      attr('Características de la batería', ['Sin batería', 'Batería recargable']),
      attr('Tipo de deporte', ['Senderismo', 'Ciclismo', 'Fútbol', 'Correr', 'Baloncesto', 'Natación', 'Hockey sobre hierba', 'Tenis']),
    ],
  },
  // 27. Artículos del hogar para niños
  {
    name: 'Artículos del hogar para niños',
    attributes: [
      attr('Color', ['Verde', 'Azul', 'Blanco', 'Rosado', 'Amarillo', 'Negro', 'Gris']),
      attr('Grupo de edad aplicable', ['0 años+', '12 meses+', '2 años+', '3 años+', '6 años+', '12 años+', '14 años+', '18 años+']),
      attr('Material', ['PC (policarbonato)', 'Poliéster', 'Cloruro de polivinilo', 'PVC']),
      attr('Instrucciones de cuidado', ['Lavar a máquina', 'Lavar a mano únicamente', 'Limpia-manchas', 'Sólo limpieza en seco']),
      attr('Tipo de tejido', ['Tejido cepillado', 'Felpa corta', 'Franela', 'Pongee de poliéster', 'Peluche', 'Tejido plano', 'Punto grueso', 'Neutro', 'Jacquard']),
      attr('Tipo de suspensión', ['Bolsillo para barra', 'Ojal superior']),
    ],
  },
  // 28. Aspiradoras y cuidado de pisos
  {
    name: 'Aspiradoras y cuidado de pisos',
    attributes: [
      attr('Color', ['Negro', 'Blanco', 'Azul', 'Gris', 'Amarillo', 'Verde', 'Naranja']),
      attr('Material', ['Plástico', 'Paño', 'PP (Polipropileno)', 'ABS', 'Papel', 'Esponja']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Carga USB (batería incorporada)', 'Enchufe para carga', 'Alimentado por USB']),
      attr('Características de la batería', ['Batería recargable', 'Sin batería', 'Batería no recargable']),
      attr('Accesorios incluidos', ['Estuche de accesorios', 'Componentes múltiples', 'Herramienta para hendiduras', 'Adaptador', 'Fijación al suelo', 'Plumero', 'Accesorio de tapicería']),
      attr('Voltaje', ['≤36 V', '110 V', '110 V-240 V', '120V', '110V-127V']),
      attr('Tipo de cable de vacío', ['Sin cable', 'Con cable']),
    ],
  },
  // 29. Catering y desechables (9 attributes with EMPTY value lists to fill manually later)
  {
    name: 'Catering y desechables',
    attributes: [
      attr('Color', []),
      attr('Días festivos', []),
      attr('Material', []),
      attr('Ocasión', []),
      attr('Revestimiento', []),
      attr('Capa', []),
      attr('Fuente de alimentación', []),
      attr('Instrucciones de cuidado', []),
      attr('Tipo de cierre', []),
    ],
  },
  // 30. Humidificadores
  {
    name: 'Humidificadores',
    attributes: [
      attr('Color', ['Blanco', 'Negro', 'Rosado', 'Verde', 'Amarillo', 'Púrpura', 'Azul']),
      attr('Material', ['PP (Polipropileno)', 'ABS', 'Plástico', 'PC (policarbonato)', 'Bambú']),
      attr('Fuente de alimentación', ['Alimentado por USB', 'Uso sin electricidad', 'Carga USB (batería incorporada)', 'Enchufe para carga']),
      attr('Modo de empleo', ['Bolsa/caja deshumidificadora colgante', 'Desecante para embalaje']),
      attr('Formato', ['Sólido']),
      attr('Principio de funcionamiento', ['Adsorción Física']),
      attr('Voltaje', ['≤36 V', '110 V']),
      attr('Tipo de habitación', ['Variedad de habitaciones', 'Habitación', 'Sala de estar']),
      attr('Tipo de niebla', ['Difusor niebla fría', 'Niebla doble']),
      attr('Método de humidificación', ['Ultrasónico', 'Evaporador', 'Vaporizador']),
    ],
  },
  // 31. Licorería
  {
    name: 'Licorería',
    attributes: [
      attr('Color', ['Negro', 'Amarillo', 'Azul', 'Verde', 'Rojo', 'Marrón', 'Púrpura']),
      attr('Días festivos', ['Navidad', 'Día del Padre', 'Día de Acción de Gracias', 'Oktoberfest', 'Víspera de Todos los Santos']),
      attr('Material', ['PVC', 'Acero inoxidable', 'Bambú', 'Madera', 'Papel', 'PP (Polipropileno)', 'Plástico', 'Poliéster']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Funciona con pilas secas', 'Alimentado por USB', 'Enchufe para carga']),
      attr('Puede usarse para contacto con alimentos', ['Sí', 'No']),
      attr('Tipo de madera', ['Madera compuesta', 'Registro', 'Leña']),
      attr('Características de la batería', ['Sin batería', 'Batería recargable']),
      attr('Ocasión', ['Universal', 'Despedida de soltera', 'Boda', 'Aniversario', 'Cumpleaños', 'Jubilación']),
    ],
  },
  // 32. Planchas y vaporizadores
  {
    name: 'Planchas y vaporizadores',
    attributes: [
      attr('Color', ['Blanco', 'Negro', 'Gris', 'Azul', 'Verde', 'Marrón', 'Rosado']),
      attr('Material', ['Poliéster', 'Plástico', 'Metal', 'Tela', 'ABS', 'Metálico']),
      attr('Fuente de alimentación', ['Uso sin electricidad', 'Enchufe para carga', 'Alimentado por USB']),
      attr('Estampado', ['Cuadriculado', 'Plaid', 'Geométrico', 'Flores']),
      attr('Tipo de cierre', ['Sin cierre']),
      attr('Accesorios incluidos', ['Ninguno']),
      attr('Voltaje', ['110 V', '110 V-240 V', '120V', '≤36 V']),
      attr('Tipo de clavija', ['Enchufe Tipo A (US Dos clavijas)', 'Enchufe tipo B (Estándar estadounidense de tres clavijas)', 'Enchufe americano']),
      attr('Características de la batería', ['Sin batería']),
    ],
  },
];

function normalizeKey(str: string): string {
  return (str || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Unified, deduplicated attribute pool across all 32 "Hogar y cocina" subcategories.
 * Reuses shared attributes ("Color", "Material", etc.) while keeping distinct ones
 * separate ("Material" vs "Material de la tapa").
 */
export const HOGAR_Y_COCINA_UNIFIED_ATTRIBUTES: TaxonomyAttribute[] = (() => {
  const map = new Map<string, TaxonomyAttribute>();
  const seenVals = new Map<string, Set<string>>();
  const order: string[] = [];

  for (const sub of HOGAR_Y_COCINA_SUBCATEGORIES_TAXONOMY) {
    for (const a of sub.attributes) {
      if (!map.has(a.key)) {
        map.set(a.key, { key: a.key, label: a.label, options: [] });
        seenVals.set(a.key, new Set<string>());
        order.push(a.key);
      }
      const target = map.get(a.key)!;
      const seen = seenVals.get(a.key)!;
      for (const opt of a.options) {
        const cleanOpt = (opt || '').trim();
        if (!cleanOpt) continue;
        const optKey = normalizeKey(cleanOpt);
        if (seen.has(optKey)) continue;
        seen.add(optKey);
        target.options.push(cleanOpt);
      }
    }
  }

  return order.map((k) => map.get(k)!);
})();

const SUBCATEGORY_MAP = new Map<string, TaxonomyAttribute[]>(
  HOGAR_Y_COCINA_SUBCATEGORIES_TAXONOMY.map((s) => [normalizeKey(s.name), s.attributes])
);

/**
 * Returns the exact attribute list for "Hogar y cocina" + selected subcategory,
 * or the unified deduplicated attribute list if no subcategory is selected yet.
 */
export function getHogarYCocinaAttributes(subcategory?: string): TaxonomyAttribute[] {
  const key = normalizeKey(subcategory || '');
  if (key && SUBCATEGORY_MAP.has(key)) {
    return SUBCATEGORY_MAP.get(key)!;
  }
  return HOGAR_Y_COCINA_UNIFIED_ATTRIBUTES;
}
