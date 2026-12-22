# 🎶 Bingo Musical (v2.0)

Generador de cartones de **Bingo Musical** en formato español clásico **3×9** (15 canciones y 12 huecos por cartón) con carga directa de canciones desde **cualquier playlist de Spotify** y modo de juego en pantalla.

## Novedades de la v2.0

- **Carga directa de playlists de Spotify (OAuth PKCE 100% estático):** pega el enlace o URI de cualquier playlist de Spotify para leer automáticamente todas sus canciones, actualizar el título del bingo y regenerar el enlace directo y el código QR.
- **Limpieza automática de títulos:** elimina coletillas como `- Remastered` o `(feat. ...)` para mantener casillas limpias y legibles.
- **5 temas visuales de impresión/cartón:**
  - **Navidad festivo** (rojo y verde)
  - **Clásico suave** (ahorro de tinta)
  - **Blanco y negro** (láser / fotocopia)
  - **Gala dorada** (negro y champán)
  - **Fiesta neón** (púrpura y cian)
- **3 diseños de huecos:** iconos vectoriales, trama clásica diagonal y color sólido suave.
- **Modo oscuro / claro / automático** en pantalla y **QR offline** generado localmente (`qr.js`).

## Cómo conectar Spotify la primera vez

1. Entra en [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) y crea una aplicación gratuita.
2. En **Redirect URIs**, añade exactamente la URL donde está publicada tu web (la propia web te la muestra lista para copiar).
3. Copia tu **Client ID** (32 caracteres) y guárdalo en el desplegable **Configurar Client ID de Spotify** de la web.
4. Pulsa **Conectar con Spotify**, pega cualquier enlace de playlist y pulsa **Cargar playlist**.
