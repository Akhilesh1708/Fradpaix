-- ============================================================================
-- FRADPAIX CMS — 003 SEED
-- Seeds packages (treks) and expeditions from treks-data.js so the site
-- looks identical after cutover. Safe to re-run (on conflict do nothing).
-- Run ONLY after 001 and 002.
-- ============================================================================

-- ================================ TREKS =====================================
insert into public.packages
  (title, slug, page_url, region, eyebrow, duration, altitude, difficulty, badge,
   price, hero_price, hero_title_html, hero_desc, card_desc, main_image,
   featured_home, home_order, featured_hero, hero_order, marquee_label, gallery, published)
values
  ('Bara Bhangal Trek','bara-bhangal','bara-bhangal.html','Manali · Himachal Pradesh','Manali · Himalayan Treks','12D/11N','4,878 m','Hard','HARD',
   '₹18,500','₹18,500','Bara Bhangal<br>Trek',
   'One of the most demanding high-altitude treks in Himachal — crossing two formidable passes into a village cut off from the world.',
   'Cross two high passes to reach one of India''s most isolated villages on this 12-day odyssey.',
   'image6.jpeg', true, 9, true, 1, 'Bara Bhangal Trek',
   '[{"src":"image6.jpeg","caption":"High-altitude ridge crossing towards Bara Bhangal"},{"src":"image1.jpg","caption":"Kaliheni Pass approach above Lama Dugh meadows"},{"src":"image8.jpg","caption":"Remote shepherd valley camp along the Ravi river"},{"src":"image9.jpg","caption":"Snowline traverse below Thamsar Pass"}]'::jsonb, true),

  ('Parang La Trek','parang-la','parang-la.html','Lahaul · Himachal Pradesh','Lahaul · Trans-Himalayan','11D/10N','5,600 m','Hard','HARD',
   '₹25,000','₹25,000','Parang La<br>Trek',
   'A classic trans-Himalayan crossing connecting Spiti Valley to the Changthang plateau of Ladakh — ending at the breathtaking Tso Moriri lake.',
   'Cross the challenging Parang La pass at 5,600m connecting Spiti Valley to Ladakh.',
   'image5.jpeg', true, 8, true, 2, 'Parang La Trek',
   '[{"src":"image5.jpeg","caption":"High glacial traverse below Parang La (5,600m)"},{"src":"image4.jpeg","caption":"Trans-Himalayan camp between Spiti and Changthang"},{"src":"image7.jpg","caption":"Snowy pass ascent at dawn"},{"src":"image10.jpeg","caption":"Evening light over the high plateau trail"}]'::jsonb, true),

  ('Miyar Valley Trek','miyar-valley','miyar-valley.html','Lahaul · Himachal Pradesh','Lahaul · Himalayan Wilderness','7D/6N','3,990 m','Moderate','MODERATE',
   '₹15,500','₹15,500','Miyar Valley<br>Trek',
   'Often called "Himachal''s Yosemite" — a remote journey through dramatic granite walls, glacial rivers, and pristine alpine lakes.',
   'Explore one of Himachal''s most remote and pristine valleys with dramatic mountain scenery.',
   'image4.jpeg', true, 3, true, 3, 'Miyar Valley Trek',
   '[{"src":"image4.jpeg","caption":"Granite peaks towering over Miyar Valley"},{"src":"image3.jpeg","caption":"Alpine meadows and wildflower camps in Lahaul"},{"src":"image8.jpg","caption":"Glacial stream crossing towards Kesar Yon Chhap"},{"src":"image11.jpg","caption":"Valley trail beneath dramatic rock faces"}]'::jsonb, true),

  ('Ghepan Lake Trek','ghepan-lake','ghepan-lake.html','Lahaul · Himachal Pradesh','Lahaul · Alpine Lakes','3D/2N','4,149 m','Easy','EASY',
   '₹7,500','₹7,500','Ghepan Lake<br>Trek',
   'Discover the pristine Ghepan Lake at 4,149m — a hidden glacial gem in Lahaul Valley surrounded by towering peaks and wildflower meadows.',
   'Discover the pristine Ghepan Lake, a hidden gem in Lahaul Valley surrounded by stunning peaks.',
   'image3.jpeg', true, 2, true, 4, 'Ghepan Lake Trek',
   '[{"src":"image3.jpeg","caption":"Turquoise glacial waters of Ghepan Ghat Lake"},{"src":"image1.jpg","caption":"Sissu valley ascent into the Lahaul backcountry"},{"src":"image4.jpeg","caption":"Wildflower meadows along the alpine stream"},{"src":"image10.jpeg","caption":"Surrounding snow peaks reflected on the lake"}]'::jsonb, true),

  ('Chanderkhani Pass Trek','chanderkhani','chanderkhani.html','Manali · Himachal Pradesh','Manali · Himalayan Treks','3D/2N','3,440 m','Easy','EASY',
   '₹6,500','₹6,500','Chanderkhani<br>Pass Trek',
   'A beautiful 3-day journey from Naggar to Malana, crossing the scenic Chanderkhani Pass with panoramic views of the Pir Panjal range.',
   'A beautiful journey from Naggar to Malana, crossing scenic Chanderkhani Pass with stunning valley views.',
   'image2.jpg', true, 1, true, 5, 'Chanderkhani Pass',
   '[{"src":"image2.jpg","caption":"Pir Panjal panorama from Chanderkhani Pass (3,440m)"},{"src":"image1.jpg","caption":"Deodar and oak forest trail above Naggar"},{"src":"image3.jpeg","caption":"Naya Tapru ridge campsite"},{"src":"image9.jpg","caption":"Descent trail towards ancient Malana village"}]'::jsonb, true),

  ('Beas Kund Trek','beas-kund','beas-kund.html','Manali · Himachal Pradesh','Manali · Himalayan Treks','3D/2N','3,700 m','Easy','EASY',
   'Price on Request','On Request','Beas Kund<br>Trek',
   'Trek to the glacial birthplace of the Beas River — an emerald lake at 3,700m encircled by the Seven Sisters, Hanuman Tibba, and Friendship Peak.',
   'Trek to the glacial birthplace of the Beas River — emerald-green lake at 3,700m surrounded by the Seven Sisters, Hanuman Tibba, and Friendship Peak.',
   'image1.jpg', true, 5, true, 6, 'Beas Kund Trek',
   '[{"src":"image1.jpg","caption":"Emerald glacial lake at Beas Kund (3,700m)"},{"src":"image2.jpg","caption":"Solang valley approach beneath Hanuman Tibba"},{"src":"image6.jpeg","caption":"Dhundi and Bakarthach alpine grazing meadows"},{"src":"image8.jpg","caption":"Snowfields encircled by the Seven Sisters peaks"}]'::jsonb, true),

  ('Bhrigu Lake Trek','bhrigu-lake','bhrigu-lake.html','Manali · Himachal Pradesh','Manali · Himalayan Treks','3D/2N','4,267 m','Easy','EASY',
   'Price on Request','On Request','Bhrigu Lake<br>Trek',
   'Manali''s most popular weekend trek — a colour-changing high-altitude lake at 4,267m surrounded by the Seven Sisters, Hanuman Tibba, and Deo Tibba.',
   'A colour-changing high-altitude lake at 4,267m — Manali''s most popular weekend trek with views of Hanuman Tibba, Deo Tibba, and the Seven Sisters.',
   'image3.jpeg', true, 6, true, 7, 'Bhrigu Lake Trek',
   '[{"src":"image3.jpeg","caption":"High-altitude Bhrigu Lake at 4,267m"},{"src":"image2.jpg","caption":"Gulaba ridgeline overlooking Kullu Valley"},{"src":"image1.jpg","caption":"Open alpine pastures above Rola Kholi camp"},{"src":"image9.jpg","caption":"Panoramic views towards Deo Tibba and Indrasan"}]'::jsonb, true),

  ('Patalsu Peak Trek','patalsu-peak','patalsu-peak.html','Manali · Himachal Pradesh','Manali · Himalayan Treks','3D/2N','4,240 m','Moderate','MODERATE',
   'Price on Request','On Request','Patalsu Peak<br>Trek',
   'Stand on a 13,900 ft summit above Solang Valley — panoramic views of Friendship Peak, Hanuman Tibba, and the snow-covered Kullu and Spiti ranges await.',
   'Summit a 13,900 ft peak above Solang Valley with panoramic views of Friendship Peak, Hanuman Tibba, and the snow-covered Kullu and Spiti ranges.',
   'image2.jpg', true, 7, true, 8, 'Patalsu Peak Trek',
   '[{"src":"image2.jpg","caption":"Summit ridge of Patalsu Peak above Solang Valley"},{"src":"image1.jpg","caption":"Shagadug alpine meadow camp"},{"src":"image6.jpeg","caption":"Steep snow approach to the 4,240m summit"},{"src":"image10.jpeg","caption":"360-degree view of Friendship Peak and Kullu valley"}]'::jsonb, true),

  ('Hampta Pass Trek','hampta-pass','hampta-pass.html','Manali · Himachal Pradesh','Manali · Himalayan Treks','5D/4N','4,270 m','Moderate','MODERATE',
   'Price on Request','On Request','Hampta Pass<br>Trek',
   'One of India''s most dramatic crossings — from the lush Kullu Valley to the stark desert of Lahaul and Spiti, with a visit to the ethereal Chandratal Lake.',
   'Cross the iconic Hampta Pass at 4,270m — from lush Kullu Valley to the stark landscapes of Lahaul, with a visit to Chandratal Lake.',
   'background.png', true, 4, true, 9, 'Hampta Pass Trek',
   '[{"src":"background.png","caption":"Crossing Hampta Pass between Kullu and Lahaul"},{"src":"image3.jpeg","caption":"Lush green meadows of Jobra and Jwara"},{"src":"image4.jpeg","caption":"Dramatic landscape shift at Shea Goru camp"},{"src":"image5.jpeg","caption":"High-altitude excursion to Chandratal Lake"}]'::jsonb, true)
