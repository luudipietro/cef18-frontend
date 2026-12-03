# cef18-frontend

**Vista** (patrón MVC) del Sistema de Gestión de Cobros, Pago a Profesores y Caja Diaria del
**Club Educador de Fútbol 18**. Es una aplicación de página única (SPA) en React + TypeScript que consume
la API del repositorio `cef18-backend`.

## Concepto de interfaz: «Camisetas numeradas + Recibo en vivo»

- Sin barra lateral: los módulos son **dorsales** en la barra superior — (1) Socios, (2) Cobros,
  (3) Profes, (4) Caja — y se eligen también con las teclas 1 a 4.
- Cada socio se muestra como un **carnet** con su **temporada**: 12 casilleros con el estado de cada cuota
  (pagada, adeudada, anulada, a generar).
- En el cobro, a la derecha del carnet, un **recibo se arma en vivo** a medida que se marcan los cargos,
  con descuentos y división entre métodos de pago. El mismo recibo es el comprobante imprimible.
- Identidad del club: azul `#12224F`, amarillo `#FDE036`, escudo y logotipos oficiales; tipografía
  cuadrada (Chakra Petch) para números y títulos, Outfit para el texto.

## Atajos de teclado

| Tecla | Acción |
|---|---|
| 1 · 2 · 3 · 4 | Cambiar de módulo |
| / | Ir a la búsqueda |
| N | Nuevo socio |
| ↑ ↓ ← → + Enter | Elegir un socio de los resultados |
| Espacio | Marcar / desmarcar un cargo |
| Ctrl + Enter | Cobrar |
| P | Imprimir el comprobante |
| Esc | Volver |

## Puesta en marcha

Requisitos: Node 20+ y el backend corriendo (ver `cef18-backend`).

```powershell
npm install
copy .env.example .env      # VITE_API_URL=http://localhost:8000
npm run dev                 # http://localhost:5173
```

`npm run build` verifica tipos y genera la versión de producción en `dist/`.

## Estructura

```
src/
  api/          cliente de la API (token JWT) y tipos
  auth/         sesión del usuario
  components/   barra de dorsales, carnet, temporada, recibo en vivo
  views/        Login, Socios (búsqueda), SocioForm (alta/modificación), Cobro, Comprobante
  assets/       escudo y logotipos del club
```
