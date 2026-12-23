# LaEsencia CNS · Supabase · entrega v3

## Alcance y seguridad

Esta entrega prepara el código y las migraciones. **No se ha ejecutado ningún SQL en tu proyecto Supabase ni se ha desplegado ninguna Edge Function.** Las migraciones se ejecutan manualmente y en el orden indicado.

La clave compartida antigua de Punto Norte se ha retirado del repositorio. La administración nueva se basa en cuentas personales: propietario y administradores del perfil `Punto Norte 920`. No se abre ni se cierra la votación durante la migración.

## Orden de migración

Antes de empezar, confirma que estás en el proyecto `qrevkzsqhrhoraodelty.supabase.co` y que es el proyecto LaEsencia CNS correcto.

1. `migrations/001_identidad_perfiles.sql` — tablas de identidad, perfiles, roles, RLS y RPC base. Ejecutar una vez.
2. `migrations/004_perfiles_completos_invitaciones.sql` — tipo Organización, administración de plataforma, envío seguro de invitaciones y endurecimiento de permisos.
3. `migrations/005_punto_norte_perfil_y_admin_por_cuenta.sql` — crea el perfil Organización de Punto Norte como borrador, con propietario `laesencia.cns@gmail.com`, conserva el expediente HTML original y cambia el control de administración de votaciones a cuentas personales.

La migración 005 requiere que ya existan las tablas `pn920_best_battle_poll` y `pn920_best_battle_votes` en este proyecto. Si no existen, no la ejecutes hasta revisar la instalación histórica de Punto Norte.

### Qué cambia 005 y qué no

- Crea un registro `le_perfiles` de tipo `organizacion` para Punto Norte 920.
- El perfil queda con `publicado = false`.
- Guarda la ruta del expediente anterior en `datos.legacy_path`.
- Conserva `punto-norte-920/index.html` y sus recursos sin reescribirlos. El HTML consulta `le_estado_perfil_legacy`: mientras el perfil siga sin publicar, el expediente solo se muestra a cuentas con acceso; al publicar el perfil, vuelve a ser visible públicamente.
- Revoca a `anon` y `authenticated` la ejecución de la antigua función `pn920_best_battle_admin(text,text)`.
- Crea `pn920_best_battle_admin_account(text)`, disponible solo para cuentas propietarias o administradoras del perfil Punto Norte.
- No cambia el estado de `pn920_best_battle_poll`, no borra votos y no publica el perfil.

Si la cuenta `laesencia.cns@gmail.com` todavía no existe en `auth.users`, la migración 005 se detendrá sin crear el perfil. No cambies el correo dentro del SQL sin confirmar primero cuál es la cuenta propietaria real.

## Invitaciones por correo

La web crea la invitación con `le_invitar_miembro` y después llama a la Edge Function `le-enviar-invitacion`. La función verifica el JWT, vuelve a comprobar el permiso mediante `le_invitacion_detalle_envio` y envía el mensaje con Resend.

Configura los secretos de la Edge Function (no se guardan en el repositorio):

- `RESEND_API_KEY`: clave privada de Resend.
- `MAIL_FROM`: remitente verificado en Resend, por ejemplo `LaEsencia CNS <cuentas@tu-dominio-verificado>`.
- `APP_BASE_URL`: origen público de la web, por ejemplo `https://laesenciacns.com`.

`SUPABASE_URL` y `SUPABASE_ANON_KEY` se proporcionan en el entorno de Edge Functions de Supabase. No añadas `service_role` al frontend ni a Git.

Despliegue desde la raíz del proyecto con Supabase CLI:

```bash
supabase secrets set RESEND_API_KEY=... MAIL_FROM="LaEsencia CNS <cuentas@tu-dominio-verificado>" APP_BASE_URL=https://laesenciacns.com
supabase functions deploy le-enviar-invitacion
```

La invitación queda guardada aunque falle el proveedor de correo. La pantalla permite reenviar el email. La persona invitada debe registrarse o entrar con el mismo correo y confirmarlo; al entrar se aceptan sus invitaciones pendientes.

## Recuperación de contraseña

La web incorpora `recuperar.html` y `restablecer.html`. En Supabase Authentication > URL Configuration añade:

- `https://laesenciacns.com/cuenta.html`
- `https://laesenciacns.com/restablecer.html`
- `https://laesenciacns.com/mis-perfiles.html`

Mantén activada la confirmación de email.

## Primer administrador de plataforma

La migración 004 añade `laesencia.cns@gmail.com` a `le_admins` si esa cuenta ya existe. Si la cuenta no existía cuando se ejecutó 004, ejecuta después, una vez comprobado el correo:

```sql
insert into public.le_admins (user_id)
select id from auth.users
where lower(email) = lower('laesencia.cns@gmail.com')
on conflict (user_id) do nothing;
```

Desde `admin-tipos.html` se gestionan los tipos y los creadores autorizados.

## Verificación

Pruebas locales, sin tocar Supabase real:

```bash
node supabase/pruebas/static-check.cjs
```

Pruebas de navegador con Playwright:

```bash
node supabase/pruebas/ui-test.cjs
```

La prueba de navegador necesita Playwright y Chrome/Chromium. En este entorno de preparación no estaba instalado el paquete Node `playwright`, por lo que esa suite no se declara como ejecutada.

## Límites deliberados de esta entrega

- Punto Norte conserva su expediente HTML completo. El registro de perfil lo vincula, pero no convierte automáticamente cada evento, fuente, cartel o participante en filas normalizadas de tablas nuevas.
- La votación sigue desactivada en la interfaz (`PN_VOTACIONES_ACTIVAS=false`). La migración de permisos no decide si la votación actualmente abierta debe cerrarse o mantenerse abierta.
- No se ha desplegado el proveedor de email ni se han configurado sus secretos.
- No se ha publicado automáticamente ningún perfil.
