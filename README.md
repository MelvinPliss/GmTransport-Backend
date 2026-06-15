# Subscription Service

API REST en Node.js + Express + TypeScript para gestión de suscripciones premium.

---

## Arquitectura de 4 Capas

```
src/layers/
├── api/           # Capa 1 — API (HTTP, validación, rutas, middlewares)
├── application/   # Capa 2 — Casos de uso (lógica de negocio orquestada)
├── domain/        # Capa 3 — Dominio (entidades, interfaces, reglas puras)
└── infrastructure/# Capa 4 — Infraestructura (MySQL, webhooks, adaptadores externos)
```

Las dependencias fluyen hacia adentro: `API → Application → Domain ← Infrastructure`.
La capa de dominio no depende de ninguna otra.

---

## Instalación y ejecución

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno
cp .env.example .env
# Editar .env con tus credenciales de MySQL

# 3. Levantar MySQL localmente (Docker)
docker-compose up mysql -d

# 4. Ejecutar migraciones
npm run migrate

# NOTA, o con Docker, en el contendedor subscription_app
docker exec -it subscription_app npm run migrate

# 5. Iniciar servidor
npm run dev
```

### Con Docker Compose completo

```bash
docker-compose up --build
```

---

## Endpoints

| Método | Ruta | Descripción |
|--------|------|-------------|
| `POST` | `/api/subscriptions` | Crear suscripción |
| `GET`  | `/api/subscriptions/:id` | Obtener por ID |
| `GET`  | `/api/subscriptions/user/:userId` | Obtener por usuario |
| `PATCH`| `/api/subscriptions/:id/cancel` | Cancelar suscripción |
| `GET`  | `/health` | Health check |

### Ejemplo — Suscribirse

```bash
curl -X POST http://localhost:3000/api/subscriptions \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "email": "juan@example.com",
    "plan": "monthly",
    "paymentMethod": "CREDIT_CARD",
    "cardNumber": "4111111111114242"
  }'
```

**Planes disponibles:** `monthly` (30d / $9.99), `quarterly` (90d / $24.99), `annual` (365d / $89.99)

---

## Testing

```bash
# Todos los tests con cobertura
npm test

# Solo unitarios
npm run test:unit

# Solo integración
npm run test:integration
```

Cobertura mínima requerida: **80%** en ramas, funciones, líneas y sentencias.

---

## Manejo de Errores

### ¿Qué pasa si la DB cae a mitad de una transacción?

Cada operación de escritura usa `conn.beginTransaction()` / `conn.commit()` / `conn.rollback()` explícito. Si el pool no puede dar conexión o el commit falla:

1. Se hace `rollback()` automático en el bloque `catch`.
2. Se lanza un `DatabaseError` (HTTP 503) con mensaje descriptivo.
3. El pago **simulado** ya ocurrió pero la suscripción no queda a medias en BD —el rollback garantiza consistencia.
4. En producción se recomendaría reintentar la operación con idempotency key para evitar cobros dobles.

### ¿Cómo se manejan errores 5xx del servicio externo (webhook)?

`WebhookNotificationService` usa la utilidad `withRetry` con **exponential backoff**:

```
Intento 1 → falla (500) → espera 1s
Intento 2 → falla (500) → espera 2s
Intento 3 → falla (500) → lanza error
```

- Solo se reintenta en errores de red o respuestas 5xx. Los 4xx **no** se reintentan (son errores del cliente, no se auto-corrigen).
- El fallo de notificación **no revierte la suscripción** — el pago ya fue procesado. El error se loguea para reencolar manualmente o mediante un dead-letter queue.

---

## Escalabilidad — 10,000 suscripciones/segundo

El diseño actual es síncrono (request → BD → webhook → response). Para escalar a alto throughput:

### Patrón recomendado: Cola de mensajes asíncrona

```
Cliente → API (sólo valida + encola) → RabbitMQ/Kafka
                                              ↓
                                    Workers de procesamiento
                                    (pago + BD + webhook)
```

**Implementación con Kafka (ejemplo conceptual):**

```typescript
// En el use-case, en lugar de procesar sincrónicamente:
await kafkaProducer.send({
  topic: 'subscription.created',
  messages: [{ key: dto.userId, value: JSON.stringify(dto) }],
});
// Respuesta inmediata al cliente: 202 Accepted

// Worker separado consume el topic:
kafkaConsumer.run({
  eachMessage: async ({ message }) => {
    const dto = JSON.parse(message.value.toString());
    await processSubscription(dto); // BD + webhook con retry
  },
});
```

### Beneficios concretos

| Aspecto | Sin cola | Con Kafka/RabbitMQ |
|---------|----------|--------------------|
| Throughput API | ~200 req/s (limitado por BD) | 50,000+ req/s (sólo encola) |
| Resiliencia webhook | Bloquea el request | Falla el worker, reencola |
| Escalado | Vertical (más CPU/RAM) | Horizontal (más workers/particiones) |
| Back-pressure | El cliente espera o timeout | La cola absorbe el pico |

### Otras estrategias complementarias

- **Connection pooling agresivo**: aumentar `connectionLimit` del pool MySQL según workers.
- **Read replicas**: queries de lectura (`findById`, `findByUserId`) a réplica; escrituras al primario.
- **Rate limiting** en la capa API (express-rate-limit o API Gateway) para proteger el sistema de abuso.
- **Idempotency keys**: el cliente envía un `X-Idempotency-Key` para evitar suscripciones duplicadas si el request se reintenta.
- **Horizontal scaling**: múltiples instancias del servicio detrás de un load balancer (stateless por diseño).
