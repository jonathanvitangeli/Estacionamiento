Estacionamiento - Página estática

Descripción

Esta pequeña web permite registrar la entrada de un vehículo por su patente y calcular la tarifa al salir usando una constante de precio por hora.

Archivos

- `index.html` - Interfaz de usuario.
- `styles.css` - Estilos básicos.
- `app.js` - Lógica: registro, cálculo de tarifa y almacenamiento en localStorage.

Cambios recientes

- Soporta tipos de vehículo: `auto`, `camioneta`, `moto`, `bici`.
- El campo "Precio / hora" en la UI corresponde al precio base para `auto`. Los otros tipos aplican multiplicadores (por defecto: camioneta 1.6x, moto 0.5x, bici 0.2x).
- Cargo inicial: al ingresar se muestra el importe base (según tipo) y a partir de ahí el precio aumenta cada 5 minutos. El incremento por bloque de 5 minutos es igual a 1/12 del importe base.

Panel admin (precios por tipo)

- Ahora hay un panel de administración que puedes mostrar con el botón "Mostrar admin". Allí puedes editar el precio por hora para cada tipo (`auto`, `camioneta`, `moto`, `bici`).
- Los precios se guardan en `localStorage` bajo la clave `parking_prices_v1`.
- Cuando guardas precios en el panel admin, la tabla y los cálculos usan esos precios por tipo inmediatamente.

Contraseña del panel admin

- El panel admin está protegido por una contraseña simple. El valor por defecto es `admin`.
- Para cambiar la contraseña actualmente puedes editar la clave `parking_admin_pwd_v1` en `localStorage` (DevTools → Application → Local Storage) o pedir que implemente un campo de cambio de contraseña en el panel.

Validación y manejo de patentes

- La patente debe contener por lo menos 3 números (dígitos). Si no, la entrada se rechaza.
- Manejo de duplicados: si ya existe un vehículo dentro con la misma patente base, las entradas posteriores se permiten y se diferencian añadiendo un prefijo numérico entre paréntesis.
	- Primera entrada: `ABC123` → se muestra `ABC123`.
	- Segunda entrada con la misma base `ABC123` → se muestra `(1) ABC123`.
	- Tercera entrada con la misma base `ABC123` → se muestra `(2) ABC123`, y así sucesivamente.
	- Internamente cada entrada tiene un `id` único para identificarla al registrar la salida.

Si prefieres otro comportamiento para duplicados (por ejemplo rechazar la segunda entrada), indícalo y lo adapto.

Cómo usar

1. Abrir `index.html` en un navegador (doble clic o "Abrir con...").
2. Ingresar la patente y hacer clic en "Registrar Entrada".
3. Para registrar la salida, usar el botón "Salida" en la fila correspondiente.
4. El precio por hora se puede ajustar en la caja "Precio / hora" (valor inicial provisto por la constante `PRICE_PER_HOUR` en `app.js`).

Cambiar la constante de precio

- Abre `app.js` y modifica la línea:

```js
const PRICE_PER_HOUR = 200;
```

- También puedes cambiar el valor en la UI en el campo "Precio / hora" antes de procesar la salida.

Notas y mejoras sugeridas

- Persistencia simple: usa `localStorage`. Para producción, usar un backend.
-- Sistema de precios: el cargo inicial es la tarifa base por hora (según tipo) y luego el importe aumenta en bloques cada 5 minutos (cada bloque suma 1/12 del importe base).
-- Validaciones: la patente se normaliza a mayúsculas.

