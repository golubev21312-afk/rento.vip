-- ============================================================
-- RentFolio — Демонстрационные данные (Фаза 03)
-- ============================================================
-- ПРИМЕНЯТЬ ВРУЧНУЮ:
--   psql -U rentfolio -d rentfolio -f backend/seeds/demo.sql
-- или через Make:
--   make seed-demo
--
-- НЕ применяется автоматически при migrate-up.
-- Для сброса: make seed-reset
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

-- ── Пользователи ──────────────────────────────────────────────────────
-- Все пароли: password123

INSERT INTO users (id, email, password, name, role, verified, created_at, updated_at) VALUES
  ('a0000001-0000-0000-0000-000000000001', 'ivan@demo.rentfolio',
   crypt('password123', gen_salt('bf', 12)), 'Иван Петров', 'host', true,
   NOW() - interval '8 months', NOW()),

  ('a0000001-0000-0000-0000-000000000002', 'anna@demo.rentfolio',
   crypt('password123', gen_salt('bf', 12)), 'Anna Müller', 'host', true,
   NOW() - interval '6 months', NOW()),

  ('a0000001-0000-0000-0000-000000000003', 'mark@demo.rentfolio',
   crypt('password123', gen_salt('bf', 12)), 'Marco Rossi', 'host', true,
   NOW() - interval '4 months', NOW()),

  ('a0000001-0000-0000-0000-000000000004', 'sophie@demo.rentfolio',
   crypt('password123', gen_salt('bf', 12)), 'Sophie Dupont', 'host', true,
   NOW() - interval '3 months', NOW()),

  ('a0000001-0000-0000-0000-000000000005', 'carlos@demo.rentfolio',
   crypt('password123', gen_salt('bf', 12)), 'Carlos García', 'host', true,
   NOW() - interval '2 months', NOW()),

  ('a0000001-0000-0000-0000-000000000099', 'guest@demo.rentfolio',
   crypt('password123', gen_salt('bf', 12)), 'Гость Тестовый', 'guest', true,
   NOW() - interval '1 month', NOW()),

  ('a0000001-0000-0000-0000-000000000100', 'admin@demo.rentfolio',
   crypt('password123', gen_salt('bf', 12)), 'Администратор', 'admin', true,
   NOW() - interval '1 year', NOW())
ON CONFLICT (email) DO NOTHING;

-- ── Объекты ───────────────────────────────────────────────────────────

INSERT INTO properties (
  id, host_id, type, status, slug, title, description,
  price_per_night, currency, capacity, bedrooms, bathrooms, area_sqm,
  lat, lng, city, address, country,
  instant_book, verification_status, amenities, cancellation_policy,
  created_at, updated_at
) VALUES

-- 01 — Москва, Арбат, студия
(
  'b0000001-0000-0000-0000-000000000001',
  'a0000001-0000-0000-0000-000000000001',
  'apartment', 'active', 'uiutnaia-studija-u-arbata',
  'Уютная студия у Арбата',
  'Современная студия в самом центре Москвы, в 5 минутах от Арбата. Свежий ремонт, вся необходимая техника, быстрый WiFi. Идеально для деловых поездок.',
  4500, 'RUB', 2, 1, 1, 32,
  55.7517, 37.5902, 'Москва', 'ул. Арбат, 15', 'Россия',
  true, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"ac","name":"Кондиционер"},{"id":"kitchen","name":"Кухня"},{"id":"tv","name":"Телевизор"}]',
  'flexible', NOW() - interval '7 months', NOW()
),

-- 02 — Москва, Хамовники, 2к
(
  'b0000001-0000-0000-0000-000000000002',
  'a0000001-0000-0000-0000-000000000001',
  'apartment', 'active', 'dvuhkomnatnaia-kvartira-hamovniki',
  'Двухкомнатная квартира в Хамовниках',
  'Просторная 2к квартира рядом с парком Горького. 10 минут до центра. Тихий двор, высокий этаж, вид на город.',
  6800, 'RUB', 4, 2, 1, 58,
  55.7280, 37.5959, 'Москва', 'Фрунзенская наб., 30', 'Россия',
  false, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"parking","name":"Парковка"},{"id":"washer","name":"Стиральная машина"},{"id":"kitchen","name":"Кухня"}]',
  'moderate', NOW() - interval '6 months', NOW()
),