on conflict (slug) do nothing;

-- ============================= EXPEDITIONS ==================================
insert into public.expeditions
  (title, slug, page_url, region, eyebrow, duration, altitude, difficulty, badge,
   price, hero_price, hero_title_html, hero_desc, card_desc, main_image,
   featured_home, home_order, featured_hero, hero_order, marquee_label, gallery, published)
values
  ('Mt. Manirang Expedition','mt-manirang','mt-manirang.html','Lahaul · Himachal Pradesh','Lahaul · High Altitude Expedition','19D/18N','6,593 m','Hard','EXPEDITION',
   '₹45,000','₹45,000','Mt. Manirang<br>Expedition',
   'Summit one of Himachal''s highest peaks at 6,593m — a 19-day mountaineering expedition demanding prior climbing experience and technical skill.',
   'Summit the majestic Mt. Manirang at 6,593m on this challenging 19-day expedition.',
   'image7.jpg', true, 1, true, 10, 'Mt. Manirang 6,593m',
   '[{"src":"image7.jpg","caption":"High camps below the 6,593m summit ridge of Mt. Manirang"},{"src":"image5.jpeg","caption":"Approach march from Mane Village along Manirang Nullah"},{"src":"image6.jpeg","caption":"Fixed-rope snow and ice slopes above Camp 01"},{"src":"image9.jpg","caption":"Spiti–Kinnaur watershed panorama from high camp"}]'::jsonb, true),

  ('Mt. Yunam Peak Expedition','mt-yunam','mt-yunam.html','Manali · Himachal Pradesh','Lahaul · High Altitude Expedition','7D/6N','6,111 m','Advance','EXPEDITION',
   '₹32,000','₹32,000','Mt. Yunam Peak<br>Expedition',
   'Conquer Mt. Yunam at 6,111m — a 7-day high-altitude expedition near Baralacha Pass ideal for advancing climbers.',
   'Conquer Mt. Yunam at 6,111m — a 7-day high-altitude expedition near Baralacha Pass ideal for advancing climbers.',
   'image7.jpg', true, 2, false, 999, 'Mt. Yunam Peak 6,111m',
   '[{"src":"image7.jpg","caption":"Mt. Yunam Peak (6,111m) near Baralacha Pass"},{"src":"image5.jpeg","caption":"Bharatpur base camp above the Lahaul highway"},{"src":"image8.jpg","caption":"Early morning summit push across scree and snow"},{"src":"image4.jpeg","caption":"Panoramic Zanskar and Chandra Bhaga range views"}]'::jsonb, true),

  ('Hanuman Tibba Expedition','hanuman-tibba','HanumanTibbaExpedition.html','Manali · Himachal Pradesh','Manali · High Altitude Expedition','12D/11N','5,982 m','Advance','ADVANCE',
   'Price on Request','On Request','Hanuman Tibba<br>Expedition',
   'A thrilling high-altitude expedition to the stunning 5,982 m Mt. Hanuman Tibba, featuring glaciers, technical climbing and breathtaking Himalayan views.',
   'A thrilling high-altitude expedition to the stunning 5,982 m Mt. Hanuman Tibba, featuring glaciers, technical climbing and breathtaking Himalayan views.',
   'image2.jpg', true, 3, false, 999, 'Hanuman Tibba 5,982m',
   '[{"src":"image2.jpg","caption":"Iconic pyramid silhouette of Mt. Hanuman Tibba (5,982m)"},{"src":"image6.jpeg","caption":"Tentu Pass approach and glacier traverse"},{"src":"image9.jpg","caption":"High camp on snow below the summit pyramid"},{"src":"image1.jpg","caption":"Beas Kund valley views along the route"}]'::jsonb, true),

  ('Mt. CB 13 Expedition','cb13','cb13-expedition.html','Lahaul · Himachal Pradesh','Lahaul · High Altitude Expedition','11D/10N','6,264 m','Advance','EXPEDITION',
   'Price on Request','On Request','Mt. CB 13<br>Expedition',
   'Summit Chandra Bhaga 13 at 6,264m — a technically challenging peak approached via the South Dhaka Glacier from Batal.',
   'Summit Chandra Bhaga 13 at 6,264m — a technically challenging peak approached via the South Dhaka Glacier from Batal.',
   'image7.jpg', true, 4, false, 999, 'Mt. CB 13 6,264m',
   '[{"src":"image7.jpg","caption":"Chandra Bhaga 13 (6,264m) rising over South Dhaka Glacier"},{"src":"image5.jpeg","caption":"Base camp moraine above Batal in Lahaul-Spiti"},{"src":"image8.jpg","caption":"Glacier rope-team travel towards Summit Camp"},{"src":"image10.jpeg","caption":"Kunzum Range vistas from upper camps"}]'::jsonb, true),

  ('Mt. CB 14 Expedition','cb14','cb14-expedition.html','Lahaul · Himachal Pradesh','Lahaul · High Altitude Expedition','12D/11N','6,078 m','Advance','EXPEDITION',
   'Price on Request','On Request','Mt. CB 14<br>Expedition',
   'Summit Chandra Bhaga 14 at 6,078m with panoramic views of Chandratal Lake and the Dhaka Glacier.',
   'Summit Chandra Bhaga 14 at 6,078m — a multi-camp glacier expedition overlooking Chandratal Lake.',
   'image7.jpg', true, 5, false, 999, 'Mt. CB 14 6,078m',
   '[{"src":"image7.jpg","caption":"Mt. CB 14 (6,078m) above the Dhaka Glacier"},{"src":"image4.jpeg","caption":"Batal approach and glacier base camp"},{"src":"image6.jpeg","caption":"Steep snow ridge leading toward CB 14 summit"},{"src":"image9.jpg","caption":"Sweeping views toward Chandratal Lake"}]'::jsonb, true),

  ('Shinkun West Expedition','shinkun-west','shinkun-west.html','Lahaul · Himachal Pradesh','Lahaul · High Altitude Expedition','9D/8N','6,127 m','Advance','EXPEDITION',
   'Price on Request','On Request','Shinkun West<br>Expedition',
   'Summit Shinkun West at 6,127m near Shinkun La Pass — a technical climb approached from Jispa.',
   'Summit Shinkun West at 6,127m near Shinkun La Pass with fixed-rope terrain and 360° summit ridge views.',
   'image7.jpg', true, 6, false, 999, 'Shinkun West 6,127m',
   '[{"src":"image7.jpg","caption":"Shinkun West (6,127m) towering over Shinkun La"},{"src":"image5.jpeg","caption":"Approach from Jispa through high Zanskar valley"},{"src":"image8.jpg","caption":"Fixed-rope rock band and upper snow ridge"},{"src":"image10.jpeg","caption":"360-degree summit ridge views"}]'::jsonb, true),

  ('Shinkun South Expedition','shinkun-south','shinkun-south.html','Lahaul · Himachal Pradesh','Lahaul · High Altitude Expedition','9D/8N','6,127 m','Advance','EXPEDITION',
   'Price on Request','On Request','Shinkun South<br>Expedition',
   'Summit Shinkun South at 6,127m near Shinkun La Pass featuring steep snow slopes and Himalayan panoramas.',
   'Summit Shinkun South at 6,127m near Shinkun La Pass with steep slopes and crevasse navigation.',
   'image7.jpg', true, 7, false, 999, 'Shinkun South 6,127m',
   '[{"src":"image7.jpg","caption":"Shinkun South (6,127m) ice and snow face"},{"src":"image6.jpeg","caption":"Glacier camp below Shinkun La Pass"},{"src":"image9.jpg","caption":"Technical 50-degree slope ascent with crampons"},{"src":"image4.jpeg","caption":"Zanskar and Lahaul border horizon"}]'::jsonb, true),

  ('Deo Tibba Expedition','deo-tibba','deo-tibba.html','Manali · Himachal Pradesh','Manali · High Altitude Expedition','12D/11N','6,001 m','Advance','EXPEDITION',
   'Price on Request','On Request','Deo Tibba<br>Expedition',
   'Summit Deo Tibba — "Hills of the Gods" — at 6,001m in the Pir Panjal Range above Jagatsukh.',
   'Summit Deo Tibba at 6,001m in the Pir Panjal Range through alpine meadows, glacial lakes, and summit ice.',
   'image11.jpg', true, 8, false, 999, 'Deo Tibba 6,001m',
   '[{"src":"image11.jpg","caption":"Deo Tibba (6,001m) above Jagatsukh and Seri meadow"},{"src":"image3.jpeg","caption":"Chota Chandratal glacial lake at high camp"},{"src":"image6.jpeg","caption":"Duhangan Col snow ridge ascent"},{"src":"image8.jpg","caption":"Pir Panjal summit panorama at sunrise"}]'::jsonb, true),

  ('Friendship Peak Expedition','friendship-peak','friendship-peak.html','Manali · Himachal Pradesh','Manali · High Altitude Expedition','7D/6N','5,289 m','Advance','EXPEDITION',
   'Price on Request','On Request','Friendship Peak<br>Expedition',
   'Summit Friendship Peak at 5,289m in the Pir Panjal Range above Manali.',
   'Summit Friendship Peak at 5,289m above Manali with panoramic views of Hanuman Tibba and Deo Tibba.',
   'image2.jpg', true, 9, false, 999, 'Friendship Peak 5,289m',
   '[{"src":"image2.jpg","caption":"Friendship Peak (5,289m) above Solang Valley"},{"src":"image1.jpg","caption":"Lady Leg camp overlooking Dhundi meadows"},{"src":"image9.jpg","caption":"Early morning snow slope climb to summit ridge"},{"src":"image10.jpeg","caption":"Views of Hanuman Tibba and Dhauladhar Range"}]'::jsonb, true),

  ('Kang Yatse I Expedition','kang-yatse-1','Kangyatse1.html','Markha Valley · Ladakh','Ladakh · High Altitude Expedition','17D/16N','6,401 m','Hard','EXPEDITION',
   'Price on Request','On Request','Kang Yatse I<br>Expedition',
   'Summit the highest peak of Hemis National Park at 6,401m through the dramatic Markha Valley.',
   'Summit the highest peak of Hemis National Park at 6,401m via Markha Valley with technical ice faces.',
   'image7.jpg', true, 10, false, 999, 'Kang Yatse I 6,401m',
   '[{"src":"image7.jpg","caption":"Kang Yatse I (6,401m) twin-summit massif in Ladakh"},{"src":"image5.jpeg","caption":"Markha Valley approach past Nimaling plain"},{"src":"image6.jpeg","caption":"Technical ice face and exposed summit ridgeline"},{"src":"image8.jpg","caption":"High camp above 5,000m in Hemis National Park"}]'::jsonb, true),

  ('Kang Yatse II Expedition','kang-yatse-2','Kangyatse2.html','Markha Valley · Ladakh','Ladakh · High Altitude Expedition','12D/11N','6,250 m','Hard','EXPEDITION',
   'Price on Request','On Request','Kang Yatse II<br>Expedition',
   'Summit Kang Yatse II at 6,250m in Ladakh''s Markha Valley — ideal for climbers seeking their first 6,000m+ summit.',
   'Summit Kang Yatse II at 6,250m in Ladakh''s Markha Valley with panoramic Zanskar and Karakoram views.',
   'image7.jpg', true, 11, false, 999, 'Kang Yatse II 6,250m',
   '[{"src":"image7.jpg","caption":"Kang Yatse II (6,250m) shoulder climb from Nimaling"},{"src":"image4.jpeg","caption":"Markha Valley trail and high pasturelands"},{"src":"image9.jpg","caption":"Rope-team glacier travel below the summit dome"},{"src":"image10.jpeg","caption":"Zanskar and Karakoram range views from 6,250m"}]'::jsonb, true)
on conflict (slug) do nothing;
