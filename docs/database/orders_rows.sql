INSERT INTO public.orders (
  "id", "order_number", "color", "wheel_type", "customer_name", "customer_email", "customer_phone", "customer_cpf", "payment_method", "total_price", "status", "created_at", "updated_at", "optionals")
VALUES
  ('274434d1-b4b1-434c-9e3e-f9667fbc4e97', 'VLO-EH7Y1U', 'glacier-blue', 'aero', 'teste teste', 'teste@teste.com.br', '(11) 99999-9999', '000.000.141-41', 'avista', 40000, 'APROVADO', '2026-08-06 00:16:34.196484+00', '2026-12-28 14:25:38.986477+00', '[]'::jsonb),
  ('12af0d2c-085b-47d7-b741-9b48a69f4d97', 'VLO-ROHMAJ', 'glacier-blue', 'aero', 'Luana Teste', 'teste@teste.com.br', '(11) 99999-9999', '123.456.789-10', 'avista', 45500, 'REPROVADO', '2026-12-28 14:22:55.25857+00', '2026-12-28 14:25:43.163009+00', '["precision-park"]'::jsonb),
  ('6a0bad36-589d-4859-aa5a-8528fd6217c6', 'VLO-4K1ZM3', 'lunar-white', 'aero', 'Herod Teste', 'teste@teste.com.br', '(11) 99999-9999', '449.138.820-23', 'avista', 50500, 'EM_ANALISE', '2026-12-28 14:58:49.419488+00', '2026-12-28 14:59:33.094331+00', '["precision-park", "flux-capacitor"]'::jsonb);
