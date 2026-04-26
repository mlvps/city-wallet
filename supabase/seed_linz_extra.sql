-- 50 additional Linz merchants across cafés, bakeries, restaurants,
-- specialty food, books/media, fashion, beauty, health, fitness, retail.
-- Run in Supabase SQL editor. Idempotent via stable UUIDs.

insert into merchants (id, city_id, name, url, logo_url, brand_colors, tone, products, lat, lng, rules) values
  -- Cafés / drinks ─────────────────────────────────────────
  ('a0000001-0000-4000-8000-000000000001', 'linz', 'Café Sonnenuhr', null, null,
   '["#C97B4F","#FBE6CB","#2B1810"]'::jsonb, 'warm',
   '[{"name":"Cappuccino","price_cents":380,"category":"drink"},{"name":"Apfelstrudel","price_cents":420,"category":"pastry"}]'::jsonb,
   48.3072, 14.2848,
   '{"goal":"fill quiet hours","max_discount_pct":20,"push_items":["Cappuccino"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000002', 'linz', 'Espresso Bar Anker', null, null,
   '["#3B2F2F","#E8D9C5","#1A1A1A"]'::jsonb, 'minimalist',
   '[{"name":"Espresso","price_cents":280,"category":"drink"},{"name":"Flat White","price_cents":420,"category":"drink"}]'::jsonb,
   48.3045, 14.2895,
   '{"goal":"morning rush","max_discount_pct":15,"push_items":["Flat White"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000003', 'linz', 'Kaffeerösterei Linz', null, null,
   '["#5C3A21","#F2E8D5","#000000"]'::jsonb, 'cozy',
   '[{"name":"Filter Coffee","price_cents":350,"category":"drink"},{"name":"Bean bag 250g","price_cents":1290,"category":"retail"}]'::jsonb,
   48.3088, 14.2810,
   '{"goal":"weekend afternoon","max_discount_pct":15,"push_items":["Filter Coffee"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000004', 'linz', 'Tea Atelier', null, null,
   '["#5B7C5A","#F5F0E1","#2D3A2D"]'::jsonb, 'minimalist',
   '[{"name":"Matcha Latte","price_cents":480,"category":"drink"},{"name":"Earl Grey Pot","price_cents":420,"category":"drink"}]'::jsonb,
   48.3050, 14.2870,
   '{"goal":"afternoon lull","max_discount_pct":15,"push_items":["Matcha Latte"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000005', 'linz', 'Juice Garden', null, null,
   '["#E5894C","#FFF1DC","#3D2A1F"]'::jsonb, 'playful',
   '[{"name":"Green Detox","price_cents":580,"category":"drink"},{"name":"Berry Blast","price_cents":520,"category":"drink"}]'::jsonb,
   48.3025, 14.2860,
   '{"goal":"post-gym window","max_discount_pct":20,"push_items":["Green Detox"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000006', 'linz', 'Brauerei Mariendom', null, null,
   '["#7C4A1E","#F2D9A6","#1F1209"]'::jsonb, 'warm',
   '[{"name":"Hausbier 0.5l","price_cents":420,"category":"drink"},{"name":"Brewery Plate","price_cents":1480,"category":"main"}]'::jsonb,
   48.3030, 14.2825,
   '{"goal":"evening fill","max_discount_pct":15,"push_items":["Hausbier 0.5l"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000007', 'linz', 'Wine Cellar Donau', null, null,
   '["#5A1A2B","#F1DCD0","#1A0E12"]'::jsonb, 'formal',
   '[{"name":"Grüner Veltliner Glas","price_cents":580,"category":"drink"},{"name":"Cheese Plate","price_cents":1290,"category":"deli"}]'::jsonb,
   48.3075, 14.2920,
   '{"goal":"after-work apero","max_discount_pct":15,"push_items":["Grüner Veltliner Glas"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000008', 'linz', 'Bubble Tea Tokyo', null, null,
   '["#D5408A","#FFE4F1","#2A0F1B"]'::jsonb, 'playful',
   '[{"name":"Taro Milk Tea","price_cents":520,"category":"drink"},{"name":"Mango Slush","price_cents":520,"category":"drink"}]'::jsonb,
   48.3035, 14.2885,
   '{"goal":"teen afternoon","max_discount_pct":20,"push_items":["Taro Milk Tea"]}'::jsonb),

  -- Bakery / pastry / dessert ──────────────────────────────
  ('a0000001-0000-4000-8000-000000000009', 'linz', 'Bäckerei Hartlauer', null, null,
   '["#D4AF37","#FFF8DC","#2F1B0C"]'::jsonb, 'cozy',
   '[{"name":"Semmel","price_cents":80,"category":"bread"},{"name":"Mohnflesserl","price_cents":180,"category":"bread"}]'::jsonb,
   48.3068, 14.2855,
   '{"goal":"morning rush","max_discount_pct":25,"push_items":["Mohnflesserl"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000010', 'linz', 'Konditorei Sacher', null, null,
   '["#5A1F1F","#F8E5D0","#1A0C0C"]'::jsonb, 'formal',
   '[{"name":"Sachertorte Stück","price_cents":580,"category":"pastry"},{"name":"Mélange","price_cents":420,"category":"drink"}]'::jsonb,
   48.3060, 14.2865,
   '{"goal":"afternoon coffee crowd","max_discount_pct":15,"push_items":["Sachertorte Stück"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000011', 'linz', 'Pasticceria Bella', null, null,
   '["#C2185B","#FFF0F5","#2B0A1F"]'::jsonb, 'warm',
   '[{"name":"Cannoli","price_cents":380,"category":"pastry"},{"name":"Tiramisu","price_cents":520,"category":"dessert"}]'::jsonb,
   48.3082, 14.2870,
   '{"goal":"weekend brunch","max_discount_pct":20,"push_items":["Cannoli"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000012', 'linz', 'Donutworks', null, null,
   '["#FF7AA2","#FFF1F7","#2A0F1A"]'::jsonb, 'playful',
   '[{"name":"Glazed Donut","price_cents":280,"category":"pastry"},{"name":"Box of 6","price_cents":1490,"category":"pastry"}]'::jsonb,
   48.3038, 14.2832,
   '{"goal":"weekend treat","max_discount_pct":25,"push_items":["Box of 6"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000013', 'linz', 'Bagel Brothers', null, null,
   '["#3F7C5C","#F2EAD0","#1B2A1F"]'::jsonb, 'warm',
   '[{"name":"Cream Cheese Bagel","price_cents":480,"category":"bread"},{"name":"BLT Bagel","price_cents":680,"category":"main"}]'::jsonb,
   48.3055, 14.2840,
   '{"goal":"lunch window","max_discount_pct":15,"push_items":["BLT Bagel"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000014', 'linz', 'Eissalon Polare', null, null,
   '["#2F8FBF","#E8F4FA","#0E2530"]'::jsonb, 'playful',
   '[{"name":"Kugel Eis","price_cents":180,"category":"dessert"},{"name":"Becher Polare","price_cents":680,"category":"dessert"}]'::jsonb,
   48.3072, 14.2880,
   '{"goal":"warm afternoons","max_discount_pct":15,"push_items":["Becher Polare"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000015', 'linz', 'Gelateria Roma', null, null,
   '["#0F8B5A","#FAF1DE","#0E1F18"]'::jsonb, 'warm',
   '[{"name":"Pistachio Cone","price_cents":380,"category":"dessert"},{"name":"Affogato","price_cents":520,"category":"dessert"}]'::jsonb,
   48.3050, 14.2895,
   '{"goal":"weekend stroll","max_discount_pct":20,"push_items":["Affogato"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000016', 'linz', 'Chocolaterie Kakao', null, null,
   '["#3B1F0E","#F0DFC9","#1A0E04"]'::jsonb, 'formal',
   '[{"name":"Pralinenbox 9er","price_cents":1290,"category":"dessert"},{"name":"Hot Chocolate","price_cents":480,"category":"drink"}]'::jsonb,
   48.3068, 14.2825,
   '{"goal":"gift window","max_discount_pct":10,"push_items":["Pralinenbox 9er"]}'::jsonb),

  -- Restaurants ────────────────────────────────────────────
  ('a0000001-0000-4000-8000-000000000017', 'linz', 'Pizzeria Vesuvio', null, null,
   '["#B12D29","#F4E6CC","#1B0C0A"]'::jsonb, 'warm',
   '[{"name":"Pizza Margherita","price_cents":990,"category":"main"},{"name":"Calzone","price_cents":1190,"category":"main"}]'::jsonb,
   48.3045, 14.2810,
   '{"goal":"dinner fill","max_discount_pct":15,"push_items":["Pizza Margherita"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000018', 'linz', 'Burger Garage', null, null,
   '["#262626","#F0C24A","#0E0E0E"]'::jsonb, 'playful',
   '[{"name":"Cheeseburger","price_cents":1190,"category":"main"},{"name":"Loaded Fries","price_cents":580,"category":"side"}]'::jsonb,
   48.3025, 14.2890,
   '{"goal":"late lunch","max_discount_pct":20,"push_items":["Loaded Fries"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000019', 'linz', 'Sushi Kyoto', null, null,
   '["#1F1F1F","#E2C9A0","#660014"]'::jsonb, 'minimalist',
   '[{"name":"Sashimi Set","price_cents":1690,"category":"main"},{"name":"Maki Box","price_cents":1290,"category":"main"}]'::jsonb,
   48.3082, 14.2912,
   '{"goal":"weekday dinner","max_discount_pct":15,"push_items":["Maki Box"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000020', 'linz', 'Pho Saigon', null, null,
   '["#9C2A1C","#F2E2C9","#1A0C0A"]'::jsonb, 'warm',
   '[{"name":"Pho Bo","price_cents":1190,"category":"soup"},{"name":"Bun Cha","price_cents":1290,"category":"main"}]'::jsonb,
   48.3010, 14.2855,
   '{"goal":"warm dishes when cold or rainy","max_discount_pct":15,"push_items":["Pho Bo"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000021', 'linz', 'Kebab King', null, null,
   '["#E0A82E","#1F1A14","#FFF6E0"]'::jsonb, 'playful',
   '[{"name":"Dürüm","price_cents":680,"category":"main"},{"name":"Kebab Plate","price_cents":1090,"category":"main"}]'::jsonb,
   48.3036, 14.2918,
   '{"goal":"late night","max_discount_pct":15,"push_items":["Dürüm"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000022', 'linz', 'Steakhouse El Toro', null, null,
   '["#5A0B1E","#E6CBA8","#1A0610"]'::jsonb, 'formal',
   '[{"name":"Ribeye 300g","price_cents":2890,"category":"main"},{"name":"House Salad","price_cents":680,"category":"side"}]'::jsonb,
   48.3098, 14.2862,
   '{"goal":"date night","max_discount_pct":10,"push_items":["Ribeye 300g"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000023', 'linz', 'Vegan Loft', null, null,
   '["#3F7C2A","#F1F4DC","#1B2A0E"]'::jsonb, 'cozy',
   '[{"name":"Buddha Bowl","price_cents":1190,"category":"main"},{"name":"Tofu Curry","price_cents":1290,"category":"main"}]'::jsonb,
   48.3060, 14.2802,
   '{"goal":"healthy lunch","max_discount_pct":20,"push_items":["Buddha Bowl"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000024', 'linz', 'Salatbar Frische', null, null,
   '["#71B048","#F2F8E0","#1F2A14"]'::jsonb, 'minimalist',
   '[{"name":"Caesar Salad","price_cents":890,"category":"main"},{"name":"Quinoa Bowl","price_cents":990,"category":"main"}]'::jsonb,
   48.3052, 14.2848,
   '{"goal":"office lunch","max_discount_pct":15,"push_items":["Quinoa Bowl"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000025', 'linz', 'Brunch Club Linz', null, null,
   '["#E5A269","#FFF1DC","#2B1A0C"]'::jsonb, 'warm',
   '[{"name":"Eggs Benedict","price_cents":1290,"category":"main"},{"name":"Pancake Stack","price_cents":1090,"category":"main"}]'::jsonb,
   48.3070, 14.2895,
   '{"goal":"weekend morning","max_discount_pct":15,"push_items":["Pancake Stack"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000026', 'linz', 'Trattoria Marco', null, null,
   '["#7B2D26","#F4E4C1","#2C5530"]'::jsonb, 'warm',
   '[{"name":"Pasta del giorno","price_cents":1290,"category":"main"},{"name":"Tiramisu","price_cents":580,"category":"dessert"}]'::jsonb,
   48.3018, 14.2832,
   '{"goal":"warm dishes when cold or rainy","max_discount_pct":15,"push_items":["Pasta del giorno"]}'::jsonb),

  -- Specialty food ─────────────────────────────────────────
  ('a0000001-0000-4000-8000-000000000027', 'linz', 'Deli Mediterraneo', null, null,
   '["#205B73","#F0EAD0","#0D1F2A"]'::jsonb, 'cozy',
   '[{"name":"Antipasti Plate","price_cents":1490,"category":"deli"},{"name":"Olive Oil 500ml","price_cents":1890,"category":"retail"}]'::jsonb,
   48.3088, 14.2842,
   '{"goal":"weekend grocery","max_discount_pct":15,"push_items":["Antipasti Plate"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000028', 'linz', 'Käseladen Alpin', null, null,
   '["#C9A66B","#FFF8E7","#3E2723"]'::jsonb, 'warm',
   '[{"name":"Bergkäse 200g","price_cents":890,"category":"deli"},{"name":"Käseplatte","price_cents":1690,"category":"deli"}]'::jsonb,
   48.3045, 14.2870,
   '{"goal":"weekend dinner","max_discount_pct":15,"push_items":["Käseplatte"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000029', 'linz', 'Metzgerei Huber', null, null,
   '["#7A1F1F","#F4DCC0","#1A0808"]'::jsonb, 'warm',
   '[{"name":"Leberkäse 200g","price_cents":390,"category":"meat"},{"name":"Wurstplatte","price_cents":1490,"category":"meat"}]'::jsonb,
   48.3055, 14.2912,
   '{"goal":"lunch counter","max_discount_pct":15,"push_items":["Leberkäse 200g"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000030', 'linz', 'Bio Greengrocer', null, null,
   '["#2E7D32","#F1F8E9","#1B2A1F"]'::jsonb, 'minimalist',
   '[{"name":"Veggie Box","price_cents":1890,"category":"produce"},{"name":"Smoothie Pack","price_cents":890,"category":"produce"}]'::jsonb,
   48.3032, 14.2870,
   '{"goal":"end of day surplus","max_discount_pct":25,"push_items":["Veggie Box"]}'::jsonb),

  -- Books / media ──────────────────────────────────────────
  ('a0000001-0000-4000-8000-000000000031', 'linz', 'Buchladen Hauptplatz', null, null,
   '["#1E3A5F","#F0EAD6","#8B7355"]'::jsonb, 'minimalist',
   '[{"name":"Roman der Woche","price_cents":2290,"category":"book"},{"name":"Notizbuch A5","price_cents":1290,"category":"stationery"}]'::jsonb,
   48.3075, 14.2860,
   '{"goal":"weekend reading push","max_discount_pct":10,"push_items":["Roman der Woche"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000032', 'linz', 'Vinyl Records Donau', null, null,
   '["#1F1F1F","#E5C36B","#0A0A0A"]'::jsonb, 'cozy',
   '[{"name":"LP Featured","price_cents":2890,"category":"music"},{"name":"Used 7\"","price_cents":690,"category":"music"}]'::jsonb,
   48.3010, 14.2818,
   '{"goal":"weekend crate digging","max_discount_pct":15,"push_items":["Used 7\""]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000033', 'linz', 'Comic Cosmos', null, null,
   '["#E63946","#FFE9C7","#1A0610"]'::jsonb, 'playful',
   '[{"name":"Graphic Novel","price_cents":1990,"category":"book"},{"name":"Manga Vol.1","price_cents":1090,"category":"book"}]'::jsonb,
   48.3050, 14.2920,
   '{"goal":"new release Tuesday","max_discount_pct":15,"push_items":["Manga Vol.1"]}'::jsonb),

  -- Fashion ────────────────────────────────────────────────
  ('a0000001-0000-4000-8000-000000000034', 'linz', 'Boutique Mode', null, null,
   '["#3E2A47","#F0E6D2","#0F0810"]'::jsonb, 'formal',
   '[{"name":"Seidenschal","price_cents":4990,"category":"fashion"},{"name":"Lederhandtasche","price_cents":12990,"category":"fashion"}]'::jsonb,
   48.3072, 14.2840,
   '{"goal":"weekend window shoppers","max_discount_pct":10,"push_items":["Seidenschal"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000035', 'linz', 'Sneaker Lab', null, null,
   '["#1A1A1A","#F5F5F5","#FFA62B"]'::jsonb, 'minimalist',
   '[{"name":"Runner V2","price_cents":12990,"category":"fashion"},{"name":"Socks 3-pack","price_cents":1490,"category":"fashion"}]'::jsonb,
   48.3038, 14.2865,
   '{"goal":"new drop traffic","max_discount_pct":15,"push_items":["Socks 3-pack"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000036', 'linz', 'Schuhgeschäft Steiner', null, null,
   '["#3E2A0F","#E5D5BB","#1A0E04"]'::jsonb, 'cozy',
   '[{"name":"Lederstiefel","price_cents":18990,"category":"fashion"},{"name":"Schuhpflege Set","price_cents":2490,"category":"fashion"}]'::jsonb,
   48.3060, 14.2885,
   '{"goal":"seasonal change","max_discount_pct":20,"push_items":["Schuhpflege Set"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000037', 'linz', 'Tailor Donau', null, null,
   '["#2C3E50","#E8E4D9","#0F1418"]'::jsonb, 'formal',
   '[{"name":"Hemd-Maßanfertigung","price_cents":12990,"category":"service"},{"name":"Anzug-Anpassung","price_cents":4990,"category":"service"}]'::jsonb,
   48.3082, 14.2855,
   '{"goal":"weekday appointments","max_discount_pct":10,"push_items":["Anzug-Anpassung"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000038', 'linz', 'Vintage Closet', null, null,
   '["#7D3C3C","#F0E2C9","#1A0E0E"]'::jsonb, 'playful',
   '[{"name":"Vintage Jacke","price_cents":4490,"category":"fashion"},{"name":"Sonnenbrille 70er","price_cents":2890,"category":"fashion"}]'::jsonb,
   48.3025, 14.2890,
   '{"goal":"weekend foot traffic","max_discount_pct":20,"push_items":["Sonnenbrille 70er"]}'::jsonb),

  -- Beauty / care ──────────────────────────────────────────
  ('a0000001-0000-4000-8000-000000000039', 'linz', 'Friseur Kopf & Kragen', null, null,
   '["#0F2A3D","#F0EBDD","#0A0A0A"]'::jsonb, 'minimalist',
   '[{"name":"Schnitt Damen","price_cents":4490,"category":"service"},{"name":"Schnitt Herren","price_cents":2890,"category":"service"}]'::jsonb,
   48.3068, 14.2812,
   '{"goal":"weekday slots","max_discount_pct":15,"push_items":["Schnitt Herren"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000040', 'linz', 'Nail Studio Lina', null, null,
   '["#D5408A","#FFE4F1","#2A0F1B"]'::jsonb, 'playful',
   '[{"name":"Maniküre","price_cents":3990,"category":"service"},{"name":"Gel Nails","price_cents":5490,"category":"service"}]'::jsonb,
   48.3045, 14.2832,
   '{"goal":"midweek slots","max_discount_pct":20,"push_items":["Gel Nails"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000041', 'linz', 'Spa Aqua', null, null,
   '["#2F8FBF","#E8F4FA","#0E2530"]'::jsonb, 'formal',
   '[{"name":"Tageskarte","price_cents":3490,"category":"service"},{"name":"Massage 60min","price_cents":7990,"category":"service"}]'::jsonb,
   48.3088, 14.2925,
   '{"goal":"weekday afternoon","max_discount_pct":20,"push_items":["Tageskarte"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000042', 'linz', 'Parfümerie Aurélie', null, null,
   '["#3F1B3D","#F0DCE8","#0F050F"]'::jsonb, 'formal',
   '[{"name":"Eau de Parfum 50ml","price_cents":7990,"category":"beauty"},{"name":"Hautcreme","price_cents":3490,"category":"beauty"}]'::jsonb,
   48.3055, 14.2865,
   '{"goal":"gifting season","max_discount_pct":15,"push_items":["Hautcreme"]}'::jsonb),

  -- Health ─────────────────────────────────────────────────
  ('a0000001-0000-4000-8000-000000000043', 'linz', 'Apotheke Linzgasse', null, null,
   '["#1F8C3A","#F2F8E9","#0A1A0F"]'::jsonb, 'formal',
   '[{"name":"Vitamin D Tropfen","price_cents":1290,"category":"health"},{"name":"Magnesium 60 Stk","price_cents":890,"category":"health"}]'::jsonb,
   48.3062, 14.2845,
   '{"goal":"flu season","max_discount_pct":10,"push_items":["Vitamin D Tropfen"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000044', 'linz', 'Drogerie Müller', null, null,
   '["#E5894C","#FFF1DC","#3D2A1F"]'::jsonb, 'minimalist',
   '[{"name":"Shampoo","price_cents":590,"category":"health"},{"name":"Sonnencreme SPF50","price_cents":1290,"category":"health"}]'::jsonb,
   48.3038, 14.2840,
   '{"goal":"weekday traffic","max_discount_pct":15,"push_items":["Sonnencreme SPF50"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000045', 'linz', 'Reformhaus Kraft', null, null,
   '["#3F7C2A","#F1F4DC","#1B2A0E"]'::jsonb, 'cozy',
   '[{"name":"Bio Müsli 500g","price_cents":890,"category":"health"},{"name":"Kombucha 0.33l","price_cents":420,"category":"drink"}]'::jsonb,
   48.3072, 14.2820,
   '{"goal":"healthy lifestyle","max_discount_pct":15,"push_items":["Kombucha 0.33l"]}'::jsonb),

  -- Fitness ────────────────────────────────────────────────
  ('a0000001-0000-4000-8000-000000000046', 'linz', 'Yoga Studio Anam', null, null,
   '["#A57B6E","#F2E5DA","#1F0F0A"]'::jsonb, 'minimalist',
   '[{"name":"Drop-in Class","price_cents":1990,"category":"service"},{"name":"10er Karte","price_cents":15990,"category":"service"}]'::jsonb,
   48.3050, 14.2820,
   '{"goal":"midweek classes","max_discount_pct":20,"push_items":["Drop-in Class"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000047', 'linz', 'Fitness Lab', null, null,
   '["#1A1A1A","#F0C24A","#0E0E0E"]'::jsonb, 'playful',
   '[{"name":"Day Pass","price_cents":1490,"category":"service"},{"name":"Personal Training","price_cents":5990,"category":"service"}]'::jsonb,
   48.3028, 14.2868,
   '{"goal":"new year resolution","max_discount_pct":25,"push_items":["Day Pass"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000048', 'linz', 'Boulderhalle Donau', null, null,
   '["#E63946","#FFE9C7","#1A0610"]'::jsonb, 'playful',
   '[{"name":"Tageskarte","price_cents":1690,"category":"service"},{"name":"Schuhverleih","price_cents":490,"category":"service"}]'::jsonb,
   48.3095, 14.2895,
   '{"goal":"rainy days","max_discount_pct":20,"push_items":["Tageskarte"]}'::jsonb),

  -- Retail / lifestyle ─────────────────────────────────────
  ('a0000001-0000-4000-8000-000000000049', 'linz', 'Elektronikladen Volt', null, null,
   '["#0F4C5C","#E8E4D9","#0A1A1F"]'::jsonb, 'minimalist',
   '[{"name":"USB-C Kabel","price_cents":1490,"category":"electronics"},{"name":"Bluetooth Lautsprecher","price_cents":7990,"category":"electronics"}]'::jsonb,
   48.3045, 14.2902,
   '{"goal":"weekend traffic","max_discount_pct":15,"push_items":["USB-C Kabel"]}'::jsonb),

  ('a0000001-0000-4000-8000-000000000050', 'linz', 'Plant Shop Botanika', null, null,
   '["#3E6B2C","#E8F0D2","#1B2A0E"]'::jsonb, 'cozy',
   '[{"name":"Monstera Pflanze","price_cents":2990,"category":"retail"},{"name":"Übertopf Keramik","price_cents":1490,"category":"retail"}]'::jsonb,
   48.3082, 14.2802,
   '{"goal":"weekend repotting","max_discount_pct":15,"push_items":["Übertopf Keramik"]}'::jsonb)
on conflict (id) do nothing;
