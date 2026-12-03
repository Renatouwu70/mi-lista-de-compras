# Especificación de Seguridad Firestore — Mi Lista de Compras

## 1. Invariantes de Datos (Data Invariants)
1. **Aislamiento de Usuario (PII)**: Un documento en `/users/{userId}` solo puede ser leído, creado o modificado por el usuario cuyo `request.auth.uid == userId`. No se permiten lecturas globales (`list` está prohibido en `/users`).
2. **Propiedad Estricta de Listas**: Todo documento en `/shoppingLists/{listId}` debe tener `ownerId == request.auth.uid`. Ningún otro usuario puede leer, listar, modificar o eliminar la lista.
3. **Master Gate en Productos**: Un documento en `/shoppingLists/{listId}/items/{itemId}` no puede existir ni modificarse sin que exista la lista padre `/shoppingLists/{listId}` perteneciente al mismo `request.auth.uid`.
4. **Integridad Inmutable**: Los campos `id`, `ownerId`, `listId` y `createdAt` son inmutables tras la creación. Las marcas de tiempo `createdAt` y `updatedAt` deben coincidir estrictamente con `request.time`.
5. **Validación de Esquema y Límites**: Todas las cadenas tienen límites máximos de longitud (`maxLength`) y los valores numéricos (`quantity`, `unitPrice`, `itemCount`, `purchasedCount`, `estimatedTotal`, `budget`) están acotados para evitar desbordamientos o abuso.

## 2. Payloads Adversarios ("Dirty Dozen")
1. **Creación anónima de lista**: Usuario no autenticado intenta crear `/shoppingLists/list1`. -> `PERMISSION_DENIED`.
2. **Suplantación de `ownerId` al crear lista**: Usuario `u1` crea `/shoppingLists/list1` con `ownerId: "u2"`. -> `PERMISSION_DENIED`.
3. **Shadow / Ghost Field en lista**: Usuario `u1` incluye `isAdmin: true` al crear o actualizar `/shoppingLists/list1`. -> `PERMISSION_DENIED`.
4. **ID Poisoning en ruta**: Usuario `u1` intenta crear `/shoppingLists/bad$id!with.dots` o un ID mayor a 128 caracteres. -> `PERMISSION_DENIED`.
5. **Lectura cruzada de listas (`get`)**: Usuario `u2` intenta leer `/shoppingLists/list1` cuyo `ownerId` es `u1`. -> `PERMISSION_DENIED`.
6. **Consulta `list` sin filtro de propietario**: Usuario `u2` intenta listar `/shoppingLists` sin filtrar `where("ownerId", "==", "u2")`. -> `PERMISSION_DENIED`.
7. **PII Leak en `/users`**: Usuario `u2` intenta leer `/users/u1` o listar `/users`. -> `PERMISSION_DENIED`.
8. **Producto huérfano**: Usuario `u1` intenta crear `/shoppingLists/nonexistent/items/item1`. -> `PERMISSION_DENIED`.
9. **Escalada en subcolección ajena**: Usuario `u2` intenta crear `/shoppingLists/list1_of_u1/items/item1` poniendo `ownerId: "u2"`. -> `PERMISSION_DENIED` (Master Gate verifica padre).
10. **Mutación de campo inmutable**: Usuario `u1` intenta cambiar `ownerId` o `createdAt` en una actualización. -> `PERMISSION_DENIED`.
11. **Value Poisoning numérico**: Usuario `u1` intenta guardar `unitPrice: -50` o `quantity: 0` o `name` de 500 caracteres. -> `PERMISSION_DENIED`.
12. **Falsificación de timestamp**: Usuario `u1` envía un `createdAt` o `updatedAt` pasado/futuro distinto de `request.time`. -> `PERMISSION_DENIED`.
