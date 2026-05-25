# Cliente, Usuario y Rol en el CMS Unitek Signage

## Idea principal

En el sistema no debemos confundir **cliente**, **usuario** y **rol**.

```text
Cliente = empresa o cuenta comercial
Usuario = persona que inicia sesión
Rol = permisos que tiene el usuario
```

## 1. Cliente

El **cliente** representa a la empresa o negocio que contrata el sistema.

Ejemplo:

```text
Pollos Norte S.A.C.
Restaurante El Buen Sabor
Café Central
```

El cliente agrupa:

```text
- sedes
- pantallas
- agentes/devices
- contenido multimedia
- usuarios asociados
```

Importante:

```text
El cliente no inicia sesión.
```

Quien inicia sesión siempre es un usuario.

## 2. Usuario

El **usuario** es la persona que entra al sistema con correo y contraseña.

Ejemplo:

```text
gerente@pollosnorte.com
marketing@pollosnorte.com
admin@unitek.pe
```

El usuario tiene:

```text
- nombre
- correo
- contraseña
- rol
- cliente asociado, si corresponde
- configuración de seguridad, como 2FA
```

## 3. Rol

El **rol** define qué permisos tiene un usuario.

Para el MVP se recomienda usar:

```text
admin_unitek
usuario_cliente
```

### admin_unitek

Usuario interno de Unitek.

Puede administrar todo el sistema:

```text
- clientes
- sedes
- usuarios
- pantallas
- agentes
- contenido
- configuración general
```

Ejemplo:

```text
Usuario: admin@unitek.pe
Rol: admin_unitek
Cliente asociado: null
```

### usuario_cliente

Usuario perteneciente a un cliente.

Puede administrar solo la información de su propio cliente.

Ejemplo:

```text
Usuario: gerente@pollosnorte.com
Rol: usuario_cliente
Cliente asociado: Pollos Norte S.A.C.
```

## 4. Orden correcto de creación

El orden recomendado es:

```text
1. Crear roles base
2. Crear cliente
3. Crear usuario
4. Asignar rol al usuario
5. Asociar usuario al cliente, si corresponde
```

## 5. Ejemplo completo

```text
Cliente:
Pollos Norte S.A.C.

Usuario:
gerente@pollosnorte.com

Rol:
usuario_cliente

Cliente asociado:
Pollos Norte S.A.C.
```

Para Unitek:

```text
Usuario:
admin@unitek.pe

Rol:
admin_unitek

Cliente asociado:
null
```

## 6. Regla técnica importante

```text
El rol se asigna al usuario, no al cliente.
```

Incorrecto:

```text
Cliente: Pollos Norte
Rol: cliente
```

Correcto:

```text
Usuario: gerente@pollosnorte.com
Rol: usuario_cliente
Cliente asociado: Pollos Norte
```

## 7. Seguridad 2FA

La verificación en dos pasos debe depender del usuario, no del rol.

Ejemplo:

```text
Usuario: gerente@pollosnorte.com
Rol: usuario_cliente
2FA: activado o desactivado
```

Esto permite que cada usuario decida si quiere activar seguridad adicional.
