# cef18-frontend

**Vista** (patrón MVC) del Sistema de Gestión de Cobros, Pago a Profesores y Caja Diaria del
**Club Educador de Fútbol 18**. Es una aplicación de página única (SPA) en React + TypeScript que consume
la API del repositorio `cef18-backend`.

## Concepto de interfaz: «Camisetas numeradas + Recibo en vivo»

- Sin barra lateral: los módulos son **dorsales** en la barra superior — (1) Socios, (2) Cobros,
  (3) Profes, (4) Caja — y se eligen también con **Alt + 1…4**.
- Los socios se muestran como **carnets** con su **temporada** (12 casilleros con el estado de cada cuota:
  pagada, adeudada, anulada, a generar) o, si se prefiere, como **lista**.
- En el cobro, a la derecha de los datos del socio, un **recibo en blanco y negro se arma en vivo** a medida
  que se marcan los cargos, con descuentos y división entre métodos de pago. Antes de registrar el cobro se
  pide **confirmación**. El comprobante impreso también es en blanco y negro.
- Regla del club: no se cobra la cuota social sin el seguro pagado (si va en cuotas, alcanza la primera);
  la pantalla lo avisa y ofrece agregar el seguro.
- **Gestión de usuarios** (solo administrador): acceso «⚙ Usuarios» en la barra superior; alta, edición de
  datos y rol, activar / desactivar y restablecer contraseña.
- Identidad del club: azul `#12224F`, amarillo `#FDE036`, escudo y logotipos oficiales; tipografías del
  club: **Jedar** (números y títulos) y **Brandon Grotesque** (textos).

## Atajos de teclado

Funcionan aunque el cursor esté en un campo de texto. Se usa **Alt** porque el navegador reserva
Ctrl+N (ventana nueva) y Ctrl+1…8 (pestañas).

| Tecla | Acción |
|---|---|
| Alt + 1 · 2 · 3 · 4 | Cambiar de módulo |
| Alt + B | Ir a la búsqueda |
| Alt + N | Nuevo socio |
| Alt + U | Gestión de usuarios (solo administrador) |
| ↑ ↓ (← → en carnets) + Enter | Elegir un socio de los resultados |
| Espacio | Marcar / desmarcar un cargo |
| Ctrl + Enter | Cobrar (abre la confirmación; Enter confirma, Esc cancela) |
| Ctrl + P | Imprimir el comprobante |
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
  components/   barra de dorsales, carnet, temporada, recibo en vivo, confirmación
  views/        Login, Socios (búsqueda), SocioForm (alta/modificación), Cobro, Comprobante, Usuarios
  assets/       escudo, logotipos y tipografías del club
```
