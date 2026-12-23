-- PENDIENTE: NO EJECUTAR todavía. Añade el tipo "organizacion" al catálogo de tipos de perfil.
-- Requiere que 001_identidad_perfiles.sql ya esté aplicada.
-- Ejecutar solo cuando el usuario lo apruebe explícitamente.

insert into public.le_tipos_perfil (clave, nombre, habilitado)
values ('organizacion', 'Organización', false)
on conflict (clave) do nothing;

-- Comprobación (solo lectura):
-- select clave, nombre, habilitado from public.le_tipos_perfil order by clave;
