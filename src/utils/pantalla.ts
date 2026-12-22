/** Pantalla táctil (celular o tablet): ahí no conviene enfocar la búsqueda al entrar, porque abre el teclado y tapa la lista. */
export const esTactil = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
