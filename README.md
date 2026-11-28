# Pixelia v2.0

Nueva plataforma independiente para descubrir y publicar videojuegos.

## Stack
- HTML, CSS y JavaScript nativos
- Supabase Auth, Postgres, Row Level Security y Storage
- GitHub Pages
- Capacitor (integración Android planificada)

## Configuración
1. La clave pública publishable de Supabase se configura en `app.js` (nunca incluir service-role key).
2. Los buckets `game-packages` (privado) y `game-covers` (público) se crean mediante migración.
3. Asigna el primer administrador desde SQL Editor con el UUID real del propietario en `auth.users`.
4. Habilita GitHub Pages desde Settings → Pages → GitHub Actions.

## Seguridad
No se incluye service-role key en el cliente. Los archivos de juegos son privados hasta revisión. Los juegos solo se listan públicamente cuando su estado es `approved`.
