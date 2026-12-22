-- SAMPLE DATA for local testing only. Do not run in production.
-- A confirmed 7-day stay and a later planned 2-day stay (caps taper 6,6,5,5,4,4,3).
INSERT INTO stays (arrive, leave, status, note) VALUES ('2026-12-19', '2026-12-25', 'confirmed', '');
INSERT INTO visits (stay_id, date, status, cap) VALUES
  (1, '2026-12-19', 'confirmed', 6), (1, '2026-12-20', 'confirmed', 6), (1, '2026-12-21', 'confirmed', 5),
  (1, '2026-12-22', 'confirmed', 5), (1, '2026-12-23', 'confirmed', 4), (1, '2026-12-24', 'confirmed', 4),
  (1, '2026-12-25', 'confirmed', 3);
INSERT INTO stays (arrive, leave, status, note) VALUES ('2027-01-09', '2027-01-10', 'planned', '');
INSERT INTO visits (stay_id, date, status, cap) VALUES (2, '2027-01-09', 'planned', 6), (2, '2027-01-10', 'planned', 6);
