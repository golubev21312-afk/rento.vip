# Фаза 02 — Аутентификация и профиль

## JWT стратегия

| | Access Token | Refresh Token |
|---|---|---|
| Хранение | Память (Zustand + Axios header) | httpOnly cookie |
| Срок | 15 минут | 30 дней |
| Передача | `Authorization: Bearer <token>` | Браузер автоматически |
| Доступ JS | Да | Нет (XSS защита) |

**Token Rotation** — при каждом refresh старый JTI вносится в blacklist, выдаётся новая пара. Если украденный refresh токен используется повторно — оригинальный уже отозван.

**Token Type Claim** — поле `type: "access"/"refresh"` в JWT. Предотвращает подстановку access токена вместо refresh при вызове `/api/auth/refresh`.

**JWT Claims:**
```json
{
  "sub":  "user-uuid",
  "role": "guest",
  "jti":  "unique-id-uuid",
  "type": "access",
  "exp":  1740000000
}
```

---

## Auth Service — потоки

**Register:**
1. Проверить уникальность email → 409 если занят
2. `bcrypt.GenerateFromPassword(password, cost=12)`
3. Сохранить в БД с UUID verify_token (expires 24h)
4. Поставить задачу в job_queue: email с ссылкой верификации

**Login:**
1. Найти по email → 401 если не найден
2. `bcrypt.CompareHashAndPassword` → 401 если не совпало
3. `generateTokenPair(user)` → access 15min + refresh 30d

**Refresh:**
1. Распарсить refresh токен, проверить `type == "refresh"`
2. Проверить JTI в `jwt_blacklist` → 401 если отозван
3. Внести старый JTI в blacklist (rotation)
4. Вернуть новую пару токенов

**Logout:**
1. Взять JTI из Locals (middleware уже распарсил)
2. `INSERT INTO jwt_blacklist (jti, expires_at)`
3. Очистить refresh cookie

**ForgotPassword:** если email не найден — всё равно 200. Не раскрываем наличие адреса в системе.

---

## Безопасность

| Угроза | Мера |
|---|---|
| Brute force | RateLimit 5 req/15min на `/api/auth/*` |
| XSS кража токена | Access token в памяти, refresh в httpOnly cookie |
| CSRF | `SameSite=Strict` + `Path=/api/auth` на cookie |
| Mass Assignment | Whitelist в PATCH /me: только name/phone/locale/timezone |
| File Upload | Magic bytes (JPEG `FF D8 FF` / PNG `89 50 4E 47`), max 10MB, UUID-имена |
| User Enumeration | ForgotPassword всегда 200 |

---

## Аватар — обработка файла

```
multipart/form-data
→ прочитать первые 8 байт → magic bytes check
→ image.Decode
→ imaging.Fill(200, 200, Center, Lanczos)
→ storage/uploads/avatars/<uuid>.jpg
→ UPDATE users SET avatar_url = ...
```

Lanczos — качественная интерполяция при уменьшении. Magic bytes проверяются вместо расширения файла — расширение легко подделать.

---

## Frontend — Auth Store

```typescript
// authStore.ts
{
  user: User | null
  accessToken: string | null
  isAuthenticated: boolean
  isLoading: boolean  // true на старте — ждём silent refresh
}
```

`isLoading = true` при старте — `PrivateRoute` рендерит `null` (не редиректит). После завершения silent refresh — `isLoading = false`. Предотвращает flash of unauthenticated content.

**Silent refresh** в `useAuthInit` (вызывается один раз в `App.tsx`):
```
POST /api/auth/refresh → успех → setAuth(user, token)
                       → ошибка → clearAuth()
```

**Axios interceptor** — при 401 перехватывает запрос, выполняет refresh, повторяет оригинальный. Очередь `refreshQueue` предотвращает параллельные refresh при одновременных запросах.

---

## PrivateRoute

```tsx
if (isLoading) return null                          // ждём silent refresh
if (!isAuthenticated)
  return <Navigate to="/login" state={{ from: location }} />
if (roles && !roles.includes(user.role))
  return <div>403</div>
return children
```

После входа, `Login.tsx` редиректит на `location.state.from` — пользователь попадает туда, куда изначально шёл.
