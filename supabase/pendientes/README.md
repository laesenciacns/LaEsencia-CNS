# Migraciones pendientes

La antigua rotación de contraseña compartida de Punto Norte queda sustituida por el control de administración mediante cuentas personales, definido en `supabase/migrations/005_punto_norte_perfil_y_admin_por_cuenta.sql`.

La migración 005 revoca la ejecución de la antigua función de administración basada en clave para `anon` y `authenticated`. No abre ni cierra la votación ni elimina votos.
