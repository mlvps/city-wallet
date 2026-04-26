-- Demo merchants for Stuttgart + Linz. Run AFTER 0001_init.sql.
-- Stable IDs so cities/*.json can reference them.

insert into merchants (id, city_id, name, url, logo_url, brand_colors, tone, products, lat, lng, rules) values
  ('11111111-1111-1111-1111-111111111111', 'stuttgart', 'Café Müller', 'https://cafemueller.de', null,
    '["#A0522D","#F5E6D3","#2B1810"]'::jsonb, 'warm',
    '[{"name":"Cappuccino","price_cents":350,"category":"drink"},{"name":"Croissant","price_cents":250,"category":"pastry"},{"name":"Espresso","price_cents":250,"category":"drink"}]'::jsonb,
    48.7775, 9.1809,
    '{"goal":"fill quiet hours","max_discount_pct":20,"push_items":["Cappuccino","Croissant"]}'::jsonb),

  ('22222222-2222-2222-2222-222222222222', 'stuttgart', 'Bäckerei Weber', 'https://baeckereiweber.de', null,
    '["#C9A66B","#FFF8E7","#3E2723"]'::jsonb, 'cozy',
    '[{"name":"Brezel","price_cents":150,"category":"bread"},{"name":"Apfeltasche","price_cents":280,"category":"pastry"},{"name":"Bauernbrot","price_cents":420,"category":"bread"}]'::jsonb,
    48.7758, 9.1779,
    '{"goal":"push pastries before 11am","max_discount_pct":25,"push_items":["Apfeltasche","Brezel"]}'::jsonb),

  ('33333333-3333-3333-3333-333333333333', 'stuttgart', 'Trattoria Luigi', 'https://trattorialuigi-stuttgart.de', null,
    '["#7B2D26","#F4E4C1","#2C5530"]'::jsonb, 'warm',
    '[{"name":"Minestrone","price_cents":680,"category":"soup"},{"name":"Pasta del giorno","price_cents":1200,"category":"main"},{"name":"Tiramisu","price_cents":580,"category":"dessert"}]'::jsonb,
    48.7790, 9.1820,
    '{"goal":"warm dishes when cold or rainy","max_discount_pct":15,"push_items":["Minestrone","Pasta del giorno"]}'::jsonb),

  ('44444444-4444-4444-4444-444444444444', 'stuttgart', 'Bookshop Lange', 'https://bookshop-lange.de', null,
    '["#1E3A5F","#F0EAD6","#8B7355"]'::jsonb, 'minimalist',
    '[{"name":"Novel of the week","price_cents":1990,"category":"book"},{"name":"Notebook","price_cents":1200,"category":"stationery"}]'::jsonb,
    48.7770, 9.1795,
    '{"goal":"weekend reading push","max_discount_pct":10,"push_items":["Novel of the week"]}'::jsonb),

  -- Linz mirror set
  ('55555555-5555-5555-5555-555555555555', 'linz', 'Café Donau', 'https://cafedonau-linz.at', null,
    '["#8B4513","#FFF5E1","#1A1A1A"]'::jsonb, 'warm',
    '[{"name":"Melange","price_cents":380,"category":"drink"},{"name":"Apfelstrudel","price_cents":420,"category":"pastry"}]'::jsonb,
    48.3064, 14.2861,
    '{"goal":"fill quiet hours","max_discount_pct":20,"push_items":["Melange","Apfelstrudel"]}'::jsonb),

  ('66666666-6666-6666-6666-666666666666', 'linz', 'Bäckerei Hofer', 'https://baeckerei-hofer.at', null,
    '["#D4AF37","#FFF8DC","#2F1B0C"]'::jsonb, 'cozy',
    '[{"name":"Linzer Torte","price_cents":480,"category":"pastry"},{"name":"Semmel","price_cents":80,"category":"bread"}]'::jsonb,
    48.3069, 14.2858,
    '{"goal":"morning rush","max_discount_pct":25,"push_items":["Linzer Torte"]}'::jsonb),

  ('77777777-7777-7777-7777-777777777777', 'linz', 'Trattoria Adriatica', 'https://adriatica-linz.at', null,
    '["#A52A2A","#FAF0E6","#0F4C5C"]'::jsonb, 'warm',
    '[{"name":"Pasta arrabbiata","price_cents":1190,"category":"main"},{"name":"Zuppa di pesce","price_cents":1480,"category":"soup"}]'::jsonb,
    48.3055, 14.2850,
    '{"goal":"warm dishes when cold or rainy","max_discount_pct":15,"push_items":["Zuppa di pesce"]}'::jsonb),

  ('88888888-8888-8888-8888-888888888888', 'linz', 'Buchhandlung Stifter', 'https://stifter-buch.at', null,
    '["#2C5F8D","#F5F5DC","#6B5B45"]'::jsonb, 'minimalist',
    '[{"name":"Buch der Woche","price_cents":2290,"category":"book"}]'::jsonb,
    48.3070, 14.2870,
    '{"goal":"weekend reading push","max_discount_pct":10,"push_items":["Buch der Woche"]}'::jsonb)
on conflict (id) do nothing;
