-- Os pontos das estrelas da Feira baixaram: quem já tinha os pontos novos recebe as estrelas e a ajuda da terceira.
CREATE TEMP TABLE "feira_stars" ON COMMIT DROP AS
SELECT w."user_id", w."round", w."phase", w."stars" AS "before",
  CASE WHEN w."points" >= v."three" THEN 3 WHEN w."points" >= v."two" THEN 2 ELSE 1 END AS "now"
FROM "phase_wins" w
JOIN (VALUES (1, 2800, 3900), (2, 3500, 4700), (3, 3000, 4100), (4, 3600, 4700), (5, 3400, 4400), (6, 3900, 5300), (7, 3800, 4700), (8, 4300, 5500), (9, 1900, 2500), (10, 3500, 5000), (11, 2900, 3700), (12, 3700, 5400), (13, 6700, 8900), (14, 4800, 6300), (15, 5200, 6700), (16, 2400, 3200), (17, 5500, 7400), (18, 3500, 5300), (19, 4900, 6700), (20, 1900, 2400), (21, 7500, 9600), (22, 3900, 4700), (23, 5900, 8500), (24, 3800, 5100), (25, 6700, 8500), (26, 6400, 8700), (27, 2700, 3400), (28, 7900, 9800), (29, 7900, 9300), (30, 2800, 3500), (31, 5900, 8300), (32, 5500, 6100), (33, 5100, 6500), (34, 6600, 8600), (35, 3400, 4500), (36, 8500, 10700), (37, 10400, 14400), (38, 3600, 4900), (39, 9000, 12100), (40, 5100, 6100)) AS v("phase", "two", "three") ON v."phase" = w."phase"
WHERE w."game" = 'feira';--> statement-breakpoint
UPDATE "phase_wins" w SET "stars" = f."now"
FROM "feira_stars" f
WHERE w."game" = 'feira' AND w."user_id" = f."user_id" AND w."round" = f."round" AND w."phase" = f."phase" AND f."now" > w."stars";--> statement-breakpoint
UPDATE "phase_players" p SET "help_a" = p."help_a" + g."a", "help_b" = p."help_b" + g."b", "help_c" = p."help_c" + g."c"
FROM (
  SELECT "user_id", count(*) FILTER (WHERE "phase" % 3 = 0)::int AS "a", count(*) FILTER (WHERE "phase" % 3 = 1)::int AS "b", count(*) FILTER (WHERE "phase" % 3 = 2)::int AS "c"
  FROM "feira_stars" WHERE "now" = 3 AND "before" < 3 GROUP BY "user_id"
) g
WHERE p."game" = 'feira' AND p."user_id" = g."user_id";