-- 03 — Санкт-Петербург, Невский
(
  'b0000001-0000-0000-0000-000000000003',
  'a0000001-0000-0000-0000-000000000001',
  'apartment', 'active', 'klassicheskaia-kvartira-na-nevskom',
  'Классическая квартира на Невском',
  'Историческая квартира в доме начала XX века. Высокие потолки, лепнина, паркет. Вид на Невский проспект. До Эрмитажа 15 минут пешком.',
  5500, 'RUB', 3, 2, 1, 72,
  59.9311, 30.3609, 'Санкт-Петербург', 'Невский пр., 88', 'Россия',
  true, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"kitchen","name":"Кухня"},{"id":"tv","name":"Телевизор"},{"id":"heating","name":"Отопление"}]',
  'moderate', NOW() - interval '5 months', NOW()
),

-- 04 — Сочи, вилла
(
  'b0000001-0000-0000-0000-000000000004',
  'a0000001-0000-0000-0000-000000000001',
  'villa', 'active', 'villa-s-bassejnom-u-moria-sochi',
  'Вилла с бассейном у моря в Сочи',
  'Роскошная вилла в 200 метрах от моря. Собственный бассейн, барбекю-зона, панорамная терраса. 4 спальни, 3 ванные. Идеально для семьи или компании.',
  25000, 'RUB', 8, 4, 3, 220,
  43.5855, 39.7231, 'Сочи', 'ул. Морская, 12', 'Россия',
  false, 'verified',
  '[{"id":"pool","name":"Бассейн"},{"id":"bbq","name":"Барбекю"},{"id":"parking","name":"Парковка"},{"id":"wifi","name":"WiFi"},{"id":"ac","name":"Кондиционер"}]',
  'strict', NOW() - interval '4 months', NOW()
),

-- 05 — Берлин, квартира, Митте
(
  'b0000001-0000-0000-0000-000000000005',
  'a0000001-0000-0000-0000-000000000002',
  'apartment', 'active', 'moderne-wohnung-berlin-mitte',
  'Modern Apartment in Berlin Mitte',
  'Stylish 2-room apartment in the heart of Berlin. Walking distance to Museum Island, Alexanderplatz and top restaurants. Fully equipped kitchen, fast WiFi, underfloor heating.',
  89, 'EUR', 3, 1, 1, 52,
  52.5200, 13.4050, 'Berlin', 'Münzstraße 12', 'Deutschland',
  true, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"kitchen","name":"Kitchen"},{"id":"heating","name":"Underfloor Heating"},{"id":"washer","name":"Washer"}]',
  'moderate', NOW() - interval '5 months', NOW()
),

-- 06 — Мюнхен, апартаменты
(
  'b0000001-0000-0000-0000-000000000006',
  'a0000001-0000-0000-0000-000000000002',
  'apartment', 'active', 'cozy-studio-munich-city-centre',
  'Cozy Studio near Marienplatz',
  'Compact and well-designed studio in Munich city centre, 5 min walk to Marienplatz. Perfect for business trips or exploring Bavaria. Includes parking spot.',
  75, 'EUR', 2, 1, 1, 28,
  48.1374, 11.5754, 'München', 'Sendlinger Str. 20', 'Deutschland',
  true, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"parking","name":"Parking"},{"id":"kitchen","name":"Kitchenette"},{"id":"ac","name":"A/C"}]',
  'flexible', NOW() - interval '3 months', NOW()
),

-- 07 — Париж, квартира у Эйфелевой башни
(
  'b0000001-0000-0000-0000-000000000007',
  'a0000001-0000-0000-0000-000000000004',
  'apartment', 'active', 'appartement-vue-tour-eiffel-paris',
  'Appartement vue Tour Eiffel',
  'Magnifique appartement Haussmannien avec vue directe sur la Tour Eiffel. Parquet ancien, hauteur sous plafond 3m20, balcon. Quartier chic du 7ème arrondissement.',
  180, 'EUR', 4, 2, 1, 78,
  48.8566, 2.2945, 'Paris', '15 Rue de Grenelle', 'France',
  false, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"balcony","name":"Balcon"},{"id":"kitchen","name":"Cuisine"},{"id":"ac","name":"Climatisation"}]',
  'strict', NOW() - interval '4 months', NOW()
),

