export const temas = [
  { id: 'blanco', nombre: 'Blanco', color: '#ffffff' },
  { id: 'claro', nombre: 'Claro', color: '#faf6ef' },
  { id: 'noche', nombre: 'Noche', color: '#0e151f' },
];

// El antiguo valor «azul» y las instalaciones nuevas pasan a Blanco.
export function temaInicial(id) {
  return temas.find((tema) => tema.id === id) ?? temas[0];
}
