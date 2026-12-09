-- Reference data for local development (copied from production crop_types).
INSERT INTO public.crop_types (id, name, description, image) VALUES
  (1, 'palm_oil', 'ปาล์มน้ำมัน', '/images/palm_oil.png'),
  (2, 'durian', 'ทุเรียน', '/images/durian.jpg'),
  (3, 'mangosteen', 'มังคุด', '/images/mangosteen.jpg'),
  (4, 'rubber_tree', 'ยางพารา', '/images/rubber_tree.jpg'),
  (5, 'coconut', 'มะพร้าว', '/images/coconut.jpg')
ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('public.crop_types', 'id'), 5);