-- 08 — Барселона, апартаменты у Саграда Фамилия
(
  'b0000001-0000-0000-0000-000000000008',
  'a0000001-0000-0000-0000-000000000005',
  'apartment', 'active', 'apartamento-sagrada-familia-barcelona',
  'Apartamento junto a Sagrada Família',
  'Piso moderno y luminoso a 2 minutos de la Sagrada Família. Reforma completa 2023, terraza privada con vistas. Metro L2 y L5 a 100m. Barrio del Eixample.',
  120, 'EUR', 4, 2, 1, 65,
  41.4036, 2.1744, 'Barcelona', 'Carrer de Mallorca, 340', 'España',
  true, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"terrace","name":"Terraza"},{"id":"kitchen","name":"Cocina"},{"id":"ac","name":"Aire acondicionado"}]',
  'moderate', NOW() - interval '3 months', NOW()
),

-- 09 — Дубай, апартаменты в Marina
(
  'b0000001-0000-0000-0000-000000000009',
  'a0000001-0000-0000-0000-000000000003',
  'apartment', 'active', 'luxury-studio-dubai-marina',
  'Luxury Studio in Dubai Marina',
  'Stunning studio apartment with full marina view on the 32nd floor. Infinity pool access, gym, concierge 24/7. 5 min walk to JBR Beach and Dubai Marina Mall.',
  250, 'USD', 2, 1, 1, 45,
  25.0772, 55.1386, 'Dubai', 'Marina Walk, Tower 8', 'UAE',
  true, 'verified',
  '[{"id":"pool","name":"Infinity Pool"},{"id":"gym","name":"Gym"},{"id":"wifi","name":"WiFi"},{"id":"ac","name":"A/C"},{"id":"concierge","name":"Concierge"}]',
  'moderate', NOW() - interval '2 months', NOW()
),

-- 10 — Стамбул, квартира у Босфора
(
  'b0000001-0000-0000-0000-000000000010',
  'a0000001-0000-0000-0000-000000000003',
  'apartment', 'active', 'bosphorus-view-apartment-istanbul',
  'Bosphorus View Apartment Istanbul',
  'Beautiful apartment with stunning Bosphorus views in Beşiktaş. Traditional Turkish décor meets modern comfort. Walking distance to Dolmabahçe Palace, lively café scene below.',
  95, 'USD', 3, 2, 1, 80,
  41.0440, 29.0075, 'Istanbul', 'Beşiktaş, Çırağan Cad. 32', 'Türkiye',
  true, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"balcony","name":"Balcony"},{"id":"kitchen","name":"Kitchen"},{"id":"heating","name":"Heating"}]',
  'flexible', NOW() - interval '1 month', NOW()
),

-- 11 — Лиссабон, коттедж Алфама
(
  'b0000001-0000-0000-0000-000000000011',
  'a0000001-0000-0000-0000-000000000004',
  'cottage', 'active', 'alfama-traditional-house-lisbon',
  'Traditional House in Alfama, Lisbon',
  'Charming 3-bedroom house in the historic Alfama district. Azulejo tiles, wooden beams, rooftop terrace with panoramic views of the Tagus River and São Jorge Castle.',
  140, 'EUR', 6, 3, 2, 110,
  38.7139, -9.1334, 'Lisbon', 'Rua dos Remédios, 18', 'Portugal',
  false, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"terrace","name":"Rooftop Terrace"},{"id":"kitchen","name":"Full Kitchen"},{"id":"washer","name":"Washer"}]',
  'moderate', NOW() - interval '5 months', NOW()
),

-- 12 — Токио, квартира Синдзюку
(
  'b0000001-0000-0000-0000-000000000012',
  'a0000001-0000-0000-0000-000000000005',
  'apartment', 'active', 'modern-apartment-shinjuku-tokyo',
  'Modern Apartment in Shinjuku',
  'Compact but smartly designed apartment in Shinjuku, Tokyo. 2-min walk to Shinjuku station (hub for all metro lines). High-speed WiFi, capsule washer-dryer, city skyline views.',
  85, 'USD', 2, 1, 1, 30,
  35.6938, 139.7034, 'Tokyo', 'Kabukicho 1-chome, Shinjuku', 'Japan',
  true, 'verified',
  '[{"id":"wifi","name":"High-speed WiFi"},{"id":"ac","name":"A/C"},{"id":"washer","name":"Washer/Dryer"}]',
  'strict', NOW() - interval '2 months', NOW()
),

