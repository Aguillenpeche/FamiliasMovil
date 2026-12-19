const blanco = { id: 'blanco', nombre: 'Blanco', color: '#ffffff' };
const noche = { id: 'noche', nombre: 'Noche', color: '#0e151f' };

export const temas = [
  { id: 'auto', nombre: 'Auto', color: `linear-gradient(135deg, ${blanco.color} 49%, ${noche.color} 51%) border-box no-repeat` },
  blanco,
  { id: 'claro', nombre: 'Claro', color: '#faf6ef' },
  noche,
];

// El antiguo valor «azul» y las instalaciones nuevas pasan a Blanco.
export function temaInicial(id) {
  return temas.find((tema) => tema.id === id) ?? blanco;
}

// Solo se guarda la elección. El fondo de Auto puede cambiar con la app abierta.
export function temaEfectivo(tema, oscuro) {
  if (tema.id !== 'auto') return tema;
  return oscuro ? noche : blanco;
}
