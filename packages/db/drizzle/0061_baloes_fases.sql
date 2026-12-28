-- As tabelas da Feira passam a servir a todo jogo com mapa de fases. O que já foi jogado fica na Feira.
ALTER TABLE "feira_players" RENAME TO "phase_players";--> statement-breakpoint
ALTER TABLE "feira_phases" RENAME TO "phase_wins";--> statement-breakpoint
ALTER TABLE "phase_players" RENAME COLUMN "hammer" TO "help_a";--> statement-breakpoint
ALTER TABLE "phase_players" RENAME COLUMN "extra" TO "help_b";--> statement-breakpoint
ALTER TABLE "phase_players" RENAME COLUMN "shuffle" TO "help_c";--> statement-breakpoint
ALTER TABLE "phase_players" RENAME CONSTRAINT "feira_players_range" TO "phase_players_range";--> statement-breakpoint
ALTER TABLE "phase_players" RENAME CONSTRAINT "feira_players_user_id_users_id_fk" TO "phase_players_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "phase_wins" RENAME CONSTRAINT "feira_phases_stars" TO "phase_wins_stars";--> statement-breakpoint
ALTER TABLE "phase_wins" RENAME CONSTRAINT "feira_phases_user_id_users_id_fk" TO "phase_wins_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "phase_players" ADD COLUMN "game" text DEFAULT 'feira' NOT NULL;--> statement-breakpoint
ALTER TABLE "phase_wins" ADD COLUMN "game" text DEFAULT 'feira' NOT NULL;--> statement-breakpoint
ALTER TABLE "phase_players" ALTER COLUMN "game" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "phase_wins" ALTER COLUMN "game" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "phase_players" DROP CONSTRAINT "feira_players_pkey";--> statement-breakpoint
ALTER TABLE "phase_wins" DROP CONSTRAINT "feira_phases_user_id_round_phase_pk";--> statement-breakpoint
ALTER TABLE "phase_players" ADD CONSTRAINT "phase_players_user_id_game_pk" PRIMARY KEY("user_id","game");--> statement-breakpoint
ALTER TABLE "phase_wins" ADD CONSTRAINT "phase_wins_user_id_game_round_phase_pk" PRIMARY KEY("user_id","game","round","phase");