-- 13 — Казань, коттедж
(
  'b0000001-0000-0000-0000-000000000013',
  'a0000001-0000-0000-0000-000000000001',
  'cottage', 'active', 'kottedzh-u-kazanskogo-kremlia',
  'Коттедж у Казанского Кремля',
  'Уютный двухэтажный коттедж в историческом центре Казани, в 10 минутах от Кремля. Отдельный вход, сад, камин. На 6 человек.',
  8500, 'RUB', 6, 3, 2, 120,
  55.7961, 49.1064, 'Казань', 'ул. Кремлёвская, 25', 'Россия',
  false, 'pending',
  '[{"id":"wifi","name":"WiFi"},{"id":"fireplace","name":"Камин"},{"id":"garden","name":"Сад"},{"id":"parking","name":"Парковка"}]',
  'moderate', NOW() - interval '6 weeks', NOW()
),

-- 14 — Нью-Йорк, студия Манхэттен
(
  'b0000001-0000-0000-0000-000000000014',
  'a0000001-0000-0000-0000-000000000004',
  'apartment', 'active', 'studio-apartment-midtown-manhattan',
  'Studio Apartment — Midtown Manhattan',
  'Bright and modern studio on the 18th floor of a doorman building in Midtown. Times Square 10 min walk, Central Park 15 min. Gym access included.',
  195, 'USD', 2, 1, 1, 35,
  40.7580, -73.9855, 'New York', '350 W 42nd St', 'USA',
  true, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"gym","name":"Gym"},{"id":"doorman","name":"24h Doorman"},{"id":"ac","name":"A/C"}]',
  'moderate', NOW() - interval '3 months', NOW()
),

-- 15 — Амстердам, канальный дом
(
  'b0000001-0000-0000-0000-000000000015',
  'a0000001-0000-0000-0000-000000000002',
  'apartment', 'active', 'canal-house-apartment-amsterdam',
  'Canal House Apartment Amsterdam',
  'Authentic 17th-century canal house apartment in the heart of Amsterdam. Exposed wooden beams, original Dutch fireplace. Steps from Jordaan neighbourhood and Anne Frank House.',
  155, 'EUR', 4, 2, 1, 90,
  52.3740, 4.8897, 'Amsterdam', 'Prinsengracht 412', 'Netherlands',
  false, 'verified',
  '[{"id":"wifi","name":"WiFi"},{"id":"fireplace","name":"Fireplace"},{"id":"kitchen","name":"Kitchen"},{"id":"bikes","name":"Free Bikes"}]',
  'moderate', NOW() - interval '4 months', NOW()
)

ON CONFLICT (id) DO NOTHING;

-- ── Pricing rules ─────────────────────────────────────────────────────

INSERT INTO pricing_rules (id, property_id, type, modifier_pct, conditions, active, created_at)
VALUES
  -- Выходные +20% для московской студии
  ('c0000001-0000-0000-0000-000000000001', 'b0000001-0000-0000-0000-000000000001',
   'weekend', 20, '{}', true, NOW()),

  -- Летний сезон +15% для виллы в Сочи
  ('c0000001-0000-0000-0000-000000000002', 'b0000001-0000-0000-0000-000000000004',
   'season', 15, '{"start_month": 6, "end_month": 8}', true, NOW()),

  -- Раннее бронирование -10% для Парижа (за 30+ дней)
  ('c0000001-0000-0000-0000-000000000003', 'b0000001-0000-0000-0000-000000000007',
   'earlybird', -10, '{"days_before": 30}', true, NOW()),

  -- Последняя минута -15% для Дубая (< 3 дней)
  ('c0000001-0000-0000-0000-000000000004', 'b0000001-0000-0000-0000-000000000009',
   'lastminute', -15, '{"days_before": 3}', true, NOW()),

  -- Выходные +25% для Амстердама
  ('c0000001-0000-0000-0000-000000000005', 'b0000001-0000-0000-0000-000000000015',
   'weekend', 25, '{}', true, NOW())

ON CONFLICT (id) DO NOTHING;

