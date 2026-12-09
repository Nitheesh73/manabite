-- DEVELOPMENT-ONLY seed data. Never run against staging/production.
-- Fictional users (password: manabite-dev-only) and representative restaurants.
-- Restaurant names below are illustrative examples, not endorsements or real records.

do $$
declare
  u_ravi uuid := '11111111-1111-4111-8111-111111111111';
  u_sravani uuid := '22222222-2222-4222-8222-222222222222';
  u_kiran uuid := '33333333-3333-4333-8333-333333333333';
  u_outsider uuid := '44444444-4444-4444-8444-444444444444';
  g uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  g_other uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  u record;
  c_dallas uuid; c_irving uuid; c_chicago uuid; c_hyd uuid; c_vja uuid; c_vizag uuid; c_houston uuid; c_nyc uuid;
  r uuid; gr uuid; d uuid;
  cat_biryani uuid; cat_andhra uuid; cat_hyd uuid; cat_dosa uuid; cat_chai uuid; cat_gongura uuid; cat_starters uuid; cat_seafood uuid;
begin
  for u in select * from (values
    (u_ravi, 'ravi@example.com', 'Ravi'), (u_sravani, 'sravani@example.com', 'Sravani'),
    (u_kiran, 'kiran@example.com', 'Kiran'), (u_outsider, 'outsider@example.com', 'Outsider')) as t(id, email, name)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token,
      email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('manabite-dev-only', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.name), now(), now(), '', '', '', '')
    on conflict (id) do nothing;
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email), 'email', now(), now(), now())
    on conflict do nothing;
  end loop;

  update public.profiles set username = 'ravi', food_title = 'Biryani Boss', favorite_emoji = '🍛', accent_color = 'chili',
    hometown = 'Vijayawada', avatar_preset = 'biryani', spice_tolerance = 5, diet_preference = 'non_vegetarian',
    favorite_cuisines = '{andhra,hyderabadi}' where id = u_ravi;
  update public.profiles set username = 'sravani', food_title = 'Dosa Detective', favorite_emoji = '🫓', accent_color = 'turmeric',
    hometown = 'Visakhapatnam', avatar_preset = 'dosa', spice_tolerance = 3, diet_preference = 'vegetarian',
    favorite_cuisines = '{south_indian}' where id = u_sravani;
  update public.profiles set username = 'kiran', food_title = 'Chai Champion', favorite_emoji = '☕', accent_color = 'curry_leaf',
    hometown = 'Hyderabad', avatar_preset = 'chai', spice_tolerance = 4, visibility = 'private' where id = u_kiran;

  insert into public.groups (id, name, description, created_by) values
    (g, 'Mana Foodies', 'Weekend food crew 🍛', u_ravi), (g_other, 'Other Crew', 'A different private group', u_outsider)
  on conflict do nothing;
  insert into public.group_members (group_id, user_id, role) values
    (g, u_ravi, 'owner'), (g, u_sravani, 'admin'), (g, u_kiran, 'member'), (g_other, u_outsider, 'owner')
  on conflict do nothing;
  insert into public.conversations (group_id, title) values (g, 'Mana Foodies'), (g_other, 'Other Crew') on conflict do nothing;
  perform private.bootstrap_member(g, u_ravi); perform private.bootstrap_member(g, u_sravani);
  perform private.bootstrap_member(g, u_kiran); perform private.bootstrap_member(g_other, u_outsider);

  select id into c_dallas from public.cities where name = 'Dallas' and region_id = (select id from public.regions where country_code = 'US' and code = 'TX');
  select id into c_irving from public.cities where name = 'Irving' and region_id = (select id from public.regions where country_code = 'US' and code = 'TX');
  select id into c_houston from public.cities where name = 'Houston' and region_id = (select id from public.regions where country_code = 'US' and code = 'TX');
  select id into c_chicago from public.cities where name = 'Chicago' and region_id = (select id from public.regions where country_code = 'US' and code = 'IL');
  select id into c_nyc from public.cities where name = 'New York City' and region_id = (select id from public.regions where country_code = 'US' and code = 'NY');
  select id into c_hyd from public.cities where name = 'Hyderabad' and region_id = (select id from public.regions where country_code = 'IN' and code = 'TG');
  select id into c_vja from public.cities where name = 'Vijayawada' and region_id = (select id from public.regions where country_code = 'IN' and code = 'AP');
  select id into c_vizag from public.cities where name = 'Visakhapatnam' and region_id = (select id from public.regions where country_code = 'IN' and code = 'AP');
  select id into cat_biryani from public.categories where slug = 'biryani' and group_id is null;
  select id into cat_andhra from public.categories where slug = 'andhra' and group_id is null;
  select id into cat_hyd from public.categories where slug = 'hyderabadi' and group_id is null;
  select id into cat_dosa from public.categories where slug = 'dosa' and group_id is null;
  select id into cat_chai from public.categories where slug = 'irani_chai' and group_id is null;
  select id into cat_gongura from public.categories where slug = 'gongura_dishes' and group_id is null;
  select id into cat_starters from public.categories where slug = 'chicken_starters' and group_id is null;
  select id into cat_seafood from public.categories where slug = 'seafood' and group_id is null;

  -- helper-style inline inserts
  insert into public.restaurants (name, branch_name, country_code, city_id, neighborhood, address_line, postal_code, lat, lng, provider, created_by)
  values ('Spice Coast Kitchen', 'Irving', 'US', c_irving, 'Las Colinas', '100 Example Blvd', '75039', 32.8690, -96.9420, 'manual', u_ravi)
  returning id into r;
  insert into public.group_restaurants (group_id, restaurant_id, added_by, price_level, notes, first_visited_on)
  values (g, r, u_ravi, 2, 'Go on Friday nights — fresh batch of biryani around 7pm.', current_date - 40) returning id into gr;
  insert into public.restaurant_categories values (gr, cat_andhra), (gr, cat_biryani);
  insert into public.dishes (group_restaurant_id, group_id, name, category_id, price_cents, spice_level, notes, recommended_mods, is_must_try, reminds_of_home, added_by, recommended_by)
  values (gr, g, 'Gongura Chicken Biryani', cat_biryani, 1699, 4, 'Authentic Andhra-style flavor.', 'Ask for extra masala.', true, true, u_ravi, u_sravani)
  returning id into d;
  insert into public.dish_reviews (dish_id, group_id, user_id, taste, authenticity, value, spice_feel, body, would_order_again)
  values (d, g, u_ravi, 5, 5, 4.5, 'just_right', 'Chala bagundi! Exactly like home.', true),
         (d, g, u_sravani, 4.5, 4.5, 4, 'too_spicy', 'Super good, a bit too spicy for me.', true);
  insert into public.dishes (group_restaurant_id, group_id, name, category_id, price_cents, spice_level, added_by)
  values (gr, g, 'Chicken 65', cat_starters, 1299, 3, u_kiran) returning id into d;
  insert into public.dish_reviews (dish_id, group_id, user_id, taste, value, would_order_again, body)
  values (d, g, u_kiran, 3, 3, false, 'Too oily this time.');
  insert into public.restaurant_reviews (group_restaurant_id, group_id, user_id, overall, food, service, ambience, cleanliness, value, body, would_visit_again, visited_on)
  values (gr, g, u_ravi, 4.5, 5, 4, 3.5, 4, 4.5, 'Best biryani in DFW for us.', true, current_date - 40),
         (gr, g, u_sravani, 4, 4.5, 3.5, 3.5, 4, 4, 'Great food, slow service on weekends.', true, current_date - 12);
  insert into public.visits (group_restaurant_id, group_id, user_id, visited_on) values (gr, g, u_ravi, current_date - 40), (gr, g, u_sravani, current_date - 12);

  insert into public.restaurants (name, branch_name, country_code, city_id, neighborhood, address_line, postal_code, lat, lng, provider, created_by)
  values ('Spice Coast Kitchen', 'Frisco', 'US', (select id from public.cities where name = 'Frisco' and region_id = (select id from public.regions where country_code = 'US' and code = 'TX')), null, '200 Sample Pkwy', '75034', 33.1290, -96.8150, 'manual', u_sravani)
  returning id into r;
  insert into public.group_restaurants (group_id, restaurant_id, added_by, price_level) values (g, r, u_sravani, 2) returning id into gr;
  insert into public.restaurant_categories values (gr, cat_andhra);

  insert into public.restaurants (name, country_code, city_id, neighborhood, address_line, lat, lng, provider, created_by)
  values ('Charminar Chai House', 'US', c_dallas, 'Richardson border', '300 Demo St', 32.9480, -96.7300, 'manual', u_kiran) returning id into r;
  insert into public.group_restaurants (group_id, restaurant_id, added_by, price_level, notes) values (g, r, u_kiran, 1, 'Irani chai + Osmania biscuits. Open late.') returning id into gr;
  insert into public.restaurant_categories values (gr, cat_hyd), (gr, cat_chai);
  insert into public.dishes (group_restaurant_id, group_id, name, category_id, price_cents, added_by, reminds_of_home, is_must_try)
  values (gr, g, 'Irani Chai with Osmania Biscuits', cat_chai, 399, u_kiran, true, true) returning id into d;
  insert into public.dish_reviews (dish_id, group_id, user_id, taste, authenticity, would_order_again)
  values (d, g, u_kiran, 5, 5, true), (d, g, u_ravi, 4.5, 4.5, true);
  insert into public.restaurant_reviews (group_restaurant_id, group_id, user_id, overall, food, value, would_visit_again)
  values (gr, g, u_kiran, 4.5, 4.5, 5, true);

  insert into public.restaurants (name, country_code, city_id, neighborhood, provider, created_by)
  values ('Dosa Junction', 'US', c_chicago, 'Devon Avenue', 'manual', u_sravani) returning id into r;
  insert into public.group_restaurants (group_id, restaurant_id, added_by, price_level) values (g, r, u_sravani, 1) returning id into gr;
  insert into public.restaurant_categories values (gr, cat_dosa);
  insert into public.dishes (group_restaurant_id, group_id, name, category_id, price_cents, spice_level, added_by)
  values (gr, g, 'Guntur Karam Dosa', cat_dosa, 1199, 5, u_sravani) returning id into d;
  insert into public.dish_reviews (dish_id, group_id, user_id, taste, would_order_again) values (d, g, u_sravani, 4, true);

  insert into public.restaurants (name, country_code, city_id, neighborhood, provider, created_by)
  values ('Nellore Fish Curry Point', 'US', c_houston, 'Sugar Land', 'manual', u_ravi) returning id into r;
  insert into public.group_restaurants (group_id, restaurant_id, added_by, price_level) values (g, r, u_ravi, 2) returning id into gr;
  insert into public.restaurant_categories values (gr, cat_seafood), (gr, cat_andhra);
  insert into public.dishes (group_restaurant_id, group_id, name, price_cents, spice_level, added_by, reminds_of_home)
  values (gr, g, 'Nellore Chepala Pulusu', 1599, 4, u_ravi, true);

  insert into public.restaurants (name, country_code, city_id, neighborhood, provider, created_by)
  values ('Paradise-style Biryani Corner', 'IN', c_hyd, 'Secunderabad', 'manual', u_kiran) returning id into r;
  insert into public.group_restaurants (group_id, restaurant_id, added_by, price_level) values (g, r, u_kiran, 2) returning id into gr;
  insert into public.restaurant_categories values (gr, cat_hyd), (gr, cat_biryani);
  insert into public.dishes (group_restaurant_id, group_id, name, category_id, currency, price_cents, added_by)
  values (gr, g, 'Hyderabadi Mutton Dum Biryani', cat_biryani, 'INR', 45000, u_kiran) returning id into d;
  insert into public.dish_reviews (dish_id, group_id, user_id, taste, authenticity, would_order_again) values (d, g, u_kiran, 5, 5, true);

  insert into public.restaurants (name, country_code, city_id, neighborhood, provider, created_by)
  values ('Bezawada Tiffin Centre', 'IN', c_vja, 'Benz Circle', 'manual', u_ravi) returning id into r;
  insert into public.group_restaurants (group_id, restaurant_id, added_by, price_level) values (g, r, u_ravi, 1) returning id into gr;
  insert into public.dishes (group_restaurant_id, group_id, name, category_id, currency, price_cents, added_by)
  values (gr, g, 'Pesarattu Upma', cat_dosa, 'INR', 8000, u_ravi);

  insert into public.restaurants (name, country_code, city_id, neighborhood, provider, created_by)
  values ('Vizag Beach Gongura House', 'IN', c_vizag, 'RK Beach', 'manual', u_sravani) returning id into r;
  insert into public.group_restaurants (group_id, restaurant_id, added_by, price_level) values (g, r, u_sravani, 2) returning id into gr;
  insert into public.dishes (group_restaurant_id, group_id, name, category_id, currency, price_cents, added_by)
  values (gr, g, 'Gongura Mutton', cat_gongura, 'INR', 32000, u_sravani);

  -- The other group's private place (used by cross-group leak tests)
  insert into public.restaurants (name, country_code, city_id, provider, created_by)
  values ('Secret Other Crew Spot', 'US', c_nyc, 'manual', u_outsider) returning id into r;
  insert into public.group_restaurants (group_id, restaurant_id, added_by) values (g_other, r, u_outsider) returning id into gr;
  insert into public.dishes (group_restaurant_id, group_id, name, added_by) values (gr, g_other, 'Secret Biryani', u_outsider);

  insert into public.messages (conversation_id, group_id, sender_id, client_id, body)
  select c.id, g, u_sravani, gen_random_uuid(), 'Em tindam this Friday? 🍛' from public.conversations c where c.group_id = g;
  insert into public.messages (conversation_id, group_id, sender_id, client_id, body)
  select c.id, g_other, u_outsider, gen_random_uuid(), 'Other crew private message' from public.conversations c where c.group_id = g_other;
end $$;