-- ── Фотографии (Pexels CDN — тематические реальные фото) ─────────────
-- Формат: https://images.pexels.com/photos/{ID}/pexels-photo-{ID}.jpeg?...
-- is_cover=true для первого фото каждого объекта

INSERT INTO property_photos (id, property_id, url, thumbnail_url, blurhash, sort_order, is_cover)
VALUES
  -- 01 Москва, студия Арбат (интерьеры апартаментов)
  ('d0000001-0000-0000-0000-000000000101', 'b0000001-0000-0000-0000-000000000001',
   'https://images.pexels.com/photos/8082559/pexels-photo-8082559.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/8082559/pexels-photo-8082559.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000000102', 'b0000001-0000-0000-0000-000000000001',
   'https://images.pexels.com/photos/7019013/pexels-photo-7019013.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/7019013/pexels-photo-7019013.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000000103', 'b0000001-0000-0000-0000-000000000001',
   'https://images.pexels.com/photos/5490384/pexels-photo-5490384.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/5490384/pexels-photo-5490384.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),

  -- 02 Москва, Хамовники 2к
  ('d0000001-0000-0000-0000-000000000201', 'b0000001-0000-0000-0000-000000000002',
   'https://images.pexels.com/photos/7534273/pexels-photo-7534273.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/7534273/pexels-photo-7534273.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000000202', 'b0000001-0000-0000-0000-000000000002',
   'https://images.pexels.com/photos/6284236/pexels-photo-6284236.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/6284236/pexels-photo-6284236.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000000203', 'b0000001-0000-0000-0000-000000000002',
   'https://images.pexels.com/photos/7614416/pexels-photo-7614416.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/7614416/pexels-photo-7614416.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),

  -- 03 Санкт-Петербург, Невский
  ('d0000001-0000-0000-0000-000000000301', 'b0000001-0000-0000-0000-000000000003',
   'https://images.pexels.com/photos/6487939/pexels-photo-6487939.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/6487939/pexels-photo-6487939.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000000302', 'b0000001-0000-0000-0000-000000000003',
   'https://images.pexels.com/photos/7168076/pexels-photo-7168076.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/7168076/pexels-photo-7168076.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000000303', 'b0000001-0000-0000-0000-000000000003',
   'https://images.pexels.com/photos/6527066/pexels-photo-6527066.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/6527066/pexels-photo-6527066.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),

  -- 04 Сочи, вилла с бассейном
  ('d0000001-0000-0000-0000-000000000401', 'b0000001-0000-0000-0000-000000000004',
   'https://images.pexels.com/photos/29453302/pexels-photo-29453302.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/29453302/pexels-photo-29453302.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000000402', 'b0000001-0000-0000-0000-000000000004',
   'https://images.pexels.com/photos/4497544/pexels-photo-4497544.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/4497544/pexels-photo-4497544.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000000403', 'b0000001-0000-0000-0000-000000000004',
   'https://images.pexels.com/photos/8134745/pexels-photo-8134745.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/8134745/pexels-photo-8134745.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),
  ('d0000001-0000-0000-0000-000000000404', 'b0000001-0000-0000-0000-000000000004',
   'https://images.pexels.com/photos/24807132/pexels-photo-24807132.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/24807132/pexels-photo-24807132.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 3, false),

  -- 05 Берлин, Митте
  ('d0000001-0000-0000-0000-000000000501', 'b0000001-0000-0000-0000-000000000005',
   'https://images.pexels.com/photos/27390284/pexels-photo-27390284.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/27390284/pexels-photo-27390284.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000000502', 'b0000001-0000-0000-0000-000000000005',
   'https://images.pexels.com/photos/6933852/pexels-photo-6933852.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/6933852/pexels-photo-6933852.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000000503', 'b0000001-0000-0000-0000-000000000005',
   'https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),

  -- 06 Мюнхен
  ('d0000001-0000-0000-0000-000000000601', 'b0000001-0000-0000-0000-000000000006',
   'https://images.pexels.com/photos/7045996/pexels-photo-7045996.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/7045996/pexels-photo-7045996.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000000602', 'b0000001-0000-0000-0000-000000000006',
   'https://images.pexels.com/photos/19846360/pexels-photo-19846360.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/19846360/pexels-photo-19846360.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),

  -- 07 Париж, вид на Эйфелеву башню
  ('d0000001-0000-0000-0000-000000000701', 'b0000001-0000-0000-0000-000000000007',
   'https://images.pexels.com/photos/4456347/pexels-photo-4456347.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/4456347/pexels-photo-4456347.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000000702', 'b0000001-0000-0000-0000-000000000007',
   'https://images.pexels.com/photos/2265845/pexels-photo-2265845.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/2265845/pexels-photo-2265845.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000000703', 'b0000001-0000-0000-0000-000000000007',
   'https://images.pexels.com/photos/3316922/pexels-photo-3316922.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/3316922/pexels-photo-3316922.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),

  -- 08 Барселона, Саграда Фамилия
  ('d0000001-0000-0000-0000-000000000801', 'b0000001-0000-0000-0000-000000000008',
   'https://images.pexels.com/photos/9255685/pexels-photo-9255685.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/9255685/pexels-photo-9255685.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000000802', 'b0000001-0000-0000-0000-000000000008',
   'https://images.pexels.com/photos/6284236/pexels-photo-6284236.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/6284236/pexels-photo-6284236.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000000803', 'b0000001-0000-0000-0000-000000000008',
   'https://images.pexels.com/photos/7534273/pexels-photo-7534273.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/7534273/pexels-photo-7534273.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),

  -- 09 Дубай, Marina
  ('d0000001-0000-0000-0000-000000000901', 'b0000001-0000-0000-0000-000000000009',
   'https://images.pexels.com/photos/29537849/pexels-photo-29537849.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/29537849/pexels-photo-29537849.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000000902', 'b0000001-0000-0000-0000-000000000009',
   'https://images.pexels.com/photos/17914739/pexels-photo-17914739.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/17914739/pexels-photo-17914739.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000000903', 'b0000001-0000-0000-0000-000000000009',
   'https://images.pexels.com/photos/19756845/pexels-photo-19756845.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/19756845/pexels-photo-19756845.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),

  -- 10 Стамбул, Босфор
  ('d0000001-0000-0000-0000-000000001001', 'b0000001-0000-0000-0000-000000000010',
   'https://images.pexels.com/photos/28601284/pexels-photo-28601284.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/28601284/pexels-photo-28601284.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000001002', 'b0000001-0000-0000-0000-000000000010',
   'https://images.pexels.com/photos/9777833/pexels-photo-9777833.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/9777833/pexels-photo-9777833.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),

  -- 11 Лиссабон, Алфама
  ('d0000001-0000-0000-0000-000000001101', 'b0000001-0000-0000-0000-000000000011',
   'https://images.pexels.com/photos/12956566/pexels-photo-12956566.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/12956566/pexels-photo-12956566.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000001102', 'b0000001-0000-0000-0000-000000000011',
   'https://images.pexels.com/photos/34155133/pexels-photo-34155133.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/34155133/pexels-photo-34155133.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000001103', 'b0000001-0000-0000-0000-000000000011',
   'https://images.pexels.com/photos/5069524/pexels-photo-5069524.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/5069524/pexels-photo-5069524.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),

  -- 12 Токио, Синдзюку
  ('d0000001-0000-0000-0000-000000001201', 'b0000001-0000-0000-0000-000000000012',
   'https://images.pexels.com/photos/31100419/pexels-photo-31100419.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/31100419/pexels-photo-31100419.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000001202', 'b0000001-0000-0000-0000-000000000012',
   'https://images.pexels.com/photos/8082559/pexels-photo-8082559.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/8082559/pexels-photo-8082559.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000001203', 'b0000001-0000-0000-0000-000000000012',
   'https://images.pexels.com/photos/5490384/pexels-photo-5490384.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/5490384/pexels-photo-5490384.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),

  -- 13 Казань, коттедж
  ('d0000001-0000-0000-0000-000000001301', 'b0000001-0000-0000-0000-000000000013',
   'https://images.pexels.com/photos/17174768/pexels-photo-17174768.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/17174768/pexels-photo-17174768.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000001302', 'b0000001-0000-0000-0000-000000000013',
   'https://images.pexels.com/photos/6032280/pexels-photo-6032280.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/6032280/pexels-photo-6032280.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),

  -- 14 Нью-Йорк, Манхэттен
  ('d0000001-0000-0000-0000-000000001401', 'b0000001-0000-0000-0000-000000000014',
   'https://images.pexels.com/photos/7019013/pexels-photo-7019013.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/7019013/pexels-photo-7019013.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000001402', 'b0000001-0000-0000-0000-000000000014',
   'https://images.pexels.com/photos/6284236/pexels-photo-6284236.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/6284236/pexels-photo-6284236.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000001403', 'b0000001-0000-0000-0000-000000000014',
   'https://images.pexels.com/photos/27390284/pexels-photo-27390284.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/27390284/pexels-photo-27390284.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false),

  -- 15 Амстердам, канальный дом
  ('d0000001-0000-0000-0000-000000001501', 'b0000001-0000-0000-0000-000000000015',
   'https://images.pexels.com/photos/9185122/pexels-photo-9185122.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/9185122/pexels-photo-9185122.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LGF5?xYk^6#M@-5c,1J5@[or[Q6.', 0, true),
  ('d0000001-0000-0000-0000-000000001502', 'b0000001-0000-0000-0000-000000000015',
   'https://images.pexels.com/photos/4237160/pexels-photo-4237160.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/4237160/pexels-photo-4237160.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'LBQ]+t00E2xu~WxuE2xu00E2xu9F', 1, false),
  ('d0000001-0000-0000-0000-000000001503', 'b0000001-0000-0000-0000-000000000015',
   'https://images.pexels.com/photos/29733734/pexels-photo-29733734.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750',
   'https://images.pexels.com/photos/29733734/pexels-photo-29733734.jpeg?auto=compress&cs=tinysrgb&w=400&h=267',
   'L9S?m-00xu%L~WxuE2xu00E2xu9F', 2, false)

ON CONFLICT (id) DO NOTHING;

-- ── Промокоды ──────────────────────────────────────────────────────
-- host_id = ivan (a0000001-0000-0000-0000-000000000001), property_id = NULL (для всех)
INSERT INTO promo_codes (id, host_id, property_id, code, type, value, min_nights, max_uses, uses_count, valid_from, valid_until, created_at) VALUES
  ('e0000001-0000-0000-0000-000000000001',
   'a0000001-0000-0000-0000-000000000001', NULL,
   'WELCOME10', 'percent', 10, 1, 100, 0,
   NOW() - interval '30 days', NOW() + interval '1 year', NOW()),
  ('e0000001-0000-0000-0000-000000000002',
   'a0000001-0000-0000-0000-000000000001', NULL,
   'SUMMER20', 'percent', 20, 3, 50, 0,
   NOW() - interval '7 days', NOW() + interval '6 months', NOW()),
  ('e0000001-0000-0000-0000-000000000003',
   'a0000001-0000-0000-0000-000000000002', NULL,
   'FLAT50', 'fixed', 50, 2, 20, 0,
   NOW() - interval '1 day', NOW() + interval '3 months', NOW()),
  ('e0000001-0000-0000-0000-000000000004',
   'a0000001-0000-0000-0000-000000000001', NULL,
   'EXPIRED', 'percent', 15, 1, 100, 0,
   NOW() - interval '60 days', NOW() - interval '1 day', NOW())
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- ============================================================
-- Итог:
--   Пользователи (7): ivan, anna, mark, sophie, carlos, guest, admin
--   Все пароли: password123
--
--   Объекты (15) по странам:
--     Россия (5):     Москва ×2, СПб, Сочи (вилла), Казань
--     Германия (2):   Берлин, Мюнхен
--     Франция (1):    Париж
--     Испания (1):    Барселона
--     ОАЭ (1):        Дубай
--     Турция (1):     Стамбул
--     Португалия (1): Лиссабон
--     Япония (1):     Токио
--     США (1):        Нью-Йорк
--     Нидерланды (1): Амстердам
--
--   Pricing rules (5): выходные, сезон, раннее бронирование,
--                       последняя минута, выходные для Амстердама
--
--   Promo codes (4):
--     WELCOME10 — скидка 10%, без минимума, активен
--     SUMMER20  — скидка 20%, мин. 3 ночи, активен
--     FLAT50    — скидка $50 фиксированная, мин. 2 ночи, активен
--     EXPIRED   — истёкший промокод (для теста ошибки)
-- ============================================================
